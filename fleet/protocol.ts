/** What a worker and the coordinator say to each other. */
export type Item = { id: string; [field: string]: unknown };
/** What a worker reports every few seconds. */
export type Report = {
  /** The job it is running now. */
  job: string | null;
  /** Jobs it has finished whose results have not reached the coordinator yet. */
  unsent: string[];
  buffer: { bytes: number; limit: number; full: boolean };
};
export type Assignment = { id: string; kind: string; params: Record<string, number>; /** How long it may run. Time left, so the worker's clock does not matter. */ leftMs: number };
export type Order = { job?: Assignment; /** Stop the job now under way. */ stop?: boolean; /** The time the job under way still has. */ leftMs?: number };
export type Delivery = { job: string; items: Item[]; done?: boolean; error?: string };

export const PORT = 3001;
/** A machine not heard from for this long is offline, and its job is lent to another. */
export const QUIET = 60_000;
export const EVERY = 10_000;
