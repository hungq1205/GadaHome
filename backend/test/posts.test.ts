// Sightings, updates, and what the dashboard reads. Every post is made up. Needs TEST_DATABASE_URL, as api.test.ts does.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { changeListing, createServer, listingId, sweep } from '../src/modules/listings/index.ts';
import { createPipeline, postRoutes, type Post } from '../src/modules/intake/index.ts';
import { reviewRoutes } from '../src/modules/moderation/index.ts';
import { connect } from '../src/shared/db.ts';
import { fresh } from './fresh.ts';

const url = process.env.TEST_DATABASE_URL;
const map = { streets: { 'Phố Trần Vỹ': [[21.04, 105.775] as [number, number]], 'Đường Láng': [[21.015, 105.81] as [number, number]] }, buildings: {}, places: {} };
const token = 'a-made-up-token-for-tests', headers = { authorization: 'Bearer ' + token };
const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();
const room = (more: Record<string, unknown> = {}) => ({ type: 'room', address: 'Trần Vỹ', price_from: 3000000, phones: ['0900000001'], ...more });
const post = (id: string, text: string, more: Partial<Post> = {}): Post => ({
  source: 'test', sourceId: id, url: 'https://example.com/' + id, group: 'Nhóm mẫu A', groupId: '1', poster: null, posterUrl: null, text, postedAt: ago(30),
  photos: [], kind: 'room', extractor: 'test', units: [room()], ...more,
});

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url), app = createServer(db, { limits: { details: { minute: 999, day: 999 }, rest: { minute: 9999, day: 9999 } } }), take = createPipeline(db, map);
  postRoutes(app, db, { token });
  reviewRoutes(app, db, { token });
  const get = async (path: string) => { const r = await app.inject({ url: path, headers }); assert.equal(r.statusCode, 200, r.body); return r.json(); };
  const find = async (q: string) => (await get('/owner/posts?q=' + encodeURIComponent(q))).posts;
  const listing = async (id: string) => (await db.query('SELECT status, price_from, area_m2, address FROM listings WHERE id = $1', [id])).rows[0];
  const seen = async (id: string) => (await db.query('SELECT s.kind FROM sightings s JOIN raw_posts r ON r.id = s.raw_post_id WHERE r.source_post_id = $1 ORDER BY s.id', [id])).rows.map(r => r.kind);
  before(() => fresh(db));
  after(async () => { await app.close(); await db.end(); });

  test('INT-12 Every sighting is counted once: new, then duplicate, and the same crawl taken in twice counts once', async () => {
    const at = ago(5);
    assert.equal((await take(post('a', 'phòng một', { seenAt: at }))).published, 1);
    assert.equal((await take(post('a', 'phòng một', { seenAt: at }))).skipped, true);
    assert.deepEqual(await seen('a'), ['new']);
    assert.equal((await take(post('a', 'Phòng  MỘT', { seenAt: ago(2) }))).skipped, true);
    assert.deepEqual(await seen('a'), ['new', 'duplicate']);
    assert.equal((await take(post('a2', 'phòng một', { groupId: '2', group: 'Nhóm mẫu B', seenAt: ago(1) }))).repost, true);
    assert.deepEqual(await seen('a2'), ['duplicate']);
  });

  test('INT-13 An update keeps the old words: both texts are kept, and the owner sees what changed', async () => {
    await take(post('b', 'phòng hai giá 3tr', { seenAt: ago(40) }));
    const out = await take(post('b', 'phòng hai giá 3tr5', { seenAt: ago(20), units: [room({ price_from: 3500000, area_m2: 20 })] }));
    assert.deepEqual([out.updated, out.skipped, out.published], [true, false, 1]);
    assert.deepEqual(await seen('b'), ['new', 'update']);
    assert.equal((await db.query('SELECT body FROM post_versions')).rows[0].body, 'phòng hai giá 3tr');
    const [p] = await find('phòng hai');
    assert.equal(p.text, 'phòng hai giá 3tr5');
    assert.deepEqual(p.seen.map((s: { kind: string }) => s.kind), ['update', 'new']);
    assert.deepEqual(p.seen[0].changed, [{ unit: 0, key: 'price_from', from: 3000000, to: 3500000 }, { unit: 0, key: 'area_m2', from: null, to: 20 }]);
    // a second update is compared with the first one, not with what the post says now
    await take(post('b', 'phòng hai giá 4tr', { seenAt: ago(10), units: [room({ price_from: 4000000, area_m2: 20 })] }));
    const steps = (await find('phòng hai'))[0].seen.map((s: { changed?: { key: string; to: unknown }[] }) => s.changed?.find(c => c.key === 'price_from')?.to);
    assert.deepEqual(steps, [4000000, 3500000, undefined]);
    // an older crawl taken in late does not bring old words back
    await take(post('b', 'phòng hai giá 3tr', { seenAt: ago(30) }));
    assert.equal((await listing(listingId('test', 'b', 0))).price_from, 4000000);
  });

  test('INT-14 An update corrects its listings: except what the owner set by hand', async () => {
    const id = listingId('test', 'c', 0);
    await take(post('c', 'phòng ba', { units: [room({ area_m2: 15 })] }));
    await changeListing(db, id, { price_from: 2900000 });
    await take(post('c', 'phòng ba, giá mới', { units: [room({ price_from: 3300000, area_m2: 18 })] }));
    assert.deepEqual(await listing(id), { status: 'published', price_from: 2900000, area_m2: 18, address: 'Trần Vỹ' });
    // it loses its place: held. It gets one again: shown
    await take(post('c', 'phòng ba, chưa rõ chỗ', { units: [room({ address: null })] }));
    assert.equal((await listing(id)).status, 'review');
    await take(post('c', 'phòng ba, ở Láng', { units: [room({ address: 'Đường Láng' })] }));
    assert.deepEqual([(await listing(id)).status, (await listing(id)).address], ['published', 'Đường Láng']);
    // hidden by the owner: an update does not bring it back
    await changeListing(db, id, { status: 'hidden' });
    await take(post('c', 'phòng ba, vẫn còn', { units: [room({ price_from: 3100000 })] }));
    assert.equal((await listing(id)).status, 'hidden');
  });

  test('INT-18 Homes come and go with an update: a home no longer offered leaves the map, and comes back when offered again', async () => {
    const [one, two] = [0, 1].map(i => listingId('test', 'd', i));
    await take(post('d', 'hai phòng', { units: [room(), room({ price_from: 4000000 })] }));
    await take(post('d', 'còn một phòng', { units: [room()] }));
    assert.deepEqual([(await listing(one)).status, (await listing(two)).status], ['published', 'expired']);
    assert.equal((await find('còn một phòng'))[0].listings.length, 1);
    await take(post('d', 'lại có hai phòng', { units: [room(), room({ price_from: 4200000 })] }));
    assert.deepEqual([(await listing(two)).status, (await listing(two)).price_from], ['published', 4200000]);
    await take(post('d', 'có thêm phòng thứ ba', { units: [room(), room({ price_from: 4200000 }), room({ price_from: 5000000 })] }));
    assert.equal((await find('thứ ba'))[0].listings.length, 3);
  });

  // also: LIS-44 Shown listings stay shown
  test('MOD-29 Approve without a price: the owner may, and an update that still has none leaves it shown', async () => {
    const id = listingId('test', 'e', 0), none = room({ price_from: '5x' });
    assert.equal((await take(post('e', 'phòng giá ẩn', { units: [none] }))).review, 1);
    assert.deepEqual((await find('giá ẩn'))[0].listings[0].missing, ['price']);
    const res = await app.inject({ method: 'POST', url: '/review/listings/' + id, headers, payload: { action: 'approve' } });
    assert.equal(res.json().result, 'published');
    await take(post('e', 'phòng giá ẩn, còn trống', { units: [none] }));
    assert.equal((await listing(id)).status, 'published');
    await take(post('e', 'phòng giá ẩn, chưa có chỗ', { units: [{ ...none, address: null }] }));
    assert.equal((await listing(id)).status, 'review');
  });

  test('INT-15 A post knows its group: a group that changed its name is still one group', async () => {
    await take(post('f', 'phòng nhóm', { groupId: '7', group: 'Tên cũ', seenAt: ago(3) }));
    await take(post('g', 'phòng nhóm khác', { groupId: '7', group: 'Tên mới', seenAt: ago(1) }));
    const { groups } = await get('/owner/counts');
    assert.deepEqual(groups.filter((g: { group: string }) => g.group === '7').map((g: { name: string; new: number }) => [g.name, g.new]), [['Tên mới', 2]]);
    await take(post('h', 'phòng không rõ nhóm', { groupId: null, group: null }));
    assert.ok((await get('/owner/counts')).groups.some((g: { group: string; name: unknown }) => g.group === '' && g.name === null));
  });

  test('INT-16 The owner can list posts: by status, groups and words, newest first, a page at a time', async () => {
    for (const path of ['/owner/posts', '/owner/counts', '/owner/overview']) assert.equal((await app.inject(path)).statusCode, 401, path);
    const closed = createServer(db);
    assert.equal(postRoutes(closed, db, { token: 'short' }), false);
    assert.equal((await closed.inject('/owner/posts')).statusCode, 404);
    await closed.close();
    assert.deepEqual((await find('PHONG NHOM KHAC')).map((p: { text: string }) => p.text), ['phòng nhóm khác'], 'without accents or capitals');
    assert.equal((await find('%')).length, 0, 'a sign is only a sign');
    const b = (await get('/owner/posts?group=2')).posts;
    assert.deepEqual(b.map((p: { text: string }) => p.text), ['phòng một']);
    assert.deepEqual(b[0].seen.map((s: { group: string }) => s.group), ['2', '1', '1']);
    assert.equal(b[0].listings.length, 1, 'a copy adds no listing');
    assert.equal((await get('/owner/posts?group=2&group=7')).posts.length, 3);
    await take(post('w', 'cần tìm phòng', { kind: 'wanted', units: [] }));
    const all = await get('/owner/posts');
    for (const status of ['published', 'review', 'expired', 'hidden', 'none']) assert.equal((await get('/owner/posts?status=' + status)).posts.length, all.counts[status], status);
    assert.equal(all.counts.none, 1);
    for (let i = 0; i < 60; i++) await take(post('n' + i, 'phòng số ' + i, { seenAt: ago(100 + (i >> 1)) }));       // two at each moment
    const first = await get('/owner/posts'), second = await get('/owner/posts?before=' + first.next);
    const ids = [...first.posts, ...second.posts].map((p: { id: string }) => p.id);
    assert.equal(first.posts.length, 50);
    assert.equal(second.next, null);
    assert.equal(new Set(ids).size, first.counts.all);
    assert.equal((await app.inject({ url: '/owner/posts?status=sold', headers })).statusCode, 400);
    assert.equal((await app.inject({ url: '/owner/posts?before=1;drop', headers })).statusCode, 400);
  });

  test('INT-17 The owner can count sightings: crawled is the sum of new, updated and duplicate, in any time range', async () => {
    const sum = (gs: Record<string, number>[], k: string) => gs.reduce((s, g) => s + g[k], 0);
    const { groups } = await get('/owner/counts');
    for (const g of groups) assert.equal(g.crawled, g.new + g.update + g.duplicate);
    assert.equal(sum(groups, 'crawled'), (await db.query('SELECT count(*)::int AS n FROM sightings')).rows[0].n);
    const mid = ago(50), early = await get('/owner/counts?until=' + mid), late = await get('/owner/counts?since=' + mid);
    assert.equal(sum(early.groups, 'crawled') + sum(late.groups, 'crawled'), sum(groups, 'crawled'));
    assert.equal(late.groups.length, groups.length, 'a group with nothing in the range is still there');
    assert.equal((await app.inject({ url: '/owner/counts?since=yesterday', headers })).statusCode, 400);
  });

  test('INT-19 The owner can see the last days: listings by day, posts by kind, and why listings wait', async () => {
    await take(post('two', 'phòng thiếu hết', { units: [room({ price_from: null, address: null })] }));
    const o = await get('/owner/overview?days=14');
    assert.equal(o.days.length, 14);
    assert.ok(o.days.every((d: { day: string }, i: number) => !i || d.day > o.days[i - 1].day));
    assert.equal(o.kinds.find((k: { kind: string }) => k.kind === 'wanted').posts, 1);
    const held = (await db.query("SELECT count(*)::int AS n FROM listings WHERE status = 'review'")).rows[0].n;
    assert.equal(o.waiting.listings, held);
    assert.ok(o.waiting.price >= 1 && o.waiting.location >= 2);
    const g = await get('/owner/overview?group=7');
    assert.deepEqual([g.days.reduce((s: number, d: { published: number }) => s + d.published, 0), g.waiting.listings], [2, 0]);
    await sweep(db);
  });
}
