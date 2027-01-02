/**
 * What a person typing a search may have meant, best first: wrong, missing or swapped letters, missing accents, words
 * joined, split or half typed, and short forms. Only for a search box: placing a home stays strict.
 */
import { fold } from './address.ts';
import { distance, SWAPPED, ONSET } from './spell.ts';

/** `more`: where it is, searched too but counted for less. `weight`: how much it is known, such as its reviews. */
export interface Entry { name: string; more?: string; lat: number; lon: number; kind: 'street' | 'place'; weight?: number; from: string }
/** `whole`: every word asked is in its name. `starts`: its name begins with one of them. `hit`: the words of its name and address that were asked, as written. */
export type Suggestion = Entry & { whole: boolean; starts: boolean; hit: string[] };
type Near = { lat: number; lon: number; km: number };

const SHORT: Record<string, string> = {
  d: 'duong', dg: 'duong', p: 'pho', ng: 'ngo', ngh: 'ngach', q: 'quan', tt: 'tap the', cc: 'chung cu', kdt: 'khu do thi', dh: 'dai hoc', bv: 'benh vien', cf: 'ca phe', cafe: 'ca phe',
};
/** Words an address is often written without. */
const OPTIONAL = new Set(['duong', 'pho', 'ngo', 'ngach', 'hem', 'so', 'gan', 'khu', 'o', 'tai']);
const words = (text: string) => fold(text).replace(/\b(ha noi|hanoi|viet nam|vietnam|\d{5,6})\b/g, ' ').split(/[ /]+/).filter(Boolean).flatMap((w) => SHORT[w]?.split(' ') ?? [w]);

/** How far a typed word is from a known one, or null when it is not that word. Numbers are not guessed at. */
function cost(typed: string, known: string, last: boolean): number | null {
  if (typed === known) return 0;
  if (/\d/.test(typed)) return null;
  const onset = (w: string) => w.match(ONSET)![0], a = onset(typed), b = onset(known);
  const half = typed.length >= 2 && known.startsWith(typed) && (last || typed.length >= 3) ? (last ? 0.4 : 0.8) : null;
  // "truong" typed as "chuong"
  if (a !== b && SWAPPED.has(`${a} ${b}`) && typed.slice(a.length) === known.slice(b.length)) return Math.min(half ?? 0.6, 0.6);
  const most = typed.length < 2 ? 0 : typed.length <= 6 ? 1 : 2;
  // two letters are too few to change, but one may have been left out
  if (!most || Math.abs(typed.length - known.length) > most || (typed.length === 2 && known.length !== 3)) return half;
  const d = distance(typed, known, most);
  if (d > most) return half;
  const off = d + (typed[0] === known[0] || SWAPPED.has(`${a} ${b}`) ? 0 : 0.5) + (typed.length === 2 ? 0.2 : 0);
  return half === null ? off : Math.min(half, off);
}

export function suggester(entries: Entry[]) {
  const holds = new Map<string, number[]>(), split: { all: string[]; name: number }[] = [], streets = new Set<string>();
  entries.forEach((e, i) => {
    const name = words(e.name), all = [...name, ...words(e.more ?? '')];
    split.push({ all, name: name.length });
    if (e.kind === 'street') for (let n = 1; n < name.length; n++) streets.add(`${name[n - 1]} ${name[n]}`);
    for (const w of new Set(all)) { const list = holds.get(w); if (list) list.push(i); else holds.set(w, [i]); }
  });
  const count = (w: string) => holds.get(w)?.length ?? 0;

  /** Known words written as one, as few of them as will do, the commonest when there is a choice. */
  function apart(w: string, most = 3): { words: string[]; often: number } | null {
    for (let many = 2; many <= most; many++) {
      let best: { words: string[]; often: number } | null = null;
      for (let at = 2; at <= w.length - 2; at++) {
        const first = w.slice(0, at), left = w.slice(at);
        const rest = many === 2 ? (count(left) ? { words: [left], often: count(left) } : null) : count(first) ? apart(left, many - 1) : null;
        const often = rest ? Math.min(count(first), rest.often) : 0;
        if (often > (best?.often ?? 0)) best = { words: [first, ...rest!.words], often };
      }
      if (best) return best;
    }
    return null;
  }

  /** Each typed word with the known words it could be. Words run together or split apart are mended first. */
  function read(text: string) {
    let typed = words(text);
    for (let i = 0; i + 1 < typed.length; i++) {
      const joined = typed[i] + typed[i + 1];
      if (holds.has(joined) && (!holds.has(typed[i]) || !holds.has(typed[i + 1]))) typed.splice(i, 2, joined);
    }
    const near = (w: string, last: boolean) => {
      const found = new Map<string, number>();
      for (const known of holds.keys()) { const c = cost(w, known, last); if (c !== null) found.set(known, c); }
      return found;
    };
    return typed.flatMap((w, i) => {
      const last = i === typed.length - 1, found = near(w, last);
      // "nguyentrai": words written as one, unless it is the start of a longer one
      if (count(w) < 5 && w.length >= 4 && ![...found.keys()].some((k) => k !== w && k.startsWith(w) && count(k) >= 5)) {
        const parted = apart(w);
        if (parted && (!found.size || parted.often >= 50)) return parted.words.map((part, n) => ({ word: part, could: near(part, last && n === parted.words.length - 1) }));
      }
      return [{ word: w, could: found }];
    });
  }

  /** How well one entry answers, less being better, or null when a word asked is not in it. */
  function score(asked: ReturnType<typeof read>, i: number) {
    const { all, name } = split[i], e = entries[i], used = new Set<number>();
    let total = 0, edits = 0, whole = true, named = false, before = -1;
    for (const [j, { word, could }] of asked.entries()) {
      // the two words of a street's name are not to be taken one from the name and one from the address
      const bound = j > 0 && streets.has(`${asked[j - 1].word} ${word}`);
      let best = Infinity, off = 0, at = -1;
      all.forEach((w, n) => {
        const c = could.get(w);
        if (c === undefined || used.has(n)) return;
        // next to the word before it, else at least after it. From the name on to the address is how a place is asked
        // for, such as "gym" and then its street. Words from far apart in an address are together by chance
        const gap = before < 0 || n === before + 1 ? 0 : before < name && n >= name ? 0.1 : n < before ? 0.4 : before >= name ? 0.6 : 0.3;
        const v = c + (n < name ? 0 : 0.05) + gap;
        if (v < best) { best = v; off = c; at = n; }
      });
      if (at < 0) { if (!OPTIONAL.has(word)) return null; total += 0.3; continue; }
      if (bound && before >= 0 && before < name && at >= name) total += 0.7;
      used.add(at); before = at; total += best; edits += off;
      if (at >= name) whole = false; else named = true;
    }
    if (!used.size || edits > 0.5 + asked.length * 0.6) return null;
    let extra = 0;
    for (let n = 0; n < name; n++) if (!used.has(n) && !OPTIONAL.has(all[n])) extra++;
    // asked by its address alone, it stands level with a name that only mentions the words, whatever it is called
    if (!named) { extra = 1; total += 0.35; }
    // a name that starts with what was typed is more likely the one meant than a name that only mentions it
    const starts = used.has(all.findIndex((w) => !OPTIONAL.has(w)));
    if (named && !starts) total += 0.35;
    total += Math.min(1.5, extra * 0.15) - Math.min(0.7, Math.log10(1 + (e.weight ?? 0)) * 0.18) - (e.kind === 'street' ? 0.25 : 0);
    return { total, whole, starts };
  }

  /** The words of a name and an address that answer each word asked best, as written. */
  function marked(asked: ReturnType<typeof read>, e: Entry) {
    const written = `${e.name} ${e.more ?? ''}`.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean), parts = written.map(words), hit = new Set<string>();
    for (const { could } of asked) {
      const best = Math.min(...parts.flat().map((p) => could.get(p) ?? Infinity));
      written.forEach((w, i) => { if (parts[i].some((p) => could.get(p) === best)) hit.add(w); });
    }
    return [...hit];
  }

  function find(text: string, near?: Near, most = 10): Suggestion[] {
    const asked = read(text);
    // look only where the rarest needed word is
    const rare = asked.filter((a) => !OPTIONAL.has(a.word)).map((a) => ({ a, size: [...a.could.keys()].reduce((n, w) => n + count(w), 0) })).sort((x, y) => x.size - y.size)[0];
    if (!rare) return [];
    const among = new Set<number>();
    for (const w of rare.a.could.keys()) for (const i of holds.get(w)!) among.add(i);
    const ranked: { i: number; total: number; whole: boolean; starts: boolean }[] = [];
    for (const i of among) {
      const e = entries[i];
      if (near && Math.hypot((e.lat - near.lat) * 111, (e.lon - near.lon) * 104) > near.km) continue;
      const s = score(asked, i);
      if (s) ranked.push({ i, ...s });
    }
    ranked.sort((a, b) => a.total - b.total);
    const out: Suggestion[] = [];
    for (const { i, whole, starts } of ranked) {
      const e = entries[i], same = fold(e.name);
      // one row of a name in one spot
      if (out.some((o) => fold(o.name) === same && Math.hypot((o.lat - e.lat) * 111, (o.lon - e.lon) * 104) < (e.kind === 'street' ? 1.5 : 0.3))) continue;
      out.push({ ...e, whole, starts, hit: marked(asked, e) });
      if (out.length === most) break;
    }
    return out;
  }

  /** Whether a name has every word of a search, give or take its spelling. */
  function has(name: string, text: string) {
    const known = words(name);
    // one letter off at most: "Phố" is not the "chợ" that was asked for
    return read(text).every(({ word, could }) => OPTIONAL.has(word) || known.some((w) => (could.get(w) ?? 9) <= 1));
  }

  return { find, has };
}
