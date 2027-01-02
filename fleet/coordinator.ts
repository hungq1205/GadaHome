/**
 * Holds the machines, the schedule and the jobs, lends a job to one machine at a time, and keeps what comes back.
 * Everything is in one folder outside the repository: `fleet.json`, and one file of items for each kind of job.
 */
import { createHash, randomBytes, randomInt } from "node:crypto";
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { KINDS, type Kinds } from "./jobs.ts";
import { type Delivery, type Item, type Order, QUIET, type Report } from "./protocol.ts";
import { type Card, type Manual, minutes, openWindows, type Window } from "./schedule.ts";
import type { Job, Listen, Machine, View } from "./view.ts";

type Joined = Machine & { keyHash: string };
type State = { listen: Listen; codes: { hash: string; until: number }[]; machines: Joined[]; cards: Card[]; manual: Manual[]; runs: Record<string, number>; jobs: Job[]; total: Record<string, number> };

const CODE_LIVES = 15 * 60_000, LOSSES = 3, KEEP_JOBS = 2 * 86400_000, KEEP_RUNS = 8 * 86400_000;
const hash = (secret: string) => createHash("sha256").update(secret).digest("hex");
const id = () => randomBytes(6).toString("hex");
// no letters that look like one another, as a code is sometimes typed
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const code = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

export function coordinator(dir: string, now: () => number = Date.now, kinds: Kinds = KINDS, /** Is this machine tied to an account? */ linked: (machine: string) => boolean = () => false, /** Which account? Only for cards and runs aimed at accounts. */ accountOf: (machine: string) => number | undefined = () => undefined) {
  const file = join(dir, "fleet.json"), items = join(dir, "items");
  const empty: State = { listen: "local", codes: [], machines: [], cards: [], manual: [], runs: {}, jobs: [], total: {} };
  // a file that cannot be read stops the start, so it is never written over
  const state: State = { ...empty, ...(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}) };
  // after a restart every machine gets the full time to report before its job is taken back
  const started = now();
  const save = () => {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeFileSync(`${file}.new`, JSON.stringify(state), { mode: 0o600 });
    renameSync(`${file}.new`, file);
  };

  const seen = new Map<string, Set<string>>();
  const known = (kind: string) => {
    let ids = seen.get(kind);
    if (!ids) {
      ids = new Set();
      const path = join(items, `${kind}.jsonl`);
      if (existsSync(path)) for (const line of readFileSync(path, "utf8").split("\n")) { try { ids.add((JSON.parse(line) as Item).id); } catch { /* a line cut short by a crash is sent again */ } }
      seen.set(kind, ids);
    }
    return ids;
  };
  /** Writes the new ones to the disk before it returns, so what is reported as saved is saved. */
  const keep = (kind: string, got: Item[]) => {
    const ids = known(kind), fresh = [...new Map(got.filter((i) => !ids.has(i.id)).map((i) => [i.id, i])).values()];
    if (!fresh.length) return 0;
    mkdirSync(items, { recursive: true, mode: 0o700 });
    const path = join(items, `${kind}.jsonl`);
    const cut = existsSync(path) && !readFileSync(path, "utf8").endsWith("\n");
    const out = openSync(path, "a", 0o600);
    try { writeSync(out, (cut ? "\n" : "") + fresh.map((i) => JSON.stringify(i) + "\n").join("")); fsyncSync(out); }
    finally { closeSync(out); }
    for (const i of fresh) ids.add(i.id);
    state.total[kind] = (state.total[kind] ?? 0) + fresh.length;
    return fresh.length;
  };

  const machine = (machineId: string | undefined) => state.machines.find((m) => m.id === machineId);
  const free = (job: Job) => { const m = machine(job.machine); if (m?.job === job.id) m.job = null; delete job.machine; };
  const end = (job: Job, as: "done" | "failed" | "closed", note?: string) => { free(job); job.state = as; job.ended = now(); if (note) job.note = note; };
  const lost = (job: Job, why: string) => {
    job.losses++;
    if (job.losses >= LOSSES) return end(job, "failed", why);
    free(job); job.state = "waiting"; job.note = why;
  };

  /** A linked machine does no crawling. A kind that is not known here counts as crawling. */
  const allowed = (machineId: string, kind: string) => !((kinds[kind]?.crawls ?? true) && linked(machineId));

  /** Brings jobs up to the time: makes those of a newly opened window, closes those of a closed one, takes back quiet ones. */
  function advance(): Window[] {
    const t = now(), open = openWindows(state.cards, state.manual, t);
    for (const w of open) {
      if (state.runs[w.run] || !Object.hasOwn(kinds, w.kind)) continue;
      state.runs[w.run] = t;
      kinds[w.kind].split().forEach((params, n) => state.jobs.push({ id: `${w.run}:${n}`, run: w.run, kind: w.kind, params, state: "waiting", losses: 0, items: 0 }));
    }
    for (const job of state.jobs) {
      if (job.state !== "waiting" && job.state !== "lent") continue;
      if (!open.some((w) => w.run === job.run && w.kind === job.kind)) end(job, "closed", "Its hours ended");
      else if (job.state === "lent" && t - Math.max(started, machine(job.machine)?.seen ?? 0) > QUIET) lost(job, "The machine went quiet");
    }
    state.jobs = state.jobs.filter((j) => !j.ended || t - j.ended < KEEP_JOBS);
    state.codes = state.codes.filter((c) => c.until > t);
    state.manual = state.manual.filter((m) => m.until > t);
    for (const [run, made] of Object.entries(state.runs)) if (t - made > KEEP_RUNS && !open.some((w) => w.run === run)) delete state.runs[run];
    return open;
  }

  function cardProblem(c: Card) {
    if (!Array.isArray(c.days) || !c.days.length || !c.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return "Pick at least one day";
    if (minutes(c.start) === null || minutes(c.end) === null) return "Give a start and an end";
    if (!Object.hasOwn(kinds, c.kind)) return "There is no such job";
    return targetProblem(c.accounts ?? []);
  }
  const targetProblem = (to: unknown) => (Array.isArray(to) && to.every((a) => Number.isInteger(a)) ? null : "Pick all, or accounts");

  return {
    /** A new code for one machine to join with. */
    invite() {
      const fresh = code();
      state.codes.push({ hash: hash(fresh), until: now() + CODE_LIVES });
      save();
      return { code: fresh, until: now() + CODE_LIVES };
    },
    join(given: string, name: string, os: string) {
      const i = state.codes.findIndex((c) => c.hash === hash(given.trim().toUpperCase()) && c.until > now());
      if (i < 0) return null;
      state.codes.splice(i, 1);
      const key = randomBytes(32).toString("base64url");
      const m: Joined = { id: id(), name: name.trim().slice(0, 60) || "Unnamed", os: os.slice(0, 60), keyHash: hash(key), joined: now(), seen: now(), paused: false, job: null };
      state.machines.push(m);
      save();
      return { id: m.id, key };
    },
    /**
     * The coordinator's own computer as a machine: switched off until the owner switches it on, and always on the list.
     * It gets a new key at each start, so none is kept.
     */
    self(name: string, os: string) {
      const key = randomBytes(32).toString("base64url");
      let m = state.machines.find((x) => x.self);
      if (!m) { m = { id: id(), name: "", os: "", keyHash: "", joined: now(), seen: now(), paused: true, job: null, self: true }; state.machines.unshift(m); }
      Object.assign(m, { name: name.slice(0, 60) || "Unnamed", os: os.slice(0, 60), keyHash: hash(key) });
      save();
      return { id: m.id, key };
    },
    /** The machine a key belongs to, or nothing. */
    who: (key: string) => state.machines.find((m) => m.keyHash === hash(key))?.id,

    /** A worker says how it is, and is told what to do. */
    sync(machineId: string, report: Report): Order {
      const m = machine(machineId)!;
      m.seen = now();
      m.buffer = report.buffer;
      const open = advance(), order: Order = {};
      const leftOf = (job: Job) => open.find((w) => w.run === job.run)!.until - now();
      const account = accountOf(m.id);
      /** Read from the card or run as it is now, so a change of target counts at once. */
      const aimed = (job: Job) => { const to = open.find((w) => w.run === job.run)?.accounts; return !to?.length || (account !== undefined && to.includes(account)); };
      const may = (job: Job) => aimed(job) && allowed(m.id, job.kind);
      const lend = (job: Job) => { job.state = "lent"; job.machine = m.id; m.job = job.id; };
      // one it holds from before it was linked goes back to the others
      for (const job of state.jobs) if (job.state === "lent" && job.machine === m.id && !may(job)) { free(job); job.state = "waiting"; job.note = aimed(job) ? "Its machine is linked to an account" : "Its machine is no longer a target"; }
      if (report.job) {
        const job = state.jobs.find((j) => j.id === report.job);
        // one taken back while this machine was out of reach is its own again, unless another has it by now
        if (job?.state === "waiting" && !m.job && may(job)) lend(job);
        if (job?.state === "lent" && job.machine === m.id) order.leftMs = leftOf(job);
        else order.stop = true;
      } else {
        let job = state.jobs.find((j) => j.id === m.job);
        // finished, its results still on their way
        if (!(job && report.unsent.includes(job.id)) && !report.buffer.full) {
          // lent to it and not running: it was restarted. It gets the job again, paused or not
          if (!job && !m.paused) job = state.jobs.find((j) => j.state === "waiting" && !report.unsent.includes(j.id) && may(j));
          if (job) { lend(job); order.job = { id: job.id, kind: job.kind, params: job.params, leftMs: leftOf(job) }; }
        }
      }
      save();
      return order;
    },

    /** Keeps what a worker made. Returns the ids that are on the disk now, old and new. */
    deliver(machineId: string, d: Delivery): string[] {
      const m = machine(machineId)!;
      m.seen = now();
      const job = state.jobs.find((j) => j.id === d.job);
      // a job this coordinator no longer knows still has its items kept, under the kind its id names
      const kind = job?.kind ?? (d.items[0]?.id.split(":")[0] ?? "");
      if (d.items.length && !Object.hasOwn(kinds, kind)) throw new Error("There is no such job");
      const added = d.items.length ? keep(kind, d.items) : 0;
      if (job) {
        job.items += added;
        if (d.done && job.state !== "done") end(job, "done");
        else if (d.error && job.state === "lent" && job.machine === m.id) lost(job, d.error.slice(0, 300));
      }
      advance();
      save();
      return d.items.map((i) => i.id);
    },

    pause(machineId: string, paused: boolean) { const m = machine(machineId); if (m) { m.paused = paused; save(); } },
    remove(machineId: string) {
      if (machine(machineId)?.self) return;
      for (const job of state.jobs) if (job.state === "lent" && job.machine === machineId) { free(job); job.state = "waiting"; }
      state.machines = state.machines.filter((m) => m.id !== machineId);
      save();
    },
    /** Adds a card, or changes the one with its id. Returns what is wrong with it. */
    card(c: Omit<Card, "id"> & { id?: string }) {
      const next: Card = { id: c.id ?? id(), days: c.days, start: c.start, end: c.end, kind: c.kind, on: c.on !== false, ...(c.accounts !== undefined && !(Array.isArray(c.accounts) && !c.accounts.length) && { accounts: c.accounts }) };
      const wrong = cardProblem(next);
      if (wrong) return wrong;
      const i = state.cards.findIndex((x) => x.id === next.id);
      if (i < 0) state.cards.push(next); else state.cards[i] = next;
      advance();
      save();
      return null;
    },
    dropCard(cardId: string) { state.cards = state.cards.filter((c) => c.id !== cardId); advance(); save(); },
    runNow(kind: string, hours: number, accounts: number[] = []) {
      if (!Object.hasOwn(kinds, kind)) return "There is no such job";
      if (!(hours > 0 && hours <= 24)) return "Run for up to 24 hours";
      const wrong = targetProblem(accounts);
      if (wrong) return wrong;
      state.manual.push({ id: id(), kind, from: now(), until: now() + hours * 3600_000, ...(accounts.length && { accounts }) });
      advance();
      save();
      return null;
    },
    stopNow(manualId: string) { state.manual = state.manual.filter((m) => m.id !== manualId); advance(); save(); },
    listen(mode?: Listen) { if (mode) { state.listen = mode; save(); } return state.listen; },

    /** What the owner sees. No key or code leaves. */
    view(): View {
      const open = advance();
      save();
      const t = now();
      return {
        now: t,
        machines: state.machines.map(({ keyHash: _, ...m }) => ({ ...m, online: t - m.seen <= QUIET })),
        cards: state.cards.map((c) => ({ ...c, open: open.some((w) => w.run.startsWith(`card:${c.id}:`)) })),
        manual: state.manual,
        jobs: state.jobs,
        total: state.total,
        kinds: Object.entries(kinds).map(([kind, k]) => ({ kind, label: k.label })),
      };
    },
  };
}
export type Coordinator = ReturnType<typeof coordinator>;
