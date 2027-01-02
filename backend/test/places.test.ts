// Nearby places in the database. Needs TEST_DATABASE_URL, as api.test.ts does. Everything here is made up.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from '../src/modules/listings/index.ts';
import { addPlace, changePlace, loadPlaces, placeId, placeRoutes } from '../src/modules/places/index.ts';
import { connect } from '../src/shared/db.ts';
import { fresh } from './fresh.ts';

const url = process.env.TEST_DATABASE_URL;
const file = (...places: unknown[]) => ({ format: 'gada-places', version: 1, places });
const school = (more: Record<string, unknown> = {}) => ({ source: 'osm', source_id: 'node/1', kind: 'school', name: 'Truong Vi Du', lat: 21.04, lon: 105.78, ...more });

describe();
function describe() {
  if (!url) return void test('database tests', { skip: 'TEST_DATABASE_URL is not set' }, () => {});
  const db = connect(url);
  const app = createServer(db);
  placeRoutes(app, db);
  const given = async () => (await app.inject('/places')).json().places as Record<string, unknown>[];
  const id = placeId('osm', 'node/1');
  const count = async () => (await db.query('SELECT count(*)::int AS n FROM places')).rows[0].n;
  before(() => fresh(db));
  after(async () => { await app.close(); await db.end(); });

  test('PLA-06 A load says what it did: the good one is added and the broken one is listed', async () => {
    const got = await loadPlaces(db, file(school({ facts: { level: 'THCS' } }), school({ source_id: 'node/2', lat: null })));
    assert.deepEqual([got.added, got.updated, got.rejected.length], [1, 0, 1]);
    assert.deepEqual(await given(), [{ source: 'osm', source_id: 'node/1', kind: 'school', name: 'Truong Vi Du', address: null, district: null, lat: 21.04, lon: 105.78, facts: { level: 'THCS' } }]);
  });

  test('PLA-02 A place loaded again is updated: one place with the new name', async () => {
    const got = await loadPlaces(db, file(school({ name: 'Ten Moi', lat: 21.05 })));
    assert.deepEqual([got.added, got.updated, await count()], [0, 1, 1]);
    assert.deepEqual([(await given())[0].name, (await given())[0].lat], ['Ten Moi', 21.05]);
  });

  test('PLA-03 Edits by hand stay: a rename and a moved point survive a reload', async () => {
    assert.equal(await changePlace(db, id, { name: 'Ten Toi Dat', lat: 21.06, lon: 105.79 }), true);
    assert.equal(await changePlace(db, id, { district: 'Cau Giay' }), true);
    await loadPlaces(db, file(school({ name: 'Ten Ban Do', kind: 'market' })));
    const [p] = await given();
    assert.deepEqual([p.name, p.lat, p.lon, p.district, p.kind], ['Ten Toi Dat', 21.06, 105.79, 'Cau Giay', 'market']);
    assert.equal(await changePlace(db, '1', { name: 'x' }), false);
  });

  test('PLA-04 Hidden places are not given out: hidden by hand stays hidden, and an unknown kind never gets in', async () => {
    await changePlace(db, id, { shown: false });
    const got = await loadPlaces(db, file(school({ shown: true }), school({ source_id: 'node/3', kind: 'casino' })));
    assert.match(got.rejected[0].why, /kind/);
    assert.deepEqual([await given(), await count()], [[], 1]);
    await assert.rejects(db.query("UPDATE places SET kind = 'casino'"));
  });

  test('PLA-01 What a place is: a pharmacy from the owner\'s own list is taken', async () => {
    const got = await loadPlaces(db, file({ ...school(), source: 'crawl', source_id: '7', kind: 'pharmacy', name: 'Nha Thuoc Vi Du', facts: { rating: '4,5' } }));
    assert.deepEqual([got.added, got.rejected], [1, []]);
    assert.deepEqual((await given()).map(p => [p.source, p.kind, p.facts]), [['crawl', 'pharmacy', { rating: '4,5' }]]);
    await db.query("DELETE FROM places WHERE source = 'crawl'");
  });

  test('PLA-05 Places added by hand: it is given out with owner as its source, without markup', async () => {
    await addPlace(db, { kind: 'coffee', name: 'Quan <b>Vi Du</b>', lat: 21.03, lon: 105.8 });
    const [p] = await given();
    assert.deepEqual([p.source, p.name, p.kind], ['owner', 'Quan bVi Du/b', 'coffee']);
    await assert.rejects(addPlace(db, { kind: 'coffee', name: '<>', lat: 21, lon: 105.8 }));
  });
}
