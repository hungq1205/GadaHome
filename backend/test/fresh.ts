// Empties the test database (never point TEST_DATABASE_URL at a real one) and builds the tables again.
import type pg from 'pg';
import { migrate } from '../src/shared/migrate.ts';

export async function fresh(db: pg.Pool) {
  await db.query('DROP TABLE IF EXISTS post_versions, sightings, jobs, reports, overrides, blocked_phones, media, listing_sources, listings, extractions, raw_posts, once_only, half_done, migrations CASCADE');
  await migrate(db);
}
