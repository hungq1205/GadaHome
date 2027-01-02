// Listing store: the only code that writes listings.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { Spot } from '../locator/index.ts';
import { noPhones } from '../../shared/phones.ts';

export const RENTAL_KINDS = new Set(['house', 'room', 'shared_bed']);
const COLUMNS = ['address', 'district', 'price_from', 'price_to', 'negotiable', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor', 'furnishing',
  'private_bathroom', 'washer', 'elevator', 'balcony_or_yard', 'car_access', 'motorbike_parking', 'landlord_free', 'pets', 'layout', 'building',
  'private_kitchen', 'parking_fee', 'contract_months', 'lease_takeover', 'short_stay'] as const;
const NUMBERS = new Set(['price_from', 'price_to', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor', 'parking_fee', 'contract_months']);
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
    // a parking fee of 0 says parking is free
    if (known && NUMBERS.has(key) && !(typeof value === 'number' && (value > 0 || (value === 0 && key === 'parking_fee')))) details[key + '_text'] = value;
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

/** Adds the home, or when it is already there takes the new values. Changes by hand stay, and so does hidden or expired. */
export async function saveListing(db: pg.ClientBase, id: string, unit: Unit, spot: Spot, status: string, postedAt: string | null): Promise<'added' | 'updated'> {
  if (!(await db.query('SELECT 1 FROM listings WHERE id = $1', [id])).rowCount) { await addListing(db, id, unit, spot, status, postedAt); return 'added'; }
  const { columns, details, phones } = toRecord(unit);
  const names = ['kind', ...COLUMNS, 'phones', 'details', 'place_match'];
  const values: unknown[] = [id, unit.type, ...COLUMNS.map(c => columns[c] ?? null), phones, details, spot.match];
  const sets = names.map((name, i) => `${name} = $${i + 2}`);
  sets.push(`geom = ST_SetSRID(ST_MakePoint($${values.push(spot.lon)}::float8, $${values.push(spot.lat)}::float8), 4326)`);
  sets.push(`posted_at = greatest(posted_at, $${values.push(postedAt)}::timestamptz)`);
  const now = '$' + values.push(status);
  sets.push(`status = CASE WHEN ${now} = 'hidden' THEN 'hidden' WHEN status IN ('hidden', 'expired') THEN status ELSE ${now} END`, 'updated_at = now()');
  await db.query(`UPDATE listings SET ${sets.join(', ')} WHERE id = $1`, values);
  const byHand = (await db.query('SELECT change FROM overrides WHERE listing_id = $1', [id])).rows[0]?.change;
  if (byHand) await apply(db, id, byHand);
  return 'updated';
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

/** The writer changed their post: corrections made by hand on the old one no longer apply. A takedown stays. */
export const forgetCorrections = (db: pg.ClientBase, id: string) =>
  db.query(`DELETE FROM overrides WHERE listing_id = $1 AND change->>'status' IS DISTINCT FROM 'hidden'`, [id]);

/** Deletes a home for good, with what was set by hand on it. */
export async function removeListing(db: pg.ClientBase, id: string) {
  await db.query('DELETE FROM overrides WHERE listing_id = $1', [id]);
  await db.query('DELETE FROM listings WHERE id = $1', [id]);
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
