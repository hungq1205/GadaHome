// A homes file put into the database. Needs TEST_DATABASE_URL, as api.test.ts does. Everything here is made up.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { loadHomes } from '../src/modules/intake/index.ts';
import { changeListing, createServer, listingId, sweep } from '../src/modules/listings/index.ts';
import { connect } from '../src/shared/db.ts';
import { fresh } from './fresh.ts';

const url = process.env.TEST_DATABASE_URL;
const file = (...homes: unknown[]) => ({ format: 'gada-homes', version: 1, homes });
const now = new Date().toISOString();
const home = (more: Record<string, unknown> = {}) => ({
  source: 'test', source_id: '1', unit: 0, kind: 'room', text: 'phong mot', lat: 21.04, lon: 105.78, place_match: 'street', posted_at: now,
  address: 'ngo 1', price_from: 3000000, phones: ['0900000001'], ...more,
});

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url);
  const app = createServer(db);
  const row = async (source: string, unit = 0) => (await db.query(
    'SELECT *, ST_Y(geom) AS lat, ST_X(geom) AS lon FROM listings WHERE id = $1', [listingId('test', source, unit)])).rows[0];
  const count = async (table: string) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  before(() => fresh(db));
  after(async () => { await app.close(); await db.end(); });

  test('INT-12 A homes file is loaded: each home keeps its position and the point the file gives', async () => {
    const got = await loadHomes(db, file(home(), home({ unit: 2, lat: 21.05, address: 'ngo 2' }), home({ source_id: '' })));
    assert.deepEqual([got.added, got.published, got.rejected.length, got.failed.length], [1, 2, 1, 0]);
    assert.deepEqual([(await row('1')).lat, (await row('1', 2)).lat, (await row('1', 2)).place_match], [21.04, 21.05, 'street']);
    assert.equal(await row('1', 1), undefined);
    assert.equal(await count('listing_sources'), 2);
  });

  // also: LIS-43 Terms of the rent
  test('INT-13 A newer file updates: a corrected price, new terms and an added room, with no second copy', async () => {
    const terms = { private_kitchen: true, parking_fee: 0, contract_months: 6, lease_takeover: false, short_stay: true };
    const got = await loadHomes(db, file(home({ price_from: 3500000, ...terms }), home({ unit: 3 })));
    assert.deepEqual([got.added, got.updated, got.published], [0, 1, 2]);
    const l = await row('1');
    assert.deepEqual([l.price_from, l.private_kitchen, l.parking_fee, l.contract_months, l.lease_takeover, l.short_stay], [3500000, true, 0, 6, false, true]);
    assert.deepEqual([await count('listings'), await count('raw_posts'), await count('extractions'), await count('listing_sources')], [3, 1, 1, 3]);
    const card = (await app.inject('/cards?ids=' + listingId('test', '1', 0))).json().cards[0];
    assert.deepEqual([card.private_kitchen, card.parking_fee, card.contract_months, card.lease_takeover, card.short_stay], [true, 0, 6, false, true]);
  });

  test('LIS-44 Saving a home again updates it: changes by hand stay, and so does hidden', async () => {
    const id = listingId('test', '1', 0);
    await changeListing(db, id, { price_from: 9000000 });
    await changeListing(db, listingId('test', '1', 2), { status: 'hidden' });
    await loadHomes(db, file(home({ price_from: 4000000, area_m2: 30 }), home({ unit: 2 })));
    assert.deepEqual([(await row('1')).price_from, (await row('1')).area_m2], [9000000, 30]);
    assert.equal((await row('1', 2)).status, 'hidden');
  });

  test('LIS-44 Saving a home again updates it: an expired one stays expired, and one with no point waits', async () => {
    await loadHomes(db, file(home({ source_id: '2', text: 'phong hai', posted_at: '2020-01-01T00:00:00Z' })));
    await sweep(db);
    await loadHomes(db, file(home({ source_id: '2', text: 'phong hai', posted_at: '2020-01-01T00:00:00Z' })));
    assert.equal((await row('2')).status, 'expired');
    await loadHomes(db, file(home({ source_id: '3', text: 'phong ba', lat: null, lon: null })));
    assert.equal((await row('3')).status, 'review');
  });

  test('INT-12 A homes file is loaded: the same words again join the first', async () => {
    const got = await loadHomes(db, file(home({ source_id: '4', text: 'phong bon' }), home({ source_id: '5', text: 'Phong  Bon' })));
    assert.deepEqual([got.added, got.reposts], [2, 1]);
    assert.ok(await row('4'));
    assert.equal(await row('5'), undefined);
  });

  // also: INT-13 A newer file updates
  test('LIS-44 Saving a home again updates it: a correction on a repost reaches the home it joined', async () => {
    const got = await loadHomes(db, file(home({ source_id: '5', text: 'Phong  Bon', price_from: 2500000 })));
    assert.deepEqual([got.updated, got.skipped, (await row('4')).price_from, await row('5')], [1, 0, 2500000, undefined]);
  });

  test('INT-14 A failed post does not stop a load: the others are stored and the failure is reported', async () => {
    // a zero byte is text the database cannot hold
    const got = await loadHomes(db, file(home({ source_id: '6', text: 'hong \u0000' }), home({ source_id: '7', text: 'phong bay' })));
    assert.deepEqual([got.added, got.failed.map(f => f.source_id)], [1, ['6']]);
    assert.ok(await row('7'));
  });
}
