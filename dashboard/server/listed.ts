/**
 * The Locator's search of the owner's list, read again whenever its files change, and beside it what only a search box
 * does: it forgives spelling and offers what else may be meant. The list stays its own records, so it can be removed.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { addressSearch, alleyOnly, type Candidate, coded, DISTRICTS, fold, km, nameless, type NameMap, type Spot, suggester, type Suggestable, taker } from "../../backend/src/modules/locator/index.ts";
import type { Note } from "../../backend/src/shared/detail.ts";
import { KNOWN_FILES, readKnown } from "../../backend/src/shared/known.ts";

/** What Google Maps answered for addresses asked before. */
export const GOOGLE = KNOWN_FILES.answers;
const short = (address: string) => address.replace(/,?\s*(Hà Nội|Hanoi)\s*$/, "");

/** What the map calls things, each once for every part of the city it is in. */
function mapped(map: NameMap): Suggestable[] {
  return Object.entries({ ...map.places, ...map.buildings, ...map.streets }).flatMap(([name, points]) => {
    if (alleyOnly(name)) return [];
    const groups: [number, number][][] = [];
    // points a short step from one another are one street, however long
    for (const p of points as [number, number][]) {
      const joined = groups.filter((g) => g.some((q) => km(q, p) <= 1.2));
      const g = joined.shift() ?? groups[groups.push([]) - 1];
      for (const other of joined) g.push(...groups.splice(groups.indexOf(other), 1)[0]);
      g.push(p);
    }
    const street = Object.hasOwn(map.streets, name);
    return groups.map((g) => ({ name, lat: g[g.length >> 1][0], lon: g[g.length >> 1][1], kind: street ? "street" as const : "place" as const, weight: street ? g.length * 3 : 0, from: "Map" }));
  });
}

/** `names`: what the map calls things, for a neighbourhood that no single name stands for. */
export function listed(folder: string, names: () => NameMap | null = () => null) {
  let built = "", drawnFrom: NameMap | null = null, found: ReturnType<typeof addressSearch> | null = null, guesses: ReturnType<typeof suggester> | null = null;
  /** Changes when the list or a hand change does. */
  const stamp = () => Object.values(KNOWN_FILES).map((f) => (existsSync(join(folder, f)) ? statSync(join(folder, f)).mtimeMs : 0)).join();
  function read() {
    const now = stamp(), map = names();
    if (found && now === built && map === drawnFrom) return found;
    built = now; drawnFrom = map; guesses = null;
    return (found = addressSearch(readKnown(folder), map));
  }
  /** For a search box only: what the typed words may have meant. */
  const guess = () => {
    const { pins } = read(), map = names();
    return (guesses ??= suggester([
      ...pins.filter((k) => k.name && (k.sure || !coded(k.address ?? ""))).map((k) => ({ name: k.name!, more: k.address ?? "", lat: k.lat, lon: k.lon, kind: "place" as const, weight: k.reviews, from: "Your list" })),
      ...(map ? mapped(map) : []),
    ]));
  };
  /** `typed`: a search box, which forgives spelling and offers what else may be meant. A home is placed strictly. */
  function better(spot: Spot, address: string | null, district: string | null, note?: Note, candidates?: Candidate[], typed = false): Spot {
    let answer = read().better(spot, address, district, note, candidates);
    if (!typed || !address?.trim() || nameless(address)) return answer;
    const near = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const take = taker(note, candidates);
    const meant = guess().find(address, near).map((s) => ({
      clean: s.whole && s.starts,
      hit: s.hit,
      spot: { lat: s.lat, lon: s.lon, match: s.kind === "street" ? "street" as const : "building" as const, name: s.name },
      why: [s.more && short(s.more), s.from].filter(Boolean).join(" · "),
    }));
    // the best guess answers when nothing closer than a district was found, when the answer leaves out words its name
    // has, or when a street was asked for and the answer is only one of its numbers
    const top = meant[0];
    const missed = top && (answer.match === "none" || answer.match === "district" || (top.clean && answer.match !== "building"
      && (!guess().has(answer.name!, address) || (top.spot.match === "street" && !/\d/.test(address) && /^\d/.test(answer.name!)))));
    if (missed) {
      answer = take(top.spot, "Closest name", top.why);
      mark(candidates?.[0], top.hit);
    }
    for (const m of missed ? meant.slice(1) : meant) {
      if (candidates?.some((c) => fold(c.name) === fold(m.spot.name) && km([c.lat, c.lon], [m.spot.lat, m.spot.lon]) <= 1)) continue;
      candidates?.push({ name: m.spot.name, match: m.spot.match, lat: m.spot.lat, lon: m.spot.lon, taken: false, why: m.why });
      mark(candidates?.at(-1), m.hit);
    }
    return answer;
  }
  return { better, stamp };
}
/** The words that were asked for, for the screen to show. */
const mark = (c: Candidate | undefined, hit: string[]) => { if (c) (c as Candidate & { hit?: string[] }).hit = hit; };
