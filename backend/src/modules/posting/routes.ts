// The website's posting requests. A post goes through Intake like any other: located, stored, and held for the owner.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { createPipeline, withdraw } from '../intake/index.ts';
import { COUNTS, MONEY, PICKS, SIZES, TEXTS, YES_NO, HOME_KINDS } from '../../shared/feed.ts';
import { addPhoto, addPost, changePost, deletePost, MOST_PHOTOS, ownPhotos, PHOTO_BYTES, PHOTO_NAME, photosOf, postOf, setPhotos, TYPES, type Form, type Stored } from './store.ts';
import type { Account, Who } from './who.ts';

/** Reads a pasted post into form fields, only the ones it is sure the text says. `by` names the version that read it. */
export type Reader = (text: string) => Promise<{ by: string; home: Record<string, unknown> }>;

export interface PostingOptions {
  who: Who;
  map: Parameters<typeof createPipeline>[1];
  photoDir: string;
  /** Where this server is reached from the browser: a photo's link starts with it. */
  address: string;
  read?: Reader;
}

const SOURCE = 'gada';
const HOLD_NEW_POSTS = true;                          // every new or changed post waits for the owner

const field = (names: readonly string[], schema: object) => Object.fromEntries(names.map(n => [n, schema]));
const HOME = {
  type: 'object', additionalProperties: false, required: ['type', 'phones'],
  properties: {
    type: { type: 'string', enum: [...HOME_KINDS] },
    phones: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', pattern: '^0\\d{9,10}$' } },
    ...field(MONEY, { type: 'integer', minimum: 0, maximum: 2_000_000_000 }),
    ...field(COUNTS, { type: 'integer', minimum: 0, maximum: 100 }),
    ...field(SIZES, { type: 'number', exclusiveMinimum: 0, maximum: 10_000 }),
    ...field(YES_NO, { type: 'boolean' }),
    ...Object.fromEntries(Object.entries(PICKS).map(([n, values]) => [n, { type: 'string', enum: [...values] }])),
    ...field(TEXTS, { type: 'string', maxLength: 200 }),
  },
};
const BODY = {
  type: 'object', additionalProperties: false,
  properties: {
    home: HOME, description: { type: 'string', maxLength: 5000 },
    photos: { type: 'array', maxItems: MOST_PHOTOS, items: { type: 'string', pattern: PHOTO_NAME.source } },
  },
};
const ID = { type: 'object', properties: { id: { type: 'string', pattern: '^\\d{1,18}$' } } };

export function postingRoutes(app: FastifyInstance, db: pg.Pool, { who, map, photoDir, address, read }: PostingOptions) {
  const take = createPipeline(db, map);
  const users = new WeakMap<FastifyRequest, Account>();
  const guard = async (request: FastifyRequest, reply: FastifyReply) => {
    const user = who(request);
    if (!user) return reply.code(403).send({ error: 'posting_off' });
    users.set(request, user);
  };

  /** Writes the home from the post, or writes it again. Gives how it stands. */
  async function file(user: Account, post: Stored, update: boolean) {
    const { home, description } = post.form;
    const photos = (await photosOf(db, post.id)).map(name => ({ image: `${address}/photos/${name}` }));
    const done = await take({
      source: SOURCE, sourceId: post.id, url: null, group: null, poster: user.name, posterUrl: null,
      text: description, postedAt: post.createdAt, photos, kind: home.type, units: [home], extractor: 'form',
      own: true, hold: HOLD_NEW_POSTS,
    }, { update });
    return done.published ? 'published' : done.blocked ? 'hidden' : 'review';
  }

  app.get('/posting', async request => ({ user: who(request), reader: !!read }));

  app.register(async pictures => {
    pictures.addContentTypeParser(Object.values(TYPES), { parseAs: 'buffer', bodyLimit: PHOTO_BYTES }, (_, body, done) => done(null, body));
    pictures.post('/photos', { preHandler: guard }, async (request, reply) => {
      if (!Buffer.isBuffer(request.body)) return reply.code(415).send({ error: 'not_a_picture' });
      const made = await addPhoto(db, photoDir, users.get(request)!.id, request.body);
      if ('error' in made) return reply.code(made.error === 'too_many' ? 429 : 415).send(made);
      return { name: made.name, url: `${address}/photos/${made.name}` };
    });
  });

  app.get('/photos/:name', async (request, reply) => {
    const { name } = request.params as { name: string };
    const bytes = PHOTO_NAME.test(name) ? await readFile(join(photoDir, name)).catch(() => null) : null;
    if (!bytes) return reply.code(404).send({ error: 'not_found' });
    return reply.header('x-content-type-options', 'nosniff').header('cache-control', 'public, max-age=86400')
      .type(TYPES[name.split('.')[1]]).send(bytes);
  });

  app.post('/posts/read', {
    preHandler: guard,
    schema: { body: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string', maxLength: 5000 } } } },
  }, async (request, reply) => read ? read((request.body as { text: string }).text) : reply.code(404).send({ error: 'no_reader' }));

  app.post('/posts', { preHandler: guard, schema: { body: { ...BODY, required: ['home'] } } }, async (request, reply) => {
    const user = users.get(request)!;
    const { home, description = '', photos = [] } = request.body as Partial<Form> & { photos?: string[] };
    if (!home!.address?.toString().trim()) return reply.code(400).send({ error: 'no_address' });
    if (!await ownPhotos(db, user.id, photos, null)) return reply.code(400).send({ error: 'unknown_photo' });
    const post = await addPost(db, user, { home: home!, description: description.trim() });
    try {
      await setPhotos(db, photoDir, post.id, photos);
      return reply.code(201).send({ id: post.id, status: await file(user, post, false) });
    } catch (error) {
      await deletePost(db, photoDir, post.id);
      throw error;
    }
  });

  app.patch('/posts/:id', { preHandler: guard, schema: { params: ID, body: BODY } }, async (request, reply) => {
    const user = users.get(request)!, { id } = request.params as { id: string };
    const was = await postOf(db, id, user.id);
    if (!was) return reply.code(404).send({ error: 'not_found' });
    const { home = was.form.home, description = was.form.description, photos } = request.body as Partial<Form> & { photos?: string[] };
    if (!home.address?.toString().trim()) return reply.code(400).send({ error: 'no_address' });
    if (photos && !await ownPhotos(db, user.id, photos, id)) return reply.code(400).send({ error: 'unknown_photo' });
    const post = { ...was, form: { home, description: description.trim() } };
    if (photos) await setPhotos(db, photoDir, id, photos);
    await changePost(db, id, post.form);
    return { id, status: await file(user, post, true) };
  });

  app.delete('/posts/:id', { preHandler: guard, schema: { params: ID } }, async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!await postOf(db, id, users.get(request)!.id)) return reply.code(404).send({ error: 'not_found' });
    await withdraw(db, SOURCE, id);
    await deletePost(db, photoDir, id);
    return reply.code(204).send();
  });
}
