// Listing store: the only code that writes listings.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { Spot } from '../../locator/index.ts';

export const RENTAL_KINDS = new Set(['house', 'room', 'shared_bed']);
const COLUMNS = ['address', 'district', 'price_from', 'price_to', 'negotiable', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor', 'furnishing',
  'private_bathroom', 'washer', 'elevator', 'balcony_or_yard', 'car_access', 'motorbike_parking', 'landlord_free', 'pets', 'layout', 'building'] as const;
const NUMBERS = new Set(['price_from', 'price_to', 'area_m2', 'bedrooms', 'bathrooms', 'floors', 'on_floor']);
const PHONE_LIKE = /(?:\+?84|0)(?:[ .-]?\d){8,10}/g;

export type Unit = Record<string, unknown>;

/** Splits one read home into columns, contact and the rest. A hidden price ("5x") stays in details as written. */
export function toRecord(unit: Unit) {
  const columns: Unit = {}, details: Unit = {};
  for (const [key, value] of Object.entries(unit)) {
    if (key === 'type' || key === 'phones' || value === null || value === undefined) continue;
    const known = (COLUMNS as readonly string[]).includes(key);
    if (known && NUMBERS.has(key) && !(typeof value === 'number' && value > 0)) details[key + '_text'] = value;
    else if (known) columns[key] = value;
    else details[key] = value;
  }
  if (typeof columns.address === 'string') columns.address = columns.address.replace(PHONE_LIKE, '').trim() || undefined;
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
}

/** The same words posted again: the listing is still on offer, so it takes the newer date. */
export const seenAgain = (db: pg.ClientBase, listingId: string, postedAt: string | null) =>
  db.query('UPDATE listings SET posted_at = greatest(posted_at, $2::timestamptz), updated_at = now() WHERE id = $1', [listingId, postedAt]);
