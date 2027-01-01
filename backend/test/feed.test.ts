// The check of the two data files. Everything here is made up.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { checkHomes, checkPlaces } from '../src/shared/feed.ts';

const homes = (...list: unknown[]) => ({ format: 'gada-homes', version: 1, homes: list });
const places = (...list: unknown[]) => ({ format: 'gada-places', version: 1, places: list });
const home = (more: Record<string, unknown> = {}) => ({ source: 'test', source_id: '1', kind: 'room', text: 'phong', lat: 21.04, lon: 105.78, ...more });
const place = (more: Record<string, unknown> = {}) => ({ source: 'osm', source_id: 'node/1', kind: 'school', name: 'Truong Vi Du', lat: 21.04, lon: 105.78, ...more });

test('SHA-15 A data file says what it is: the other file, an unknown version or no list is refused', () => {
  assert.throws(() => checkHomes(places()), /Not a gada-homes file/);
  assert.throws(() => checkPlaces(homes()), /Not a gada-places file/);
  assert.throws(() => checkHomes({ format: 'gada-homes', version: 2, homes: [] }), /version 2/);
  assert.throws(() => checkHomes({ format: 'gada-homes', version: 1 }), /list called homes/);
});

test('SHA-16 One broken entry is left out alone: no id, an unknown kind or a repeat goes, the rest stays', () => {
  const got = checkHomes(homes(home(), home({ source_id: '' }), home({ source_id: '2', kind: 'office' }), home(), home({ unit: 1 }), null));
  assert.deepEqual(got.items.map(h => h.unit), [0, 1]);
  assert.deepEqual(got.rejected.map(r => r.at), [1, 2, 3, 5]);
  assert.match(got.rejected[2].why, /earlier/);
  const other = checkPlaces(places(place(), place({ source_id: 'n2', lat: undefined }), place({ source_id: 'n3', lat: 105.78, lon: 21.04 }), place({ source_id: 'n4', name: ' ' })));
  assert.equal(other.items.length, 1);
  assert.deepEqual(other.rejected.map(r => r.why), ['no map point in Vietnam', 'no map point in Vietnam', 'no name']);
});

test('SHA-17 A wrong value is never guessed: it stays empty or is kept as written', () => {
  const [h] = checkHomes(homes(home({ price_from: '5x', bedrooms: 2.5, area_m2: 0, pets: 'yes', furnishing: 'nice', parking_fee: 0, contract_months: 0, lat: 0 }))).items;
  assert.deepEqual([h.price_from, h.price_from_text, h.bedrooms, h.bedrooms_text, h.area_m2, h.pets, h.furnishing], [undefined, '5x', undefined, '2.5', undefined, undefined, undefined]);
  assert.deepEqual([h.parking_fee, h.contract_months, h.contract_months_text], [0, undefined, '0']);
  assert.deepEqual([h.lat, h.lon, h.place_match], [null, null, 'none']);
});

test('SHA-18 Text from a file cannot do harm: numbers, tags and links that are not web links are removed', () => {
  const [h] = checkHomes(homes(home({
    address: 'ngo 1 0900 000 000', post_url: 'javascript:alert(1)', poster_url: 'https://example.com/a', photos: ['https://example.com/a.jpg', 'https://example.com/")x.jpg', 'data:,'],
    phones: ['0900000000', 'call me'],
  }))).items;
  assert.deepEqual([h.address, h.post_url, h.poster_url], ['ngo 1', null, 'https://example.com/a']);
  assert.deepEqual([h.photos, h.phones], [['https://example.com/a.jpg'], ['0900000000']]);
  const [p] = checkPlaces(places(place({ name: '<img src=x "y"> Truong 0900 000 000', facts: { level: 'THCS', colour: 'red' } }))).items;
  assert.ok(!/[<>"]|0900/.test(p.name), p.name);
  assert.deepEqual(p.facts, { level: 'THCS' });
});

// the example files in docs/examples are part of the format, so they are checked too
test('SHA-16 One broken entry is left out alone: the example files of docs/data-files.md have none', async () => {
  const read = async (name: string) => JSON.parse(await readFile(new URL(`../../docs/examples/${name}.json`, import.meta.url), 'utf8'));
  assert.deepEqual(checkHomes(await read('homes')).rejected, []);
  assert.deepEqual(checkPlaces(await read('places')).rejected, []);
});
