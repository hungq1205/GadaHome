/**
 * Exporting posts. What is exported is the same for every place it can go; an exporter only says how it gets there.
 * To add a place, write an Exporter and put it in EXPORTERS: the page lists what is there.
 */
import { dayOf, doubts, groupName, isListing, type Listing, type Post, type Value } from "./data.ts";

export type Format = "CSV" | "JSON";
/** Days as 2026-12-31, both included. Null means all time. */
export type Span = { from: string; to: string } | null;
export type ExportRoom = { room: number; status: string; missing: string[]; lat: number | null; lon: number | null; place_match: string; fields: Record<string, Value> };
export type ExportPost = { post_id: number; kind: string; group: string; first_collected: string; last_collected: string; posted: string; poster: string; url: string; photos: number; text: string; rooms: ExportRoom[]; /** What was read from a post that offers no home. Only in JSON. */ read: Record<string, unknown>[] };
export interface Exporter {
  id: string;
  label: string;
  /** False while it is switched off: shown, but it cannot be chosen. */
  ready: boolean;
  /** Empty when the place takes the posts as they are. */
  formats: Format[];
  send: (posts: ExportPost[], format: Format) => Promise<void>;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** The date of a day, counted back from today. */
export const dateOf = (day: number) => { const d = dayOf(day); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** Posts collected at least once in the time given, in the groups given. */
export const collectedIn = (posts: Post[], span: Span, ids: Set<number> | null = null) =>
  posts.filter((p) => p.seen.some((s) => (!ids || ids.has(s.group)) && (!span || (dateOf(s.day) >= span.from && dateOf(s.day) <= span.to))));

const room = (l: Listing, i: number): ExportRoom => {
  const fields: Record<string, Value> = {};
  for (const [k, f] of Object.entries(l.f)) {
    if (f.v !== null) fields[k] = f.v;
    else if (f.raw) fields[`${k}_text`] = f.raw;                  // a hidden price such as "5x", as written
  }
  return { room: i + 1, status: l.status, missing: doubts(l).map((d) => d.reason.replace("No ", "")), lat: l.at?.[0] ?? null, lon: l.at?.[1] ?? null, place_match: l.picked ? "Picked" : l.match, fields };
};
export const toExport = (p: Post): ExportPost => {
  const at = (s: { day: number; time: string }) => `${dateOf(s.day)} ${s.time}`.trim();
  return { post_id: p.id, kind: p.kind, group: groupName(p.group), first_collected: at(p.seen.at(-1)!), last_collected: at(p.seen[0]), posted: p.posted ? at(p.posted) : "", poster: p.poster ?? "", url: p.url ?? "", photos: p.photos, text: p.text, rooms: p.waiting || p.failed ? [] : p.listings.map(room), read: p.read ?? [] };
};

/** One published home, as the server is told of it. The server has the post's words, photos and link. */
export type WebHome = { key: string; unit: number; kind: string; fields: Record<string, Value>; lat: number; lon: number; match: string; posted: string | null; group: string; poster: string | null };
/** Published homes only, and none whose number is blocked. */
export const websiteHomes = (posts: Post[], blocked: Set<string> = new Set()): WebHome[] => posts.flatMap((p) => (!p.key || p.waiting || p.failed || !isListing(p.kind) ? [] : p.listings.flatMap((l, unit): WebHome[] => {
  const key = p.key!;
  const phone = String(l.f.phone?.v ?? "");
  if (l.status !== "Published" || !l.at || blocked.has(phone) || phone.split(",").some((n) => blocked.has(n.trim()))) return [];
  const fields = Object.fromEntries(Object.entries(l.f).flatMap(([k, f]) => (f.v !== null ? [[k, f.v]] : f.raw ? [[k, f.raw]] : [])));
  const at = p.posted ?? p.seen.at(-1)!;
  return [{ key, unit, kind: p.kind, fields, lat: l.at[0], lon: l.at[1], match: l.picked ? "building" : l.match.toLowerCase(), posted: `${dateOf(at.day)}T${at.time || "00:00"}:00+07:00`, group: groupName(p.group), poster: p.poster ?? null }];
})));

/** A sheet runs text that starts like a formula, and post text comes from strangers. */
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (typeof v === "string" && /^\s*[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Spaces keep a sheet from reading a phone number as a number and dropping its first 0. */
const phone = (v: Value) => (typeof v === "string" ? v.replace(/\b(0\d{3})(\d{3})(\d{3})\b/g, "$1 $2 $3") : v);

/** One line for each room, with its post repeated. A post without a room has one line. */
export function toCSV(posts: ExportPost[]) {
  const keys = [...new Set(posts.flatMap((p) => p.rooms.flatMap((r) => Object.keys(r.fields))))];
  const head = ["post_id", "room", "kind", "status", "missing", "group", "first_collected", "last_collected", "posted", "poster", "url", ...keys, "lat", "lon", "place_match", "photos", "text"];
  const lines = posts.flatMap((p) => (p.rooms.length ? p.rooms : [null]).map((r) => [
    p.post_id, r?.room, p.kind, r?.status, r?.missing.join(", "), p.group, p.first_collected, p.last_collected, p.posted, p.poster, p.url,
    ...keys.map((k) => (k === "phone" ? phone(r?.fields[k] ?? null) : r?.fields[k])), r?.lat, r?.lon, r?.place_match, p.photos, p.text,
  ]));
  // the mark at the start tells Excel the letters are UTF-8, so Vietnamese opens right
  return "\uFEFF" + [head, ...lines].map((l) => l.map(cell).join(",")).join("\r\n") + "\r\n";
}
export const toJSON = (posts: ExportPost[]) => JSON.stringify(posts, null, 2) + "\n";

const now = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`; };
/** Saves a file through the browser. Nothing leaves this computer. */
const file: Exporter = {
  id: "file", label: "File", ready: true, formats: ["CSV", "JSON"],
  send: async (posts, format) => {
    const body = format === "CSV" ? toCSV(posts) : toJSON(posts);
    const url = URL.createObjectURL(new Blob([body], { type: format === "CSV" ? "text/csv;charset=utf-8" : "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `gada-posts-${now()}.${format.toLowerCase()}`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
};
/** Switched off. It will hand the posts to an application that puts them into the GadaHome database. */
const database: Exporter = {
  id: "database", label: "GadaHome database", ready: false, formats: [],
  send: async () => { throw new Error("The database is switched off"); },
};
export const EXPORTERS: Exporter[] = [file, database];
