// Jobs kept in one table. A job whose worker died is taken again after its lease ends, so every handler must be safe to repeat.
import type pg from 'pg';

export type Handlers = Record<string, (payload: any) => Promise<unknown>>;
const LEASE = '5 minutes', MOST_TRIES = 5;

export const enqueue = (db: pg.Pool | pg.ClientBase, kind: string, key: string, payload: unknown = {}) =>
  db.query('INSERT INTO jobs (kind, key, payload) VALUES ($1, $2, $3) ON CONFLICT (kind, key) DO NOTHING', [kind, key, JSON.stringify(payload)]);

/** Takes one due job and runs it. False when nothing is due. */
export async function workOne(db: pg.Pool, handlers: Handlers) {
  await db.query(`UPDATE jobs SET state = 'failed', last_error = coalesce(last_error, 'worker stopped')
                  WHERE state = 'taken' AND taken_until < now() AND tries >= ${MOST_TRIES}`);
  const job = (await db.query(
    `UPDATE jobs SET state = 'taken', tries = tries + 1, taken_until = now() + interval '${LEASE}'
     WHERE id = (SELECT id FROM jobs WHERE kind = ANY($1) AND tries < ${MOST_TRIES}
                   AND ((state = 'waiting' AND run_after <= now()) OR (state = 'taken' AND taken_until < now()))
                 ORDER BY run_after, id FOR UPDATE SKIP LOCKED LIMIT 1)
     RETURNING id, kind, payload, tries`, [Object.keys(handlers)])).rows[0];
  if (!job) return false;
  try {
    await handlers[job.kind](job.payload);
    await db.query("UPDATE jobs SET state = 'done', last_error = NULL WHERE id = $1", [job.id]);
  } catch (error) {
    // waits longer each time, then gives up and stays visible as failed
    await db.query(
      `UPDATE jobs SET state = CASE WHEN tries >= ${MOST_TRIES} THEN 'failed' ELSE 'waiting' END,
         run_after = now() + tries * tries * interval '1 minute', last_error = $2 WHERE id = $1`,
      [job.id, String((error as Error).message).slice(0, 500)]);
  }
  return true;
}

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);   // the date in Hanoi

/**
 * Keeps working until `stop()`. Kinds named in `daily` are asked for once a day, however often the server restarts.
 */
export function start(db: pg.Pool, handlers: Handlers, { daily = [] as string[], pause = 10_000, log = console.error } = {}) {
  let timer: NodeJS.Timeout | undefined, stopped = false;
  const turn = async () => {
    try {
      for (const kind of daily) await enqueue(db, kind, today());
      while (!stopped && await workOne(db, handlers));
    } catch (error) { log(error); }                              // the database being away must not end the loop
    if (!stopped) timer = setTimeout(turn, pause);
  };
  void turn();
  return { stop: () => { stopped = true; clearTimeout(timer); } };
}
