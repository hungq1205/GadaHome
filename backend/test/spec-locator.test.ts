// One test for each scenario in openspec/specs/backend/locator/spec.md, titled "<requirement>: <scenario>".
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createLocator } from '../src/modules/locator/index.ts';

const root = new URL('../../', import.meta.url);
const locate = createLocator({
  streets: {
    'Phố Hoa Sữa': [[21.040, 105.775]], 'Đường Sen': [[21.015, 105.810]], 'Ngõ 72': [[20.980, 105.840]],
    'Phố Cầu Giấy': [[21.033, 105.795]], 'Phố Bến Cũ': [[20.970, 105.775], [21.140, 105.850]], 'Phố Xóm Mới': [[20.970, 105.775], [21.140, 105.850]],
    'Phố Tòa Hoa Sữa': [[21.050, 105.800]], 'Phố Hai Đầu': [[20.970, 105.775], [21.140, 105.850]], 'Phố Dài': [[21.000, 105.800], [21.004, 105.800], [21.012, 105.800]],
    'Phố Hoa Đào': [[21.025, 105.780]], 'Phố Đống Đa': [[21.034, 105.791]],
  },
  buildings: { 'Tòa Hoa Sữa': [[21.041, 105.776]], 'Chung Cư': [[21.012, 105.812]] },
  places: { 'Làng Cốm': [[21.030, 105.790]], 'Bến Cũ': [[20.750, 105.500]], 'Xóm Mới': [[20.975, 105.795]], 'Hoa Đào': [[21.026, 105.781]], 'Hà Nội': [[21.028, 105.852]] },
});
const none = { lat: null, lon: null, match: 'none', name: null };

test('LOC-01 Four values always: Nothing given', () => assert.deepEqual(Object.keys(locate(null, null)).sort(), ['lat', 'lon', 'match', 'name']));
test('LOC-02 Match says what was found: Each kind of answer', () =>
  assert.deepEqual([locate('tòa Hoa Sữa', null), locate('đường Sen', null), locate('Làng Cốm', null), locate('ngõ nhỏ', 'Hoàng Mai'), locate('ngõ nhỏ', null)].map(s => s.match),
    ['building', 'street', 'area', 'district', 'none']));
test('LOC-03 Empty only when nothing is found: Nothing to go on', () => assert.deepEqual(locate('', null), none));
test('LOC-03 Empty only when nothing is found: Something found', () => {
  const { lat, lon, name } = locate('đường Sen', null);
  assert.deepEqual([lat, lon, name], [21.015, 105.81, 'Đường Sen']);
});
test('LOC-04 Any text is safe: Strange text', () => {
  for (const text of ['🏠', '?!…', 'a '.repeat(5000)]) assert.doesNotThrow(() => locate(text, null));
});
test('LOC-05 Same answer each time: Asked twice', () => assert.deepEqual(locate('12 ngõ 5 Hoa Sữa', null), locate('12 ngõ 5 Hoa Sữa', null)));
test('LOC-06 Named places: A street with a house number', () => assert.equal(locate('số 5 phố Hoa Sữa', null).name, 'Phố Hoa Sữa'));
test('LOC-07 Capitals and accents do not matter: No accents, with house and alley numbers', () =>
  assert.deepEqual(locate('12 ngõ 5 hoa sua', 'Cầu Giấy'), { lat: 21.04, lon: 105.775, match: 'street', name: 'Phố Hoa Sữa' }));
test('LOC-07 Capitals and accents do not matter: Capital letters', () => assert.equal(locate('HOA SỮA', null).name, 'Phố Hoa Sữa'));
test('LOC-08 Numbers place nothing: A numbered lane', () => assert.deepEqual(locate('ngõ 72', null), none));
test('LOC-09 General words place nothing: A general word on the map', () => assert.deepEqual(locate('chung cư, Hà Nội', null), none));
test('LOC-10 One-word names need a road word: One word after a road word', () => assert.equal(locate('đường Sen', null).match, 'street'));
test('LOC-10 One-word names need a road word: A number between', () => assert.equal(locate('ngõ 5 Sen', null).match, 'street'));
test('LOC-10 One-word names need a road word: One word on its own', () => assert.equal(locate('toà Sen', null).match, 'none'));
test('LOC-11 A road wins: The road is second', () => assert.equal(locate('Làng Cốm, đường Hoa Sữa', null).name, 'Phố Hoa Sữa'));
test('LOC-12 Otherwise the first name wins: No road word', () => assert.equal(locate('Làng Cốm, Hoa Sữa', null).name, 'Làng Cốm'));
test('LOC-13 Nearby names come last: A nearby road and another name', () => assert.equal(locate('Làng Cốm, gần phố Hoa Sữa', null).name, 'Làng Cốm'));
test('LOC-13 Nearby names come last: Only a nearby name', () => assert.equal(locate('gần phố Hoa Sữa', null).name, 'Phố Hoa Sữa'));
test('LOC-14 District names come last: A district name written first', () => assert.equal(locate('Cầu Giấy, Làng Cốm', null).name, 'Làng Cốm'));
test('LOC-14 District names come last: A nearby name beats it', () => assert.equal(locate('Cầu Giấy, gần phố Hoa Sữa', null).name, 'Phố Hoa Sữa'));
test('LOC-15 Kinds with the same words: A building before a street', () => assert.equal(locate('tòa Hoa Sữa', null).match, 'building'));
test('LOC-15 Kinds with the same words: A street before an area', () => assert.equal(locate('Hoa Đào', null).match, 'street'));
test('LOC-16 Known districts: A district that is not on the list', () => assert.deepEqual(locate('ngõ nhỏ', 'toString'), none));
test('LOC-16 Known districts: Spelled another way', () => assert.deepEqual(locate('ngõ nhỏ', 'cau giay'), none));
test('LOC-17 A point stays in its district: The district picks between two streets', () => assert.equal(locate('Bến Cũ', 'Hà Đông').lat, 20.97));
test('LOC-17 A point stays in its district: The only street is elsewhere', () =>
  assert.deepEqual(locate('Hoa Sữa', 'Đống Đa'), { lat: 21.016, lon: 105.826, match: 'district', name: 'Đống Đa' }));
test('LOC-18 District as a fallback: Only the district helps', () =>
  assert.deepEqual(locate('168 ngõ nhỏ', 'Hoàng Mai'), { lat: 20.975, lon: 105.855, match: 'district', name: 'Hoàng Mai' }));
test('LOC-18 District as a fallback: No address', () => assert.deepEqual(locate(null, 'Tây Hồ'), { lat: 21.069, lon: 105.82, match: 'district', name: 'Tây Hồ' }));
test("LOC-19 A district name is not a street: The district's name repeated in the address", () => assert.equal(locate('Cầu Giấy', 'Cầu Giấy').match, 'district'));
test("LOC-19 A district name is not a street: Another district's name", () => assert.equal(locate('Đống Đa', 'Cầu Giấy').match, 'district'));
test('LOC-19 A district name is not a street: After a road word', () => assert.equal(locate('phố Cầu Giấy', 'Cầu Giấy').match, 'street'));
test('LOC-20 No district and several places: Two streets far apart', () => assert.equal(locate('phố Hai Đầu', null).match, 'none'));
test('LOC-20 No district and several places: Places close together', () => assert.equal(locate('phố Dài', null).match, 'street'));
test('LOC-21 A far village does not stand in: A village far out', () => assert.equal(locate('12 Bến Cũ', null).match, 'none'));
test('LOC-21 A far village does not stand in: A village in the city', () => assert.equal(locate('12 Xóm Mới', null).match, 'area'));
test('LOC-22 No invented points: A point from the map', () => {
  const { lat, lon } = locate('phố Dài', null);
  assert.ok([21.000, 21.004, 21.012].includes(lat!) && lon === 105.8);
});
test('LOC-23 The middle point of a name: A street with three points', () => {
  assert.equal(locate('phố Dài', null).lat, 21.004);
  // a street is pinned half way between its ends, not where most of its points are
  const bunched = createLocator({ streets: { 'Phố Lệch': [21.000, 21.001, 21.002, 21.008, 21.012].map((lat): [number, number] => [lat, 105.8]) }, buildings: {}, places: {} });
  assert.equal(bunched('phố Lệch', null).lat, 21.008);
});
test('LOC-24 Points are in Hanoi: The shipped map data', async () => {
  const map = JSON.parse(await readFile(new URL('extractor/address-rules/geo.json', root), 'utf8'));
  const points = Object.values(map as Record<string, Record<string, [number, number][]>>).flatMap(group => Object.values(group)).flat();
  assert.ok(points.length > 1000);
  assert.deepEqual(points.filter(([lat, lon]) => !(lat >= 20.5 && lat <= 21.4 && lon >= 105.2 && lon <= 106.1)), []);
});
test('LOC-25 Nothing sent out: No network', async () => {
  const dir = new URL('backend/src/modules/locator/', root);
  for (const file of (await readdir(dir, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    const code = await readFile(new URL(file, dir), 'utf8');
    assert.doesNotMatch(code, /\bfetch\s*\(|WebSocket|XMLHttpRequest|import\s*\(/, file);
    for (const [, from] of code.matchAll(/\bfrom\s*'([^']+)'/g)) assert.ok(from.startsWith('.'), `${file} imports ${from}`);
  }
});

// made-up addresses, on a made-up street
const known = createLocator({
  streets: { 'Phố Hoa Sữa': [[21.040, 105.775]] }, buildings: {}, places: {},
  addresses: [...[2, 4, 6, 8, 10].map(n => ({ address: `${n} Phố Hoa Sữa, Hà Nội`, lat: 21.040 + n / 10000, lon: 105.775 })), { name: 'Chung cư Mẫu', address: '1 Phố Mới, Hà Nội', lat: 21.030, lon: 105.800 }],
});
test('LOC-26 Known addresses give closer points: A house on the list', () => {
  const { lat, match } = known('10 phố Hoa Sữa', null);
  assert.deepEqual([lat, match], [21.041, 'building']);
});
test('LOC-27 A number with no street is no address: An alley with no street', () =>
  assert.deepEqual(known('ngõ 72', 'Hoàng Mai'), { lat: 20.975, lon: 105.855, match: 'district', name: 'Hoàng Mai' }));
test('LOC-28 A place known by name: A building on the list', () => {
  const { lat, match } = known('cc Mẫu', null);
  assert.deepEqual([lat, match], [21.03, 'building']);
});
test('LOC-29 A district named only in the address: Only the words say the district', () =>
  assert.deepEqual(locate('ngõ nhỏ, Hoàng Mai', null), { lat: 20.975, lon: 105.855, match: 'district', name: 'Hoàng Mai' }));

test('ARC-04 Requirements have tests: every Locator scenario has one, and every test here a scenario', async () => {
  const spec = await readFile(new URL('openspec/specs/backend/locator/spec.md', root), 'utf8');
  const scenarios: string[] = [];
  let requirement = '';
  for (const line of spec.split('\n')) {
    if (line.startsWith('### Requirement: ')) requirement = line.slice(17);
    if (line.startsWith('#### Scenario: ')) scenarios.push(`${requirement}: ${line.slice(15)}`);
  }
  const code = await readFile(import.meta.filename, 'utf8');
  const titles = [...code.matchAll(/^test\((['"])([A-Z][^:]+: .+?)\1,/gm)].map(m => m[2]).filter(t => !t.startsWith('ARC-04 Requirements have tests: '));
  assert.deepEqual(titles.sort(), scenarios.sort());
});
