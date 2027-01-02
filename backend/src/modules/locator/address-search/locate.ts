// The second version: map names first, then the known addresses and named places given with the map, which win where
// they are closer. With no known places it answers from the map names alone.
import type { Note } from '../../../shared/detail.ts';
import type { Answer, Known, KnownPlace } from '../../../shared/known.ts';
import { DISTRICTS } from '../map-names/districts.ts';
import { createLocator as byNames, km, type Candidate, type NameMap, type Spot } from '../map-names/locate.ts';
import { alleyOnly, fold, nameless, parse } from './address.ts';
import { area } from './area.ts';
import { districtEstimate, estimated } from './estimate.ts';
import { geocoder, type Precision } from './search.ts';

const WHY: Record<Precision, string> = { house: 'This address is on your list', near: 'Estimate from a number near it', lane: 'Somewhere in the lane', street: 'Somewhere on the street' };
const NUMBERED = new Set<Precision>(['house', 'near', 'lane']);
/** A pin whose address is a location code, such as "2RHM+4M3", was often dropped by anyone, under any name. */
export const coded = (address: string) => /^\s*[0-9A-Z]{4}\+[0-9A-Z]{2}/.test(address);
const inHanoi = (p: { lat: number; lon: number }) => p.lat >= 20.5 && p.lat <= 21.4 && p.lon >= 105.2 && p.lon <= 106.1;
const key = (address: string, district: string | null) => `${fold(address)}|${fold(district ?? '')}`;
/** The house itself only when every number asked is in the answer's name. */
const exact = (asked: string, name: string) => {
  const p = parse(asked), got = new Set(fold(name).split(/[ /]+/));
  return !!p.house && [p.house, ...p.lanes].every(n => got.has(n));
};
const DISTRICT_NAMES = Object.keys(DISTRICTS).map(fold);
const SHORTHAND = [['cc', 'chung cu'], ['kdt', 'khu do thi'], ['ktt', 'khu tap the']];
/** A place's name as it is compared: short words written out, and without the city and district said after it. */
const bare = (said: string) => {
  let s = fold(said).split(/[^a-z0-9]+/).filter(Boolean).join(' ');
  for (const [short, long] of SHORTHAND) s = s.replace(new RegExp(`\\b${short}\\b`, 'g'), long);
  s = s.replace(/\b(ha noi|hn)\b/g, ' ').replace(/ +/g, ' ').trim();
  for (let again = true; again; ) {
    again = false;
    for (const d of DISTRICT_NAMES) { const shorter = s.replace(new RegExp(`( quan| huyen)? ${d}$`), ''); if (shorter !== s) { s = shorter; again = true; } }
  }
  return s;
};
/**
 * Google's answer with a name that says which street. One that is only a number, such as "Ngõ 59", takes the part of its
 * address that holds the street asked; when no part does, the answer may be in any street and is left out.
 */
function placed(a: Answer): Answer | null {
  if (nameless(a.asked)) return null;
  if (!nameless(a.name)) return a;
  const street = parse(a.asked).street.split(' ').filter(w => !/\d/.test(w) && !['ngo', 'xom', 'thon'].includes(w)).slice(0, 2).join(' ');
  const part = street && a.address.split(',').map(s => s.trim()).find(s => ` ${fold(s)} `.includes(` ${street} `));
  return part ? { ...a, name: `${a.name}, ${part}` } : null;
}

/** Makes an answer found after the map's the chosen one, and says so. */
export const taker = (note?: Note, candidates?: Candidate[]) => (next: Spot, from: string, why: string): Spot => {
  note?.(from, `${why}: ${next.name}`);
  for (const c of candidates ?? []) if (c.taken) { c.taken = false; c.why = `Less exact than ${next.name}, which was found after it`; }
  candidates?.unshift({ name: next.name!, match: next.match, lat: next.lat!, lon: next.lon!, taken: true, why });
  return next;
};

/** The known places made ready to be searched. `pins`: every one of them that is used. */
export function addressSearch({ addresses = [], answers = [] }: Known, map: NameMap | null) {
  const said = answers.filter(inHanoi).flatMap(a => placed(a) ?? []);
  const asked = new Map(said.map(a => [key(a.asked, a.district), a]));
  const pins: KnownPlace[] = [
    ...addresses.filter(inHanoi).map(k => (!k.sure && k.name && alleyOnly(k.name) ? { ...k, name: undefined } : k)),
    ...said.map(a => ({ address: a.address, lat: a.lat, lon: a.lon })),
  ];
  let found: ReturnType<typeof geocoder> | null = null, named: Map<string, KnownPlace[]> | null = null;
  const search = () => (found ??= pins.length
    ? geocoder(pins.filter(k => k.address && (k.sure || !nameless(k.address, true))).map(k => ({ ...k, address: k.address! })), map ? Object.entries(map.streets) : [])
    : null);

  /** The place of the list called exactly what was written, where its namesakes are all together. */
  function namesake(address: string, near: (typeof DISTRICTS)[string] | undefined): KnownPlace | null {
    const p = parse(address), wanted = bare(address);
    // a number, or a word for a road, says an address rather than a place's name
    if (p.house || p.lanes.length || wanted.length < 5 || DISTRICT_NAMES.includes(wanted) || /^(duong|pho|ngo|ngach|hem) /.test(wanted)) return null;
    if (!named) {
      named = new Map();
      for (const k of pins) {
        if (!k.name || (!k.sure && coded(k.address ?? ''))) continue;
        const name = bare(k.name), same = named.get(name);
        if (same) same.push(k); else named.set(name, [k]);
      }
    }
    const hits = (named.get(wanted) ?? []).filter(k => !near || km([k.lat, k.lon], [near.lat, near.lon]) <= near.km);
    if (!hits.length) return null;
    const middle = (of: number[]) => of.sort((a, b) => a - b)[of.length >> 1];
    const at: [number, number] = [middle(hits.map(k => k.lat)), middle(hits.map(k => k.lon))];
    if (hits.filter(k => km([k.lat, k.lon], at) <= 0.5).length < hits.length * 0.8) return null;
    return hits.reduce((best, k) => (km([k.lat, k.lon], at) < km([best.lat, best.lon], at) ? k : best));
  }

  /** The map's answer with the list's and the neighbourhood's, whichever is closest. */
  function closest(spot: Spot, address: string, near: (typeof DISTRICTS)[string] | undefined, take: ReturnType<typeof taker>): Spot {
    if (spot.match === 'building') return spot;
    const at = search()?.find(address, near);
    if (at) {
      // a street or an area the map found gives way only to a numbered address of it
      const fits = spot.match === 'street'
        ? NUMBERED.has(at.precision) && (` ${fold(spot.name ?? '')} `.includes(` ${at.street} `) || km([at.lat, at.lon], [spot.lat!, spot.lon!]) <= 1)
        : spot.match !== 'area' || NUMBERED.has(at.precision);
      if (fits) return take({ lat: at.lat, lon: at.lon, match: at.precision === 'house' ? 'building' : 'street', name: at.matched }, at.from === 'map' ? 'Map' : 'Your list', WHY[at.precision]);
    }
    if (spot.match !== 'none' && spot.match !== 'district') return spot;
    const whole = map && area(Object.entries({ ...map.streets, ...map.buildings, ...map.places }), address, near);
    return whole ? take({ lat: whole.lat, lon: whole.lon, match: 'area', name: whole.name }, 'Map names', 'Most names with these words are here') : spot;
  }

  /** `spot`: what the map gave. A home is placed strictly: no spelling is guessed beyond a letter or two of a street. */
  function better(spot: Spot, address: string | null, district: string | null, note?: Note, candidates?: Candidate[]): Spot {
    if (!address?.trim()) return spot;
    if (nameless(address)) {
      const estimate = districtEstimate(address, district);
      note?.('Street', `no street is said for the number${estimate.name ? `, so the centre of ${estimate.name}` : ''}`);
      for (const c of candidates ?? []) if (c.taken) Object.assign(c, { taken: false, why: 'The address has no street' });
      return estimate;
    }
    const near = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const take = taker(note, candidates);
    const google = asked.get(key(address, district));
    // Google's answer is the right one, but not over a lane known on the street that it does not name
    const outer = google && parse(address).lanes[0];
    const overruled = !!outer && !fold(`${google!.name} ${google!.address}`).split(/[ /]+/).includes(outer) && !!search()?.find(address, near)?.lanes;
    if (google && !overruled) return take({ lat: google.lat, lon: google.lon, match: exact(address, google.name) ? 'building' : 'street', name: google.name }, 'Google', "Google's answer for this address");
    const place = spot.match === 'building' ? null : namesake(address, near);
    return place ? take({ lat: place.lat, lon: place.lon, match: 'building', name: place.name! }, 'Your list', 'A place of this name is on your list')
      : closest(spot, address, near, take);
  }
  return { better, pins };
}

/** `map`: the map names, and with them the known addresses and answers when there are any. */
export function createLocator(map: NameMap & Known) {
  const names = byNames(map), known = addressSearch(map, map);
  return function locate(address: string | null, district: string | null, note?: Note, all?: Candidate[]): Spot {
    return known.better(estimated(names(address, district, note, all), address, district, note, all), address, district, note, all);
  };
}
