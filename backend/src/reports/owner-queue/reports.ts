// Visitors report a listing; nothing changes until the owner decides. The only code that writes reports and blocked numbers.
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { changeListing } from '../../listing-store/index.ts';
import { createLimiter } from '../../shared/limit.ts';

export const REASONS = ['rented', 'wrong', 'scam', 'remove'] as const;
export const REPORT_LIMIT = { minute: 5, day: 20 };        // per visitor
const MOST_OPEN = 20;                                        // per listing and reason: nobody can flood the queue or crowd out a removal request

/** One spelling of a number: digits only, starting with 0. */
export const plainPhone = (phone: string) => phone.replace(/\D/g, '').replace(/^84(?=\d{9,10}$)/, '0');

export async function isBlocked(db: pg.Pool | pg.ClientBase, phones: string[]) {
  if (!phones.length) return false;
  return (await db.query('SELECT 1 FROM blocked_phones WHERE phone = ANY($1) LIMIT 1', [phones.map(plainPhone)])).rows.length > 0;
}

export const unblock = (db: pg.Pool, phones: string[]) =>
  db.query('DELETE FROM blocked_phones WHERE phone = ANY($1)', [phones.map(plainPhone)]);

export const openReports = async (db: pg.Pool) =>
  (await db.query(
    `SELECT listing_id::text, reason, note, created_at FROM reports WHERE open ORDER BY (reason = 'remove') DESC, created_at LIMIT 500`)).rows;

export const closeReports = (db: pg.Pool, listingId: string) =>
  db.query('UPDATE reports SET open = false WHERE listing_id = $1 AND open', [listingId]);

/**
 * The owner's answer to the reports on a listing. `keep` leaves it, `hide` takes it off the map, `block` also takes off
 * every listing with the same numbers and hides later posts that carry them.
 */
export async function settle(db: pg.Pool, listingId: string, action: 'keep' | 'hide' | 'block') {
  const listing = (await db.query('SELECT phones FROM listings WHERE id = $1', [listingId])).rows[0];
  if (!listing) return null;
  let hidden = 0;
  if (action !== 'keep') {
    let ids: string[] = [listingId];
    if (action === 'block' && listing.phones.length) {
      const blocked = [...new Set((listing.phones as string[]).map(plainPhone))];
      for (const phone of blocked) await db.query('INSERT INTO blocked_phones (phone) VALUES ($1) ON CONFLICT DO NOTHING', [phone]);
      const all = (await db.query("SELECT id::text, phones FROM listings WHERE status <> 'hidden' AND cardinality(phones) > 0")).rows;
      ids = [...new Set([listingId, ...all.filter(l => l.phones.some((p: string) => blocked.includes(plainPhone(p)))).map(l => l.id)])];
    }
    for (const id of ids) {
      await changeListing(db, id, { status: 'hidden' });
      await closeReports(db, id);
      hidden++;
    }
  } else await closeReports(db, listingId);
  return { hidden };
}

export function reportRoutes(app: FastifyInstance, db: pg.Pool, limit = REPORT_LIMIT) {
  const check = createLimiter();
  app.post('/listings/:id/report', {
    bodyLimit: 2000,
    schema: {
      params: { type: 'object', properties: { id: { type: 'string', pattern: '^\\d{1,18}$' } } },
      body: {
        type: 'object', required: ['reason'], additionalProperties: false,
        properties: { reason: { type: 'string', enum: [...REASONS] }, note: { type: 'string', maxLength: 300 } },
      },
    },
  }, async (request, reply) => {
    const wait = check(request.ip, limit);
    if (wait) return reply.code(429).header('retry-after', wait).send({ error: 'too_many_requests' });
    const { id } = request.params as { id: string };
    const { reason, note } = request.body as { reason: string; note?: string };
    if (!(await db.query("SELECT 1 FROM listings WHERE id = $1 AND status = 'published'", [id])).rows.length)
      return reply.code(404).send({ error: 'not_found' });
    await db.query(
      `INSERT INTO reports (listing_id, reason, note) SELECT $1, $2, $3
       WHERE (SELECT count(*) FROM reports WHERE listing_id = $1 AND reason = $2 AND open) < ${MOST_OPEN}`, [id, reason, note?.trim() || null]);
    return reply.code(202).send({ ok: true });
  });
}
