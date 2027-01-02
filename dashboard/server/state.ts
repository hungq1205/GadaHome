/** What the owner set up and changed, shared by every device. A file only this user can read, outside the repository. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const STATE = process.env.GADA_STATE_FILE ?? join(homedir(), ".config/gada-dashboard/state.json");
type Obj = Record<string, unknown>;
export interface Data { posts?: Obj; blocked?: string[]; /** Deleted, and when. */ trash?: Record<string, { at: number; url?: string }>; /** Removed for good: their ids and links, nothing else. */ gone?: string[]; [part: string]: unknown }
/** A device sends only what it changed, so two devices do not wipe each other. `fill` adds only what is not there yet. */
export interface Patch { trash?: Record<string, { url?: string } | null>; posts?: Obj; block?: string[]; unblock?: string[]; set?: Obj; fill?: boolean; /** Log rows deleted, as `rowOf` names them. */ unlog?: string[]; /** Deleted log entries put back. */ relog?: Obj[] }

const PARTS = ["setup", "accounts", "single", "strategy", "auto", "modules", "rules", "collecting", "visit", "thumbs", "refused", "runs", "reads", "log"];
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

const KEEP = 7 * 86400_000;

/** What has been in the trash for a week is removed: its changes too. Only its id and link stay, so it is not shown again. */
export function purge(data: Data, now: number): Data | null {
  const old = Object.entries(data.trash ?? {}).filter(([, t]) => now - t.at >= KEEP);
  if (!old.length) return null;
  const trash = { ...data.trash }, posts = { ...data.posts };
  for (const [key] of old) { delete trash[key]; delete posts[key]; }
  return { ...data, trash, posts, gone: [...new Set([...(data.gone ?? []), ...old.flatMap(([key, t]) => (t.url ? [key, t.url] : [key]))])] };
}

/** A row of the log: one visit with all that happened in it, or one thing that happened between visits. */
export const rowOf = (e: { at?: unknown; session?: unknown }) => (e.session ? `v:${e.session}` : `e:${e.at}`);

/** A machine has one account. When two claim it, as from two devices at once, the one that had it keeps it. */
function oneEach(accounts: Obj[], was: Obj[]) {
  const holder = new Map<unknown, unknown>();
  for (const a of accounts) if (a.machine && was.some((w) => w.id === a.id && w.machine === a.machine)) holder.set(a.machine, a.id);
  return accounts.map((a) => {
    if (!a.machine) return a;
    if (!holder.has(a.machine)) holder.set(a.machine, a.id);
    const { machine, ...rest } = a;
    return holder.get(machine) === a.id ? a : rest;
  });
}

export function merge(data: Data, p: Patch, now = Date.now()): Data {
  const next: Data = { ...data }, posts = { ...(data.posts ?? {}) };
  for (const [key, v] of Object.entries(isObj(p.posts) ? p.posts : {})) {
    if (key === "__proto__" || data.gone?.includes(key) || (p.fill && key in posts)) continue;
    if (v === null) delete posts[key]; else posts[key] = v;
  }
  next.posts = posts;
  const trash = { ...(data.trash ?? {}) };
  for (const [key, v] of Object.entries(isObj(p.trash) ? p.trash : {})) {
    if (key === "__proto__" || data.gone?.includes(key)) continue;
    // the day of deleting is this computer's, never the device's
    if (v === null) delete trash[key]; else trash[key] ??= { at: now, url: typeof v.url === "string" ? v.url : undefined };
  }
  if (Object.keys(trash).length) next.trash = trash; else delete next.trash;
  next.blocked = [...new Set([...(data.blocked ?? []), ...(p.block ?? [])])].filter((n) => !p.unblock?.includes(n));
  for (const part of PARTS) {
    if (!isObj(p.set) || !(part in p.set) || (p.fill && part in data)) continue;
    if (p.set[part] === null) delete next[part]; else next[part] = p.set[part];
  }
  if (Array.isArray(next.accounts)) next.accounts = oneEach(next.accounts as Obj[], (data.accounts ?? []) as Obj[]);
  // the log grows on this computer while a page is open, so a page names what goes and never sends the whole log
  if (p.unlog?.length || p.relog?.length) {
    const log = ((data.log ?? []) as Obj[]).filter((e) => !p.unlog?.includes(rowOf(e))), have = new Set(log.map((e) => JSON.stringify(e)));
    const back = (p.relog ?? []).filter((e) => isObj(e) && typeof e.at === "number" && typeof e.type === "string" && typeof e.text === "string" && !have.has(JSON.stringify(e)) && !!have.add(JSON.stringify(e)));
    next.log = [...log, ...back].sort((a, b) => (a.at as number) - (b.at as number)).slice(-600);
  }
  return next;
}

export function stateFile(path = STATE, now = Date.now) {
  const load = (): { rev: number; data: Data } => {
    try { return JSON.parse(readFileSync(path, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return { rev: 0, data: {} }; throw e; }   // an unreadable file is never written over
  };
  const save = (next: { rev: number; data: Data }) => {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(`${path}.new`, JSON.stringify(next), { mode: 0o600 });
      renameSync(`${path}.new`, path);
      return next;
  };
  const read = () => { const s = load(), purged = purge(s.data, now()); return purged ? save({ rev: s.rev + 1, data: purged }) : s; };
  return {
    read,
    patch(p: Patch) { const { rev, data } = read(); return save({ rev: rev + 1, data: merge(data, p, now()) }); },
  };
}
