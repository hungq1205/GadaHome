/**
 * The map search and the owner's own list, answering as one: the map gives areas and streets, the list house numbers and
 * named places. The list stays its own records, so it can be removed and a newer map does not touch it.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { alleyOnly, area, fold, geocoder, nameless, parse, type Precision, suggester, type Suggestable } from "../../geocoder/index.ts";
import { type Candidate, DISTRICTS, km, type NameMap, type Spot } from "../../backend/src/modules/locator/index.ts";
import type { Note } from "../../backend/src/shared/detail.ts";
import { districtEstimate } from "./map-engine.ts";
import { ADDRESSES, corrected } from "./places.ts";

const WHY: Record<Precision, string> = { house: "This address is on your list", near: "Estimate from a number near it", lane: "Somewhere in the lane", street: "Somewhere on the street" };
const NUMBERED = new Set<Precision>(["house", "near", "lane"]);

/** `names`: what the map calls things, for a neighbourhood that no single name stands for. */
/** A pin whose address is a location code, such as "2RHM+4M3", was often dropped by anyone, under any name. */
const coded = (address: string) => /^\s*[0-9A-Z]{4}\+[0-9A-Z]{2}/.test(address);
const short = (address: string) => address.replace(/,?\s*(Hà Nội|Hanoi)\s*$/, "");
/** What Google Maps answered for addresses asked before: right for them, and more known addresses for the others. */
export const GOOGLE = "google.json";
type Answer = { asked: string; district: string; name: string; address: string; lat: number; lon: number };
const key = (address: string, district: string | null) => `${fold(address)}|${fold(district ?? "")}`;
/** The house itself only when every number asked is in the answer's name. */
const exact = (asked: string, name: string) => {
  const p = parse(asked), got = new Set(fold(name).split(/[ /]+/));
  return !!p.house && [p.house, ...p.lanes].every((n) => got.has(n));
};
const DISTRICT_NAMES = Object.keys(DISTRICTS).map(fold);
const SHORTHAND = [["cc", "chung cu"], ["kdt", "khu do thi"], ["ktt", "khu tap the"]];
/** A place's name as it is compared: short words written out, and without the city and district said after it. */
const bare = (said: string) => {
  let s = fold(said).split(/[^a-z0-9]+/).filter(Boolean).join(" ");
  for (const [short, long] of SHORTHAND) s = s.replace(new RegExp(`\\b${short}\\b`, "g"), long);
  s = s.replace(/\b(ha noi|hn)\b/g, " ").replace(/ +/g, " ").trim();
  for (let again = true; again; ) {
    again = false;
    for (const d of DISTRICT_NAMES) { const shorter = s.replace(new RegExp(`( quan| huyen)? ${d}$`), ""); if (shorter !== s) { s = shorter; again = true; } }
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
  const street = parse(a.asked).street.split(" ").filter((w) => !/\d/.test(w) && !["ngo", "xom", "thon"].includes(w)).slice(0, 2).join(" ");
  const part = street && a.address.split(",").map((s) => s.trim()).find((s) => ` ${fold(s)} `.includes(` ${street} `));
  return part ? { ...a, name: `${a.name}, ${part}` } : null;
}
type Own = { id?: string; name?: string; address: string | null; lat: number; lon: number; reviews?: number; sure?: boolean };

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
  let built = "", named: Map<string, Own[]> | null = null, all: Own[] = [], found: ReturnType<typeof geocoder> | null = null, drawnFrom: NameMap | null = null, answers = new Map<string, Answer>(), guesses: ReturnType<typeof suggester> | null = null;
  /** Changes when the list or a hand change does. */
  const stamp = () => [ADDRESSES, "edits.json", GOOGLE].map((f) => (existsSync(join(folder, f)) ? statSync(join(folder, f)).mtimeMs : 0)).join();
  function read() {
    const now = stamp();
    if (now === built) return;
    const mine: Own[] = corrected(folder).map((p) => ({ ...p, sure: true })), changed = new Set(mine.map((p) => p.id));
    const file = join(folder, ADDRESSES), theirs = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Own[]) : [];
    const google = join(folder, GOOGLE), said = existsSync(google) ? (JSON.parse(readFileSync(google, "utf8")) as Answer[]).flatMap((a) => placed(a) ?? []) : [];
    answers = new Map(said.map((a) => [key(a.asked, a.district), a]));
    all = [...theirs.filter((k) => !changed.has(k.id)).map((k) => (k.name && alleyOnly(k.name) ? { ...k, name: undefined } : k)), ...mine, ...said.map((a) => ({ address: a.address, lat: a.lat, lon: a.lon }))];
    found = null; guesses = null; named = null; built = now;
  }
  const search = () => {
    read();
    const map = names();
    if (map !== drawnFrom) { found = null; drawnFrom = map; }
    return (found ??= all.length ? geocoder(all.filter((k) => k.address && (k.sure || !nameless(k.address, true))).map((k) => ({ ...k, address: k.address! })), map ? Object.entries(map.streets) as [string, [number, number][]][] : []) : null);
  };
  /** The place of the list called exactly what was written, where its namesakes are all together. */
  function namesake(address: string, near: (typeof DISTRICTS)[string] | undefined): Own | null {
    const p = parse(address), asked = bare(address);
    // a number, or a word for a road, says an address rather than a place's name
    if (p.house || p.lanes.length || asked.length < 5 || DISTRICT_NAMES.includes(asked) || /^(duong|pho|ngo|ngach|hem) /.test(asked)) return null;
    if (!named) {
      named = new Map();
      for (const k of all) {
        if (!k.name || (!k.sure && coded(k.address ?? ""))) continue;
        const name = bare(k.name), same = named.get(name);
        if (same) same.push(k); else named.set(name, [k]);
      }
    }
    const hits = (named.get(asked) ?? []).filter((k) => !near || km([k.lat, k.lon], [near.lat, near.lon]) <= near.km);
    if (!hits.length) return null;
    const middle = (of: number[]) => of.sort((a, b) => a - b)[of.length >> 1];
    const at: [number, number] = [middle(hits.map((k) => k.lat)), middle(hits.map((k) => k.lon))];
    if (hits.filter((k) => km([k.lat, k.lon], at) <= 0.5).length < hits.length * 0.8) return null;
    return hits.reduce((best, k) => (km([k.lat, k.lon], at) < km([best.lat, best.lon], at) ? k : best));
  }
  /** For a search box only: what the typed words may have meant. */
  const guess = () => {
    read();
    const map = names();
    return (guesses ??= suggester([
      ...all.filter((k) => k.name && (k.sure || !coded(k.address ?? ""))).map((k) => ({ name: k.name!, more: k.address ?? "", lat: k.lat, lon: k.lon, kind: "place" as const, weight: k.reviews, from: "Your list" })),
      ...(map ? mapped(map) : []),
    ]));
  };
  /** The map's answer with the list's and the neighbourhood's, whichever is closest. */
  function closest(spot: Spot, address: string, near: (typeof DISTRICTS)[string] | undefined, take: Take): Spot {
    if (spot.match === "building") return spot;
    const at = search()?.find(address, near);
    if (at) {
      // a street or an area the map found gives way only to a numbered address of it
      const fits = spot.match === "street"
        ? NUMBERED.has(at.precision) && (` ${fold(spot.name ?? "")} `.includes(` ${at.street} `) || km([at.lat, at.lon], [spot.lat!, spot.lon!]) <= 1)
        : spot.match !== "area" || NUMBERED.has(at.precision);
      if (fits) return take({ lat: at.lat, lon: at.lon, match: at.precision === "house" ? "building" : "street", name: at.matched }, at.from === "map" ? "Map" : "Your list", WHY[at.precision]);
    }
    if (spot.match !== "none" && spot.match !== "district") return spot;
    const map = names(), whole = map && area(Object.entries({ ...map.streets, ...map.buildings, ...map.places }) as [string, [number, number][]][], address, near);
    return whole ? take({ lat: whole.lat, lon: whole.lon, match: "area", name: whole.name }, "Map names", "Most names with these words are here") : spot;
  }
  /** `typed`: a search box, which forgives spelling and offers what else may be meant. A home is placed strictly. */
  function better(spot: Spot, address: string | null, district: string | null, note?: Note, candidates?: Candidate[], typed = false): Spot {
    if (!address?.trim()) return spot;
    if (nameless(address)) {
      const estimate = districtEstimate(address, district);
      note?.("Street", `no street is said for the number${estimate.name ? `, so the centre of ${estimate.name}` : ""}`);
      for (const c of candidates ?? []) if (c.taken) Object.assign(c, { taken: false, why: "The address has no street" });
      return estimate;
    }
    const near = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const take: Take = (next, from, why) => {
      note?.(from, `${why}: ${next.name}`);
      for (const c of candidates ?? []) if (c.taken) { c.taken = false; c.why = `Less exact than ${next.name}, which was found after it`; }
      candidates?.unshift({ name: next.name!, match: next.match, lat: next.lat!, lon: next.lon!, taken: true, why });
      return next;
    };
    read();
    const said = answers.get(key(address, district));
    // Google's answer is the right one, but not over a lane known on the street that it does not name
    const outer = said && parse(address).lanes[0];
    const overruled = !!outer && !fold(`${said!.name} ${said!.address}`).split(/[ /]+/).includes(outer) && !!search()?.find(address, near)?.lanes;
    if (said && !overruled) return take({ lat: said.lat, lon: said.lon, match: exact(address, said.name) ? "building" : "street", name: said.name }, "Google", "Google's answer for this address");
    const place = spot.match === "building" ? null : namesake(address, near);
    let answer = place ? take({ lat: place.lat, lon: place.lon, match: "building", name: place.name! }, "Your list", "A place of this name is on your list")
      : closest(spot, address, near, take);
    if (!typed) return answer;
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
type Take = (next: Spot, from: string, why: string) => Spot;
/** The words that were asked for, for the screen to show. */
const mark = (c: Candidate | undefined, hit: string[]) => { if (c) (c as Candidate & { hit?: string[] }).hit = hit; };
