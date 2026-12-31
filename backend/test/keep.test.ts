// The rules that keep data from being lost or changed by mistake. Needs TEST_DATABASE_URL, as api.test.ts does.
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { sweep, changeListing, listingId } from '../src/modules/listings/index.ts';
import { createPipeline, type Post } from '../src/modules/intake/index.ts';
import { enqueue, start, workOne } from '../src/shared/runner.ts';
import { connect } from '../src/shared/db.ts';
import { migrate } from '../src/shared/migrate.ts';
import { fresh } from './fresh.ts';

const url = process.env.TEST_DATABASE_URL;
const map = { streets: { 'Phố Trần Vỹ': [[21.04, 105.775] as [number, number]] }, buildings: {}, places: {} };
const post = (id: string, text: string, units: Record<string, unknown>[], postedAt = new Date().toISOString()): Post => ({
  source: 'test', sourceId: id, url: null, group: null, poster: null, posterUrl: null, text, postedAt, photos: [], kind: 'room', extractor: 'test', units,
});
const room = (more: Record<string, unknown> = {}) => ({ type: 'room', address: 'Trần Vỹ', phones: ['0900000001'], ...more });

test('SHA-12 Database away: a database that is away does not end the loop', async () => {
  let asked = 0;
  const away = { query: async () => { asked++; throw new Error('away'); } };
  const logged: unknown[] = [];
  const runner = start(away as never, { job: async () => {} }, { pause: 5, log: e => logged.push(e) });
  await new Promise(done => setTimeout(done, 60));
  runner.stop();
  assert.ok(asked > 1 && logged.length > 1, 'it asked again after the first failure');
});

test('SHA-04 A dropped connection is survived: a dropped database connection is not an unhandled error', async () => {
  const db = connect('postgres://nobody:none@127.0.0.1:1/none');
  const say = console.error;
  console.error = () => {};
  try { assert.doesNotThrow(() => db.emit('error', new Error('terminated'))); } finally { console.error = say; await db.end(); }
});

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url);
  const take = createPipeline(db, map);
  const count = async (table: string) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  const status = async (id: string) => (await db.query('SELECT status FROM listings WHERE id = $1', [id])).rows[0].status;
  before(() => fresh(db));
  after(() => db.end());

  test('INT-07 Original post kept: the post as collected and what was read from it stay, whatever happens to the listing', async () => {
    const units = [room({ price_from: 3000000 })];
    await take(post('1', 'Phong  so MOT, goi 0900000001', units, '2020-01-01T00:00:00Z'));
    await changeListing(db, listingId('test', '1', 0), { status: 'hidden', address: 'other', price_from: 1 });
    await sweep(db);
    const kept = (await db.query('SELECT r.body, e.output FROM raw_posts r JOIN extractions e ON e.raw_post_id = r.id')).rows;
    assert.deepEqual(kept, [{ body: 'Phong  so MOT, goi 0900000001', output: units }]);
  });

  test('INT-08 All or nothing: a post that fails half way leaves nothing behind, and can be taken again', async () => {
    const before = [await count('raw_posts'), await count('extractions'), await count('listings'), await count('listing_sources')];
    await assert.rejects(take(post('2', 'hai phong', [room(), room({ price_from: 1e12 })])));       // too big for the column
    assert.deepEqual([await count('raw_posts'), await count('extractions'), await count('listings'), await count('listing_sources')], before);
    assert.equal((await take(post('2', 'hai phong', [room({ price_from: 3000000 }), room({ price_from: 3500000 })]))).published, 2);
  });

  test('LIS-18 Removed stays removed: a listing taken off by hand stays off after a repost and a sweep', async () => {
    const id = listingId('test', '3', 0);
    await take(post('3', 'phong ba', [room()]));
    await changeListing(db, id, { status: 'hidden' });
    assert.equal((await take(post('3b', 'phong ba', [room()]))).repost, true);
    await sweep(db);
    assert.equal(await status(id), 'hidden');
  });

  // also: LIS-02 Only numbers above zero
  // also: LIS-09 Statuses
  // also: LIS-10 Kinds
  test('LIS-01 Unknown stays empty: what a post did not say stays empty, and the table refuses unknown statuses and kinds', async () => {
    const id = listingId('test', '4', 0);
    await take(post('4', 'phong bon', [room()]));
    const l = (await db.query('SELECT price_from, price_to, area_m2, bedrooms, furnishing, pets, elevator FROM listings WHERE id = $1', [id])).rows[0];
    assert.deepEqual(Object.values(l), Array(7).fill(null));
    await take(post('4b', 'phong bon gia khong', [room({ price_from: 0 })]));
    const zero = (await db.query('SELECT price_from, details FROM listings WHERE id = $1', [listingId('test', '4b', 0)])).rows[0];
    assert.deepEqual([zero.price_from, zero.details.price_from_text], [null, 0]);
    await assert.rejects(db.query("UPDATE listings SET status = 'sold' WHERE id = $1", [id]), /check/);
    await assert.rejects(db.query("UPDATE listings SET kind = 'office' WHERE id = $1", [id]), /check/);
  });

  test('SHA-10 Stopped workers: a job whose worker stopped is held for its lease, then taken again', async () => {
    let runs = 0;
    const handlers = { left: async () => { runs++; } };
    await enqueue(db, 'left', 'a');
    await db.query("UPDATE jobs SET state = 'taken', tries = 1, taken_until = now() + interval '1 minute' WHERE kind = 'left'");
    assert.equal(await workOne(db, handlers), false);
    await db.query("UPDATE jobs SET taken_until = now() - interval '1 second' WHERE kind = 'left'");
    assert.equal(await workOne(db, handlers), true);
    assert.equal(runs, 1);
  });

  // also: SHA-03 A migration applies completely or not at all
  test('SHA-01 Migrations run once: a migration runs once, and one that fails leaves nothing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'migrations-'));
    const at = pathToFileURL(dir + '/');
    await writeFile(join(dir, '901_once.sql'), 'CREATE TABLE IF NOT EXISTS once_only (n int); INSERT INTO once_only VALUES (1);');
    await migrate(db, at); await migrate(db, at);
    assert.equal(await count('once_only'), 1);
    await writeFile(join(dir, '902_broken.sql'), 'CREATE TABLE half_done (n int); SELECT no_such_thing;');
    await assert.rejects(migrate(db, at));
    assert.equal((await db.query("SELECT to_regclass('half_done') AS t")).rows[0].t, null);
    assert.equal((await db.query("SELECT count(*)::int AS n FROM migrations WHERE name = '902_broken.sql'")).rows[0].n, 0);
  });
}
