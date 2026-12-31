/** What the owner set up and changed, shared by every device. A file only this user can read, outside the repository. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const STATE = process.env.GADA_STATE_FILE ?? join(homedir(), ".config/gada-dashboard/state.json");
type Obj = Record<string, unknown>;
export interface Data { posts?: Obj; blocked?: string[]; [part: string]: unknown }
/** A device sends only what it changed, so two devices do not wipe each other. `fill` adds only what is not there yet. */
export interface Patch { posts?: Obj; block?: string[]; unblock?: string[]; set?: Obj; fill?: boolean }

const PARTS = ["setup", "accounts", "single", "strategy", "auto", "modules"];
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

export function merge(data: Data, p: Patch): Data {
  const next: Data = { ...data }, posts = { ...(data.posts ?? {}) };
  for (const [key, v] of Object.entries(isObj(p.posts) ? p.posts : {})) {
    if (key === "__proto__" || (p.fill && key in posts)) continue;
    if (v === null) delete posts[key]; else posts[key] = v;
  }
  next.posts = posts;
  next.blocked = [...new Set([...(data.blocked ?? []), ...(p.block ?? [])])].filter((n) => !p.unblock?.includes(n));
  for (const part of PARTS) {
    if (!isObj(p.set) || !(part in p.set) || (p.fill && part in data)) continue;
    if (p.set[part] === null) delete next[part]; else next[part] = p.set[part];
  }
  return next;
}

export function stateFile(path = STATE) {
  const read = (): { rev: number; data: Data } => {
    try { return JSON.parse(readFileSync(path, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return { rev: 0, data: {} }; throw e; }   // an unreadable file is never written over
  };
  return {
    read,
    patch(p: Patch) {
      const { rev, data } = read(), next = { rev: rev + 1, data: merge(data, p) };
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(`${path}.new`, JSON.stringify(next), { mode: 0o600 });
      renameSync(`${path}.new`, path);
      return next;
    },
  };
}
