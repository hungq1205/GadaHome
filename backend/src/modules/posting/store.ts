// The only writing of posts and their photos' rows, and of the photo files.
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type pg from 'pg';

export const MOST_PHOTOS = 8;                          // what a card shows
export const PHOTO_BYTES = 8 * 1024 * 1024;
const MOST_LOOSE = 24;                                 // uploaded and not yet sent, for one user
export const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const PHOTO_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** The kind of picture the bytes are, whatever the sender calls them. */
const kindOf = (b: Buffer) =>
  b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpg'
    : b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
    : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;

const remove = (dir: string, names: { name: string }[]) => Promise.all(names.map(p => unlink(join(dir, p.name)).catch(() => {})));

/** The new photo's name, or why not. Pictures never sent with a post are dropped after a day. */
export async function addPhoto(db: pg.Pool, dir: string, user: string, bytes: Buffer): Promise<{ name: string } | { error: 'not_a_picture' | 'too_many' }> {
  const kind = kindOf(bytes);
  if (!kind) return { error: 'not_a_picture' };
  await remove(dir, (await db.query("DELETE FROM photos WHERE post_id IS NULL AND created_at < now() - interval '1 day' RETURNING name")).rows);
  if ((await db.query('SELECT count(*)::int AS n FROM photos WHERE user_id = $1 AND post_id IS NULL', [user])).rows[0].n >= MOST_LOOSE) return { error: 'too_many' };
  const name = `${randomUUID()}.${kind}`;
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), bytes, { flag: 'wx' });
  await db.query('INSERT INTO photos (name, user_id) VALUES ($1, $2)', [name, user]);
  return { name };
}

/** True when every name is a picture of this user's that is free, or already on this post. */
export async function ownPhotos(db: pg.Pool, user: string, names: string[], post: string | null) {
  const found = await db.query('SELECT 1 FROM photos WHERE name = ANY($1) AND user_id = $2 AND (post_id IS NULL OR post_id = $3)', [names, user, post]);
  return found.rowCount === new Set(names).size && names.length === new Set(names).size;
}

export const photosOf = async (db: pg.Pool, post: string): Promise<string[]> =>
  (await db.query('SELECT name FROM photos WHERE post_id = $1 ORDER BY position', [post])).rows.map(r => r.name);

/** The post's photos are these, in this order. Ones left out are deleted. */
export async function setPhotos(db: pg.Pool, dir: string, post: string, names: string[]) {
  await remove(dir, (await db.query('DELETE FROM photos WHERE post_id = $1 AND NOT (name = ANY($2)) RETURNING name', [post, names])).rows);
  for (const [i, name] of names.entries()) await db.query('UPDATE photos SET post_id = $2, position = $3 WHERE name = $1', [name, post, i]);
}

export interface Form { home: Record<string, unknown> & { type: string; phones: string[] }; description: string }
export interface Stored { id: string; form: Form; createdAt: string }

export const addPost = async (db: pg.Pool, user: { id: string; name: string }, form: Form): Promise<Stored> => {
  const row = (await db.query('INSERT INTO posts (user_id, user_name, form) VALUES ($1, $2, $3) RETURNING id::text, created_at',
    [user.id, user.name, JSON.stringify(form)])).rows[0];
  return { id: row.id, form, createdAt: row.created_at.toISOString() };
};

/** Only the writer's own post; anyone else's is not there. */
export async function postOf(db: pg.Pool, id: string, user: string): Promise<Stored | null> {
  const row = (await db.query('SELECT id::text, form, created_at FROM posts WHERE id = $1 AND user_id = $2', [id, user])).rows[0];
  return row ? { id: row.id, form: row.form, createdAt: row.created_at.toISOString() } : null;
}

export const changePost = (db: pg.Pool, id: string, form: Form) =>
  db.query('UPDATE posts SET form = $2, updated_at = now() WHERE id = $1', [id, JSON.stringify(form)]);

export async function deletePost(db: pg.Pool, dir: string, id: string) {
  await setPhotos(db, dir, id, []);
  await db.query('DELETE FROM posts WHERE id = $1', [id]);
}
