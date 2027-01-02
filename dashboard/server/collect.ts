/**
 * Reads accounts. Timed reading was removed (the owner's ask, 2027-01-03), so the server starts no visit by itself.
 * The reader of Facebook and its logins are outside this repository, in `rae-ubuntu` beside it: here is only when it
 * runs, what it is told, and what is done with its answer.
 * It stops at the first refusal and turns the switch off; nothing is retried and no other account takes over.
 * An account that is refused is marked and left alone until the owner has it checked and it reads again.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import type { Detail } from "../../backend/src/shared/detail.ts";
import { type LogEntry, lookUp, type Visit } from "../src/data.ts";
import { type Collected, labelFiles } from "./collected.ts";
import type { stateFile } from "./state.ts";

/** What was collected from the dashboard. The two first files are never written. */
export const NEW_POSTS = "facebook-posts-new.json";

type Group = { key?: string; id: number; name: string; link: string; fid: string; on: boolean; owner: number | null; gone?: boolean };
type Account = { id: number; name: string; on: boolean; user: string; /** Minutes it may read in one visit; none when not above 0. */ timeout?: number; /** Tied to a machine: it does not crawl. */ machine?: string };
export type Job = { accounts: { name: string; user: string; timeout: number; groups: { key: string; name: string; link: string; fid: string }[] }[]; limit: number; minutes: number; known_in_row: number; age_days: number; known_ids: string[]; known_texts: string[]; /** Only try whether the one account can read. */ check?: boolean };
export type Line = { post?: { post_id: string; text: string; author_name?: string | null; created_time?: string | null; permalink?: string | null; image_urls?: string[] }; group?: string; at?: string; held?: string; read?: string; why?: string; stop?: string; network?: boolean; account?: string; ok?: boolean; reading?: string; new?: number };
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

/** What an answer says about the account that got it, or null where it says nothing about the account. */
export function refusal(answer: string) {
  if (/checkpoint/i.test(answer)) return "Facebook asks it to prove who it is";
  if (/redirect to \S*\/login|token page has no|log ?in['"]/i.test(answer)) return "It is signed out";
  if (/HTTP 429|rate.?limit|temporarily|too many|going too fast/i.test(answer)) return "Facebook is limiting it";
  if (/disabled|suspended|blocked|HTTP 40[13]/i.test(answer)) return "Facebook has blocked it";
  if (/restricted|review your account|1357053/i.test(answer)) return "Facebook has restricted it";
  return null;
}
type Refused = Record<string, { at: number; why: string }>;
/** When each account, by its number, last read, and how many posts it brought then. */
type Runs = Record<string, { at: number; added: number }>;

/** Who reads which group, as the page shows it. A group added by hand, and one of the collected posts, each once. */
export function plan(data: Record<string, unknown>, posts: Collected[]) {
  const saved = (data.setup as { groups?: Group[] } | undefined)?.groups;
  const groups = saved ?? [...new Set(posts.map((p) => p.group ?? ""))].filter(Boolean).map((key, id): Group => ({ key, id, name: key, link: key, fid: /^\d+$/.test(key) ? key : "", on: true, owner: null }));
  const accounts = ((data.accounts as Account[] | undefined) ?? []).filter((a) => a.on);
  const strategy = (data.strategy as string) ?? "Assigned", held: string[] = [];
  const mine = new Map<number, Job["accounts"][number]>(), refused = (data.refused ?? {}) as Refused;
  groups.filter((g) => g.on && !g.gone).forEach((g, i) => {
    const a = strategy === "Round robin" ? accounts[i % accounts.length] : accounts.find((x) => x.id === (strategy === "Single" ? data.single : g.owner));
    if (!a) return void held.push(`${g.name}: no account reads it`);
    // its groups wait for it: no other account takes them over
    if (a.machine) return void held.push(`${g.name}: account ${a.name} is linked to a machine, so it does not crawl`);
    if (refused[a.user]) return void held.push(`${g.name}: account ${a.name} is blocked`);
    const link = g.link || g.key || "";
    // a number the page made up while it could not ask Facebook is not the group's
    const fid = !/^\d+$/.test(link) && g.fid === lookUp(link).fid ? "" : g.fid;
    const of = mine.get(a.id) ?? mine.set(a.id, { name: a.name, user: a.user, timeout: a.timeout && a.timeout > 0 ? a.timeout : -1, groups: [] }).get(a.id)!;
    of.groups.push({ key: g.key ?? link, name: g.name, link, fid });
  });
  // the longest unread first, so an account that runs out of time does not leave the same groups every visit
  const reads = (data.reads ?? {}) as Record<string, number>;
  for (const a of mine.values()) a.groups.sort((x, y) => (reads[x.key] ?? 0) - (reads[y.key] ?? 0));
  return { accounts: [...mine.values()], held };
}

/** Hours of the day in Hanoi, minutes since the last visit began, and the rest owed since it ended. */
export function due(data: Record<string, unknown>, now: number) {
  const rules = (data.rules ?? {}) as { every?: number; from?: number; to?: number; gap?: number };
  const hour = new Date(now + 7 * 3600_000).getUTCHours(), { at: last = 0, ended = 0 } = (data.visit as Visit | undefined) ?? {};
  return data.collecting === true && hour >= (rules.from ?? 6) && hour < (rules.to ?? 24) && now - last >= Math.max(1, rules.every ?? 180) * 60_000
    && now - ended >= Math.max(0, rules.gap ?? 0) * 1000;
}

const readList = (path: string): Collected[] => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : []);

/** How much of the log is kept. */
export const LOG_KEPT = 600;

export function collector(dir: string, state: ReturnType<typeof stateFile>, read: Reader = reader, now = Date.now, /** Whether visits that are due start. Only tests ask for it. */ timed = false) {
  let off: AbortController | null = null, checking = false;
  let current: { user: string; group: string } | null = null, ran: Runs = {};
  // how many posts the visit had when the group being read was begun
  let open: { before: number } | null = null;
  // what the visit under way was told to read, and whether another is wanted at once because that changed
  let going: { job: Job; all: Collected[] } | null = null, again = false;
  /** True when something the visit under way was told to read has been switched off, removed or given away. */
  const dropped = (data: Record<string, unknown>) => {
    if (!going) return false;
    const pairs = (accounts: Job["accounts"]) => accounts.flatMap((a) => a.groups.map((g) => `${a.user} ${g.key}`));
    const wanted = new Set(pairs(plan(data, going.all).accounts));
    return pairs(going.job.accounts).some((p) => !wanted.has(p));
  };
  const file = join(dir, NEW_POSTS);
  // the switches as last seen, so that a change of one is written down
  let seen: { collecting: boolean; on: Map<string, string> } | null = null;

  /** Adds to the log. One that says the same as the last only moves its time. */
  const note = (entry: Omit<LogEntry, "at">) => {
    const log = [...((state.read().data.log as LogEntry[] | undefined) ?? [])], last = log.at(-1);
    if (last && last.type === entry.type && last.text === entry.text && last.account === entry.account && last.group === entry.group && last.session === entry.session) log.pop();
    log.push({ at: now(), ...entry });
    state.patch({ set: { log: log.slice(-LOG_KEPT) } });
  };
  /** Brings the entry of the group being read up to date. */
  const amend = (more: Partial<LogEntry>) => {
    const log = [...((state.read().data.log as LogEntry[] | undefined) ?? [])], i = log.map((e) => !!e.running).lastIndexOf(true);
    if (i < 0) return;
    log[i] = { ...log[i], ...more };
    state.patch({ set: { log } });
  };
  const watch = (data: Record<string, unknown>) => {
    const accounts = (data.accounts as Account[] | undefined) ?? [];
    const is = { collecting: data.collecting === true, on: new Map(accounts.filter((a) => a.on).map((a) => [a.user, a.name])) };
    if (seen) {
      if (is.collecting !== seen.collecting) note({ type: is.collecting ? "start" : "end", text: `Collecting switched ${is.collecting ? "on" : "off"}` });
      for (const [user, name] of is.on) if (!seen.on.has(user)) note({ type: "start", account: name, text: "Switched on" });
      for (const [user, name] of seen.on) if (!is.on.has(user)) note({ type: "end", account: name, text: accounts.some((a) => a.user === user) ? "Switched off" : "Removed" });
    }
    seen = is;
  };

  const mark = (user: string, as: Refused[string] | null) => {
    const refused = { ...(state.read().data.refused as Refused | undefined) };
    if (as) refused[user] = as; else delete refused[user];
    state.patch({ set: { refused: Object.keys(refused).length ? refused : null } });
  };

  async function visit(data: Record<string, unknown>) {
    const at = now(), all = [...readList(join(dir, "facebook-posts-merged.json")), ...readList(file)], added: Collected[] = readList(file);
    const { accounts, held } = plan(data, all);
    const rules = (data.rules ?? {}) as { stop?: { known: number; minutes: number; posts: number; age: number } };
    const stop = rules.stop ?? { known: 3, minutes: 5, posts: 100, age: 3 };
    const job: Job = { accounts, limit: stop.posts, minutes: stop.minutes, known_in_row: stop.known, age_days: stop.age,
      known_ids: all.flatMap((p) => p.url?.match(/\/(?:posts|permalink)\/(\d+)/)?.slice(1) ?? []), known_texts: all.map((p) => p.text) };
    const result: Visit = { at, running: true, added: 0, held };
    const reads: Record<string, number> = {};
    const tried: Detail["tried"] = [];
    const fail = (why: string, raw?: string, input: Detail["input"] = {}) => { result.error = { module: "Pipeline", version: "Facebook reader", step: "Collecting posts", input, tried: [...tried], why, time: new Date(now()).toISOString(), raw }; };
    const save = (more: Record<string, unknown> = {}) => state.patch({ set: { visit: result, ...more } });
    // what was read so far is kept as it goes, so a restart does not lose it
    const progress = () => ({ runs: { ...(state.read().data.runs as Runs | undefined), ...ran }, reads: { ...(state.read().data.reads as Record<string, number> | undefined), ...reads } });
    save();
    if (accounts.length) note({ type: "start", session: at, text: `Visit started: ${accounts.map((a) => `${a.name}, ${a.groups.length} ${a.groups.length === 1 ? "group" : "groups"}`).join("; ")}`, ...(held.length && { more: [...held] }) });
    going = { job, all };
    ran = {};
    off = new AbortController();
    const day = new Date(at + 7 * 3600_000).toISOString().slice(0, 10);
    let row = added.filter((p) => p.source === `dashboard-${day}`).length, blocked = false;
    const line = (l: Line) => {
      if (l.held) { held.push(`${l.held}: ${l.why}`); note({ type: "held", session: at, group: l.held, text: `Not read: ${l.why}` }); return; }
      if (l.reading && l.account) {
        const key = accounts.find((a) => a.user === l.account)?.groups.find((g) => g.name === l.reading)?.key;
        if (key) reads[key] = now();
        current = { user: l.account, group: l.reading }; ran[l.account] = { at: now(), added: ran[l.account]?.added ?? 0 };
        open = { before: result.added };
        note({ type: "group", session: at, account: accounts.find((a) => a.user === l.account)?.name, group: l.reading, added: 0, running: true, text: "Reading now" });
        save(progress());
        return;
      }
      if (l.read) {
        if (current) ran[current.user].at = now();
        tried.push({ what: l.read, result: `read with ${l.account}` });
        amend({ running: false, added: l.new ?? result.added - (open?.before ?? 0), text: `Stopped: ${l.why ?? "done"}` });
        open = null;
        save(progress());
        return;
      }
      if (l.stop) {
        blocked = !l.network;
        const who = accounts.find((a) => a.user === l.account)?.name, group = current && current.user === l.account ? current.group : undefined;
        const why = !l.network && l.account ? refusal(l.stop) : null;
        if (who) tried.push({ what: group ?? "Signing in", result: `stopped with account ${who}` });
        fail(l.network ? "Facebook could not be reached. It tries again at the next visit"
          : why && who ? `Account ${who}: ${why}. Collecting was turned off`
          : `Facebook did not answer ${who ? `account ${who} ` : ""}as expected, so collecting was turned off`, l.stop, { ...(who && { account: who }), ...(group && { group }) });
        if (why) mark(l.account!, { at: now(), why });
        amend({ running: false, text: "Cut short by the error" });
        note({ type: "error", session: at, account: who, group, text: result.error!.why, raw: l.stop.slice(0, 600) });
        open = null;
        return;
      }
      const p = l.post;
      if (!p) return;
      added.push({ source: `dashboard-${day}`, source_row: ++row, group: l.group, poster: p.author_name ?? undefined, url: p.permalink ?? undefined, posted_at: p.created_time ?? null,
        collected_at: l.at, photo_count: p.image_urls?.length ?? 0, photos: p.image_urls ?? [], text: p.text });
      writeFileSync(`${file}.new`, JSON.stringify(added), { mode: 0o600 });
      renameSync(`${file}.new`, file);
      result.added++;
      if (current) ran[current.user].added++;
      if (open) amend({ added: result.added - open.before });
    };
    try {
      if (!accounts.length) {
        held.push("Nothing to read: no group that is on has an account");
        note({ type: "held", text: "Nothing to read: no group that is on has an enabled account", ...(held.length > 1 && { more: held.slice(0, -1) }) });
      }
      else {
        const { code, log } = await read(job, line, off.signal);
        if (code !== 0 && !result.error && !off.signal.aborted) { blocked = true; fail("The reader broke off, so collecting was turned off", log); note({ type: "error", session: at, text: result.error!.why, raw: log.slice(-600) }); }
      }
    } catch (e) { blocked = true; fail("The reader could not run, so collecting was turned off", (e as Error).message); note({ type: "error", session: at, text: result.error!.why, raw: (e as Error).message.slice(0, 600) }); }
    const cut = off?.signal.aborted ? (again ? "what it was reading was switched off or removed" : "collecting was switched off") : null;
    if (open) amend({ running: false, text: `Cut short: ${cut ?? "the visit ended here"}` });
    open = null;
    if (accounts.length) note({ type: "end", session: at, added: result.added, text: `Visit ${cut ? "stopped" : result.error ? "ended with an error" : "finished"}: ${result.added} new${cut ? `, ${cut}` : ""}` });
    off = null;
    going = null;
    current = null;
    result.running = false;
    result.ended = now();
    if (result.error) result.error.tried.push(...held.map((h) => ({ what: h, result: "held back" })));
    save({ ...progress(), ...(blocked && { collecting: null }) });
    // turned off by what went wrong, which is written down already
    if (blocked && seen) seen.collecting = false;
  }

  return {
    /** Called every few seconds: ends a visit when the switch or something it reads goes off. Starts a due one only where `timed`. */
    tick(): Promise<void> | void {
      const { data } = state.read();
      watch(data);
      if (off) {
        if (data.collecting !== true) off.abort();
        // the reader cannot be told midway, so it is ended and started over with what is on now
        else if (!off.signal.aborted && dropped(data)) { again = true; off.abort(); }
        return;
      }
      if (checking || !timed) return;
      if (due(again ? { ...data, visit: undefined } : data, now())) { again = false; return visit(data); }
    },
    /** What is being read now, and when each account last did. Asked for often, so nothing is written for it. */
    status() {
      const { data } = state.read();
      return { busy: !!off, running: current, runs: { ...(data.runs as Runs | undefined), ...ran }, last: (data.visit as Visit | undefined)?.at ?? null, now: now(), /** Changes when posts were added or labelled. */ stamp: Math.max(0, ...[file, ...labelFiles(dir)].filter((f) => existsSync(f)).map((f) => statSync(f).mtimeMs)) };
    },
    /** The owner asks whether a marked account reads again. One try, and only when asked. */
    async check(user: string): Promise<{ ok: boolean; why: string }> {
      const { data } = state.read();
      const account = ((data.accounts as Account[] | undefined) ?? []).find((a) => a.user === user);
      if (!account) return { ok: false, why: "There is no such account" };
      if (account.machine) return { ok: false, why: "It is linked to a machine, so it does not crawl" };
      if (off || checking) return { ok: false, why: "Wait until the reading now under way has ended" };
      const all = [...readList(join(dir, "facebook-posts-merged.json")), ...readList(file)];
      // its own groups first, then any: the page of a group is where an account is tried
      const groups = plan({ ...data, refused: {}, strategy: "Single", single: account.id, accounts: [{ ...account, on: true }] }, all).accounts[0]?.groups ?? [];
      const own = plan({ ...data, refused: {} }, all).accounts.find((a) => a.user === user)?.groups ?? [];
      const job: Job = { check: true, accounts: [{ name: account.name, user, timeout: -1, groups: [...own, ...groups] }], limit: 1, minutes: 1, known_in_row: 1, age_days: 1, known_ids: [], known_texts: [] };
      let said: Line = {};
      checking = true;
      try { await read(job, (l) => { if (l.ok || l.stop) said = l; }, new AbortController().signal); }
      catch (e) { return { ok: false, why: (e as Error).message }; }
      finally { checking = false; }
      if (said.ok) { mark(user, null); note({ type: "start", account: account.name, text: "Checked: reads again" }); return { ok: true, why: `${account.name} reads again` }; }
      if (!said.stop) return { ok: false, why: "The check gave no answer" };
      if (said.network) return { ok: false, why: "Facebook could not be reached" };
      const why = refusal(said.stop);
      if (why) mark(user, { at: now(), why });
      note({ type: "error", account: account.name, text: `Check: ${why ?? "no posts came back"}`, raw: said.stop.slice(0, 600) });
      return { ok: false, why: why ?? said.stop };
    },
    /** A visit the server did not live to end is not still running. */
    settle() {
      const v = state.read().data.visit as Visit | undefined;
      if (v?.running && !off) { state.patch({ set: { visit: { ...v, running: false, ended: now() } } }); amend({ running: false, text: "Cut short: the dashboard restarted" }); note({ type: "end", session: v.at, added: v.added, text: `Visit cut short: the dashboard restarted. ${v.added} new` }); }
    },
  };
}
