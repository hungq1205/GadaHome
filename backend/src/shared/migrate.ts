// Runs every file in migrations/ once, in name order.
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type pg from 'pg';
import { connect } from './db.ts';

export async function migrate(db: pg.Pool) {
  const dir = new URL('../../migrations/', import.meta.url);
  await db.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, run_at timestamptz NOT NULL DEFAULT now())');
  for (const name of (await readdir(dir)).filter(n => n.endsWith('.sql')).sort()) {
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const fresh = await client.query('INSERT INTO migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
      if (fresh.rowCount) await client.query(await readFile(new URL(name, dir), 'utf8'));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const db = connect();
  await migrate(db);
  await db.end();
  console.log('Database is up to date.');
}
