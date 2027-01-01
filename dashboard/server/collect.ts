/**
 * Collects on the owner's schedule while the switch is on. The reader of Facebook and its logins are outside this
 * repository, in `rae-ubuntu` beside it: here is only when it runs, what it is told, and what is done with its answer.
 * It stops at the first refusal and turns the switch off; nothing is retried and no other account takes over.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { Detail } from "../../backend/src/shared/detail.ts";
import { lookUp, type Visit } from "../src/data.ts";
import type { Collected } from "./collected.ts";
import type { stateFile } from "./state.ts";

/** What was collected from the dashboard. The two first files are never written. */
export const NEW_POSTS = "facebook-posts-new.json";

type Group = { key?: string; id: number; name: string; link: string; fid: string; on: boolean; owner: number | null; gone?: boolean };
type Account = { id: number; name: string; on: boolean; user: string };
export type Job = { accounts: { name: string; user: string; groups: { key: string; name: string; link: string; fid: string }[] }[]; limit: number; minutes: number; known_in_row: number; age_days: number; known_ids: string[]; known_texts: string[] };
export type Line = { post?: { post_id: string; text: string; author_name?: string | null; created_time?: string | null; permalink?: string | null; image_urls?: string[] }; group?: string; at?: string; held?: string; read?: string; why?: string; stop?: string; network?: boolean };
/** Runs the reader: every line it prints goes to `line`. Resolves when it has ended, with its exit code. */
export type Reader = (job: Job, line: (l: Line) => void, off: AbortSignal) => Promise<{ code: number | null; log: string }>;

const FOLDER = resolve(import.meta.dirname, "../../../rae-ubuntu");
export const reader: Reader = (job, line, off) => new Promise((done, fail) => {
  const python = join(FOLDER, ".venv/bin/python"), script = join(FOLDER, "result/run_groups.py");
  if (!existsSync(python) || !existsSync(script)) return fail(new Error(`There is no reader at ${FOLDER}`));
  const child = spawn(python, [script], { cwd: join(FOLDER, "result"), signal: off });
  let log = "";
  child.stderr.on("data", (d) => { log = (log + d).slice(-4000); });
  createInterface({ input: child.stdout }).on("line", (text) => { try { line(JSON.parse(text)); } catch { log += `\nunreadable line`; } });
  child.on("error", (e) => { if (!off.aborted) fail(e); });
  child.on("close", (code) => done({ code, log }));
  child.stdin.on("error", () => {});
  child.stdin.end(JSON.stringify(job));
});

/** Who reads which group, as the page shows it. A group added by hand, and one of the collected posts, each once. */
export function plan(data: Record<string, unknown>, posts: Collected[]) {
  const saved = (data.setup as { groups?: Group[] } | undefined)?.groups;
  const groups = saved ?? [...new Set(posts.map((p) => p.group ?? ""))].filter(Boolean).map((key, id): Group => ({ key, id, name: key, link: key, fid: /^\d+$/.test(key) ? key : "", on: true, owner: null }));
  const accounts = ((data.accounts as Account[] | undefined) ?? []).filter((a) => a.on);
  const strategy = (data.strategy as string) ?? "Assigned", held: string[] = [];
  const mine = new Map<number, Job["accounts"][number]>();
  groups.filter((g) => g.on && !g.gone).forEach((g, i) => {
    const a = strategy === "Round robin" ? accounts[i % accounts.length] : accounts.find((x) => x.id === (strategy === "Single" ? data.single : g.owner));
    if (!a) return void held.push(`${g.name}: no account reads it`);
    const link = g.link || g.key || "";
    // a number the page made up while it could not ask Facebook is not the group's
    const fid = !/^\d+$/.test(link) && g.fid === lookUp(link).fid ? "" : g.fid;
    const of = mine.get(a.id) ?? mine.set(a.id, { name: a.name, user: a.user, groups: [] }).get(a.id)!;
    of.groups.push({ key: g.key ?? link, name: g.name, link, fid });
  });
  return { accounts: [...mine.values()], held };
}

/** Hours of the day in Hanoi, and minutes since the last visit began. */
export function due(data: Record<string, unknown>, now: number) {
  const rules = (data.rules ?? {}) as { every?: number; from?: number; to?: number };
  const hour = new Date(now + 7 * 3600_000).getUTCHours(), last = (data.visit as Visit | undefined)?.at ?? 0;
  return data.collecting === true && hour >= (rules.from ?? 6) && hour < (rules.to ?? 24) && now - last >= Math.max(1, rules.every ?? 180) * 60_000;
}

const readList = (path: string): Collected[] => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : []);

export function collector(dir: string, state: ReturnType<typeof stateFile>, read: Reader = reader, now = Date.now) {
  let off: AbortController | null = null;
  const file = join(dir, NEW_POSTS);

  async function visit(data: Record<string, unknown>) {
    const at = now(), all = [...readList(join(dir, "facebook-posts-merged.json")), ...readList(file)], added: Collected[] = readList(file);
    const { accounts, held } = plan(data, all);
    const rules = (data.rules ?? {}) as { stop?: { known: number; minutes: number; posts: number; age: number } };
    const stop = rules.stop ?? { known: 3, minutes: 5, posts: 100, age: 3 };
    const job: Job = { accounts, limit: stop.posts, minutes: stop.minutes, known_in_row: stop.known, age_days: stop.age,
      known_ids: all.flatMap((p) => p.url?.match(/\/(?:posts|permalink)\/(\d+)/)?.slice(1) ?? []), known_texts: all.map((p) => p.text) };
    const result: Visit = { at, running: true, added: 0, held };
    const tried: Detail["tried"] = [];
    const fail = (why: string, raw?: string) => { result.error = { module: "Pipeline", version: "Facebook reader", step: "Collecting posts", input: {}, tried: [...tried], why, time: new Date(now()).toISOString(), raw }; };
    const save = (more: Record<string, unknown> = {}) => state.patch({ set: { visit: result, ...more } });
    save();
    off = new AbortController();
    const day = new Date(at + 7 * 3600_000).toISOString().slice(0, 10);
    let row = added.filter((p) => p.source === `dashboard-${day}`).length, blocked = false;
    const line = (l: Line) => {
      if (l.held) { held.push(`${l.held}: ${l.why}`); return; }
      if (l.read) { tried.push({ what: l.read, result: `read with ${(l as { account?: string }).account}` }); return; }
      if (l.stop) { blocked = !l.network; fail(l.network ? `Facebook could not be reached. It tries again at the next visit` : "Facebook did not answer as expected, so collecting was turned off", l.stop); return; }
      const p = l.post;
      if (!p) return;
      added.push({ source: `dashboard-${day}`, source_row: ++row, group: l.group, poster: p.author_name ?? undefined, url: p.permalink ?? undefined, posted_at: p.created_time ?? null,
        collected_at: l.at, photo_count: p.image_urls?.length ?? 0, photos: p.image_urls ?? [], text: p.text });
      writeFileSync(`${file}.new`, JSON.stringify(added), { mode: 0o600 });
      renameSync(`${file}.new`, file);
      result.added++;
    };
    try {
      if (!accounts.length) held.push("Nothing to read: no group that is on has an account");
      else {
        const { code, log } = await read(job, line, off.signal);
        if (code !== 0 && !result.error && !off.signal.aborted) { blocked = true; fail("The reader broke off, so collecting was turned off", log); }
      }
    } catch (e) { blocked = true; fail("The reader could not run, so collecting was turned off", (e as Error).message); }
    off = null;
    result.running = false;
    if (result.error) result.error.tried.push(...held.map((h) => ({ what: h, result: "held back" })));
    save(blocked ? { collecting: null } : {});
  }

  return {
    /** Called every few seconds: starts a visit that is due, and ends one when the switch goes off. */
    tick(): Promise<void> | void {
      const { data } = state.read();
      if (off) { if (data.collecting !== true) off.abort(); return; }
      if (due(data, now())) return visit(data);
    },
    /** A visit the server did not live to end is not still running. */
    settle() {
      const v = state.read().data.visit as Visit | undefined;
      if (v?.running && !off) state.patch({ set: { visit: { ...v, running: false } } });
    },
  };
}
