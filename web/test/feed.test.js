// The website fed from data files. Everything here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { feeRows, infoRows } from '../src/search/rooms.js';
import { houseRows } from '../src/search/houses.js';
import { homeItems, loadFiles, placeItems } from '../src/search/feed.js';
import { KINDS } from '../src/search/places.js';
import { PLACE_FACTS } from '../../backend/src/shared/feed.ts';

const home = (more = {}) => ({ source: 'test', source_id: '1', unit: 0, kind: 'room', text: 'phong', lat: 21.04, lon: 105.78, phones: ['0900000000'], ...more });
const homesFile = (...homes) => ({ format: 'gada-homes', version: 1, homes });
const school = (more = {}) => ({ source: 'osm', source_id: '1', kind: 'school', name: 'Truong Vi Du', lat: 21.04, lon: 105.78, ...more });
const placesFile = (...places) => ({ format: 'gada-places', version: 1, places });

/** A server that holds these files. A missing one answers as the dev server does, with the site's own page. */
const server = files => async url => {
  const body = files[url.split('/').pop().replace('.json', '')];
  if (body === undefined) return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
  if (body === 404) return new Response('', { status: 404 });
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

// also: SEA-01 Samples never mix with real listings
test('SEA-33 Data files replace samples: each file takes the place of its samples, and real homes get no sample places', async () => {
  assert.deepEqual(await loadFiles(server({})), { homes: null, places: null });
  assert.deepEqual(await loadFiles(server({ homes: 404, places: 404 })), { homes: null, places: null });
  const homesOnly = await loadFiles(server({ homes: homesFile(home()) }));
  assert.deepEqual([homesOnly.homes.length, homesOnly.places], [1, []]);
  const placesOnly = await loadFiles(server({ places: placesFile(school()) }));
  assert.deepEqual([placesOnly.homes, placesOnly.places.length], [null, 1]);
});

test('SEA-33 Data files replace samples: a home of the file has what the list, the map and its page read', () => {
  const [r] = homeItems(homesFile(home({ source_id: 'post/1', price_from: 3500000, area_m2: 25, district: 'Cầu Giấy', address: 'ngõ 1', electricity: 4000, on_floor: 2 })));
  assert.match(r.id, /^[\w-]+$/);
  assert.deepEqual([r.type, r.ll, r.price, r.name, r.addr, r.m2, r.floor, r.electricity, r.phone, r.text], ['room', [21.04, 105.78], '3,5 triệu', 'ngõ 1', 'Cầu Giấy', 25, 2, 4000, '0900000000', 'phong']);
});

test('SEA-34 A home from a file must be reachable: no point or no contact is left out, and so is a shared bed', () => {
  const got = homeItems(homesFile(
    home(), home({ source_id: '2', phones: [] }), home({ source_id: '3', lat: null, lon: null }),
    home({ source_id: '4', phones: [], post_url: 'https://example.com/p' }), home({ source_id: '5', kind: 'shared_bed' })));
  assert.deepEqual(got.map(r => [r.phone, r.contactUrl]), [['0900000000', null], [null, 'https://example.com/p']]);
});

test('SEA-35 A broken file is said: half a file, a file of another kind or a server error throws', async () => {
  await assert.rejects(loadFiles(server({ homes: '{"format":' })));
  await assert.rejects(loadFiles(server({ homes: placesFile() })));
  await assert.rejects(loadFiles(async () => new Response('', { status: 500 })));
});

test('SEA-36 A real place shows only what is known: unknown facts stay empty, hidden places are left out, and none is a sample', () => {
  const got = placeItems(placesFile(school({ facts: { level: 'THCS' } }), school({ source_id: '2', shown: false })));
  assert.equal(got.length, 1);
  assert.deepEqual([got[0].facts, got[0].area, got[0].sample], [['THCS', null, null], '', undefined]);
});

test('SEA-36 A real place shows only what is known: every kind a file may hold has a name, an icon and a word for each fact', () => {
  for (const [kind, facts] of Object.entries(PLACE_FACTS)) {
    assert.ok(KINDS[kind]?.name && KINDS[kind].svg, kind);
    assert.equal(KINDS[kind].facts.length, facts.length, kind);
  }
});

test('SEA-37 Terms of the rent are shown: what is known is a row, what is not is left out, and a free fee says so', () => {
  const [r] = homeItems(homesFile(home({ private_kitchen: true, parking_fee: 0, contract_months: 6, short_stay: false })));
  assert.deepEqual(infoRows(r), [['Bếp riêng', 'Có'], ['Thời hạn hợp đồng', '6 tháng'], ['Thuê ngắn hạn', 'Không']]);
  assert.deepEqual(houseRows(r), [['Bếp riêng', 'Có'], ['Thời hạn hợp đồng', '6 tháng'], ['Thuê ngắn hạn', 'Không']]);
  assert.deepEqual(feeRows(r), [['Gửi xe', 'Miễn phí']]);
  assert.deepEqual(feeRows(homeItems(homesFile(home({ parking_fee: 100000 })))[0]), [['Gửi xe', '100.000đ/tháng']]);
});
