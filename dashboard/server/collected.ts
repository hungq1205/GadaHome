/**
 * The collected posts, read from this computer and given only to the dashboard open on it.
 * They hold names and phone numbers, so they stay outside the repository and never go into the build.
 */
import type { FleetApi } from "./fleet.ts";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { type Candidate, createLocator, type NameMap, type Spot } from "../../backend/src/modules/locator/index.ts";
import { NEW_POSTS } from "./collect.ts";
import { programs } from "./programs.ts";
import { type Source as WebSource, website, writeWebsite, written } from "./website.ts";
import { placesApi, writePlaces, writtenPlaces } from "./places.ts";
import { listed } from "./listed.ts";
import type { WebHome } from "../src/export.ts";
import { stateFile } from "./state.ts";
import { districtEstimate, onlyDistrict } from "./map-engine.ts";
import { createEngineLocator, engineProblem, type Source } from "./map-engine.ts";
import { type Detail, rawError } from "../../backend/src/shared/detail.ts";
import type { Given, GivenPost } from "../src/collected.ts";

type Row = { source: string; source_row: number };
export type Collected = Row & { group?: string; poster?: string; url?: string; posted_at?: string | null; collected_at?: string; photos?: unknown[]; more_photos?: number; photo_count?: number; text: string };
export type Label = Row & { kind: string; posted_at?: string; text: string; listings?: Record<string, unknown>[]; /** Why a person should look: the labeller was unsure. */ review?: string };
/** A label of the newly collected posts: what the homes of a post share is on the post, and `listings` holds only what differs. */
export type NewLabel = Row & { type?: string; status?: string; review_reason?: string; posted_at?: string | null; text: string; listings?: Record<string, unknown>[]; [shared: string]: unknown };

/** The same shape as the older labels, with every field in each listing. A listing's own value wins over the post's. */
export function expand({ source, source_row, type, status, review_reason, posted_at, text, listings, kind: _, copy_of: _c, ...shared }: NewLabel): Label {
  const kind = type ?? "other";
  const one = (own: Record<string, unknown>) => {
    const extra = { ...(shared.extra as object | undefined), ...(own.extra as object | undefined) };
    return { ...shared, type: kind, ...own, ...(Object.keys(extra).length && { extra }) };
  };
  const units = listings?.length ? listings.map(one) : type && type !== "other" ? [one({})] : [];
  return { source, source_row, kind, text, posted_at: posted_at ?? undefined, listings: units, ...(status === "review" && { review: review_reason || "Unclear" }) };
}
/** The newest corrected copy of a file beside it, "-v2" and up, or the file itself. */
export function corrected(file: string) {
  const stem = basename(file, ".json"), dir = dirname(file);
  const copies = (existsSync(dir) ? readdirSync(dir) : []).flatMap((f) => { const v = f.startsWith(`${stem}-v`) && /^(\d+)\.json$/.exec(f.slice(stem.length + 2)); return v ? [{ f, v: Number(v[1]) }] : []; });
  return copies.length ? join(dir, copies.sort((a, b) => b.v - a.v)[0].f) : file;
}
/** One file for each day of labelling, beside the posts: labels-2027-01-01.json, or its corrected copy. */
export const labelFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => /^labels-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map((f) => corrected(join(dir, f))) : []);
type Locate = (address: string | null, district: string | null) => Spot;

/** A date in Hanoi as [day, time]. The time is empty when only the day is known. */
const hanoi = (s: string): [string, string] => { const t = new Date(Date.parse(s) + 7 * 3600_000).toISOString(); return [t.slice(0, 10), t.slice(11, 16)]; };
const known = (s?: string | null) => (s && !Number.isNaN(Date.parse(s)) ? s : null);

/** One post for each label. The day it was collected is in the name of its source when the post itself does not say. */
/** The most exact point map names can give, and otherwise the district's centre, also for a district only written in the address. */
export const bestEffort = (find: ReturnType<typeof createLocator>): ReturnType<typeof createLocator> => (address, district, note, all) => {
  const spot = find(address, district, note, all);
  if (spot.match !== "none" && !onlyDistrict(spot.name, address)) return spot;
  const estimate = districtEstimate(address, district);
  if (!estimate.name) return spot;
  note?.("Estimate", `nothing more exact, so the centre of ${estimate.name}`);
  for (const c of all ?? []) if (c.taken && onlyDistrict(c.name, address)) Object.assign(c, { taken: false, why: `${c.why}. Only the district, shown as an estimate` });
  return estimate;
};
/** A collected link is somebody else's text: a page is only ever pointed at Facebook's picture servers. */
const photoLink = (link: unknown): link is string => { try { const u = new URL(String(link)); return u.protocol === "https:" && u.hostname.endsWith(".fbcdn.net"); } catch { return false; } };
/** `fresh`: collected from the dashboard. Those with no label in `newer` wait to be read. */
export function joined(posts: Collected[], labels: Label[], locate: Locate, groups: { name: string; url: string }[] = [], fresh: Collected[] = [], newer: Label[] = []): Given {
  const key = (r: Row) => `${r.source}:${r.source_row}`, of = new Map(posts.map((p) => [key(p), p]));
  const read = new Map(newer.map((e) => [key(e), e])), crawled = new Set(fresh.map(key));
  const rest = fresh.map((p): Label => read.get(key(p)) ?? { source: p.source, source_row: p.source_row, kind: "other", text: p.text, listings: [] });
  for (const p of fresh) of.set(key(p), p);
  return {
    posts: [...labels, ...rest].map((e): GivenPost => {
      const p = of.get(key(e)), at = known(p?.collected_at), posted = known(e.posted_at ?? p?.posted_at), day = e.source.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      return {
        key: key(e), kind: e.kind, text: e.text, group: p?.group ?? "", group_name: groups.find((g) => p?.group && g.url.toLowerCase().replace(/\/$/, "").endsWith(`/groups/${p.group.toLowerCase()}`))?.name ?? "",
        ...(crawled.has(key(e)) && { pics: (p!.photos ?? []).filter(photoLink), ...(!read.has(key(e)) && { waiting: true }) }), ...(e.review && { review: e.review }), group_id: p?.url?.match(/groups\/(\d+)/)?.[1] ?? (/^\d+$/.test(p?.group ?? "") ? p!.group! : ""), url: p?.url ?? null, poster: p?.poster ?? null,
        // only how many: opening the links would ask Facebook for them
        photos: p?.photo_count ?? (p?.photos?.length ?? 0) + (p?.more_photos ?? 0),
        collected: at ? hanoi(at) : [day ?? (posted ? hanoi(posted)[0] : "1970-01-01"), ""], posted: posted ? hanoi(posted) : null,
        units: (e.listings ?? []).map((u) => ({ ...u, spot: locate(...place(u)) })),
      };
    }),
  };
}

const place = (u: Record<string, unknown>) => [(u.address as string) ?? null, (u.district as string) ?? null] as const;
/** The map engine answers one question at a time, so every place of the posts is asked first. */
async function askedFirst(labels: Label[], locate: ReturnType<typeof createEngineLocator>, known: Map<string, Promise<Spot>>): Promise<Locate> {
  const all = new Map(labels.flatMap((e) => (e.listings ?? []).map((u) => [JSON.stringify(place(u)), place(u)] as const))), found = new Map<string, Spot>(), todo = [...all];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let x = todo.pop(); x; x = todo.pop()) {
      // an address is asked once, also when two pages load at the same time or the posts are built again
      const [key, of] = x;
      let asked = known.get(key);
      if (!asked) known.set(key, asked = locate(...of));
      try { found.set(key, await asked); }
      catch (e) { known.delete(key); todo.length = 0; throw new Error(`Looking up "${of[0]}": ${(e as Error).message}`, { cause: e }); }
    }
  }));
  return (...of) => found.get(JSON.stringify(of))!;
}

/** The versions of the search that ask the map engine, and the map data each reads. */
const ENGINE: Record<string, { source: Source; label: string }> = { "map-engine": { source: "both", label: "Both maps" }, "map-engine-osm": { source: "osm", label: "OpenStreetMap" }, "map-engine-overture": { source: "overture", label: "Overture" } };

/** The body of a change, up to a size no honest one reaches. */
const text = (req: IncomingMessage) => new Promise<string>((done, fail) => {
  let body = "";
  req.setEncoding("utf8").on("data", (d: string) => { body += d; if (body.length > 8e6) { fail(new Error("The change is too large")); req.destroy(); } }).on("end", () => done(body)).on("error", fail);
});
type Extra = { state?: ReturnType<typeof stateFile>; programs?: ReturnType<typeof programs>; /** Tries whether a marked account reads again. */ check?: (user: string) => Promise<{ ok: boolean; why: string }>; /** What is being read now. */ status?: () => unknown; /** The Machines page's requests. */ fleet?: FleetApi };
/** Where the collected posts are: GADA_COLLECTED, or the folder `collected` beside the repository. */
export const COLLECTED = process.env.GADA_COLLECTED ?? resolve(import.meta.dirname, "../../../collected");
export function serveCollected(dir = COLLECTED, engine = process.env.GADA_MAP_ENGINE ?? "http://127.0.0.1:8080", /** The caller has checked a password, so any name of this computer is fine. */ checked = false, { state = stateFile(), programs: run = programs(engine), check, status, fleet }: Extra = {}) {
  const files = ["facebook-posts-merged.json", "extractions-621.json"].map((f) => corrected(join(dir, f)));
  const list = join(dir, "../groups.json");                    // the names of the groups, when it is there
  const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
  let locate: Locate | undefined, named: NameMap | undefined, made = "", body = "";
  const mapNames = () => (named ??= read(resolve(import.meta.dirname, "../../extractor/address-rules/geo.json")) as NameMap);
  const locator = () => (locate ??= bestEffort(createLocator(mapNames())));
  const engines = Object.fromEntries(Object.entries(ENGINE).map(([id, e]) => [id, createEngineLocator(engine, e.source)]));
  // what each choice of map data has answered, until the engine is started or stopped
  const known = Object.fromEntries(Object.keys(ENGINE).map((id) => [id, new Map<string, Promise<Spot>>()]));
  let nearby: ReturnType<typeof placesApi> | undefined;
  const list_ = listed(join(dir, "places"), mapNames);
  const withList = (find: Locate): Locate => (address, district) => list_.better(find(address, district), address, district);
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (!url.pathname.startsWith("/collected/")) return next();
    const answer = (code: number, text: string) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(text); };
    // another site open in the same browser may not read them
    const host = req.headers.host ?? "", site = req.headers["sec-fetch-site"];
    if ((!checked && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) || (site && site !== "same-origin" && site !== "none")) return answer(403, "{}");
    const by = url.searchParams.get("by") ?? "map-names";
    if (by !== "map-names" && !Object.hasOwn(ENGINE, by)) return answer(400, "{}");
    const byEngine = engines[by];
    const detail: Detail = { module: "Pipeline", version: "Collected files", step: "Reading the collected posts", input: { folder: dir, files: files.map((f) => basename(f)), "address to map": by }, tried: [], why: "", time: new Date().toISOString() };
    try {
      if (url.pathname === "/collected/modules") return answer(200, JSON.stringify({ "map-engine": await engineProblem(engine) }));
      if (url.pathname === "/collected/state") {
        Object.assign(detail, { module: "Dashboard", version: "shared settings", step: req.method === "POST" ? "Saving a change" : "Reading them", input: {} });
        return answer(200, JSON.stringify({ ...(req.method === "POST" ? state.patch(JSON.parse(await text(req))) : state.read()), now: Date.now() }));
      }
      if (url.pathname === "/collected/programs") return answer(200, JSON.stringify(await run.list()));
      const act = /^\/collected\/programs\/([a-z-]+)\/(start|stop)$/.exec(url.pathname);
      if (act && req.method === "POST") { const wrong = await run.act(act[1], act[2]); Object.values(known).forEach((m) => m.clear()); return answer(wrong ? 500 : 200, JSON.stringify(wrong ? { detail: wrong } : {})); }
      if (url.pathname === "/collected/check" && req.method === "POST" && check) return answer(200, JSON.stringify(await check(url.searchParams.get("user") ?? "")));
      if (url.pathname.startsWith("/collected/places")) {
        const [code, body] = await (nearby ??= placesApi(join(dir, "places")))(url.pathname, url.searchParams, req.method ?? "GET", () => text(req));
        return answer(code, JSON.stringify(body));
      }
      if (url.pathname.startsWith("/collected/fleet") && fleet) {
        Object.assign(detail, { module: "Dashboard", version: "Machines", step: req.method === "POST" ? "Saving a change" : "Reading them", input: {} });
        const [code, body] = await fleet(url.pathname, req.method ?? "GET", () => text(req));
        return answer(code, JSON.stringify(body));
      }
      if (url.pathname === "/collected/website") {
        const folder = process.env.GADA_WEBSITE ?? resolve(import.meta.dirname, "../../web/public/data");
        let rejected: unknown[] = [];
        Object.assign(detail, { module: "Exporter", version: "Website files", step: req.method === "POST" ? "Writing the files" : "Reading what was written", input: { folder } });
        if (req.method === "POST") {
          const { homes } = JSON.parse(await text(req)) as { homes: WebHome[] }, more = join(dir, NEW_POSTS);
          const posts = [...read(files[0]) as Collected[], ...(existsSync(more) ? (read(more) as Collected[]) : [])];
          const of = new Map<string, WebSource>(posts.map((p) => [`${p.source}:${p.source_row}`, p]));
          const made = website(homes, (key) => of.get(key), photoLink);
          writeWebsite(folder, made.homes);
          rejected = made.rejected;
          writePlaces(join(dir, "places"), folder);
        }
        return answer(200, JSON.stringify({ ...written(folder), rejected, places: writtenPlaces(folder) }));
      }
      if (req.method === "POST") return answer(404, "{}");
      if (url.pathname === "/collected/status" && status) return answer(200, JSON.stringify(status()));
      if (url.pathname === "/collected/spot") {
        const address = url.searchParams.get("address"), district = url.searchParams.get("district");
        Object.assign(detail, { module: "Address to map", version: ENGINE[by]?.label ?? "Map names", step: "Finding an address", input: { address, district } });
        const candidates: Candidate[] | undefined = url.searchParams.has("all") ? [] : undefined;
        const note = (what: string, result: string) => detail.tried.push({ what, result });
        const first = await (byEngine ?? locator())(address, district, note, candidates);
        // the Playground asks with every candidate: a typed search, so spelling is forgiven there
        const spot = list_.better(first, address, district, note, candidates, !!candidates);
        detail.why = spot.match === "none" ? (address ? "No name in the address leads to one place" : "There is no address and no district") : `Found as ${spot.match}`;
        return answer(200, JSON.stringify({ ...spot, detail, candidates }));
      }
      if (!files.every((f) => existsSync(f))) return answer(404, "{}");
      if (url.pathname !== "/collected/posts") return answer(404, "{}");
      // what was removed for good is left out; the collected files themselves are never changed
      const gone = new Set(state.read().data.gone);
      const more = join(dir, NEW_POSTS), fresh = existsSync(more) ? (read(more) as Collected[]) : [];
      const labelled = labelFiles(dir);
      const now = [by, gone.size, list_.stamp(), ...[...files, ...(fresh.length ? [more] : []), ...labelled].map((f) => statSync(f).mtimeMs)].join();
      if (now !== made) { const labels = read(files[1]) as Label[], newer = labelled.flatMap((f) => (read(f) as NewLabel[]).map(expand)), all = joined(read(files[0]), labels, withList(byEngine ? await askedFirst([...labels, ...newer], byEngine, known[by]) : locator()), existsSync(list) ? read(list) : [], fresh, newer); body = JSON.stringify({ ...all, posts: all.posts.filter((p) => !gone.has(p.key) && !(p.url && gone.has(p.url))) }); made = now; }
      answer(200, body);
    } catch (e) { console.error("The dashboard's server could not answer:", (e as Error).message); answer(500, JSON.stringify({ detail: { ...detail, why: `It stopped with an error: ${(e as Error).message}`, raw: rawError(e) } })); }
  };
}
