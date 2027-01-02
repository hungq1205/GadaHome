// The district's centre as the best estimate, when nothing more exact is found.
import { DISTRICTS } from '../map-names/districts.ts';
import { words, type Candidate, type Spot } from '../map-names/locate.ts';
import type { Note } from '../../../shared/detail.ts';

/** "đường" and "phố" as written, with or without their marks: "Đuống" and "phở" are other words. */
const ROAD_WORD = /(?<![\p{L}\p{M}])(đường|phố|duong|pho)(?![\p{L}\p{M}])/giu;
/** A name or an address as plain words, without "đường", "phố" and the "trường" before "đại học": the map and a post differ in them. */
export function bareName(s: string) {
  const t: string[] = words(s.normalize('NFC').replace(ROAD_WORD, ' '));
  return (t[0] === 'truong' && t[1] === 'dai' ? t.slice(1) : t).join(' ');
}
const DISTRICT_NAMES = new Set(Object.keys(DISTRICTS).map(d => words(d).join(' ')));
/**
 * A district is where to look, never more. A district's name alone also names a street or a station, so
 * that counts only when the address calls it a road.
 */
export const onlyDistrict = (name: string | null, address: string | null) => {
  const n = bareName(name ?? '');
  return DISTRICT_NAMES.has(n) && !` ${words(address ?? '').join(' ')} `.match(new RegExp(` (duong|pho|ngo|ngach|hem) (\\d+[a-z]? )*${n} `));
};
/** The best estimate when nothing more exact is found: the district picked, or else the last one the address names. */
export function districtEstimate(address: string | null, district: string | null): Spot {
  const text = ` ${words(address ?? '').join(' ')} `;
  const named = Object.keys(DISTRICTS).map(d => ({ d, at: text.lastIndexOf(` ${words(d).join(' ')} `) })).filter(x => x.at >= 0).sort((a, b) => b.at - a.at)[0]?.d;
  const d = district && Object.hasOwn(DISTRICTS, district) ? district : named;
  return d ? { lat: DISTRICTS[d].lat, lon: DISTRICTS[d].lon, match: 'district', name: d } : { lat: null, lon: null, match: 'none', name: null };
}

/** What the map names gave, or the district's centre when that is nothing, or only a district's name. */
export function estimated(spot: Spot, address: string | null, district: string | null, note?: Note, all?: Candidate[]): Spot {
  if (spot.match !== 'none' && !onlyDistrict(spot.name, address)) return spot;
  const estimate = districtEstimate(address, district);
  if (!estimate.name) return spot;
  note?.('Estimate', `nothing more exact, so the centre of ${estimate.name}`);
  for (const c of all ?? []) if (c.taken && onlyDistrict(c.name, address)) Object.assign(c, { taken: false, why: `${c.why}. Only the district, shown as an estimate` });
  return estimate;
}
