/**
 * Scores the swarm against the search in use today, on Google Maps' answers. The answers, the places list and the typed
 * parts are private and stay outside the repository.
 * usage: node geocoder/swarm-eval.ts <parts.json> <folder with addresses.json only> [out.json]
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createLocator, DISTRICTS, km, type NameMap } from '../backend/src/modules/locator/index.ts';
import { bestEffort } from '../dashboard/server/collected.ts';
import { listed } from '../dashboard/server/listed.ts';
import { createSwarm, OPTIONS, type Options, type Part, type Role } from './swarm.ts';

export interface Row { id: number; address: string; district: string | null; side: 'dev' | 'test'; kind: string; lat: number | null; lon: number | null; parts: Part[] }
export type Pin = { lat: number; lon: number } | null;

export function systems(folder: string, options: Options = OPTIONS) {
  // with Google's own answers in the folder, the search would only be repeating them
  if (existsSync(join(folder, 'google.json'))) throw new Error('Take google.json out of the folder first');
  const map = JSON.parse(readFileSync(new URL('../extractor/address-rules/geo.json', import.meta.url), 'utf8')) as NameMap;
  const list = JSON.parse(readFileSync(join(folder, 'addresses.json'), 'utf8'));
  const backend = createLocator(map), effort = bestEffort(createLocator(map)), own = listed(folder, () => map);
  const swarm = createSwarm(list, list, map, DISTRICTS, options);
  const noVenue = createSwarm(list, list, map, DISTRICTS, { ...options, use: (r: Role) => r !== 'building' && r !== 'venue' && r !== 'nearby' });
  const pin = (s: { lat: number | null; lon: number | null; match?: string; level?: string }): Pin & { district?: boolean } | null =>
    s.lat === null ? null : { lat: s.lat, lon: s.lon!, ...((s.match === 'district' || s.level === 'district') && { district: true }) };
  const current = (r: Row) => pin(own.better(effort(r.address, r.district), r.address, r.district));
  const isVenue = (a: { role: Role }) => a.role === 'building' || a.role === 'venue' || a.role === 'nearby';
  return {
    backend: (r: Row) => pin(backend(r.address, r.district)),
    current,
    swarm: (r: Row) => pin(swarm(r.address, r.district, r.parts)),
    'swarm, no venues': (r: Row) => pin(noVenue(r.address, r.district, r.parts)),
    // today's answer, changed only when a venue is named and no numbered address settles it
    'current + venues': (r: Row) => {
      const was = current(r) as (Pin & { district?: boolean }) | null;
      const heard = swarm(r.address, r.district, r.parts, was && !was.district ? was : null);
      return !heard.anchors.some(isVenue) || heard.anchors.some((a) => a.role === 'numbered') || heard.level !== 'point' ? was : pin(heard);
    },
    // today's answer, and the swarm's only for a place named with no street
    'current + landmark only': (r: Row) => {
      if (caseOf(r) !== 'building or landmark, no street') return current(r);
      const p = pin(swarm(r.address, r.district, r.parts)) as (Pin & { district?: boolean }) | null;
      return p && !p.district ? p : current(r);
    },
  };
}

export const caseOf = (r: Row) => {
  const has = (...t: string[]) => r.parts.some((p) => t.includes(p.type));
  if (has('street') && has('house_number', 'ngo', 'ngach', 'hem')) return 'numbered address';
  if (has('street')) return 'street, no number';
  if (has('building', 'landmark')) return 'building or landmark, no street';
  return 'area, ward or unclear';
};

export function score(rows: Row[], answer: (r: Row) => Pin) {
  const got = rows.map((r) => { const p = answer(r) as (Pin & { district?: boolean }) | null; return { r, p: p?.district ? null : p, off: p && !p.district ? km([p.lat, p.lon], [r.lat!, r.lon!]) * 1000 : null }; });
  const off = got.map((g) => g.off).filter((v): v is number => v !== null).sort((a, b) => a - b);
  const share = (n: number) => +((100 * n) / rows.length).toFixed(1);
  return {
    n: rows.length, pinned: share(off.length), median: off.length ? Math.round(off[off.length >> 1]) : null,
    w50: share(off.filter((v) => v <= 50).length), w150: share(off.filter((v) => v <= 150).length), w500: share(off.filter((v) => v <= 500).length),
    over1km: share(off.filter((v) => v > 1000).length),
  };
}

if (import.meta.main) {
  const [file, folder, out] = process.argv.slice(2);
  const rows = (JSON.parse(readFileSync(file, 'utf8')) as Row[]).filter((r) => r.kind === 'single');
  const S = systems(folder, process.env.SWARM ? { ...OPTIONS, ...JSON.parse(process.env.SWARM) } : OPTIONS);
  const answers = Object.fromEntries(Object.entries(S).map(([name, f]) => { const m = new Map(rows.map((r) => [r.id, f(r)])); return [name, (r: Row) => m.get(r.id)!]; }));
  const result: Record<string, unknown> = {};
  const show = (title: string, of: Row[]) => {
    const table = Object.fromEntries(Object.entries(answers).map(([name, f]) => [name, score(of, f)]));
    result[title] = table; console.log(`\n${title}`); console.table(table);
  };
  const sides = process.env.SIDE ? [process.env.SIDE] : ['test', 'dev'];
  for (const side of sides) {
    const of = rows.filter((r) => r.side === side);
    show(`${side}: all`, of);
    for (const c of ['numbered address', 'street, no number', 'building or landmark, no street', 'area, ward or unclear']) show(`${side}: ${c}`, of.filter((r) => caseOf(r) === c));
    show(`${side}: names a building, landmark or area`, of.filter((r) => r.parts.some((p) => ['building', 'landmark', 'area'].includes(p.type))));
  }
  if (out) writeFileSync(out, JSON.stringify(result, null, 1));
}
