/** Posts by when they were collected, or posted, down to the minute. Times are Hanoi's, as the posts have them. */
import { db, type Post, tally } from "./data.ts";
import { dateOf } from "./export.ts";

export const WHENS = { all: "Any time", hour: "Last hour", day: "Last 24 hours", week: "Last 7 days", range: "From – to" } as const;
export type TimeFilter = { when: keyof typeof WHENS; from: string; to: string; by: "collected" | "posted" };
export const ANY: TimeFilter = { when: "all", from: "", to: "", by: "collected" };
const HOURS = { hour: 1, day: 24, week: 168 };

/** "2026-12-24T10:24", which sorts as text. */
const minute = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 16);

export function inTime(p: Post, f: TimeFilter, now = Date.now() + db.skew) {
  if (f.when === "all") return true;
  const [from, to] = f.when === "range" ? [f.from, f.to] : [minute(now - HOURS[f.when] * 3600_000), ""];
  if (f.when === "range" && !from && !to) return true;
  // collected more than once: any of the times counts, as in the export
  const times = f.by === "posted" ? (p.posted ? [p.posted] : []) : p.seen;
  return times.some((s) => { const at = `${dateOf(s.day)}T${s.time || "00:00"}`; return (!from || at >= from) && (!to || at <= to); });
}
export const describe = (f: TimeFilter) => (f.when === "all" ? "" : `${f.by === "posted" ? "Posted" : "Collected"} ${f.when === "range" ? `${f.from.replace("T", " ") || "the start"} to ${f.to.replace("T", " ") || "now"}` : WHENS[f.when].toLowerCase()}`);

/** When a post was written, or when it was collected where that is not known. */
export const written = (p: Post) => p.posted ?? p;
/** Which time a list is ordered by, and which way. */
export type Order = { by: "posted" | "crawled"; newest: boolean };
/** A heading pressed: newest first, then oldest first, then no order. */
export const nextOrder = (now: Order | null, by: Order["by"]): Order | null => (now?.by !== by ? { by, newest: true } : now.newest ? { by, newest: false } : null);
/** Sorts posts by one of the two times. `day` counts back from today. A post with no time of posting goes last either way. */
export const byTime = ({ by, newest }: Order) => (a: Post, b: Post) => {
  const x = by === "posted" ? a.posted : a, y = by === "posted" ? b.posted : b;
  if (!x || !y) return x ? -1 : y ? 1 : 0;
  return (newest ? 1 : -1) * (x.day - y.day || y.time.localeCompare(x.time));
};

/** Reading now, on and between visits, or switched off. */
export const runState = (busy: boolean, on: boolean) => (busy ? "Running" : on ? "Resting" : "Stopped");
/** When any account last ran, or else when the last visit began. */
export const latest = (runs: Record<string, { at: number }>, visit: number | null) => Object.values(runs).reduce<number | null>((a, r) => Math.max(a ?? 0, r.at), null) ?? visit;
/** The same for the accounts switched on. The visit speaks only while no account has a run of its own. */
export const latestOf = (runs: Record<string, { at: number }>, on: string[], visit: number | null) =>
  latest(Object.fromEntries(Object.entries(runs).filter(([user]) => on.includes(user))), Object.keys(runs).length ? null : visit);
/** How long ago a moment was, both in the serving computer's time. */
export function ago(at: number, now: number) {
  const min = Math.floor((now - at) / 60_000);
  return min < 1 ? "<1m" : min < 60 ? `${min}m` : min < 48 * 60 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)}d`;
}
/** The chart by hour, oldest first: the last 24 hours, each by when its posts were collected. */
export function byHour(posts: Post[], now = Date.now() + db.skew, hours = 24) {
  return Array.from({ length: hours }, (_, i) => hours - 1 - i).map((h) => {
    const at = minute(now - h * 3600_000).slice(0, 13);
    return { at, hour: at.slice(11), ...tally(posts.filter((p) => `${dateOf(p.day)}T${(p.time || "00:00").slice(0, 2)}` === at)) };
  });
}
