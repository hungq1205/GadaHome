/**
 * Finds where an address is among known addresses, without asking anything outside this computer. It answers how close
 * it got, so an estimate is never taken for the place: the house, a house near it, the lane, or only the street.
 */
import { fold, parse, type Parts } from './address.ts';

export { area } from './area.ts';
export { fold, parse, type Parts };
/** `name`: what the place at it is called. `sure`: put there or corrected by the owner. */
export interface Known { address: string; lat: number; lon: number; name?: string; sure?: boolean }
export type Precision = 'place' | 'house' | 'near' | 'lane' | 'street';
/** `matched`: the known address the point was taken from. */
export interface Found { lat: number; lon: number; precision: Precision; matched: string; street: string }
/** Only addresses this close to the point are looked at: a district, when two streets share a name. */
export interface Near { lat: number; lon: number; km: number }

type Entry = Known & { house: string | null; lanes: string[]; areas: string };

const km = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 104);
const number = (s: string) => parseInt(s, 10);
const digits = (s: string) => s.replace(/\D+/g, ' ').trim();

/** Letters added, dropped, changed or swapped to turn one into the other, given up past `most`. */
function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, one[j] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    two = one; one = row;
  }
  return one[b.length];
}
const allowed = (name: string) => (name.length <= 5 ? 0 : name.length <= 9 ? 1 : 2);

/** Fewer known addresses than this are too little to place a street by: one stray pin may carry any name. */
const LEAST = 5;
const ONSET = /^(ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdghklmnpqrstvx])?/;
/** First sounds that are written for one another. */
const SWAPPED = new Set(['tr ch', 's x', 'l n', 'd gi', 'd r', 'gi r', 'ng ngh', 'g gh', 'c k', 'n ng'].flatMap((p) => [p, p.split(' ').reverse().join(' ')]));
/** A misspelling keeps how each word starts: "Vạn Xuân" is not "Văn Quán". */
function misspelt(a: string, b: string) {
  const x = a.split(' '), y = b.split(' ');
  return x.length === y.length && x.every((w, i) => { const s = w.match(ONSET)![0], t = y[i].match(ONSET)![0]; return s === t || SWAPPED.has(`${s} ${t}`); });
}

/** The one in the middle, which is on the street, unlike an average of a bent one. */
function middle(list: Entry[]) {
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

export function geocoder(known: Iterable<Known>) {
  const streets = new Map<string, Entry[]>(), names = new Map<string, Known[]>();
  for (const k of known) {
    const p = parse(k.address), called = fold(k.name ?? '');
    if (called) names.set(called, [...(names.get(called) ?? []), k]);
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

  /** The known street the words start with: as written, run together, or a letter or two off. Never one named further on. */
  function street(words: string): string | null {
    const w = words.split(' ').filter(Boolean);
    for (let to = w.length; to > 0; to--) {
      const name = w.slice(0, to).join(' ');
      if (streets.has(name) && ends(w.slice(to))) return name;
    }
    // run together, as in "NguyenTrai"
    const joined = w.join('');
    for (const other of streets.keys()) if (other.replaceAll(' ', '') === joined) return other;
    for (let to = w.length; to > 0; to--) {
      const name = w.slice(0, to).join(' '), most = allowed(name);
      if (!most || !ends(w.slice(to))) continue;
      let best: string | null = null, off = most + 1;
      for (const [other, list] of streets) {
        if (digits(other) !== digits(name) || !misspelt(name, other)) continue;
        const d = distance(name.replaceAll(' ', ''), other.replaceAll(' ', ''), most);
        if (d < off || (d === off && best && list.length > streets.get(best)!.length)) { best = other; off = d; }
      }
      if (best) return best;
    }
    return null;
  }

  /** "Cầu Giấy" with no number is the district, unless it is called a road. */
  const onlyDistrict = (q: Parts, name: string, text: string) => !q.house && !q.lanes.length && DISTRICT.has(name) && !new RegExp(`(duong|pho) ${name}`).test(fold(text));

  /** A pin whose address is a location code, such as "2RHM+4M3", was often dropped by anyone, under any name. */
  const real = (k: Known) => k.sure || (k.address !== '' && !/\d[a-z]|[a-z]\d/.test(parse(k.address).street.split(' ')[0]) && !k.address.includes('+'));

  /** A place asked for by its whole name, when that name is in one spot and is not a street's. */
  function called(q: Parts, text: string, near?: Near): Found | null {
    if (q.house || q.lanes.length || streets.has(q.street) || /\b(duong|pho|ngo|ngach|hem)\b/.test(fold(text))) return null;
    const all = (names.get(fold(text)) ?? names.get(q.street) ?? []).filter((k) => real(k) && (!near || km(k, near) <= near.km));
    return all.length && all.every((k) => km(k, all[0]) <= 0.3) ? { lat: all[0].lat, lon: all[0].lon, precision: 'place', matched: [all[0].name, all[0].address].filter(Boolean).join(', '), street: '' } : null;
  }

  /** `byName`: also answer with a place that is called so, for a search box. An address in a post is not asked that way. */
  function find(address: string, near?: Near, byName = false): Found | null {
    const q = parse(address), place = byName ? called(q, address, near) : null;
    if (place) return place;
    const name = street(q.street);
    if (!name || onlyDistrict(q, name, address)) return null;
    let list = streets.get(name)!;
    if (near) list = list.filter((e) => km(e, near) <= near.km);
    // the ward or district written after the street narrows it, when any known address names it too
    for (const area of q.areas) { const inside = list.filter((e) => e.areas.includes(fold(area))); if (inside.length) list = inside; }
    if (!list.length) return null;

    const answer = (e: Entry, precision: Precision): Found => ({ lat: e.lat, lon: e.lon, precision, matched: e.address, street: name });
    /** The house asked for, or the closest numbered one, the same side of the road first. */
    const closest = (among: Entry[], house: string, reach: number) => {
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
    if (depth) {
      const whole = depth === q.lanes.length;
      if (whole && q.house) {
        const inLane = lane.filter((e) => e.lanes.length === depth);
        const exact = sure(inLane.find((e) => e.house === q.house) ?? null, inLane);
        if (exact) return answer(exact, 'house');
        const by = sure(closest(inLane, q.house, 12), inLane);
        if (by) return answer(by, 'near');
      }
      const at = middle(lane);
      return together(lane, at, 0.6) ? answer(at, 'lane') : null;
    }

    const plain = list.filter((e) => !e.lanes.length);
    if (q.house && !q.lanes.length) {
      const exact = sure(plain.find((e) => e.house === q.house) ?? null, plain);
      if (exact) return answer(exact, 'house');
      const by = sure(closest(plain, q.house, 12), plain);
      if (by) return answer(by, 'near');
    }
    // "ngõ 218" leaves the street at about number 218
    if (q.lanes.length) { const by = sure(closest(plain, q.lanes[0], 12), plain); if (by) return answer(by, 'near'); }
    const at = middle(list);
    return together(list, at, 2.5) ? answer(at, 'street') : null;
  }

  return { find, streets: streets.size };
}
