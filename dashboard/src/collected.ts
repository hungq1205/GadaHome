/** Puts the collected posts in place of the made-up ones, and keeps what is changed by hand in this browser. */
import { age, change, db, doubts, type Field, type Folder, type Group, isListing, type Kind, KINDS, type Listing, type Match, type Post, type Seg, remember, setToday, subscribe, type Value } from "./data.ts";
import type { Candidate } from "../../backend/src/modules/locator/map-names/locate.ts";
import { ask, type Detail, detail, rawError } from "./errors.ts";
import { chosen } from "./modules.ts";
import { changedElsewhere, pull, saving, shared, store } from "./shared.ts";

type Spot = { lat: number | null; lon: number | null; match: string };
export type GivenPost = {
  key: string; kind: string; text: string; group: string; group_name: string; group_id: string; url: string | null; poster: string | null; photos: number;
  /** Day and time in Hanoi. The time is empty when it is not known. */
  collected: [string, string]; posted: [string, string] | null;
  /** Nothing has read it yet. */
  waiting?: boolean;
  /** Why the labeller was unsure. */
  review?: string;
  /** Links its photos are shown from. */
  pics?: string[];
  units: (Record<string, unknown> & { spot: Spot })[];
};
export type Given = { posts: GivenPost[] };

const DAY = 86400_000, SAVED = "gada-changes";
const daysAgo = (day: string, today: string) => Math.max(0, Math.round((Date.parse(today) - Date.parse(day)) / DAY));
const matchOf = (s: string) => (s[0].toUpperCase() + s.slice(1)) as Match;

/** Marks the words of the address, the district and the phone number where the post says them. */
function marked(text: string, listings: Listing[]): Seg[] {
  const found: { at: number; end: number; key: string; i: number }[] = [], low = text.toLowerCase();
  const shared = (key: string) => new Set(listings.map((l) => l.f[key]?.v)).size === 1;
  listings.forEach((l, i) => ["address", "phone", "district"].forEach((key) => {
    const v = l.f[key]?.v;
    if (typeof v !== "string" || (i > 0 && shared(key))) return;
    for (const words of key === "phone" ? v.split(", ") : [v]) {
      const at = low.length === text.length ? low.indexOf(words.toLowerCase()) : text.indexOf(words), end = at + words.length;
      if (at >= 0 && !found.some((f) => at < f.end && end > f.at)) { found.push({ at, end, key, i: shared(key) ? -1 : i }); l.f[key].quoted = true; }
    }
  }));
  const segs: Seg[] = []; let from = 0;
  for (const f of found.sort((a, b) => a.at - b.at)) { segs.push({ t: text.slice(from, f.at) }, { t: text.slice(f.at, f.end), key: f.key, i: f.i }); from = f.end; }
  return [...segs, { t: text.slice(from) }].filter((s) => s.t);
}

function toListing(id: string, { spot, type: _, phones, ...unit }: GivenPost["units"][number], doubt?: string): Listing {
  const f: Record<string, Field> = {};
  for (const [k, v] of Object.entries(unit)) {
    if (v === null || v === undefined || typeof v === "object") continue;
    f[k] = k.startsWith("price") && typeof v === "string" ? { v: null, raw: v } : { v: v as Value };
  }
  if (Array.isArray(phones) && phones.length) f.phone = { v: phones.join(", ") };
  const l: Listing = { id, f, match: matchOf(spot.match), status: "Review" };
  if (spot.lat !== null && spot.lon !== null) l.at = [spot.lat, spot.lon];
  if (doubt) l.doubt = doubt;
  l.status = doubts(l).length ? "Review" : "Published";
  return l;
}

/** `now` is the moment to count days back from, in Hanoi: ["2026-12-31", "18:00"]. */
export function putCollected(given: Given, now: [string, string]) {
  setToday(now[0], now[1]);
  const names = [...new Set(given.posts.map((p) => p.group))].sort();
  db.groups = names.map((key, id): Group => ({ key, id, name: given.posts.find((p) => p.group === key)!.group_name || key, link: "", fid: given.posts.find((p) => p.group === key && p.group_id)?.group_id ?? "", on: true, owner: null, folder: null }));
  db.groups.forEach((g) => { if (g.fid) g.link = g.fid; });
  Object.assign(db, { trash: [], strategy: "Assigned", auto: true, folders: [], accounts: [], single: null, blocked: new Set<string>(), scope: "all", real: true,
    stop: { known: 3, minutes: 5, posts: 100, age: 3 }, every: 180, from: 6, to: 24, expire: 30, gap: 0, collecting: false, visit: null, thumbs: false, refused: {}, log: [] });
  db.posts = given.posts.map((p, id): Post => {
    const kind = (p.kind in KINDS ? p.kind : "other") as Kind, day = daysAgo(p.collected[0], now[0]), time = p.collected[1], group = names.indexOf(p.group);
    const listings = isListing(kind) ? p.units.map((u, i) => toListing(`${id + 1}-${i}`, u, p.review)) : [];
    return {
      id: id + 1, key: p.key, day, time, group, kind, waiting: p.waiting, doubt: p.review, pics: p.pics, photos: p.photos, text: p.text, url: p.url, poster: p.poster, posted: p.posted && { day: daysAgo(p.posted[0], now[0]), time: p.posted[1] },
      seen: [{ group, day, time }], segs: marked(p.text, listings), listings,
      read: isListing(kind) ? [] : p.units.map(({ spot: _, type: _t, ...u }) => u),
    };
  });
  age();
  const at = (p: Post) => p.posted ?? p;
  db.posts.sort((a, b) => a.day - b.day || at(a).day - at(b).day || at(b).time.localeCompare(at(a).time));
}

/* What a person changed, by post. Kept in this browser until there is a database: a closed page must not lose it. */
type Kept = Pick<Post, "kind" | "listings" | "checked">;
type Setup = { groups: Group[]; folders: Folder[] };
const part = (p: Post): Kept => ({ kind: p.kind, listings: p.listings, ...(p.checked && { checked: true }) });
export function keepChanges(store: Pick<Storage, "getItem" | "setItem">) {
  const setup = (): Setup => ({ groups: db.groups, folders: db.folders }), untouched = JSON.stringify(setup());
  const initial = { strategy: "Assigned", auto: true };
  // when to visit, when to stop and when a listing expires
  const rules = () => ({ every: db.every, from: db.from, to: db.to, expire: db.expire, gap: db.gap, stop: { ...db.stop } }), asBefore = JSON.stringify(rules());
  remember();
  const first = new Map(db.posts.map((p) => [p.key!, JSON.stringify(part(p))]));
  try {
    const kept = JSON.parse(store.getItem(SAVED) ?? "{}") as { posts?: Record<string, Kept>; blocked?: string[]; setup?: Setup; trash?: Record<string, { at: number }>; rules?: ReturnType<typeof rules>; collecting?: boolean; thumbs?: boolean; log?: typeof db.log; refused?: typeof db.refused; visit?: typeof db.visit } & Partial<Pick<typeof db, "accounts" | "single" | "strategy" | "auto" | "modules">>;
    for (const k of ["accounts", "single", "strategy", "auto", "modules"] as const) if (kept[k] !== undefined) Object.assign(db, { [k]: kept[k] });
    for (const p of db.posts) if (kept.posts?.[p.key!]) Object.assign(p, kept.posts[p.key!]);
    const binned = (p: Post) => kept.trash?.[p.key!];
    db.trash = db.posts.filter(binned).map((post) => ({ post, at: binned(post)!.at })).sort((a, b) => b.at - a.at);
    db.posts = db.posts.filter((p) => !binned(p));
    db.blocked = new Set(kept.blocked ?? []);
    Object.assign(db, kept.rules);
    db.collecting = kept.collecting === true; db.visit = kept.visit ?? null; db.thumbs = kept.thumbs === true; db.refused = kept.refused ?? {}; db.log = kept.log ?? [];
    if (kept.setup) {
      const { groups, folders } = kept.setup, mine = db.groups;
      db.folders = folders;
      // a group of the posts keeps its place, whatever was collected since; one added by hand comes after them
      // one added by hand is found again by its link once posts were collected from it
      const name = (k: Group) => k.key ?? k.link;
      db.groups = [...mine.map((g) => ({ ...g, ...groups.find((k) => name(k) === g.key), key: g.key, id: g.id })), ...groups.filter((k) => !k.key && !mine.some((g) => g.key === name(k))).map((k, i) => ({ ...k, id: mine.length + i }))];
    }
  } catch { /* unreadable: start from what was collected */ }
  return () => {
    const trash = Object.fromEntries(db.trash.map((t) => [t.post.key!, { at: t.at, url: t.post.url || undefined }]));
    const posts = Object.fromEntries([...db.posts, ...db.trash.map((t) => t.post)].filter((p) => JSON.stringify(part(p)) !== first.get(p.key!)).map((p) => [p.key!, part(p)]));
    store.setItem(SAVED, JSON.stringify({ posts, blocked: [...db.blocked], ...(JSON.stringify(setup()) !== untouched && { setup: setup() }), ...(JSON.stringify(rules()) !== asBefore && { rules: rules() }), ...(db.collecting && { collecting: true }), ...(db.thumbs && { thumbs: true }),
      ...(db.accounts.length && { accounts: db.accounts }), ...(db.single !== null && { single: db.single }), ...(db.strategy !== initial.strategy && { strategy: db.strategy }),
      ...(db.auto !== initial.auto && { auto: db.auto }), ...(Object.keys(db.modules).length && { modules: db.modules }), ...(db.trash.length && { trash }) }));
  };
}

const VERSIONS: Record<string, string> = { "map-names": "Map names", list: "Your list", "map-engine": "Both maps", "map-engine-osm": "OpenStreetMap", "map-engine-overture": "Overture" };
/** Finds an address with the chosen version of the locator, through the local server. The answer says how it got there. */
export async function findSpot(address: string | null, district: string | null, by = chosen("locator"), all = false): Promise<{ spot?: Spot & { candidates?: Candidate[] }; detail: Detail }> {
  const q = new URLSearchParams(all ? { by, all: "1" } : { by });
  if (address) q.set("address", address);
  if (district) q.set("district", district);
  const r = await ask<Spot & { detail: Detail; candidates?: Candidate[] }>(`/collected/spot?${q}`, detail("Address to map", VERSIONS[by], "Finding an address", "", { input: { address, district } }));
  return r.ok ? { spot: r.ok, detail: r.ok.detail } : { detail: r.detail };
}

let stop = () => {};
/** False when there are none here: then the made-up posts stay. Run again, it finds every place anew; what was changed by hand stays. */
/** The page says how to show this: nothing here draws. */
export const says = { notSaved: (_: Detail) => {} };
export async function loadCollected() {
  // the shared choices come first: the posts are placed with the chosen version
  let keep: Pick<Storage, "getItem" | "setItem"> = localStorage;
  try {
    const kept = await pull(localStorage);
    if (kept.modules) db.modules = kept.modules as Record<string, string>;
    keep = store((d) => says.notSaved(d));
  } catch (e) { if (shared) { db.problem = detail("Dashboard", "shared settings", "Reading them", "The shared settings could not be read", { raw: rawError(e) }); return false; } }
  const r = await ask<Given>(`/collected/posts?by=${chosen("locator")}`, detail("Pipeline", "Collected files", "Reading the collected posts", ""));
  // 404: there are none here, which is no error
  if (!r.ok) { if (r.status !== 404) db.problem = r.detail; return false; }
  try {
    const t = new Date(Date.now() + 7 * 3600_000).toISOString(), { scope } = db, again = db.real;
    stop();
    putCollected(r.ok, [t.slice(0, 10), t.slice(11, 16)]);
    if (again) db.scope = scope;
    db.problem = null;
  } catch (e) { db.problem = detail("Pipeline", "Collected files", "Putting the posts on the page", "The posts arrived but could not be shown", { raw: rawError(e) }); return false; }
  stop = subscribe(keepChanges(keep));
  change(() => {});
  watch();
  return true;
}
let watching = false;
/** While the page is looked at, every 15 seconds: new posts, and another device's changes. */
function watch() {
  if (watching || !shared) return;
  watching = true;
  let stamp: number | undefined;
  const look = async () => {
    if (document.hidden || saving()) return;
    const r = await fetch("/collected/status"), now = r.ok ? ((await r.json()) as { stamp?: number }).stamp : undefined;
    const elsewhere = await changedElsewhere(), added = stamp !== undefined && now !== stamp;
    stamp = now;
    if ((elsewhere || added) && !saving()) await loadCollected();
  };
  const quietly = () => void look().catch(() => {});
  quietly();
  setInterval(quietly, 15_000);
  document.addEventListener("visibilitychange", quietly);
}
