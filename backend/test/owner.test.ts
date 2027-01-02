// Jobs, expiry, reports and the review page. Needs TEST_DATABASE_URL, as api.test.ts does.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { sweep, createServer, listingId } from '../src/modules/listings/index.ts';
import { createPipeline, type Post } from '../src/modules/intake/index.ts';
import { reportRoutes, reviewRoutes } from '../src/modules/moderation/index.ts';
import { createLocator } from '../src/modules/locator/index.ts';
import { enqueue, workOne } from '../src/shared/runner.ts';
import { connect } from '../src/shared/db.ts';
import { fresh } from './fresh.ts';

const url = process.env.TEST_DATABASE_URL;
const map = { streets: { 'Phố Trần Vỹ': [[21.04, 105.775] as [number, number]] }, buildings: {}, places: {} };
const token = 'a-made-up-token-for-tests';
const now = new Date().toISOString();
const post = (id: string, text: string, unit: Record<string, unknown> = {}, postedAt = now): Post => ({
  source: 'test', sourceId: id, url: null, group: null, poster: null, posterUrl: null, text, postedAt, photos: [], kind: 'room', extractor: 'test',
  units: [{ type: 'room', address: 'Trần Vỹ', price_from: 3000000, phones: ['0900 000 001'], ...unit }],
});

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url);
  const app = createServer(db, { origins: ['http://site.test'] });
  reportRoutes(app, db, { minute: 100, day: 100 });
  reviewRoutes(app, db, { token, locate: () => ({ lat: 21.05, lon: 105.8, match: 'street' }) });
  const take = createPipeline(db, map);
  const owner = { authorization: 'Bearer ' + token };
  const act = (id: string, payload: object) => app.inject({ method: 'POST', url: '/review/listings/' + id, headers: owner, payload });
  const queue = async () => (await app.inject({ url: '/review/queue', headers: owner })).json();
  const status = async (id: string) => (await db.query('SELECT status FROM listings WHERE id = $1', [id])).rows[0].status;
  const shown = async () => (await app.inject('/cards')).json().cards.map((c: { id: string }) => c.id);
  const first = listingId('test', '1', 0);
  before(async () => { await fresh(db); await take(post('1', 'phong mot')); });
  after(async () => { await app.close(); await db.end(); });

  // also: SHA-08 Failed jobs are retried
  // also: SHA-09 Jobs give up after five tries
  test('SHA-07 One job for a key: a job asked for twice runs once, and a failing one waits and is tried again', async () => {
    let runs = 0;
    const handlers = { hello: async () => { runs++; }, broken: async () => { throw new Error('no'); } };
    await enqueue(db, 'hello', 'a'); await enqueue(db, 'hello', 'a'); await enqueue(db, 'broken', 'b');
    while (await workOne(db, handlers));
    assert.equal(runs, 1);
    const job = (await db.query("SELECT state, tries, last_error, run_after > now() AS later FROM jobs WHERE kind = 'broken'")).rows[0];
    assert.deepEqual(job, { state: 'waiting', tries: 1, last_error: 'no', later: true });
    // it waits tries × tries minutes, and gives up at the fifth
    for (let tries = 2; tries <= 5; tries++) {
      await db.query("UPDATE jobs SET run_after = now() WHERE kind = 'broken'");
      await workOne(db, handlers);
      const now = (await db.query("SELECT state, tries, round(extract(epoch FROM run_after - now()) / 60)::int AS wait FROM jobs WHERE kind = 'broken'")).rows[0];
      assert.deepEqual(now, { state: tries < 5 ? 'waiting' : 'failed', tries, wait: tries * tries });
    }
  });

  test('LIS-37 Limit on listing details: the details limit holds however the address is written', async () => {
    const strict = createServer(db, { limits: { details: { minute: 1, day: 9 }, rest: { minute: 100, day: 100 } } });
    assert.equal((await strict.inject('/listings/' + first)).statusCode, 200);
    assert.equal((await strict.inject('/%6Cistings/' + first)).statusCode, 429);
    await strict.close();
  });

  // also: LIS-14 Reposts renew
  // also: LIS-17 Undated posts age from storing
  test('LIS-16 Old listings expire: a listing not seen for 30 days expires, and the same words posted again bring it back', async () => {
    await take(post('old', 'phong cu', { phones: ['0900000002'] }, new Date(Date.now() - 40 * 86400_000).toISOString()));
    const old = listingId('test', 'old', 0);
    assert.equal(await sweep(db), 1);
    assert.equal(await status(old), 'expired');
    assert.ok(!(await shown()).includes(old));
    await take(post('again', 'phong cu', { phones: ['0900000002'] }));
    assert.equal(await status(old), 'published');
    // a post with no date counts from when it was stored
    await take({ ...post('undated', 'phong khong ngay', { phones: ['0900000005'] }), postedAt: null });
    const undated = listingId('test', 'undated', 0);
    assert.equal(await sweep(db), 0);
    await db.query("UPDATE listings SET created_at = now() - interval '40 days' WHERE id = $1", [undated]);
    assert.equal(await sweep(db), 1);
  });

  // also: MOD-01 Report request
  // also: MOD-03 Unknown report reason
  // also: MOD-04 Only shown listings can be reported
  test('MOD-05 Reports change nothing: a report changes nothing by itself', async () => {
    const res = await app.inject({ method: 'POST', url: `/listings/${first}/report`, payload: { reason: 'rented' } });
    assert.equal(res.statusCode, 202);
    assert.ok((await shown()).includes(first));
    assert.equal((await queue()).reported[0].reports[0].reason, 'rented');
    assert.equal((await app.inject({ method: 'POST', url: `/listings/${first}/report`, payload: { reason: 'nope' } })).statusCode, 400);
    assert.equal((await app.inject({ method: 'POST', url: '/listings/5/report', payload: { reason: 'rented' } })).statusCode, 404);
    await take(post('gone', 'phong da go', { phones: ['0900000006'] }));
    const gone = listingId('test', 'gone', 0);
    await db.query("UPDATE listings SET status = 'hidden' WHERE id = $1", [gone]);
    assert.equal((await app.inject({ method: 'POST', url: `/listings/${gone}/report`, payload: { reason: 'rented' } })).statusCode, 404);
  });

  test('MOD-07 Removal requests are not crowded out: many reports of one kind do not crowd out a removal request', async () => {
    const send = (reason: string) => app.inject({ method: 'POST', url: `/listings/${first}/report`, payload: { reason } });
    for (let i = 0; i < 25; i++) await send('rented');
    await send('remove');
    const n = (await db.query('SELECT reason, count(*)::int AS n FROM reports WHERE open GROUP BY reason ORDER BY reason')).rows;
    assert.deepEqual(n, [{ reason: 'remove', n: 1 }, { reason: 'rented', n: 20 }]);
  });

  test('LIS-42 Allowed browser origins: the site may send a report from its own address, and nobody else is told they may', async () => {
    const ask = (origin: string) => app.inject({ method: 'OPTIONS', url: `/listings/${first}/report`, headers: { origin } });
    const ours = await ask('http://site.test');
    assert.equal(ours.statusCode, 204);
    assert.equal(ours.headers['access-control-allow-origin'], 'http://site.test');
    assert.equal((await ask('http://other.test')).headers['access-control-allow-origin'], undefined);
  });

  // also: MOD-10 Wrong tokens wait
  // also: MOD-09 Nothing without the token
  test('MOD-08 Review page needs a token: the review queue needs the token, and is absent without one', async () => {
    assert.equal((await app.inject('/review/queue')).statusCode, 401);
    assert.equal((await app.inject({ url: '/review/queue', headers: { authorization: 'Bearer wrong' } })).statusCode, 401);
    assert.equal((await app.inject({ method: 'POST', url: '/review/listings/' + first, payload: { action: 'reject' } })).statusCode, 401);
    // after ten wrong tries from one address, even the right token waits
    const from = { remoteAddress: '10.0.0.9' };
    for (let i = 0; i < 12; i++) await app.inject({ url: '/review/queue', headers: { authorization: 'Bearer guess' + i }, ...from });
    assert.equal((await app.inject({ url: '/review/queue', headers: owner, ...from })).statusCode, 429);
    const closed = createServer(db);
    assert.equal(reviewRoutes(closed, db, { token: 'short' }), false);
    assert.equal((await closed.inject('/review')).statusCode, 404);
    await closed.close();
    assert.match((await app.inject('/review')).headers['content-security-policy'] as string, /default-src 'none'/);
  });

  // also: MOD-23 Typed points are in Hanoi
  // also: LIS-07 Changes by hand stick
  // also: MOD-22 A refused approval says why
  test('MOD-21 Approve only what may be shown: a held listing is approved only once it has a point, and the correction survives a rebuild', async () => {
    await take(post('nowhere', 'phong khong dia chi', { address: null, phones: ['0900000003'] }));
    const id = listingId('test', 'nowhere', 0);
    assert.equal(await status(id), 'review');
    assert.equal((await act(id, { action: 'approve' })).json().result, 'needs_point');
    assert.equal((await act(id, { action: 'save', edit: { point: '10, 100' } })).statusCode, 400);
    assert.equal((await act(id, { action: 'approve', edit: { point: '21.03, 105.78', price_from: 3500000 } })).json().result, 'published');
    assert.ok((await shown()).includes(id));
    // the correction is kept apart from the listing, so a listing stored again takes it
    const kept = (await db.query('SELECT change FROM overrides WHERE listing_id = $1', [id])).rows[0].change;
    const rebuilt = listingId('test', 'rebuilt', 0);
    await db.query('INSERT INTO overrides (listing_id, change) VALUES ($1, $2)', [rebuilt, kept]);
    await take(post('rebuilt', 'phong dung lai', { address: null, phones: ['0900000004'] }));
    const again = (await db.query('SELECT status, price_from, ST_Y(geom) AS lat FROM listings WHERE id = $1', [rebuilt])).rows[0];
    assert.deepEqual(again, { status: 'published', price_from: 3500000, lat: 21.03 });
  });

  // also: LIS-05 No phone numbers in card text
  // also: MOD-12 Removal requests come first
  // also: MOD-22 A refused approval says why
  test('MOD-11 Review queue: a listing with nobody to reach is not approved, a removal request is listed first, and typed numbers are removed', async () => {
    await take(post('silent', 'phong khong lien he', { phones: [] }));
    const id = listingId('test', 'silent', 0);
    assert.equal(await status(id), 'review');
    assert.equal((await act(id, { action: 'approve' })).json().result, 'needs_contact');
    await act(id, { action: 'save', edit: { address: 'Trần Vỹ 0900 000 000' } });
    assert.equal((await db.query('SELECT address FROM listings WHERE id = $1', [id])).rows[0].address, 'Trần Vỹ');
    const other = listingId('test', 'rebuilt', 0);
    await db.query("INSERT INTO reports (listing_id, reason, created_at) VALUES ($1, 'rented', now() - interval '1 day'), ($2, 'remove', now())", [other, id]);
    const order = (await queue()).reported.map((l: { id: string }) => l.id);
    assert.ok(order.includes(other) && order.indexOf(id) < order.indexOf(other), 'a removal request comes before an older report');
    await act(id, { action: 'keep' });
    await act(other, { action: 'keep' });
  });

  // also: MOD-25 A typed point wins
  // also: MOD-26 An address that cannot be placed loses its pin
  // also: MOD-27 A shown listing without a pin is held
  test('MOD-24 A corrected address moves the pin: a corrected address that cannot be found takes the old pin off and holds the listing', async () => {
    await take(post('moved', 'phong chuyen cho', { phones: ['0900000007'] }));
    const id = listingId('test', 'moved', 0);
    const lost = createServer(db);
    reviewRoutes(lost, db, { token, locate: () => ({ lat: null, lon: null, match: 'none' }) });
    const save = (payload: object) => lost.inject({ method: 'POST', url: '/review/listings/' + id, headers: owner, payload });
    const pin = async () => (await db.query('SELECT status, place_match, geom IS NOT NULL AS pinned FROM listings WHERE id = $1', [id])).rows[0];
    assert.equal(await status(id), 'published');
    await save({ action: 'save', edit: { address: 'ngo khong co tren ban do' } });
    assert.deepEqual(await pin(), { status: 'review', place_match: 'none', pinned: false });
    assert.equal((await save({ action: 'approve' })).json().result, 'needs_point');
    // with a known district the pin moves to its centre instead, and the listing stays up
    await take(post('moved too', 'phong doi cho', { phones: ['0900000008'], district: 'Cầu Giấy' }));
    const near = listingId('test', 'moved too', 0), real = createServer(db);
    reviewRoutes(real, db, { token, locate: createLocator(map) });
    await real.inject({ method: 'POST', url: '/review/listings/' + near, headers: owner, payload: { action: 'save', edit: { address: 'ngo khong co tren ban do' } } });
    const moved = (await db.query('SELECT status, place_match FROM listings WHERE id = $1', [near])).rows[0];
    assert.deepEqual(moved, { status: 'published', place_match: 'district' });
    await real.close();
    await save({ action: 'approve', edit: { address: 'van khong co', point: '21.03, 105.8' } });
    assert.deepEqual(await pin(), { status: 'published', place_match: 'building', pinned: true });
    await lost.close();
  });

  // also: INT-11 Blocked numbers stay hidden
  // also: MOD-18 One number however written
  // also: MOD-19 Putting back lifts the block
  // also: MOD-16 Answering closes reports
  test('MOD-17 Blocking a number: blocking takes down every listing with the number and hides later ones, and can be undone', async () => {
    await take(post('2', 'phong hai', { phones: ['+84 900 000 001'] }));
    const second = listingId('test', '2', 0);
    assert.deepEqual((await act(first, { action: 'block' })).json(), { result: 'settled', hidden: 2 });
    assert.deepEqual([await status(first), await status(second)], ['hidden', 'hidden']);
    assert.equal((await queue()).reported.length, 0);
    const later = await take(post('3', 'phong ba', { phones: ['0900000001'] }));
    assert.equal(later.blocked, 1);
    assert.ok((await queue()).hidden.some((l: { id: string }) => l.id === listingId('test', '3', 0)), 'one hidden on arrival can be put back');
    assert.equal((await act(first, { action: 'approve' })).json().result, 'published');
    assert.equal((await take(post('4', 'phong bon', { phones: ['0900000001'] }))).published, 1);
  });
}
