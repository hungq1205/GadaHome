// Locator: turns the address words of a post into a point on the map, and says how sure it is.
// This first version matches OpenStreetMap names (extractor/address-rules/geo.json). A real geocoder can replace it
// behind the same `locate` function.
import { DISTRICTS } from './districts.ts';

export type Match = 'building' | 'street' | 'area' | 'district' | 'none';
export interface Spot { lat: number | null; lon: number | null; match: Match; name: string | null }
export type NameMap = Record<'streets' | 'buildings' | 'places', Record<string, [number, number][]>>;
type Point = [number, number];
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
    return found.flatMap(f => [...index.get(f.key)!].sort((a, b) => a.rank - b.rank).map(e => ({ ...e, key: f.key, district: f.district })));
  }

  return function locate(address: string | null, district: string | null): Spot {
    const area = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const unsure = new Set<string>();                            // names that fit several parts of the city
    for (const c of address ? candidates(address) : []) {
      if (area) {
        if (c.district) continue;                              // the district's own name adds nothing to the district
        const inside = c.points.filter(p => km(p, [area.lat, area.lon]) <= area.km);
        if (!inside.length) continue;                          // same name, other part of the city
        const [lat, lon] = middle(inside);
        return { lat, lon, match: c.match, name: c.name };
      }
      const [lat, lon] = middle(c.points);
      // Streets of this name lie in several places, so a village of the same name is believed only if it is in the city.
      if (unsure.has(c.key) && km([lat, lon], CENTRE) > CITY_KM) continue;
      if (c.points.every(p => km(p, [lat, lon]) <= 1.5)) return { lat, lon, match: c.match, name: c.name };
      unsure.add(c.key);
    }
    return area ? { lat: area.lat, lon: area.lon, match: 'district', name: district } : { lat: null, lon: null, match: 'none', name: null };
  };
}
