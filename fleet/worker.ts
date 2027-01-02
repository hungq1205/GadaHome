/**
 * Asks the coordinator for a job, runs it, and delivers what it made. Results go to the disk first, so it can work while the
 * coordinator is off, and it stops a job when its hours end whether or not the coordinator can be reached.
 */
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { buffer } from "./buffer.ts";
import { KINDS, type Kinds } from "./jobs.ts";
import { type Assignment, EVERY, type Order, type Report } from "./protocol.ts";

export type Config = { url: string; id: string; key: string; limitMb: number; /** Free disk to leave, in MB. */ spareMb: number };
/** The coordinator no longer knows this machine. */
export class Removed extends Error {}

export function worker(dir: string, config: Config, { kinds = KINDS as Kinds, now = Date.now, log = console.log, retryMs = 1000 } = {}) {
  const out = buffer(join(dir, "outbox"), config.limitMb * 1e6, config.spareMb * 1e6);
  let current: { id: string; deadline: number; stop: AbortController; done: Promise<void> } | null = null;
  let reached = true;

  async function call<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(config.url + path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${config.key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    if (res.status === 401) throw new Removed("This machine was removed from the coordinator");
    if (!res.ok) throw new Error(`The coordinator answered ${res.status}`);
    return (await res.json()) as T;
  }

  async function run(job: Assignment, signal: AbortSignal) {
    const kind = Object.hasOwn(kinds, job.kind) ? kinds[job.kind] : null;
    if (!kind) return out.put({ job: job.id, items: [], error: `This worker has no job of the kind "${job.kind}". Install it again to update it` });
    const over = () => signal.aborted || now() >= current!.deadline;
    const clock = setInterval(() => { if (current && now() >= current.deadline) current.stop.abort(); }, 200);
    let waiting = false;
    try {
      for await (const item of kind.run(job.params, job.id, signal)) {
        while (out.full() && !over()) { if (!waiting) log("The buffer is nearly full. Waiting for the coordinator"); waiting = true; await wait(retryMs, undefined, { signal }); }
        if (over()) break;
        waiting = false;
        out.put({ job: job.id, items: [item] });
      }
      if (!over()) out.put({ job: job.id, items: [], done: true });
    } catch (e) {
      if (!signal.aborted) out.put({ job: job.id, items: [], error: (e as Error).message });
    } finally { clearInterval(clock); }
  }

  async function flush() {
    for (let next = out.next(); next; next = out.next()) {
      const { saved } = await call<{ saved: string[] }>("/results", next.send);
      const have = new Set(saved);
      if (!next.send.items.every((i) => have.has(i.id))) throw new Error("The coordinator did not save everything");
      out.sent(next.files);
    }
  }

  function obey(order: Order) {
    if (order.stop) current?.stop.abort();
    if (current && order.leftMs !== undefined) current.deadline = now() + order.leftMs;
    const job = order.job;
    if (!job || current) return;
    log(`Job ${job.id} started`);
    const stop = new AbortController();
    current = { id: job.id, deadline: now() + job.leftMs, stop, done: Promise.resolve() };
    const mine = current;
    mine.done = run(job, stop.signal).catch((e) => log(`Job ${job.id} broke off: ${(e as Error).message}`)).finally(() => { log(`Job ${job.id} ended`); if (current === mine) current = null; });
  }

  /** Says so once when the coordinator stops answering, and once when it is back. */
  async function talk(what: () => Promise<void>) {
    try { await what(); if (!reached) log("The coordinator is back"); reached = true; }
    catch (e) {
      if (e instanceof Removed) { current?.stop.abort(); throw e; }
      if (reached) log(`The coordinator cannot be reached (${(e as Error).message}). Results stay on this disk`);
      reached = false;
    }
  }

  /** One round: deliver what waits, then report and take orders. A delivery that fails does not silence the report. */
  async function tick() {
    await talk(flush);
    await talk(async () => {
      const report: Report = { job: current?.id ?? null, unsent: out.unsent(), buffer: { bytes: out.bytes(), limit: out.limit, full: out.full() } };
      obey(await call<Order>("/sync", report));
    });
  }

  return {
    tick,
    out,
    /** The job under way, and when it has ended. */
    current: () => current,
    async loop(every = EVERY, signal?: AbortSignal) {
      while (!signal?.aborted) {
        await tick();
        // a short rest after a job, so the next one does not wait a whole round
        await Promise.race([wait(every, undefined, { signal }), ...(current ? [current.done.then(() => wait(500))] : [])]).catch(() => {});
      }
      current?.stop.abort();
    },
  };
}
