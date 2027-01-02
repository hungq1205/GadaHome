// Locator: turns the address words of a post into a point on the map, and says how sure it is.
// This first version matches OpenStreetMap names (extractor/address-rules/geo.json). A real geocoder can replace it
// behind the same `locate` function.
import type { Note } from '../../../shared/detail.ts';
import { DISTRICTS } from './districts.ts';

export type Match = 'building' | 'street' | 'area' | 'district' | 'none';
export interface Spot { lat: number | null; lon: number | null; match: Match; name: string | null }
export type NameMap = Record<'streets' | 'buildings' | 'places', Record<string, [number, number][]>>;
type Point = [number, number];
/** One thing an address could mean, in the order it was judged. `taken` marks the one that became the point. */
export interface Candidate { name: string; match: Match; lat: number; lon: number; taken: boolean; why: string }
interface Entry { name: string; rank: number; match: Match; points: Point[] }

export const words = (s: string) =>
  s.normalize('NFKC').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [];

const PREFIX = new Set(['duong', 'pho', 'ngo', 'ngach', 'hem']);
const NEARBY = new Set(['gan', 'sat', 'canh']);              // "gần X" says where it is near, not where it is
const GENERIC = new Set(['ha noi', 'chung cu', 'tap the', 'khu tap the', 'khu do thi', 'toa nha', 'trung tam']);
const NUMBERED = /^((ngo|ngach|hem|duong|pho|so) )?\d+[a-z]?( \d+[a-z]?)*$/;   // "Ngõ 72" exists all over the city, so it says nothing
const DISTRICT_WORDS = new Set(Object.keys(DISTRICTS).map(d => words(d).join(' ')));
const CENTRE: Point = [21.02, 105.82];
const CITY_KM = 12;
const GROUPS = [['buildings', 'building', 0], ['streets', 'street', 1], ['places', 'area', 2]] as const;

export const km = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 104);
/** The point of the set that is closest to all the others, so the pin always sits on a real part of the street. */
const middle = (points: Point[]) =>
  points.reduce((best, p) => (points.reduce((s, q) => s + km(p, q), 0) < points.reduce((s, q) => s + km(best, q), 0) ? p : best), points[0]);

/** Half way between the ends of a street, north to south and east to west: where an address service pins a whole street. */
const halfway = (points: Point[]) => {
  const ends = (i: 0 | 1) => { const all = points.map(p => p[i]); return (Math.min(...all) + Math.max(...all)) / 2; };
  const at: Point = [ends(0), ends(1)];
  return points.reduce((best, p) => (km(p, at) < km(best, at) ? p : best), points[0]);
};

export function createLocator(map: NameMap) {
  const index = new Map<string, Entry[]>();
  for (const [group, match, rank] of GROUPS) {
    for (const [name, points] of Object.entries(map[group])) {
      let tokens: string[] = words(name);
      if (tokens.length > 1 && (tokens[0] === 'duong' || tokens[0] === 'pho')) tokens = tokens.slice(1);
      const key = tokens.join(' ');
      if (key.length < 3 || GENERIC.has(key) || NUMBERED.test(key)) continue;
      const list = index.get(key) ?? [];
      const same = list.find(e => e.rank === rank);
      if (same) same.points.push(...points); else list.push({ name, rank, match, points: [...points] });
      index.set(key, list);
    }
  }

  /** Every map name inside the address, the most specific first. */
  function candidates(address: string) {
    const t = words(address), found: { at: number; end: number; key: string; near: boolean; district: boolean; road: boolean }[] = [];
    for (let size = 6; size >= 1; size--) {
      for (let at = 0; at + size <= t.length; at++) {
        const key = t.slice(at, at + size).join(' '), end = at + size;
        if (!index.has(key) || found.some(f => at < f.end && end > f.at)) continue;
        const afterPrefix = PREFIX.has(t[at - 1]) || (/^\d/.test(t[at - 1] ?? '') && PREFIX.has(t[at - 2]));
        if (size === 1 && !afterPrefix) continue;              // a single word is too easily an ordinary word
        const near = NEARBY.has(t[at - 1]) || NEARBY.has(t[at - 2]);
        found.push({ at, end, key, near, road: PREFIX.has(t[at - 1]) || PREFIX.has(t[at]), district: DISTRICT_WORDS.has(key) && !afterPrefix });
      }
    }
    // District names and "near X" come last, a name said to be a road comes first. Otherwise the first name wins,
    // because Vietnamese addresses go from small to large.
    found.sort((a, b) => Number(a.district) - Number(b.district) || Number(a.near) - Number(b.near) || Number(b.road) - Number(a.road) || a.at - b.at);
    return found.flatMap(f => [...index.get(f.key)!].sort((a, b) => a.rank - b.rank).map(e => ({ ...e, key: f.key, district: f.district, rank_why: [f.district ? 'only a district name, so last' : '', f.near ? 'said to be near it' : '', f.road ? 'called a road' : ''].filter(Boolean).join(', ') })));
  }

  /**
   * `note` is told every name that was looked at and why it was passed over. With `all`, the names after the chosen one
   * are judged too and listed there, for testing; the answer is the same.
   */
  return function locate(address: string | null, district: string | null, note?: Note, all?: Candidate[]): Spot {
    const area = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const unsure = new Set<string>();                            // names that fit several parts of the city
    const names = address ? candidates(address) : [];
    note?.('District', area ? `${district}, within ${area.km} km of its centre` : district ? `"${district}" is not a known district` : 'not given');
    note?.('Words of the address', address ? words(address).join(' ') || 'none' : 'no address');
    if (address) note?.('Map names in those words', names.map(c => `${c.name} (${c.match})`).join(', ') || 'none. A single word counts only after đường, phố, ngõ, ngách or hẻm');
    let chosen: Spot | undefined;
    for (const c of names) {
      const inside = area ? c.points.filter(p => km(p, [area.lat, area.lon]) <= area.km) : c.points;
      const among = inside.length ? inside : c.points;
      const [lat, lon] = middle(among);                          // what is near or far is judged from here
      const pin = c.match === 'street' ? halfway(among) : [lat, lon];
      let passed = '';
      if (area) {
        if (c.district) passed = 'only the district again';                        // adds nothing to the district
        else if (!inside.length) passed = `not in ${district}, the nearest is ${Math.min(...c.points.map(p => km(p, [area.lat, area.lon]))).toFixed(1)} km from its centre`;
      // Streets of this name lie in several places, so a village of the same name is believed only if it is in the city.
      } else if (unsure.has(c.key) && km([lat, lon], CENTRE) > CITY_KM) passed = `${km([lat, lon], CENTRE).toFixed(1)} km from the centre, and streets have this name too`;
      else if (!c.points.every(p => km(p, [lat, lon]) <= 1.5)) {
        passed = `${c.points.length} places up to ${Math.max(...c.points.map(p => km(p, [lat, lon]))).toFixed(1)} km apart, and no district says which`;
        unsure.add(c.key);
      }
      const taken = !passed && !chosen;
      if (taken) chosen = { lat: pin[0], lon: pin[1], match: c.match, name: c.name };
      if (!chosen || taken) note?.(passed ? `${c.name} (${c.match})` : c.name, passed ? `passed over: ${passed}` : `taken: ${pin[0]}, ${pin[1]}`);
      all?.push({ name: c.name, match: c.match, lat: pin[0], lon: pin[1], taken, why: [c.rank_why, passed || (taken ? 'first that leads to one place' : `${chosen!.name} comes first in the order tried`)].filter(Boolean).join('. ') });
      if (chosen && !all) return chosen;
    }
    all?.sort((a, b) => Number(b.taken) - Number(a.taken));     // the answer is read first
    if (chosen) return chosen;
    if (area) note?.('Fallback', `the centre of ${district}`);
    return area ? { lat: area.lat, lon: area.lon, match: 'district', name: district } : { lat: null, lon: null, match: 'none', name: null };
  };
}
