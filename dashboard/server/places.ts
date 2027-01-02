/**
 * Nearby places: what is read out of the map files, what the owner changed by hand, and the file the website reads.
 * What was read is replaced by each update; the hand changes are kept apart and laid over it, so they survive.
 * Everything is kept beside the collected posts, outside the repository.
 */
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { alleyOnly } from "../../geocoder/index.ts";
import { checkPlaces, type Place, PLACES_FORMAT, VERSION } from "../../backend/src/shared/feed.ts";
import { type Detail, rawError } from "../../backend/src/shared/detail.ts";
import { keyOf, type Row } from "../src/places.ts";

/** `crawl` is the owner's own list of places, a CSV file put beside the repository. */
export const SOURCES = ["osm", "overture", "crawl"] as const;
export type From = (typeof SOURCES)[number];
/** `into`: the key of the place it was merged into. */
export type Change = Partial<Pick<Place, "name" | "kind" | "lat" | "lon" | "address" | "district" | "shown" | "facts">> & { into?: string | null };
/** `was`: the place as it was when first changed, so a change outlives a map that no longer has it. */
type Edits = { changes: Record<string, Change & { was: Place }>; added: Place[] };

const readJSON = <T>(file: string, none: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : none);
const writeJSON = (file: string, value: unknown) => { writeFileSync(`${file}.new`, JSON.stringify(value) + "\n", { mode: 0o600 }); renameSync(`${file}.new`, file); };
const editsOf = (folder: string) => readJSON<Edits>(join(folder, "edits.json"), { changes: {}, added: [] });
const imported = (folder: string, from: From) => readJSON<Place[]>(join(folder, `${from}.json`), []);

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "");
const metres = (a: Place, b: Place) => Math.hypot((a.lat - b.lat) * 111_000, (a.lon - b.lon) * 104_000);
/** One place listed twice: the same kind and name within 60 m, or within 30 m with one name inside the other. */
function twins() {
  const cells = new Map<string, { name: string; at: Place }[]>(), cell = (v: number) => Math.floor(v / 0.0006);
  return {
    of(p: Place) {
      const name = plain(p.name);
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const hit = cells.get(`${p.kind}:${cell(p.lat) + y}:${cell(p.lon) + x}`)?.find(({ name: n, at }) => {
          const far = metres(p, at);
          return (n === name && far < 60) || (far < 30 && Math.min(n.length, name.length) >= 6 && (n.includes(name) || name.includes(n)));
        });
        if (hit) return hit.at;
      }
    },
    add(p: Place) { const k = `${p.kind}:${cell(p.lat)}:${cell(p.lon)}`; cells.set(k, [...(cells.get(k) ?? []), { name: plain(p.name), at: p }]); },
  };
}

/** What the owner added or corrected by hand, for the address search. */
export function corrected(folder: string) {
  const { changes, added } = editsOf(folder);
  return [...added, ...Object.values(changes).map(({ was, into: _, ...c }) => ({ ...was, ...c }))].map((p) => ({ id: keyOf(p), name: p.name, address: p.address ?? "", lat: p.lat, lon: p.lon }));
}

/** Every place, with the hand changes laid over what was read. A place listed twice is taken once, OpenStreetMap's first. */
export function places(folder: string): Row[] {
  const edits = editsOf(folder), seen = twins(), out: Row[] = [], keys = new Set<string>();
  const add = (p: Place) => {
    const key = keyOf(p), change = edits.changes[key];
    if (keys.has(key)) return;
    keys.add(key);
    if (!change) { p.shown = p.shown !== false; return void out.push(p); }
    const { was: _, into, ...rest } = change;
    out.push({ ...p, shown: p.shown !== false, ...rest, ...(into && { into }), edited: true });
  };
  for (const read of SOURCES.flatMap((s) => imported(folder, s))) {
    // an alley with no street, as a name or an address, says nothing; one the owner has touched is theirs
    const touched = !!edits.changes[keyOf(read)];
    if (!touched && alleyOnly(read.name)) continue;
    const p = !touched && read.address && alleyOnly(read.address) ? { ...read, address: null } : read;
    // one the owner has touched is never dropped
    const kept = edits.changes[keyOf(p)] ? undefined : seen.of(p);
    // the one kept takes what only the other knew
    if (kept) { kept.address ??= p.address; kept.facts = { ...p.facts, ...kept.facts }; continue; }
    const mine = { ...p };
    seen.add(mine);
    add(mine);
  }
  for (const p of edits.added) add(p);
  for (const [key, c] of Object.entries(edits.changes)) if (!keys.has(key)) add(c.was);
  return out;
}

/** The usable form of a place, or why it is not one. */
function checked(p: Place): Place {
  const { items, rejected } = checkPlaces({ format: PLACES_FORMAT, version: VERSION, places: [p] });
  if (!items[0]) throw new Error(rejected[0]?.why ?? "not a place");
  return items[0];
}

export function addPlace(folder: string, given: Partial<Place>): Row {
  const p = checked({ ...(given as Place), source: "owner", source_id: randomUUID(), shown: true });
  const edits = editsOf(folder);
  mkdirSync(folder, { recursive: true });
  writeJSON(join(folder, "edits.json"), { ...edits, added: [...edits.added, p] });
  return p;
}

const FIELDS = ["name", "kind", "lat", "lon", "address", "district", "shown", "facts", "into"] as const;
export function changePlace(folder: string, key: string, given: Change): Row {
  const now = places(folder), at = now.find((p) => keyOf(p) === key);
  if (!at) throw new Error("There is no such place");
  const change = Object.fromEntries(Object.entries(given).filter(([k]) => (FIELDS as readonly string[]).includes(k))) as Change;
  if (change.into) {
    const to = now.find((p) => keyOf(p) === change.into);
    if (!to || change.into === key || to.into) throw new Error("It can only be merged into another place that stays");
  }
  const { edited: _, into: _i, ...bare } = at;
  checked({ ...bare, ...change });                              // refused before anything is written
  const edits = editsOf(folder), before = edits.changes[key];
  edits.changes[key] = { ...before, ...change, was: before?.was ?? bare };
  mkdirSync(folder, { recursive: true });
  writeJSON(join(folder, "edits.json"), edits);
  return places(folder).find((p) => keyOf(p) === key)!;
}

/** What goes on the website: shown and not merged away. A place takes what it lacks from those merged into it. */
export function publishable(folder: string) {
  const all = places(folder), merged = new Map<string, Row[]>();
  for (const p of all) if (p.into) merged.set(p.into, [...(merged.get(p.into) ?? []), p]);
  const list = all.filter((p) => p.shown && !p.into).map(({ edited: _, into: _i, ...p }) => {
    const from = merged.get(keyOf(p)) ?? [];
    return {
      ...p, address: p.address ?? from.find((q) => q.address)?.address ?? null, district: p.district ?? from.find((q) => q.district)?.district ?? null,
      facts: Object.assign({}, ...from.map((q) => q.facts), p.facts) as Record<string, string>,
    };
  });
  return checkPlaces({ format: PLACES_FORMAT, version: VERSION, places: list });
}

/** Writes places.json, unless nothing was ever read: an empty file would take the places off the website. */
export function writePlaces(folder: string, website: string): number | null {
  const { items } = publishable(folder);
  if (!items.length) return null;
  mkdirSync(website, { recursive: true });
  writeJSON(join(website, "places.json"), { format: PLACES_FORMAT, version: VERSION, places: items });
  return items.length;
}

/** How many places the website's file holds. */
export const writtenPlaces = (website: string) => readJSON<{ places?: unknown[] }>(join(website, "places.json"), {}).places?.length ?? 0;

export type Run = (command: string, args: string[]) => Promise<string>;
const run: Run = (command, args) => new Promise((done, fail) => execFile(command, args, { timeout: 30 * 60_000, maxBuffer: 1e7 }, (e, out, err) => (e ? fail(new Error(`${command} ${args.join(" ")}: ${err || e.message}`)) : done(out))));

const ENGINE = resolve(import.meta.dirname, "../../../map-engine-local");
const OSM = "https://download.geofabrik.de/asia/vietnam-latest.osm.pbf";
const BOX = "105.55,20.8,106.05,21.3";
const FILE: Record<From, string> = { osm: "vietnam-latest.osm.pbf", overture: "places.parquet", crawl: "hanoi_places.csv" };
/** Every address of the owner's list, of any kind, for the address search. */
export const ADDRESSES = "addresses.json";

/** Reads the places out of a map file, after fetching a new one when `fresh`. */
export async function load(folder: string, from: From, fresh: boolean, engine = process.env.GADA_MAP_ENGINE_DIR ?? ENGINE, exec: Run = run) {
  mkdirSync(folder, { recursive: true });
  const mine = join(folder, FILE[from]);
  // the owner's list is theirs to replace: there is nowhere to fetch a newer one from
  if (fresh && from !== "crawl") {
    const next = `${mine}.new`;
    if (from === "osm") await exec("curl", ["-fL", "--retry", "3", "-o", next, OSM]);
    else await exec(join(engine, "overture-venv/bin/overturemaps"), ["download", `--bbox=${BOX}`, "-f", "geoparquet", "--type=place", "-o", next]);
    renameSync(next, mine);
  }
  // until something was fetched here, the file the map engine already has
  const theirs = from === "crawl" ? resolve(folder, "../../hanoi-places/hanoi_places_full.csv") : join(engine, from === "osm" ? "code/map-engine/data/osm" : "overture-data", FILE[from]);
  const file = existsSync(mine) ? mine : theirs;
  if (!existsSync(file)) throw new Error(`There is no map file yet. Looked for ${mine} and ${theirs}`);
  const out = join(folder, `${from}.json`), next = `${out}.new`;
  const python = from === "crawl" ? "python3" : join(engine, from === "osm" ? "venv/bin/python" : "overture-venv/bin/python"), known = join(folder, ADDRESSES);
  await exec(python, ["-I", join(import.meta.dirname, "places.py"), from, file, next, ...(from === "crawl" ? [`${known}.new`] : [])]);
  // an empty answer is a broken file, not a city without places
  if (!(JSON.parse(readFileSync(next, "utf8")) as unknown[]).length) throw new Error("No place was read from the map file, so the earlier ones are kept");
  renameSync(next, out);
  if (from === "crawl") renameSync(`${known}.new`, known);
}

/** The requests of the Map tab. Reading a map takes minutes, so it is started and then asked after. */
export function placesApi(folder: string, reader: typeof load = load) {
  const busy: Partial<Record<From, boolean>> = {}, failed: Partial<Record<From, Detail>> = {};
  const updated = (from: From) => { const f = join(folder, `${from}.json`); return existsSync(f) ? statSync(f).mtimeMs : null; };
  const state = () => Object.fromEntries(SOURCES.map((s) => [s, { at: updated(s), busy: !!busy[s], failed: failed[s] }]));
  return async (path: string, query: URLSearchParams, method: string, body: () => Promise<string>): Promise<[number, unknown]> => {
    const post = method === "POST";
    if (path === "/collected/places" && !post) return [200, { places: places(folder), sources: state() }];
    if (path === "/collected/places/sources" && !post) return [200, { sources: state() }];
    if (path === "/collected/places/load" && post) {
      const from = query.get("source") as From, fresh = query.has("fresh");
      if (!SOURCES.includes(from)) return [400, {}];
      if (!busy[from]) {
        busy[from] = true; delete failed[from];
        void reader(folder, from, fresh)
          .catch((e) => { failed[from] = { module: "Map data", version: { osm: "OpenStreetMap", overture: "Overture", crawl: "Your list" }[from], step: fresh ? "Fetching and reading the map" : "Reading the map", input: { folder }, tried: [], why: (e as Error).message.split("\n")[0].slice(0, 300), raw: rawError(e), time: new Date().toISOString() }; })
          .finally(() => { busy[from] = false; });
      }
      return [200, { sources: state() }];
    }
    if (path === "/collected/places/edit" && post) {
      const given = JSON.parse(await body()) as { key?: string; change?: Change; add?: Partial<Place> };
      try { return [200, { place: given.add ? addPlace(folder, given.add) : changePlace(folder, given.key ?? "", given.change ?? {}) }]; }
      catch (e) { return [400, { detail: { module: "Map data", version: "Places", step: "Saving a change", input: given, tried: [], why: (e as Error).message, raw: rawError(e), time: new Date().toISOString() } satisfies Detail }]; }
    }
    return [404, {}];
  };
}
