// Listing store: the only code that writes listings.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { Spot } from '../locator/index.ts';

export const RENTAL_KINDS = new Set(['house', 'room', 'shared_bed']);
const COLUMNS = ['address', 'district', 'price_from', 'price_to', 'negotiable', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor', 'furnishing',
  'private_bathroom', 'washer', 'elevator', 'balcony_or_yard', 'car_access', 'motorbike_parking', 'landlord_free', 'pets', 'layout', 'building'] as const;
const NUMBERS = new Set(['price_from', 'price_to', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor']);
// digits may be split by spaces, punctuation or emoji, but not by letters or a sum's = and +
const PHONE_LIKE = /(?<!\d)(?:\(?\+?84\)?|\(?0)(?:[\s\p{P}\p{So}|~\u2212\uFE0F]*\d){8,10}(?!\d)/gu;
/** The same value with anything shaped like a phone number taken out, however deep it sits. */
const noPhones = (value: unknown): unknown =>
  typeof value === 'string' ? value.replace(PHONE_LIKE, '').trim()
    : Array.isArray(value) ? value.map(noPhones)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, noPhones(v)]))
    : value;

export type Unit = Record<string, unknown>;

/** SQL for the newest post a listing came from (`id` is a column or a $ mark). */
export const newestPost = (id: string) => `SELECT r.body, r.url, r.poster_url FROM listing_sources s JOIN raw_posts r ON r.id = s.raw_post_id
  WHERE s.listing_id = ${id} ORDER BY r.posted_at DESC NULLS LAST, r.id DESC LIMIT 1`;

/** Splits one read home into columns, contact and the rest. A hidden price ("5x") stays in details as written. */
export function toRecord(unit: Unit) {
  const columns: Unit = {}, details: Unit = {};
  for (const [key, raw] of Object.entries(unit)) {
    const value = noPhones(raw);
    if (key === 'type' || key === 'phones' || value === null || value === undefined || value === '') continue;
    const known = (COLUMNS as readonly string[]).includes(key);
    if (known && NUMBERS.has(key) && !(typeof value === 'number' && value > 0)) details[key + '_text'] = value;
    else if (known) columns[key] = value;
    else details[key] = value;
  }
  const phones = Array.isArray(unit.phones) ? unit.phones.map(String) : [];
  return { columns, details, phones };
}

/** A listing's number comes from where it came from (13 hex digits, so it is still exact in a browser). */
export const listingId = (source: string, sourcePostId: string, unit: number) =>
  String(parseInt(createHash('sha256').update(`${source}\n${sourcePostId}\n${unit}`).digest('hex').slice(0, 13), 16));

export async function addListing(db: pg.ClientBase, id: string, unit: Unit, spot: Spot, status: string, postedAt: string | null) {
  const { columns, details, phones } = toRecord(unit);
  const names = ['id', 'kind', ...COLUMNS, 'phones', 'details', 'place_match', 'status', 'posted_at'];
  const values = [id, unit.type, ...COLUMNS.map(c => columns[c] ?? null), phones, details, spot.match, status, postedAt];
  const marks = values.map((_, i) => '$' + (i + 1));
  const n = values.length;
  await db.query(
    `INSERT INTO listings (${names.join(', ')}, geom)
     VALUES (${marks.join(', ')}, ST_SetSRID(ST_MakePoint($${n + 1}::float8, $${n + 2}::float8), 4326))`,
    [...values, spot.lon, spot.lat]);
  const byHand = (await db.query('SELECT change FROM overrides WHERE listing_id = $1', [id])).rows[0]?.change;
  if (byHand) await apply(db, id, byHand);
}

/**
 * The post of a listing was updated: what is read now replaces what was read before. What a person set by hand stays.
 * Gives what is needed to decide if it still shows.
 */
export async function rereadListing(db: pg.ClientBase, id: string, unit: Unit, spot: Spot, postedAt: string | null) {
  const { columns, details, phones } = toRecord(unit);
  const now = `SELECT status, phones, geom IS NOT NULL AS pinned, coalesce(price_from, price_to) IS NOT NULL AS priced FROM listings WHERE id = $1`;
  const before = (await db.query(now, [id])).rows[0];
  const names = ['kind', ...COLUMNS, 'phones', 'details', 'place_match'];
  const values = [id, unit.type, ...COLUMNS.map(c => columns[c] ?? null), phones, details, spot.match];
  await db.query(
    `UPDATE listings SET ${names.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now(),
       posted_at = greatest(posted_at, $${values.length + 1}::timestamptz),
       geom = ST_SetSRID(ST_MakePoint($${values.length + 2}::float8, $${values.length + 3}::float8), 4326) WHERE id = $1`,
    [...values, postedAt, spot.lon, spot.lat]);
  const byHand = (await db.query('SELECT change FROM overrides WHERE listing_id = $1', [id])).rows[0]?.change;
  if (byHand) await apply(db, id, { ...byHand, status: undefined });
  return { before, after: (await db.query(now, [id])).rows[0] } as Record<'before' | 'after', { status: string; phones: string[]; pinned: boolean; priced: boolean }>;
}

/** A status that follows from an update. An earlier decision about the old words no longer counts. */
export async function restatus(db: pg.ClientBase, id: string, status: string) {
  await db.query('UPDATE listings SET status = $2, updated_at = now() WHERE id = $1 AND status <> $2', [id, status]);
  await db.query("UPDATE overrides SET change = change - 'status' WHERE listing_id = $1", [id]);
}

/** The same words posted again: the listing is still on offer, so it takes the newer date, and comes back if it had expired. */
export const seenAgain = (db: pg.ClientBase, listingId: string, postedAt: string | null) =>
  db.query(`UPDATE listings SET posted_at = greatest(posted_at, $2::timestamptz), updated_at = now(),
              status = CASE WHEN status = 'expired' THEN 'published' ELSE status END
            WHERE id = $1`, [listingId, postedAt]);

/** Takes shown listings off the map when their newest post is older than this. Gives how many. */
export const expireOlderThan = async (db: pg.Pool | pg.ClientBase, days: number) =>
  (await db.query(
    `UPDATE listings SET status = 'expired', updated_at = now()
     WHERE status = 'published' AND coalesce(posted_at, created_at) < now() - make_interval(days => $1)`, [days])).rowCount ?? 0;

/** What a person may set by hand. Kept apart from what was read, so a rebuild does not undo it. */
export interface Change {
  status?: 'published' | 'review' | 'hidden';
  address?: string | null; district?: string | null; price_from?: number | null; price_to?: number | null; area_m2?: number | null;
  lat?: number | null; lon?: number | null; place_match?: string;
}
const BY_HAND = ['status', 'address', 'district', 'price_from', 'price_to', 'area_m2', 'place_match'] as const;

async function apply(db: pg.Pool | pg.ClientBase, id: string, change: Change) {
  const sets = ['updated_at = now()'], values: unknown[] = [id];
  for (const key of BY_HAND) if (change[key] !== undefined) sets.push(`${key} = $${values.push(change[key])}`);
  if (change.lat !== undefined && change.lon !== undefined)
    sets.push(`geom = ST_SetSRID(ST_MakePoint($${values.push(change.lon)}::float8, $${values.push(change.lat)}::float8), 4326)`);
  return (await db.query(`UPDATE listings SET ${sets.join(', ')} WHERE id = $1`, values)).rowCount === 1;
}

/** False when there is no such listing. */
export async function changeListing(db: pg.Pool | pg.ClientBase, id: string, change: Change) {
  for (const key of ['address', 'district'] as const) if (change[key]) change = { ...change, [key]: (noPhones(change[key]) as string) || null };
  if (!(await apply(db, id, change))) return false;
  await db.query(
    `INSERT INTO overrides (listing_id, change) VALUES ($1, $2)
     ON CONFLICT (listing_id) DO UPDATE SET change = overrides.change || excluded.change, updated_at = now()`, [id, JSON.stringify(change)]);
  return true;
}
