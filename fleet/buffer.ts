/** Results waiting on the worker's disk: one file for each, deleted only once the coordinator says it has it. */
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Delivery } from "./protocol.ts";

/** Making results stops at this share of the limit. */
export const FULL = 0.8;
const MOST_ITEMS = 100, MOST_BYTES = 1_000_000;

export function buffer(dir: string, limit: number, /** Bytes the disk must still have free. */ spare: number, disk = () => { const s = statfsSync(dir); return s.bavail * s.bsize; }) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  let count = 0;
  const names = () => readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  const read = (name: string) => JSON.parse(readFileSync(join(dir, name), "utf8")) as Delivery;
  const bytes = () => names().reduce((sum, f) => sum + statSync(join(dir, f)).size, 0);
  return {
    bytes,
    limit,
    full: () => bytes() >= limit * FULL || disk() < spare,
    put(d: Delivery) {
      // the name keeps the order, so a job is never said to be done before its items have gone
      const name = join(dir, `${String(Date.now()).padStart(15, "0")}-${String(count++).padStart(6, "0")}.json`);
      writeFileSync(`${name}.new`, JSON.stringify(d), { mode: 0o600, flush: true });
      renameSync(`${name}.new`, name);
    },
    /** The oldest results of one job, as one delivery, and the files they are in. */
    next(): { files: string[]; send: Delivery } | null {
      const files: string[] = [];
      let send: Delivery | null = null, size = 0;
      for (const name of names()) {
        let d: Delivery;
        try { d = read(name); } catch { renameSync(join(dir, name), join(dir, `${name}.broken`)); continue; }
        if (send && (d.job !== send.job || send.done || send.error || send.items.length >= MOST_ITEMS || size >= MOST_BYTES)) break;
        send ??= { job: d.job, items: [] };
        send.items.push(...d.items);
        if (d.done) send.done = true;
        if (d.error) send.error = d.error;
        size += statSync(join(dir, name)).size;
        files.push(name);
      }
      return send && { files, send };
    },
    sent: (files: string[]) => { for (const f of files) rmSync(join(dir, f), { force: true }); },
    /** Jobs that are over, with their results still here. */
    unsent: () => [...new Set(names().flatMap((f) => { try { const d = read(f); return d.done || d.error ? [d.job] : []; } catch { return []; } }))],
  };
}
