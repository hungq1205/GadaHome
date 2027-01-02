/**
 * Two checks of the swarm on whole posts. Posts that name no home to rent: how many still get a pin. Posts whose address
 * Google answered: whether the venues a post names near its home move the pin closer. Everything read is private.
 * usage: node geocoder/swarm-posts.ts <parts.json> <folder with addresses.json> <posts.json> <kinds.json> <post-parts.json>
 */
import { readFileSync } from 'node:fs';
import { fold } from './address.ts';
import { systems, type Row } from './swarm-eval.ts';
import type { Part } from './swarm.ts';

const [rowsFile, folder, postsFile, kindsFile, partsFile] = process.argv.slice(2);
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const rows = (read(rowsFile) as Row[]).filter((r) => r.kind === 'single');
const posts = read(postsFile) as { id: string; text: string }[], kinds = read(kindsFile) as Record<string, string[]>;
const parts = read(partsFile) as Record<string, { every: Part[]; hinted: Part[] }>;
const S = systems(folder);

const pinned = (p: { district?: boolean } | null) => !!p && !p.district;
const of = new Map(posts.map((p) => [p.id, p]));
console.log('\nWhole post text of posts that offer no home: how many get a pin closer than a district');
const table: Record<string, Record<string, string>> = {};
for (const [kind, ids] of Object.entries(kinds)) {
  const asked = ids.map((id) => ({ post: of.get(id)!, row: (p: Part[]) => ({ id: 0, address: of.get(id)!.text, district: null, side: 'test', kind: '', lat: 0, lon: 0, parts: p }) as Row }));
  const count = (f: (a: (typeof asked)[number]) => unknown) => { const n = asked.filter((a) => pinned(f(a) as never)).length; return `${n} of ${asked.length}`; };
  table[kind] = {
    backend: count((a) => S.backend(a.row([]))),
    current: count((a) => S.current(a.row([]))),
    'swarm, every line': count((a) => S.swarm(a.row(parts[a.post.id].every))),
    'swarm, address-like lines': count((a) => S.swarm(a.row(parts[a.post.id].hinted))),
    'current + venues, address-like lines': count((a) => S['current + venues'](a.row(parts[a.post.id].hinted))),
  };
}
console.table(table);

// venues a post names near its home: "gần X, Y" and "đối diện Z"
const CUE = /(?<!\p{L})(gần|đối diện|sát|cạnh)\s+([^.!?\n()✅✨•|:]{3,60})/giu;
const near = (text: string): Part[] => [...text.normalize('NFKC').matchAll(CUE)].flatMap((m) => m[2].split(/[,;/+&]|\s[-–—]\s|\svà\s/).slice(0, 4))
  .map((t) => t.trim()).filter((t) => t.length > 2).slice(0, 8).map((text) => ({ type: 'landmark', text: `gần ${text}` }));
const flat = (s: string) => ` ${fold(s.normalize('NFKC'))} `;
const answered = rows.map((r) => ({ r, key: flat(r.address) })).filter((x) => x.key.length >= 14).sort((a, b) => b.key.length - a.key.length);
const joined = posts.flatMap((p) => {
  const text = flat(p.text), hit = answered.find((x) => text.includes(x.key)), cued = near(p.text);
  return hit && cued.length ? [{ r: hit.r, cued }] : [];
});
const km = (a: { lat: number; lon: number }, r: Row) => Math.hypot((a.lat - r.lat!) * 111, (a.lon - r.lon!) * 104) * 1000;
const score = (f: (x: (typeof joined)[number]) => { lat: number; lon: number; district?: boolean } | null) => {
  const off = joined.map((x) => { const p = f(x); return p && !p.district ? km(p, x.r) : Infinity; }).sort((a, b) => a - b);
  return { n: off.length, median: Math.round(off[off.length >> 1]), w150: off.filter((v) => v <= 150).length, w500: off.filter((v) => v <= 500).length, over1km: off.filter((v) => v > 1000 && v < Infinity).length, unpinned: off.filter((v) => v === Infinity).length };
};
console.log('\nPosts with a Google-answered address and at least one "gần ..." (counts of posts)');
console.table({
  'current, address only': score((x) => S.current(x.r)),
  'current + the post\'s nearby venues': score((x) => S['current + venues']({ ...x.r, parts: [...x.r.parts, ...x.cued] })),
  'swarm, address only': score((x) => S.swarm(x.r)),
  'swarm + the post\'s nearby venues': score((x) => S.swarm({ ...x.r, parts: [...x.r.parts, ...x.cued] })),
  'nearby venues alone': score((x) => S.swarm({ ...x.r, address: '', district: null, parts: x.cued })),
});
