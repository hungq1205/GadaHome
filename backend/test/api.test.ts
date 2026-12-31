// Needs an empty PostGIS database in TEST_DATABASE_URL. Skipped without it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { connect } from '../src/shared/db.ts';
import { importPosts } from '../src/modules/intake/index.ts';
import { fresh } from './fresh.ts';
import { createServer, LIMITS, listingId } from '../src/modules/listings/index.ts';

const url = process.env.TEST_DATABASE_URL;
const map = { streets: { 'Phố Trần Vỹ': [[21.04, 105.775] as [number, number]] }, buildings: {}, places: {} };
const room = { type: 'room', address: 'Trần Vỹ', price_from: 3000000, phones: ['0900000000'] };
const post = (row: number, text: string, posted: string) => ({ source: 'test', source_row: row, kind: 'room', text, posted_at: posted, listings: [room] });
const photo = 'https://example.com/a.jpg?oe=';

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url), app = createServer(db);
  before(() => fresh(db));
  after(async () => { await app.close(); await db.end(); });

  const posts = [post(1, 'Cho thuê phòng 0900000000', '2026-12-01T00:00:00Z'), post(2, 'cho thuê  phòng 0900000000', '2026-12-05T00:00:00Z')];
  const collected = [{ source: 'test', source_row: 1, photos: [{ image: photo + '10000000' }, { image: photo + 'f0000000' }] }, { source: 'test', source_row: 2, poster_id: '2' }];

  // also: INT-01 Labelled posts are imported
  // also: INT-06 Same post twice
  // also: INT-04 Import reports its counts
  // also: LIS-15 Reposts move the date
  test('INT-09 Word-for-word repeats join: a repeated post joins the first listing, and a second run adds nothing', async () => {
    assert.deepEqual(await importPosts(db, posts, collected, map), { posts: 2, skipped: 0, reposts: 1, updates: 0, published: 1, review: 0, blocked: 0 });
    assert.equal((await importPosts(db, posts, collected, map)).skipped, 2);
    const { rows } = await db.query('SELECT count(*)::int AS n, max(posted_at) AS at FROM listings');
    assert.equal(rows[0].n, 1);
    assert.equal(rows[0].at.toISOString(), '2026-12-05T00:00:00.000Z');
  });
  // also: LIS-36 Expired photo links left out
  // also: LIS-04 Phone numbers kept apart
  test('LIS-24 No contact in lists: cards and search carry no contact or post text', async () => {
    for (const path of ['/cards', '/search?kinds=room&priceMax=4000000&bbox=105.7,21,105.8,21.1']) {
      const res = await app.inject(path);
      assert.equal(res.statusCode, 200);
      assert.doesNotMatch(res.body, /0900000000|phones|poster|"text"/);
    }
    const card = (await app.inject('/cards')).json().cards[0];
    assert.deepEqual(card.photos, [photo + 'f0000000']);        // the expired link is left out
  });
  // also: LIS-31 Bad requests
  // also: LIS-32 Unknown listing
  test('LIS-25 One listing gives the contact: details give the contact; unknown and malformed ids do not', async () => {
    const id = (await app.inject('/search')).json().listings[0].id;
    const contact = (await app.inject('/listings/' + id)).json().contact;
    assert.deepEqual([contact.phones, contact.posterUrl, contact.postUrl], [['0900000000'], 'https://www.facebook.com/profile.php?id=2', null]);
    assert.match((await app.inject('/listings/' + id)).json().text, /phòng/);
    assert.equal((await app.inject('/listings/999999')).statusCode, 404);
    assert.equal((await app.inject('/listings/1;drop')).statusCode, 400);
    assert.equal((await app.inject('/search?bbox=a')).statusCode, 400);
  });
  test('LIS-06 Stable listing number: a listing number comes from its source post, so a rebuild gives the same one', async () => {
    const { rows } = await db.query('SELECT id::text FROM listings');
    assert.equal(rows[0].id, listingId('test', '1', 0));
    assert.equal(rows[0].id, String(parseInt(createHash('sha256').update('test\n1\n0').digest('hex').slice(0, 13), 16)));
  });
  // also: LIS-38 Limit on other requests
  // also: LIS-39 Over a limit says how long
  test('LIS-37 Limit on listing details: details are refused after too many in a minute, while cards still load', async () => {
    assert.deepEqual([LIMITS.details, LIMITS.rest], [{ minute: 40, day: 300 }, { minute: 120, day: 5000 }]);
    const strict = createServer(db, { limits: { details: { minute: 2, day: 9 }, rest: { minute: 100, day: 100 } } });
    const id = listingId('test', '1', 0), codes = [];
    for (let i = 0; i < 3; i++) codes.push((await strict.inject('/listings/' + id)).statusCode);
    assert.deepEqual(codes, [200, 200, 429]);
    assert.equal((await strict.inject('/cards')).statusCode, 200);
    await strict.close();
    const busy = createServer(db, { limits: { details: { minute: 9, day: 9 }, rest: { minute: 1, day: 9 } } });
    assert.equal((await busy.inject('/cards')).statusCode, 200);
    const refused = await busy.inject('/cards');
    assert.equal(refused.statusCode, 429);
    assert.ok(Number(refused.headers['retry-after']) > 0);
    await busy.close();
  });
  test('LIS-19 Published only: a listing under review is not shown', async () => {
    const id = listingId('test', '1', 0);
    for (const status of ['review', 'hidden', 'expired']) {
      await db.query('UPDATE listings SET status = $1', [status]);
      assert.equal((await app.inject('/cards')).json().cards.length, 0, status);
      assert.equal((await app.inject('/search')).json().listings.length, 0, status);
      assert.equal((await app.inject('/listings/' + id)).statusCode, 404, status);
    }
  });
}
