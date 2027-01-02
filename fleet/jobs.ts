/**
 * The kinds of job. The coordinator asks a kind how a run splits into jobs; a worker runs one. A worker only runs what is
 * here: the coordinator sends a name and numbers, never code.
 */
import { setTimeout as wait } from "node:timers/promises";
import type { Item } from "./protocol.ts";

export type Kind = {
  label: string;
  /** Does it collect from somewhere outside? Such a job is never lent to a machine tied to an account. */
  crawls: boolean;
  /** The jobs one card opening or one "run now" is split into. */
  split: () => Record<string, number>[];
  /** Makes the items of one job. An item's id must be the same when the job is run again, so it is kept once. */
  run: (params: Record<string, number>, job: string, signal: AbortSignal) => AsyncIterable<Item>;
};
export type Kinds = Record<string, Kind>;

/** Made-up records, to try the whole path. */
const sample: Kind = {
  label: "Sample (made-up records)",
  crawls: false,
  split: () => Array.from({ length: 6 }, (_, batch) => ({ batch, count: 5, everyMs: 2000 })),
  async *run({ batch = 0, count = 5, everyMs = 2000 }, job, signal) {
    for (let n = 0; n < count; n++) {
      await wait(everyMs, undefined, { signal });
      yield { id: `sample:${job}:${n}`, text: `Made-up record ${n + 1} of batch ${batch + 1}`, madeUp: true };
    }
  },
};

export const KINDS: Kinds = { sample };
