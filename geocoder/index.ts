/**
 * Finds where an address is among known addresses, without asking anything outside this computer. It answers how close
 * it got, so an estimate is never taken for the place: the house, a house near it, the lane, or only the street.
 */
import { fold, parse, type Parts } from './address.ts';
import { distance, ONSET, SWAPPED } from './spell.ts';

export { area } from './area.ts';
export { suggester, type Entry as Suggestable, type Suggestion } from './suggest.ts';
export { fold, parse, type Parts };
/** `name`: what the place at it is called. `sure`: put there or corrected by the owner. */
export interface Known { address: string; lat: number; lon: number; name?: string; sure?: boolean }
export type Precision = 'house' | 'near' | 'lane' | 'street';
/** `matched`: the known address, or the map's name for an alley, the point was taken from. */
export interface Found { lat: number; lon: number; precision: Precision; matched: string; street: string; from: 'list' | 'map'; lanes: number }
/** What the map calls its roads, with the points of each. Only its alleys and the roads they leave are used. */
export type Roads = Iterable<[string, [number, number][]]>;
/** Only addresses this close to the point are looked at: a district, when two streets share a name. */
export interface Near { lat: number; lon: number; km: number }

type Entry = Known & { house: string | null; lanes: string[]; areas: string };

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 104);
const number = (s: string) => parseInt(s, 10);
const digits = (s: string) => s.replace(/\D+/g, ' ').trim();

const allowed = (name: string) => (name.length <= 5 ? 0 : name.length <= 9 ? 1 : 2);

type Point = { lat: number; lon: number };
type Alley = { name: string; points: Point[] };
/** "Ngô Sỹ Liên" and "Ngô Sĩ Liên" are one name. */
const iy = (s: string) => s.replaceAll('y', 'i');
/** "7x" and "3xx" leave digits out. */
const hidden = (n: string | null | undefined) => !!n && /^\d+x+$/.test(n);
const fits = (pattern: string) => new RegExp(`^${pattern.replace(/x/g, '\\d')}$`);
/** Points a short step from one another are one place: a name may be drawn in two parts of the city. */
function apart(points: Point[], step: number) {
  const groups: Point[][] = [];
  for (const p of points) {
    const joined = groups.filter((g) => g.some((q) => km(p, q) <= step));
    const g = joined.shift() ?? groups[groups.push([]) - 1];
    for (const other of joined) g.push(...groups.splice(groups.indexOf(other), 1)[0]);
    g.push(p);
  }
  return groups;
}

/** Fewer known addresses than this are too little to place a street by: one stray pin may carry any name. */
const LEAST = 5;
/** A misspelling keeps how each word starts: "Vạn Xuân" is not "Văn Quán". */
function misspelt(a: string, b: string) {
  const x = a.split(' '), y = b.split(' ');
  return x.length === y.length && x.every((w, i) => { const s = w.match(ONSET)![0], t = y[i].match(ONSET)![0]; return s === t || SWAPPED.has(`${s} ${t}`); });
}

/** The one in the middle, which is on the street, unlike an average of a bent one. */
function middle<T extends Point>(list: T[]): T {
  const mid = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
  const at = { lat: mid(list.map((e) => e.lat)), lon: mid(list.map((e) => e.lon)) };
  return list.reduce((best, e) => (km(e, at) < km(best, at) ? e : best));
}
/** One place, not two streets of one name: most of it lies around its middle. */
const together = (list: Entry[], at: Entry, far: number) => list.filter((e) => km(e, at) <= far).length >= list.length * 0.8;

/** Names of districts: on their own they say where, not which street. */
const DISTRICT = new Set(['ba dinh', 'hoan kiem', 'dong da', 'hai ba trung', 'cau giay', 'tay ho', 'thanh xuan', 'hoang mai', 'long bien', 'ha dong', 'nam tu liem', 'bac tu liem', 'thanh tri', 'gia lam', 'dong anh', 'hoai duc']);
/** What can follow a street's name. Anything else makes it a longer name: "Cổ Nhuế" is not "Cổ". */
const AFTER = new Set(['gan', 'canh', 'doi', 'phuong', 'quan', 'q', 'p', 'ngay', 'sat', 'cach', 'thuoc', 'khu', 'cuoi', 'dau', 'nga', 'tp', 'hn', 'va', 'hoac']);
/** A ward or a village named this often by the known addresses may follow a street's name too. */
const OFTEN = 20;

export function geocoder(known: Iterable<Known>, roads: Roads = []) {
  // the map's alleys, by their street and then their numbers ("132/72"), and the roads they leave
  const alleys = new Map<string, Map<string, Alley>>(), road = new Map<string, Point[]>();
  for (const [name, points] of roads) {
    const p = parse(name), at = points.map(([lat, lon]) => ({ lat, lon }));
    if (!p.street || p.house) continue;
    if (!p.lanes.length) { road.set(p.street, (road.get(p.street) ?? []).concat(at)); continue; }
    const of = alleys.get(p.street) ?? alleys.set(p.street, new Map()).get(p.street)!;
    const chain = p.lanes.join('/');
    of.set(chain, { name, points: (of.get(chain)?.points ?? []).concat(at) });
  }
  const streets = new Map<string, Entry[]>();
  for (const k of known) {
    const p = parse(k.address);
    // a street is words; a code such as "XR9H+69H" is not one
    if (!p.street || /\d[a-z]|[a-z]\d/.test(p.street.split(' ')[0])) continue;
    const list = streets.get(p.street) ?? [];
    list.push({ ...k, house: p.house, lanes: p.lanes, areas: p.areas.map(fold).join(',') });
    streets.set(p.street, list);
  }
  for (const [name, list] of streets) {
    if (list.length >= LEAST) continue;
    const sure = list.filter((e) => e.sure);
    if (sure.length) streets.set(name, sure); else streets.delete(name);
  }
  // an address far from every other one of its street is a pin in the wrong place
  for (const [name, list] of streets) {
    const held = list.filter((e) => e.sure || list.filter((o) => km(o, e) <= 0.5).length > 2);
    if (held.length) streets.set(name, held); else streets.delete(name);
  }
  const named = new Map<string, number>();
  for (const list of streets.values()) for (const e of list) for (const a of e.areas.split(',')) if (a) named.set(a, (named.get(a) ?? 0) + 1);
  const areas = new Set([...named].filter(([, n]) => n >= OFTEN).map(([a]) => a.replace(/^(phuong|xa|thi tran) /, '')));
  const ends = (rest: string[]) => !rest.length || AFTER.has(rest[0]) || [2, 3, 4].some((n) => DISTRICT.has(rest.slice(0, n).join(' ')) || areas.has(rest.slice(0, n).join(' ')));

  // a street with alleys on the map is known by its name even with no address of it on the list
  const names = new Map<string, number>([...alleys.keys()].map((name) => [name, 0]));
  for (const [name, list] of streets) names.set(name, list.length);

  /** The known street the words start with: as written, run together, or a letter or two off. Never one named further on. */
  function street(words: string): string | null {
    const w = words.split(' ').filter(Boolean);
    for (let to = w.length; to > 0; to--) {
      const name = w.slice(0, to).join(' ');
      if (names.has(name) && ends(w.slice(to))) return name;
      // "Thịnh Quang" for the road called "Ngõ Thịnh Quang", before any respelling of it
      if (to > 1 && names.has(`ngo ${name}`) && ends(w.slice(to))) return `ngo ${name}`;
    }
    // run together, as in "NguyenTrai"
    const joined = w.join('');
    for (const other of names.keys()) if (other.replaceAll(' ', '') === joined) return other;
    for (let to = w.length; to > 0; to--) {
      const name = w.slice(0, to).join(' '), most = allowed(name);
      if (!most || !ends(w.slice(to))) continue;
      let best: string | null = null, off = most + 1;
      for (const [other, count] of names) {
        if (digits(other) !== digits(name) || !misspelt(name, other)) continue;
        const d = distance(name.replaceAll(' ', ''), other.replaceAll(' ', ''), most);
        if (d < off || (d === off && best && count > names.get(best)!)) { best = other; off = d; }
      }
      if (best) return best;
    }
    return null;
  }

  /** "Cầu Giấy" with no number is the district, unless it is called a road. */
  const onlyDistrict = (q: Parts, name: string, text: string) => !q.house && !q.lanes.length && DISTRICT.has(name) && !new RegExp(`(duong|pho) ${name}`).test(fold(text));

  function find(address: string, near?: Near): Found | null {
    const q = parse(address);
    const name = street(q.street);
    if (!name || onlyDistrict(q, name, address)) return null;
    let list = streets.get(name) ?? [...streets].find(([other]) => iy(other) === iy(name))?.[1] ?? [];
    if (near) list = list.filter((e) => km(e, near) <= near.km);
    // the ward or district written after the street narrows it, when any known address names it too
    for (const area of q.areas) { const inside = list.filter((e) => e.areas.includes(fold(area))); if (inside.length) list = inside; }
    // `lanes`: how many of the asked lanes the answer is inside
    const answer = (e: Entry, precision: Precision, lanes = 0): Found => ({ lat: e.lat, lon: e.lon, precision, matched: e.address, street: name, from: 'list', lanes });
    // the stretches of the road that are this street's, and not another's of its name
    const stretches = apart(road.get(name) ?? [], 2.5).filter((g) => !list.length || g.some((p) => list.some((e) => km(p, e) <= 2.5))).flat();
    /** The alley of these numbers as the map draws it, by this street and not by another of its name. */
    const drawn = (chain: string[]): Found | null => {
      const alley = alleys.get(name)?.get(chain.join('/'));
      if (!alley) return null;
      const by = [...list, ...stretches];
      const here = apart(alley.points, 0.5).filter((g) => (!near || g.some((p) => km(p, near) <= near.km)) && (!by.length || g.some((p) => by.some((o) => km(p, o) <= 0.7))));
      if (here.length !== 1) return null;
      const at = middle(here[0]);
      return { lat: at.lat, lon: at.lon, precision: 'lane', matched: alley.name, street: name, from: 'map', lanes: chain.length };
    };
    /** A ngách or hẻm the map does not draw is beside the one it draws closest in number, in the same lane. */
    const beside = (chain: string[]): Found | null => {
      const within = `${chain.slice(0, -1).join('/')}/`, last = chain[chain.length - 1];
      if (hidden(last)) return null;
      const n = number(last), gap = (c: string) => Math.abs(number(c.slice(within.length)) - n) + (number(c.slice(within.length)) % 2 === n % 2 ? 0 : 3);
      const found = [...(alleys.get(name)?.keys() ?? [])].filter((c) => c.startsWith(within) && c.split('/').length === chain.length && gap(c) <= 15)
        .sort((a, b) => gap(a) - gap(b)).map((c) => drawn(c.split('/'))).find(Boolean);
      return found ? { ...found, lanes: chain.length - 1 } : null;
    };
    // "ngõ 7x": the first known number that fits, an alley's before a house's
    const gap = q.lanes.length ? q.lanes[0] : q.house;
    if (hidden(gap)) {
      const like = fits(gap!), lowest = <T>(all: T[], n: (t: T) => string) => all.filter((t) => like.test(n(t))).sort((a, b) => number(n(a)) - number(n(b)))[0];
      if (q.lanes.length) {
        const listed = lowest(list.filter((e) => e.lanes.length), (e) => e.lanes[0]);
        if (listed) return answer(listed, 'near');
        const chain = lowest([...(alleys.get(name)?.keys() ?? [])].filter((c) => !c.includes('/') && drawn([c])), (c) => c);
        if (chain) return { ...drawn([chain])!, precision: 'near' };
      }
      const house = lowest(list.filter((e) => !e.lanes.length && e.house), (e) => e.house!);
      if (house) return answer(house, 'near');
    }
    /** The house asked for, or the closest numbered one, the same side of the road first. */
    const closest = (among: Entry[], house: string, reach: number) => {
      if (hidden(house)) return null;
      const n = number(house);
      const by = among.filter((e) => e.house && Math.abs(number(e.house) - n) <= reach)
        .map((e) => ({ e, gap: Math.abs(number(e.house!) - n) + (number(e.house!) % 2 === n % 2 ? 0 : 3) }))
        .sort((a, b) => a.gap - b.gap);
      return by[0]?.e ?? null;
    };
    /** Only when every address the point could come from is in one place. */
    const sure = (e: Entry | null, among: Entry[]) => (e && together(among.filter((x) => x.house === e.house), e, 0.5) ? e : null);

    // the deepest lane of the ones asked for that is known
    let depth = q.lanes.length, lane: Entry[] = [];
    for (; depth > 0; depth--) {
      lane = list.filter((e) => q.lanes.slice(0, depth).every((l, i) => e.lanes[i] === l));
      if (lane.length) break;
    }
    // with no house asked, the alley itself is meant, as the map draws it
    if (!q.house && q.lanes.length) { const found = drawn(q.lanes); if (found) return found; }
    // the map may draw a deeper alley than the list has an address in
    for (let k = q.lanes.length; k > depth; k--) {
      const found = drawn(q.lanes.slice(0, k)) ?? (k > 1 ? beside(q.lanes.slice(0, k)) : null);
      if (found) return found;
    }
    if (depth) {
      const whole = depth === q.lanes.length;
      if (whole && q.house) {
        const inLane = lane.filter((e) => e.lanes.length === depth);
        const exact = sure(inLane.find((e) => e.house === q.house) ?? null, inLane);
        if (exact) return answer(exact, 'house', depth);
        const by = sure(closest(inLane, q.house, 12), inLane);
        if (by) return answer(by, 'near', depth);
      }
      // a ngách number counts along its ngõ as a house number does
      if (!whole && !hidden(q.lanes[depth])) {
        const n = number(q.lanes[depth]);
        const next = lane.filter((e) => e.lanes.length > depth && Math.abs(number(e.lanes[depth]) - n) <= 12)
          .sort((a, b) => Math.abs(number(a.lanes[depth]) - n) - Math.abs(number(b.lanes[depth]) - n))[0];
        if (next) return answer(next, 'lane', depth);
      }
      const at = middle(lane);
      return together(lane, at, 0.6) ? answer(at, 'lane', depth) : null;
    }

    const plain = list.filter((e) => !e.lanes.length);
    if (q.house && !q.lanes.length) {
      const exact = sure(plain.find((e) => e.house === q.house) ?? null, plain);
      if (exact) return answer(exact, 'house');
      const by = sure(closest(plain, q.house, 30), plain);
      if (by) return answer(by, 'near');
      // no number near it is known: Google then takes an alley of that number, as the map draws it
      const alley = !hidden(q.house) && drawn([q.house]);
      if (alley) return { ...alley, precision: 'near', lanes: 0 };
    }
    // "ngõ 218" leaves the street at about number 218
    if (q.lanes.length && !hidden(q.lanes[0])) {
      const by = sure(closest(plain, q.lanes[0], 12), plain);
      if (by) return answer(by, 'near');
      // on a stretch the list does not cover, the alley the map draws closest in number
      const n = number(q.lanes[0]);
      const covered = list.some((e) => { const h = e.lanes[0] ?? e.house; return !!h && !hidden(h) && Math.abs(number(h) - n) <= 30; });
      const beside = [...(alleys.get(name)?.keys() ?? [])].filter((c) => /^\d+$/.test(c) && Math.abs(number(c) - n) <= 12)
        .sort((a, b) => Math.abs(number(a) - n) + (number(a) % 2 === n % 2 ? 0 : 3) - Math.abs(number(b) - n) - (number(b) % 2 === n % 2 ? 0 : 3))
        .map((c) => drawn([c])).find(Boolean);
      if (beside && !covered) return { ...beside, precision: 'near' };
    }
    if (!list.length) return null;
    const at = middle(list);
    return together(list, at, 2.5) ? answer(at, 'street') : null;
  }

  return { find, streets: streets.size };
}
