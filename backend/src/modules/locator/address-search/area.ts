/** Where a name alone points: a neighbourhood gives its name to the lanes in it, so most of them lie together. */
import { fold, parse } from './address.ts';

type Point = [number, number];
const km = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 104);

/** `names`: what a map calls things, and where each is. Null unless most of those holding the name are in one area. */
export function area(names: Iterable<[string, Point[]]>, address: string, near?: { lat: number; lon: number; km: number }) {
  const wanted = parse(address).street;
  // one word is in too many names
  if (!wanted.includes(' ')) return null;
  const at: Point[] = [], held = ` ${wanted} `;
  for (const [name, points] of names) if (` ${fold(name)} `.includes(held)) for (const p of points) if (!near || km(p, [near.lat, near.lon]) <= near.km) at.push(p);
  if (at.length < 10) return null;
  const step = Math.max(1, Math.floor(at.length / 300));
  let most: Point[] = [];
  for (let i = 0; i < at.length; i += step) { const around = at.filter((p) => km(p, at[i]) <= 1.2); if (around.length > most.length) most = around; }
  if (most.length < at.length * 0.6) return null;
  const mid = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
  return { lat: mid(most.map((p) => p[0])), lon: mid(most.map((p) => p[1])), name: wanted };
}
