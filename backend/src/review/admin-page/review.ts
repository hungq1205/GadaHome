// The owner's page: approve, correct or reject held listings, and answer reports. Off unless a long enough token is set.
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type pg from 'pg';
import { changeListing, newestPost, type Change } from '../../listing-store/index.ts';
import type { Spot } from '../../locator/index.ts';
import { publishStatus } from '../../publish-rule/index.ts';
import { isBlocked, openReports, settle, unblock } from '../../reports/index.ts';
import { createLimiter } from '../../shared/limit.ts';

export const TOKEN_LENGTH = 16;
const WRONG_TOKENS = { minute: 10, day: 100 };
const file = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8');
const digest = (s: string) => createHash('sha256').update(s).digest();
const HANOI = { south: 20.5, north: 21.4, west: 105.2, east: 106.1 };

const LISTING = `l.id::text, l.kind, l.status, l.address, l.district, l.price_from, l.price_to, l.area_m2, l.phones, l.posted_at,
  l.place_match, ST_Y(l.geom) AS lat, ST_X(l.geom) AS lon, p.body AS text, p.url AS post_url, p.poster_url`;
const FROM = `listings l LEFT JOIN LATERAL (${newestPost('l.id')}) p ON true`;

export interface Edit { address?: string; district?: string; price_from?: number | null; price_to?: number | null; area_m2?: number | null; point?: string }

export async function queue(db: pg.Pool) {
  const reports = await openReports(db);
  const rows = async (where: string, values: unknown[] = [], order = 'l.posted_at DESC NULLS LAST, l.id') =>
    (await db.query(`SELECT ${LISTING} FROM ${FROM} WHERE ${where} ORDER BY ${order} LIMIT 100`, values)).rows;
  const first = [...new Set(reports.map(r => r.listing_id))].slice(0, 100);       // in the order of the reports: removals first
  const reported = first.length ? (await rows('l.id = ANY($1::bigint[])', [first])).sort((a, b) => first.indexOf(a.id) - first.indexOf(b.id)) : [];
  const hidden = await rows("l.status = 'hidden'", [], 'l.updated_at DESC');
  for (const l of hidden) l.blocked = await isBlocked(db, l.phones);
  return {
    reported: reported.map(l => ({ ...l, reports: reports.filter(r => r.listing_id === l.id) })),
    held: await rows("l.status = 'review'"),
    hidden,
    waiting: (await db.query("SELECT count(*)::int AS n FROM listings WHERE status = 'review'")).rows[0].n,
  };
}

/** Saves corrections. A new address is located again, and a typed point wins over it. With neither, the old pin goes and the listing is held. */
export async function correct(db: pg.Pool, id: string, edit: Edit, locate?: (address: string | null, district: string | null) => Spot) {
  const now = (await db.query('SELECT address, district, status FROM listings WHERE id = $1', [id])).rows[0];
  if (!now) return 'not_found';
  const change: Change = {};
  for (const key of ['address', 'district'] as const) {
    const value = edit[key] === undefined ? undefined : edit[key]!.trim() || null;
    if (value !== undefined && value !== now[key]) change[key] = value;
  }
  for (const key of ['price_from', 'price_to', 'area_m2'] as const) if (edit[key] !== undefined) change[key] = edit[key];
  if (change.address !== undefined || change.district !== undefined) {
    const spot = locate?.(change.address !== undefined ? change.address : now.address, change.district !== undefined ? change.district : now.district);
    Object.assign(change, spot && spot.lat !== null && spot.lon !== null
      ? { lat: spot.lat, lon: spot.lon, place_match: spot.match }
      : { lat: null, lon: null, place_match: 'none' });
  }
  if (edit.point?.trim()) {
    const [lat, lon] = edit.point.split(',').map(Number);
    if (!(lat > HANOI.south && lat < HANOI.north && lon > HANOI.west && lon < HANOI.east)) return 'bad_point';
    Object.assign(change, { lat, lon, place_match: 'building' });
  }
  // expired is held too, or a repost would put it back on the map with no pin
  if (change.lat === null && (now.status === 'published' || now.status === 'expired')) change.status = 'review';
  if (Object.keys(change).length) await changeListing(db, id, change);
  return 'saved';
}

/** Puts a listing on the map, if the Publish rule allows it now. */
export async function approve(db: pg.Pool, id: string) {
  const l = (await db.query(`SELECT l.phones, l.geom IS NOT NULL AS pinned, p.url, p.poster_url FROM ${FROM} WHERE l.id = $1`, [id])).rows[0];
  if (!l) return 'not_found';
  if (publishStatus({ pinned: l.pinned, phones: l.phones, posterUrl: l.poster_url, postUrl: l.url }) !== 'published')
    return l.pinned ? 'needs_contact' : 'needs_point';
  await unblock(db, l.phones);
  await changeListing(db, id, { status: 'published' });
  return 'published';
}

export function reviewRoutes(app: FastifyInstance, db: pg.Pool,
  { token, locate }: { token?: string; locate?: (address: string | null, district: string | null) => Spot }) {
  if (!token || token.length < TOKEN_LENGTH) return false;
  const wanted = digest(token), wrong = createLimiter();
  const guard = async (request: FastifyRequest, reply: FastifyReply) => {
    const refuse = (wait: number) => reply.code(429).header('retry-after', wait).send({ error: 'too_many_requests' });
    const blocked = wrong.waiting(request.ip, WRONG_TOKENS);
    if (blocked) return refuse(blocked);                    // before comparing, or guessing would go on
    if (timingSafeEqual(digest(request.headers.authorization?.replace(/^Bearer /, '') ?? ''), wanted)) return;
    const wait = wrong(request.ip, WRONG_TOKENS);
    return wait ? refuse(wait) : reply.code(401).send({ error: 'wrong_token' });
  };
  // the page holds no data; post text is untrusted, so it may run only its own script
  const page = (type: string, body: string) => async (_: FastifyRequest, reply: FastifyReply) => reply
    .header('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'")
    .header('referrer-policy', 'no-referrer').type(type).send(body);
  app.get('/review', page('text/html; charset=utf-8', file('page.html')));
  app.get('/review/page.js', page('text/javascript; charset=utf-8', file('page.js')));
  app.get('/review/page.css', page('text/css; charset=utf-8', file('page.css')));

  const params = { type: 'object', properties: { id: { type: 'string', pattern: '^\\d{1,18}$' } } };
  const money = { type: ['integer', 'null'], minimum: 1, maximum: 2000000000 };
  app.get('/review/queue', { preHandler: guard }, async (_, reply) => { reply.header('cache-control', 'no-store'); return queue(db); });
  app.post('/review/listings/:id', {
    preHandler: guard,
    schema: {
      params,
      body: {
        type: 'object', required: ['action'], additionalProperties: false,
        properties: {
          action: { type: 'string', enum: ['save', 'approve', 'reject', 'keep', 'hide', 'block'] },
          edit: {
            type: 'object', additionalProperties: false,
            properties: {
              address: { type: 'string', maxLength: 200 }, district: { type: 'string', maxLength: 60 }, price_from: money, price_to: money,
              area_m2: { type: ['number', 'null'], exclusiveMinimum: 0, maximum: 100000 }, point: { type: 'string', maxLength: 60 },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { action, edit } = request.body as { action: 'save' | 'approve' | 'reject' | 'keep' | 'hide' | 'block'; edit?: Edit };
    let result: string;
    if (action === 'keep' || action === 'hide' || action === 'block') {
      const done = await settle(db, id, action);
      if (!done) result = 'not_found';
      else return { result: 'settled', hidden: done.hidden };
    } else if (action === 'reject') {
      result = (await changeListing(db, id, { status: 'hidden' })) ? 'rejected' : 'not_found';
    } else {
      result = edit ? await correct(db, id, edit, locate) : 'saved';
      if (result === 'saved' && action === 'approve') result = await approve(db, id);
    }
    const code = result === 'not_found' ? 404 : result === 'bad_point' ? 400 : result.startsWith('needs_') ? 409 : 200;
    return reply.code(code).send({ result });
  });
  return true;
}
