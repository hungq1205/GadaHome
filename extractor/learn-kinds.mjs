// node learn-kinds.mjs   learns kinds.json from the labelled posts, leaving out the test and validation posts (and exact copies).
import fs from 'node:fs';
import labels from './labels.mjs';
import { test, val } from './sets.mjs';
import { clean, plain } from './text.mjs';
import { SORT, OFFERS, FILL } from './examples.mjs';
import { learn } from './kinds.mjs';
const load = f => { const d = JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8')); return d.posts ?? d; };
const D = { g1: load('./g1.json'), g2: load('./g2.json') }, text = (g, n) => clean(D[g][n].text), key = t => plain(t).replace(/\s+/g, ' ');
const seen = new Set([...test, ...val].map(([g, n]) => key(text(g, n)))), rows = [];
for (const k in labels) { const t = text(k.slice(0, 2), Number(k.slice(2))); if (!seen.has(key(t))) { seen.add(key(t)); rows.push({ text: t, ok: labels[k] }); } }
// The made-up example posts teach it the kinds that are rare in the groups.
const made = [...SORT.map(([p, , t]) => [p, t]), ...OFFERS, ...Object.entries(FILL).flatMap(([t, a]) => a.map(([p]) => [p, t]))].map(([p, t]) => ({ text: p, ok: [t] }));
fs.writeFileSync(new URL('./kinds.json', import.meta.url), JSON.stringify(learn([...rows, ...made], { balance: 0.5 }), (k, v) => (typeof v === 'number' ? Number(v.toFixed(4)) : v)));
console.log(`learned from ${rows.length} posts and ${made.length} made-up ones`);
