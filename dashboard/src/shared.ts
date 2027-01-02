/** Keeps what the owner set up and changed on the computer that serves the page, so every device sees the same. */
import { db } from "./data.ts";
import { type Detail, detail, rawError } from "./errors.ts";

type Obj = Record<string, unknown>;
type Blob = { posts?: Obj; blocked?: string[] } & Obj;
export interface Patch { trash: Obj; posts: Obj; block: string[]; unblock: string[]; set: Obj; fill?: boolean; unlog?: string[]; relog?: object[] }
const PARTS = ["setup", "accounts", "single", "strategy", "auto", "modules", "rules", "collecting", "thumbs"];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** What differs between two saves: only that is sent. */
export function changes(was: Blob, is: Blob): Patch | null {
  const p: Patch = { trash: {}, posts: {}, block: (is.blocked ?? []).filter((n) => !was.blocked?.includes(n)), unblock: (was.blocked ?? []).filter((n) => !is.blocked?.includes(n)), set: {} };
  for (const key of new Set([...Object.keys(was.posts ?? {}), ...Object.keys(is.posts ?? {})]))
    if (!same(was.posts?.[key], is.posts?.[key])) p.posts[key] = is.posts?.[key] ?? null;
  const [a, b] = [(was.trash ?? {}) as Obj, (is.trash ?? {}) as Obj];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) if (!a[key] !== !b[key]) p.trash[key] = b[key] ?? null;
  for (const part of PARTS) if (!same(was[part], is[part])) p.set[part] = is[part] ?? null;
  return p.block.length || p.unblock.length || Object.keys(p.posts).length || Object.keys(p.trash).length || Object.keys(p.set).length ? p : null;
}

const URL_ = "/collected/state";
let rev = 0, blob: Blob = {}, waiting = 0, turn: Promise<unknown> = Promise.resolve();
export let shared = false;

async function call(body?: Patch) {
  const r = await fetch(URL_, body ? { method: "POST", headers: { "content-type": "application/json", "x-gada": "1" }, body: JSON.stringify(body) } : undefined);
  if (r.status === 401 && typeof location !== "undefined") location.reload();
  const got = (await r.json().catch(() => null)) as { rev?: number; data?: Blob; now?: number; detail?: Detail } | null;
  if (!r.ok || !got?.data) throw new Error(got?.detail?.raw ?? got?.detail?.why ?? `The server answered ${r.status}`);
  if (got.now) db.skew = got.now - Date.now();
  return got as { rev: number; data: Blob };
}
/** Before the posts are read. A browser that kept changes of its own hands them over once, without replacing any. */
export async function pull(local: Pick<Storage, "getItem" | "setItem">) {
  let got = await call();
  if (!local.getItem("gada-shared")) {
    const mine = JSON.parse(local.getItem("gada-changes") ?? "{}") as Blob;
    const modules = JSON.parse(local.getItem("gada-modules") ?? "{}") as Obj;
    if (Object.keys(modules).length) mine.modules = modules;
    const patch = changes({}, mine);
    if (patch) got = await call({ ...patch, fill: true });
    local.setItem("gada-shared", "1");                             // the old copy stays where it was
  }
  ({ rev, data: blob } = got);
  shared = true;
  return blob;
}
/** Looks like the browser's storage to `keepChanges`, and sends what changed. */
export const store = (failed: (d: Detail) => void) => ({
  getItem: () => JSON.stringify(blob),
  setItem: (_: string, value: string) => {
    const next = JSON.parse(value) as Blob, patch = changes(blob, next);
    if (!patch) return;
    const before = blob;
    blob = next; waiting++;
    turn = turn.then(async () => {
      try { const got = await call(patch); if (got.rev === rev + 1) rev = got.rev; }
      // taken back from what counts as sent, so the next change sends it again
      catch (e) { blob = before; failed(detail("Dashboard", "shared settings", "Saving a change", "The change is on this device only until the next save works", { raw: rawError(e) })); }
      finally { waiting--; }
    });
  },
});
/** An act that is not a difference between two saves, such as deleting log rows. False when it did not get there. */
export function send(act: Partial<Patch>, failed: (d: Detail) => void): Promise<boolean> {
  if (!shared) return Promise.resolve(true);
  waiting++;
  const done = turn.then(async () => {
    try { const got = await call({ trash: {}, posts: {}, block: [], unblock: [], set: {}, ...act }); blob = { ...blob, log: got.data.log }; if (got.rev === rev + 1) rev = got.rev; return true; }
    catch (e) { failed(detail("Dashboard", "shared settings", "Saving a change", "The change did not reach the computer", { raw: rawError(e) })); return false; }
    finally { waiting--; }
  });
  turn = done;
  return done;
}
/** A change of this device is still on its way. */
export const saving = () => waiting > 0;
/** True when another device changed something since. */
export const changedElsewhere = async () => !waiting && (await call()).rev !== rev && !waiting;
