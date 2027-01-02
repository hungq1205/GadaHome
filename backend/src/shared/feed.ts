// The two data files, homes and nearby places: their shape, and the one check everything that reads them uses.
// The website, the database loaders and the export that writes them share it. See docs/data-files.md.
// It runs in the browser too, so it imports nothing but other plain code.
import { noPhones } from './phones.ts';

export const VERSION = 1;
export const HOMES_FORMAT = 'gada-homes', PLACES_FORMAT = 'gada-places';

export const HOME_KINDS = ['house', 'room', 'shared_bed'] as const;
export const PLACE_MATCHES = ['building', 'street', 'area', 'district', 'none'] as const;

// Every fact of a home, by what its value may be. null or left out = the post did not say.
export const MONEY = ['price_from', 'price_to', 'electricity', 'water', 'internet', 'service', 'parking_fee'] as const;   // dong, whole
export const COUNTS = ['bedrooms', 'bathrooms', 'floors', 'on_floor', 'max_people', 'contract_months', 'deposit_months', 'pay_months'] as const;
export const SIZES = ['area_m2'] as const;
export const YES_NO = ['negotiable', 'private_bathroom', 'private_kitchen', 'elevator', 'balcony_or_yard', 'motorbike_parking', 'landlord_free', 'pets',
  'lease_takeover', 'short_stay'] as const;
export const PICKS: Record<string, readonly string[]> = {
  furnishing: ['full', 'basic', 'empty'], washer: ['private', 'shared'], car_access: ['inside', 'door', 'near', 'none'],
};
export const TEXTS = ['address', 'district', 'layout', 'building', 'water_per', 'service_per', 'available', 'use', 'tenants'] as const;

/** What a place can show beyond its name, by kind, in the order the site shows it. Each value is text, shown as written. */
export const PLACE_FACTS = {
  gym: ['hours', 'monthly_fee', 'area'],
  school: ['level', 'hours', 'students'],
  market: ['hours', 'parking', 'delivery'],
  coffee: ['hours', 'price', 'rating'],
  bus: ['routes', 'hours', 'every'],
  pharmacy: ['hours', 'rating'],
} as const;
export type PlaceKind = keyof typeof PLACE_FACTS;
export const PLACE_KINDS = Object.keys(PLACE_FACTS) as PlaceKind[];

export interface Home {
  source: string; source_id: string; unit: number;
  kind: (typeof HOME_KINDS)[number];
  lat: number | null; lon: number | null; place_match: (typeof PLACE_MATCHES)[number];
  posted_at: string | null; post_url: string | null; poster_url: string | null; group: string | null; poster: string | null;
  text: string; photos: string[]; phones: string[];
  [fact: string]: unknown;
}
export interface Place {
  source: string; source_id: string; kind: PlaceKind; name: string; lat: number; lon: number;
  address: string | null; district: string | null; shown: boolean; facts: Record<string, string>;
}
export interface Checked<T> { items: T[]; rejected: { at: number; why: string }[] }

type Raw = Record<string, unknown>;
const record = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const link = (v: unknown, protocol = /^https?:\/\//i) => (typeof v === 'string' && protocol.test(v) && !/[\s"'<>\\]/.test(v) ? v : null);
const day = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
/** Somewhere in Vietnam, or nothing: a swapped or broken pair must not become a pin. */
const point = (lat: unknown, lon: unknown) =>
  (typeof lat === 'number' && typeof lon === 'number' && lat > 8 && lat < 24 && lon > 102 && lon < 110 ? { lat, lon } : null);
const source = (v: unknown) => (typeof v === 'string' && /^[\w.-]{1,40}$/.test(v) ? v : null);
// a number only while it is still exact: a long app id must be written as text
const sourceId = (v: unknown) => (Number.isSafeInteger(v) ? String(v) : typeof v === 'string' && v.length <= 200 ? text(v) : null);

function entries(file: unknown, format: string, list: string): unknown[] {
  if (!record(file) || file.format !== format) throw new Error(`Not a ${format} file`);
  if (file.version !== VERSION) throw new Error(`${format} version ${file.version} is not known, only ${VERSION}`);
  if (!Array.isArray(file[list])) throw new Error(`A ${format} file has a list called ${list}`);
  return file[list];
}

/** Keeps every entry that can be used, and says why each other one cannot. */
function check<T>(all: unknown[], one: (raw: Raw) => T | string, key: (item: T) => string): Checked<T> {
  const out: Checked<T> = { items: [], rejected: [] }, seen = new Set<string>();
  all.forEach((raw, at) => {
    const item = record(raw) ? one(raw) : 'not an entry';
    if (typeof item === 'string') return void out.rejected.push({ at, why: item });
    if (seen.has(key(item))) return void out.rejected.push({ at, why: 'the same one is earlier in the file' });
    seen.add(key(item));
    out.items.push(item);
  });
  return out;
}

const KNOWN = new Set(['source', 'source_id', 'unit', 'kind', 'lat', 'lon', 'place_match', 'posted_at', 'post_url', 'poster_url', 'group', 'poster', 'text', 'photos', 'phones']);

function home(raw: Raw): Home | string {
  const from = source(raw.source), id = sourceId(raw.source_id), unit = raw.unit ?? 0, body = text(raw.text);
  if (!from || !id) return 'no source or source_id';
  if (!Number.isInteger(unit) || (unit as number) < 0) return 'unit is not a whole number from 0';
  if (!HOME_KINDS.includes(raw.kind as never)) return `kind is not one of ${HOME_KINDS.join(', ')}`;
  if (!body) return 'no post text';
  const facts: Raw = {};
  for (const [k, v] of Object.entries(raw)) {
    if (KNOWN.has(k) || v === null || v === undefined || v === '') continue;
    const money = (MONEY as readonly string[]).includes(k), count = (COUNTS as readonly string[]).includes(k), size = (SIZES as readonly string[]).includes(k);
    if (money || count || size) {
      const least = k === 'parking_fee' ? v === 0 : false;             // 0 is an answer only here: parking is free
      const ok = typeof v === 'number' && (least || v > 0) && v <= (money ? 2e9 : 10000) && (size || Number.isInteger(v));
      // a hidden price such as "5x" is kept as written
      if (ok) facts[k] = v; else facts[k + '_text'] = noPhones(String(v));
    } else if ((YES_NO as readonly string[]).includes(k)) { if (typeof v === 'boolean') facts[k] = v; }
    else if (Object.hasOwn(PICKS, k)) { if (PICKS[k].includes(v as string)) facts[k] = v; }
    else if ((TEXTS as readonly string[]).includes(k)) { const t = text(noPhones(v)); if (t) facts[k] = t; }
    else facts[k] = noPhones(v);
  }
  const at = point(raw.lat, raw.lon), match = PLACE_MATCHES.find(m => m === raw.place_match);
  return {
    ...facts,
    source: from, source_id: id, unit: unit as number, kind: raw.kind as Home['kind'],
    lat: at?.lat ?? null, lon: at?.lon ?? null, place_match: at ? match ?? 'none' : 'none',
    posted_at: day(raw.posted_at), post_url: link(raw.post_url), poster_url: link(raw.poster_url), group: text(raw.group), poster: text(raw.poster),
    text: body,
    photos: Array.isArray(raw.photos) ? raw.photos.flatMap(p => link(p, /^https:\/\//i) ?? []) : [],
    phones: Array.isArray(raw.phones) ? raw.phones.map(String).filter(p => /^[\d x+().-]{6,20}$/.test(p)) : [],
  };
}

/** Text the map builds its markers from: it must not be able to open a tag or leave an attribute. */
export const plainName = (v: unknown) => text(String(noPhones(typeof v === 'string' ? v : '')).replace(/[<>"]/g, ''));

function place(raw: Raw): Place | string {
  const from = source(raw.source), id = sourceId(raw.source_id), name = plainName(raw.name), at = point(raw.lat, raw.lon);
  if (!from || !id) return 'no source or source_id';
  if (!PLACE_KINDS.includes(raw.kind as PlaceKind)) return `kind is not one of ${PLACE_KINDS.join(', ')}`;
  if (!name) return 'no name';
  if (!at) return 'no map point in Vietnam';
  const kind = raw.kind as PlaceKind, given = record(raw.facts) ? raw.facts : {};
  const facts = Object.fromEntries(PLACE_FACTS[kind].flatMap(k => {
    const v = text(typeof given[k] === 'number' ? String(given[k]) : given[k]);
    return v ? [[k, v]] : [];
  }));
  return { source: from, source_id: id, kind, name, lat: at.lat, lon: at.lon, address: plainName(raw.address), district: plainName(raw.district), shown: raw.shown !== false, facts };
}

/** Throws when the file itself is not what it says. */
export const checkHomes = (file: unknown) => check(entries(file, HOMES_FORMAT, 'homes'), home, h => `${h.source}\n${h.source_id}\n${h.unit}`);
export const checkPlaces = (file: unknown) => check(entries(file, PLACES_FORMAT, 'places'), place, p => `${p.source}\n${p.source_id}`);
