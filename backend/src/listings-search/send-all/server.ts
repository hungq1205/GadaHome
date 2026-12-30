// Public requests. Cards and search never include phone numbers, post text or poster links: those come only with one listing's details.
import Fastify from 'fastify';
import type pg from 'pg';
import { createLimiter, type Limit } from '../../shared/limit.ts';
import { LIVE_LINKS } from '../../photos/index.ts';

const CARD = `l.id::text, l.kind, l.address, l.district, l.price_from, l.price_to, l.negotiable, l.area_m2, l.bedrooms, l.bathrooms, l.floors, l.on_floor,
  l.furnishing, l.private_bathroom, l.washer, l.elevator, l.balcony_or_yard, l.car_access, l.motorbike_parking, l.landlord_free, l.pets,
  l.layout, l.building, l.details, l.place_match, l.posted_at, ST_Y(l.geom) AS lat, ST_X(l.geom) AS lon,
  ${LIVE_LINKS} AS photos`;
const SHOWN = `l.status = 'published'`;
const MOST = 5000;                                            // above this the design moves filtering to the server

const ids = { type: 'string', pattern: '^\\d{1,18}(,\\d{1,18}){0,499}$' };
const searchQuery = {
  type: 'object', additionalProperties: false,
  properties: {
    kinds: { type: 'string', pattern: '^(house|room|shared_bed)(,(house|room|shared_bed)){0,2}$' },
    priceMin: { type: 'integer', minimum: 0, maximum: 2000000000 }, priceMax: { type: 'integer', minimum: 0, maximum: 2000000000 },
    bedrooms: { type: 'integer', minimum: 0, maximum: 50 },
    bbox: { type: 'string', pattern: '^-?\\d+(\\.\\d+)?(,-?\\d+(\\.\\d+)?){3}$' },   // west,south,east,north
  },
} as const;

// Per visitor. Details carry the phone number, so they are held much tighter than the rest.
export const LIMITS = { details: { minute: 40, day: 300 } as Limit, rest: { minute: 120, day: 5000 } as Limit };

// trustProxy: set only behind a proxy of your own, or visitors can fake their address and dodge the limit
export function createServer(db: pg.Pool, { origins = [] as string[], logger = false, limits = LIMITS, trustProxy = false } = {}) {
  const app = Fastify({ logger, trustProxy }), check = createLimiter();
  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    if (origin && origins.includes(origin)) reply.header('access-control-allow-origin', origin).header('vary', 'origin');
    // the browser asks before it sends a report from the site's own address
    if (request.method === 'OPTIONS') return reply.header('access-control-allow-methods', 'GET, POST').header('access-control-allow-headers', 'content-type').code(204).send();
    const details = request.method === 'GET' && request.url.startsWith('/listings/');
    const wait = check(`${details ? 'details' : 'rest'} ${request.ip}`, details ? limits.details : limits.rest);
    if (wait) return reply.code(429).header('retry-after', wait).send({ error: 'too_many_requests' });
  });

  app.get('/health', async () => { await db.query('SELECT 1'); return { ok: true }; });

  app.get('/search', { schema: { querystring: searchQuery } }, async request => {
    const q = request.query as { kinds?: string; priceMin?: number; priceMax?: number; bedrooms?: number; bbox?: string };
    const where = [SHOWN], values: unknown[] = [];
    const add = (sql: (mark: string) => string, value: unknown) => { values.push(value); where.push(sql('$' + values.length)); };
    if (q.kinds) add(m => `l.kind = ANY(${m})`, q.kinds.split(','));
    if (q.priceMin !== undefined) add(m => `coalesce(l.price_to, l.price_from) >= ${m}`, q.priceMin);
    if (q.priceMax !== undefined) add(m => `l.price_from <= ${m}`, q.priceMax);
    if (q.bedrooms !== undefined) add(m => `l.bedrooms = ${m}`, q.bedrooms);
    if (q.bbox) {
      const [w, s, e, n] = q.bbox.split(',').map(Number);
      values.push(w, s, e, n);
      where.push(`l.geom && ST_MakeEnvelope($${values.length - 3}, $${values.length - 2}, $${values.length - 1}, $${values.length}, 4326)`);
    }
    const { rows } = await db.query(
      `SELECT l.id::text, l.kind, l.price_from, ST_Y(l.geom) AS lat, ST_X(l.geom) AS lon FROM listings l
       WHERE ${where.join(' AND ')} ORDER BY l.posted_at DESC NULLS LAST, l.id LIMIT ${MOST}`, values);
    return { listings: rows };
  });

  app.get('/cards', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { ids } } } }, async request => {
    const wanted = (request.query as { ids?: string }).ids?.split(',');
    const { rows } = await db.query(
      `SELECT ${CARD} FROM listings l WHERE ${SHOWN} ${wanted ? 'AND l.id = ANY($1::bigint[])' : ''}
       ORDER BY l.posted_at DESC NULLS LAST, l.id LIMIT ${MOST}`, wanted ? [wanted] : []);
    return { cards: rows };
  });

  app.get('/listings/:id', { schema: { params: { type: 'object', properties: { id: { type: 'string', pattern: '^\\d{1,18}$' } } } } }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const listing = (await db.query(`SELECT ${CARD}, l.phones FROM listings l WHERE ${SHOWN} AND l.id = $1`, [id])).rows[0];
    if (!listing) return reply.code(404).send({ error: 'not_found' });
    const post = (await db.query(
      `SELECT r.body, r.url, r.poster_url FROM listing_sources s JOIN raw_posts r ON r.id = s.raw_post_id
       WHERE s.listing_id = $1 ORDER BY r.posted_at DESC NULLS LAST, r.id DESC LIMIT 1`, [id])).rows[0];
    const { phones, ...card } = listing;
    return { ...card, text: post?.body ?? null, contact: { phones, posterUrl: post?.poster_url ?? null, postUrl: post?.url ?? null } };
  });

  return app;
}
