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
  },
  buildings: { 'Tòa Hoa Sữa': [[21.041, 105.776]] },
  places: { 'Làng Cốm': [[21.030, 105.790]], 'Bến Cũ': [[20.750, 105.500]], 'Xóm Mới': [[20.975, 105.795]] },
});
const none = { lat: null, lon: null, match: 'none', name: null };

test('Answer shape: Nothing to go on', () => assert.deepEqual(locate('', null), none));
test('Answer shape: Any text is safe', () => {
  for (const text of ['🏠', '?!…', 'a '.repeat(5000)]) assert.deepEqual(locate(text, null), locate(text, null));
});
test('Named places: No accents, with house and alley numbers', () =>
  assert.deepEqual(locate('12 ngõ 5 hoa sua', 'Cầu Giấy'), { lat: 21.04, lon: 105.775, match: 'street', name: 'Phố Hoa Sữa' }));
test('Named places: A building before a street of the same words', () => assert.equal(locate('tòa Hoa Sữa', null).match, 'building'));
test('Words that place nothing: Numbers and general words', () => assert.deepEqual(locate('ngõ 72, Hà Nội, chung cư', null), none));
test('Words that place nothing: One word after a road word', () => assert.equal(locate('đường Sen', null).match, 'street'));
test('Words that place nothing: One word on its own', () => assert.equal(locate('toà Sen', null).match, 'none'));
test('Which name wins: The road wins', () => assert.equal(locate('Làng Cốm, đường Hoa Sữa', null).name, 'Phố Hoa Sữa'));
test('Which name wins: A nearby name comes last', () => assert.equal(locate('Làng Cốm, gần phố Hoa Sữa', null).name, 'Làng Cốm'));
test('Known district: The district picks between two streets', () => assert.equal(locate('Bến Cũ', 'Hà Đông').lat, 20.97));
test('Known district: The only street is elsewhere', () =>
  assert.deepEqual(locate('Hoa Sữa', 'Đống Đa'), { lat: 21.016, lon: 105.826, match: 'district', name: 'Đống Đa' }));
test('Known district: A district that is not on the list', () => assert.deepEqual(locate('ngõ nhỏ', 'toString'), none));
test('District as a fallback: Only the district helps', () => assert.equal(locate('168 ngõ nhỏ', 'Hoàng Mai').match, 'district'));
test("District as a fallback: The district's name repeated in the address", () => assert.equal(locate('Cầu Giấy', 'Cầu Giấy').match, 'district'));
test('No district and several places: Two streets far apart', () => assert.equal(locate('phố Hai Đầu', null).match, 'none'));
test('No district and several places: A far village does not stand in', () => assert.equal(locate('12 Bến Cũ', null).match, 'none'));
test('No district and several places: A village in the city does', () => assert.equal(locate('12 Xóm Mới', null).match, 'area'));
test('Real points in Hanoi: A street with several points', () => assert.equal(locate('phố Dài', null).lat, 21.004));
test('Real points in Hanoi: The shipped map data', async () => {
  const map = JSON.parse(await readFile(new URL('extractor/address-rules/geo.json', root), 'utf8'));
  const points = Object.values(map as Record<string, Record<string, [number, number][]>>).flatMap(group => Object.values(group)).flat();
  assert.ok(points.length > 1000);
  assert.deepEqual(points.filter(([lat, lon]) => !(lat >= 20.5 && lat <= 21.4 && lon >= 105.2 && lon <= 106.1)), []);
});
test('Nothing sent out: No network', async () => {
  const dir = new URL('backend/src/modules/locator/', root);
  for (const file of (await readdir(dir, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    const code = await readFile(new URL(file, dir), 'utf8');
    assert.doesNotMatch(code, /\bfetch\s*\(|WebSocket|XMLHttpRequest|import\s*\(/, file);
    for (const [, from] of code.matchAll(/\bfrom\s*'([^']+)'/g)) assert.ok(from.startsWith('.'), `${file} imports ${from}`);
  }
});

test('Requirements have tests: every Locator scenario has one, and every test here a scenario', async () => {
  const spec = await readFile(new URL('openspec/specs/backend/locator/spec.md', root), 'utf8');
  const scenarios: string[] = [];
  let requirement = '';
  for (const line of spec.split('\n')) {
    if (line.startsWith('### Requirement: ')) requirement = line.slice(17);
    if (line.startsWith('#### Scenario: ')) scenarios.push(`${requirement}: ${line.slice(15)}`);
  }
  const code = await readFile(import.meta.filename, 'utf8');
  const titles = [...code.matchAll(/^test\((['"])([A-Z][^:]+: .+?)\1,/gm)].map(m => m[2]).filter(t => !t.startsWith('Requirements have tests: '));
  assert.deepEqual(titles.sort(), scenarios.sort());
});
