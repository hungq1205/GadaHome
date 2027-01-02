// Places store: the only code that writes places.
import { createHash, randomUUID } from 'node:crypto';
import type pg from 'pg';
import { plainName, type Place, type PlaceKind } from '../../shared/feed.ts';

/** What a person may set by hand. It is remembered, so a reload does not undo it. */
export interface PlaceChange { kind?: PlaceKind; name?: string; address?: string | null; district?: string | null; lat?: number; lon?: number; shown?: boolean }
const BY_HAND = ['kind', 'name', 'address', 'district', 'shown'] as const;
const MOST = 100000;

/** 13 hex digits, so a browser keeps it exact. */
export const placeId = (source: string, sourceId: string) => String(parseInt(createHash('sha256').update(`${source}\n${sourceId}`).digest('hex').slice(0, 13), 16));

async function apply(db: pg.Pool | pg.ClientBase, id: string, change: PlaceChange) {
  const sets = ['updated_at = now()'], values: unknown[] = [id];
  for (const key of BY_HAND) if (change[key] !== undefined) sets.push(`${key} = $${values.push(change[key])}`);
  if (change.lat !== undefined && change.lon !== undefined)
    sets.push(`geom = ST_SetSRID(ST_MakePoint($${values.push(change.lon)}::float8, $${values.push(change.lat)}::float8), 4326)`);
  return (await db.query(`UPDATE places SET ${sets.join(', ')} WHERE id = $1`, values)).rowCount === 1;
}

/** Adds the place, or updates the one with the same source and source id. */
export async function savePlace(db: pg.Pool | pg.ClientBase, p: Place): Promise<'added' | 'updated'> {
  const id = placeId(p.source, p.source_id);
  const row = (await db.query(
    `INSERT INTO places (id, source, source_id, kind, name, address, district, geom, facts, shown)
     VALUES ($1,$2,$3,$4,$5,$6,$7, ST_SetSRID(ST_MakePoint($8::float8, $9::float8), 4326), $10, $11)
     ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, name = excluded.name, address = excluded.address, district = excluded.district,
       geom = excluded.geom, facts = excluded.facts, shown = excluded.shown, updated_at = now()
     RETURNING (xmax = 0) AS added, by_hand`,
    [id, p.source, p.source_id, p.kind, p.name, p.address, p.district, p.lon, p.lat, p.facts, p.shown])).rows[0];
  if (row.by_hand) await apply(db, id, row.by_hand);
  return row.added ? 'added' : 'updated';
}

/** False when there is no such place. */
export async function changePlace(db: pg.Pool | pg.ClientBase, id: string, change: PlaceChange) {
  const clean = { ...change };
  if (clean.name !== undefined) {
    const name = plainName(clean.name);
    if (!name) throw new Error('A place needs a name');
    clean.name = name;
  }
  for (const key of ['address', 'district'] as const) if (clean[key]) clean[key] = plainName(clean[key]);
  if (!(await apply(db, id, clean))) return false;
  await db.query(`UPDATE places SET by_hand = coalesce(by_hand, '{}') || $2::jsonb WHERE id = $1`, [id, JSON.stringify(clean)]);
  return true;
}

/** A place no map has. Gives its number. */
export async function addPlace(db: pg.Pool | pg.ClientBase, place: Pick<Place, 'kind' | 'name' | 'lat' | 'lon'> & Partial<Pick<Place, 'address' | 'district' | 'facts'>>) {
  const name = plainName(place.name);
  if (!name) throw new Error('A place needs a name');
  const sourceId = randomUUID();
  await savePlace(db, {
    address: null, district: null, facts: {}, ...place, name, source: 'owner', source_id: sourceId, shown: true,
  });
  return placeId('owner', sourceId);
}

/** The places visitors see, in the shape of the places data file. */
export async function shownPlaces(db: pg.Pool) {
  const { rows } = await db.query(
    `SELECT source, source_id, kind, name, address, district, ST_Y(geom) AS lat, ST_X(geom) AS lon, facts
     FROM places WHERE shown ORDER BY id LIMIT ${MOST}`);
  return rows;
}
