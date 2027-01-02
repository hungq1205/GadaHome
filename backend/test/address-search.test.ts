/** On made-up addresses. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { alleyOnly, area, geocoder, nameless, parse, suggester } from '../src/modules/locator/index.ts';

const at = (address: string, lat: number, lon = 105.8) => ({ address, lat, lon });
const g = geocoder([
  at('10 P. Ví Dụ, Phường Mẫu, Hà Nội 10000, Vietnam', 21.0001), at('14 P. Ví Dụ, Phường Mẫu, Hà Nội', 21.0002), at('300 Ví Dụ, Hà Nội', 21.004),
  at('1 Ngách 20 Ngõ 82 Ví Dụ Hà Nội, Phường Mẫu, Hà Nội 100000, Vietnam', 21.0010, 105.801), at('5 Ngõ 82 Ví Dụ, Hà Nội', 21.0012, 105.801),
  ...[8, 10, 12, 14, 16].map((n) => at(`${n === 8 ? '08' : n} Đ. Thử Nghiệm, Phía Bắc, Hà Nội`, 21.05 + (n - 8) / 100000)),
  ...[9, 11, 13, 15, 17].map((n) => at(`${n} Đ. Thử Nghiệm, Phía Nam, Hà Nội`, 20.97 + (n - 9) / 100000)),
  at('XR9H+69H, Phường Mẫu, Hà Nội', 21.02),
]);

test('LOC-26 Known addresses give closer points: an address is taken apart, lanes from the outermost', () => {
  assert.deepEqual(parse('Số 1 ngách 20 ngõ 82 phố Ví Dụ, Phường Mẫu, Hà Nội'), { house: '1', lanes: ['82', '20'], street: 'vi du', areas: ['phuong mau'] });
  assert.deepEqual(parse('82/20/1 Ví Dụ').lanes, ['82', '20']);
  assert.deepEqual([parse('Tầng 2, 08 P. Ví Dụ').house, parse('12 ngõ 5, Ví Dụ').street], ['8', 'vi du']);
});

test('LOC-26 Known addresses give closer points: the house, a house near it, the lane and the street are told apart', () => {
  const got = (a: string) => { const f = g.find(a); return f && [f.precision, f.lat]; };
  assert.deepEqual(got('10 Ví Dụ'), ['house', 21.0001]);
  assert.deepEqual(got('số 12 phố ví dụ'), ['near', 21.0001]);
  assert.deepEqual(got('ngõ 82/20 Ví Dụ, số 1'), ['lane', 21.001]);
  assert.deepEqual(got('1 ngách 20 ngõ 82 Ví Dụ'), ['house', 21.001]);
  assert.deepEqual(got('ngõ 300 Ví Dụ'), ['near', 21.004]);                    // the lane is not known: it leaves near number 300
  assert.deepEqual(got('ngõ 20 Ví Dụ'), ['near', 21.0002]);
  assert.equal(got('ngõ 28 Ví Dụ')![0], 'street');                           // too far from any number, and never lane 82
  assert.equal(got('150 Ví Dụ')![0], 'street');
});

test('LOC-26 Known addresses give closer points: a name without accents or misspelt is still found, and an unknown one is not', () => {
  assert.equal(g.find('10 vi du gan truong hoc')?.precision, 'house');
  assert.equal(g.find('8 thu nghiem', { lat: 21.05, lon: 105.8, km: 3 })?.precision, 'house');
  assert.equal(g.find('8 thu nghiwm', { lat: 21.05, lon: 105.8, km: 3 })?.precision, 'house');
  assert.equal(g.find('5 Không Có Đâu'), null);
});

const known = [
  { name: 'Đường Nguyễn Mẫu', lat: 21.01, lon: 105.8, kind: 'street' as const, weight: 90, from: 'Map' },
  { name: 'Đường Nguyễn Mẫm', lat: 21.02, lon: 105.8, kind: 'street' as const, weight: 2, from: 'Map' },
  { name: 'Bệnh viện Thử Mai', more: '78 Đ. Giải Mẫu', lat: 21.0, lon: 105.84, kind: 'place' as const, weight: 900, from: 'Your list' },
  { name: 'Phố Thử Mai', lat: 21.002, lon: 105.85, kind: 'street' as const, weight: 40, from: 'Map' },
  { name: 'Quán Cơm Bà Hai', more: '5 Ngõ 165 Chợ Thử, Hà Nội 100000', lat: 21.03, lon: 105.83, kind: 'place' as const, from: 'Your list' },
  { name: 'Trường Chinh', lat: 21.04, lon: 105.82, kind: 'street' as const, from: 'Map' },
];
const s = suggester(known);
const first = (q: string) => s.find(q)[0]?.name;

test('LOC-26 Known addresses give closer points: a typed search forgives wrong, missing, swapped and joined letters, and half a word', () => {
  for (const q of ['nguyen mau', 'nguyn mau', 'ngyuen mau', 'nguyenmau', 'nguyen ma', 'nguy en mau', 'đg nguyễn mẫu']) assert.equal(first(q), 'Đường Nguyễn Mẫu', q);
  assert.equal(first('chuong chinh'), 'Trường Chinh');
  assert.deepEqual(s.find('nguyen mam').map((f) => f.name), ['Đường Nguyễn Mẫm', 'Đường Nguyễn Mẫu']);   // what was typed comes first
});

test('LOC-26 Known addresses give closer points: short forms, and words of where a place is, are searched too', () => {
  assert.equal(first('bv thu mai'), 'Bệnh viện Thử Mai');
  assert.equal(first('benh vien thu mi'), 'Bệnh viện Thử Mai');
  assert.equal(first('thu mai'), 'Phố Thử Mai');
  assert.equal(first('com ba hai 165 cho thu'), 'Quán Cơm Bà Hai');
  assert.equal(first('78 giai mau'), 'Bệnh viện Thử Mai');                                   // by its address alone
  assert.deepEqual(s.find('bv giai mau')[0].hit, ['Bệnh', 'viện', 'Giải', 'Mẫu']);
  // a street's name stays together: a shop with its two words apart comes after one on the street
  const apart = suggester([{ name: 'Phố Hàng Thử', lat: 21, lon: 105.8, kind: 'street' as const, from: 'Map' },
    { name: 'Quán Hàng', more: 'Khu Thử', weight: 90, lat: 21.1, lon: 105.8, kind: 'place' as const, from: 'Your list' },
    { name: 'Quán Mới', more: '5 P. Hàng Thử', lat: 21, lon: 105.8, kind: 'place' as const, from: 'Your list' }]);
  assert.equal(apart.find('quan hang thu')[0].name, 'Quán Mới');
  assert.deepEqual([s.find('166 cho thu'), s.find('khong co dau'), s.find('thu mai', { lat: 21.04, lon: 105.82, km: 1 })], [[], [], []]);
  assert.deepEqual([s.has('Phố Thử Mai', 'thu mai'), s.has('Phố Thử Mai', 'bv thu mai')], [true, false]);
  const markets = [['Bún Mẫu Chợ Thử', 500], ['Chợ Thử', 5]] as const;
  assert.equal(suggester(markets.map(([name, weight]) => ({ name, weight, lat: 21, lon: 105.8, kind: 'place' as const, from: 'Your list' }))).find('cho thu')[0].name, 'Chợ Thử');
});

test('LOC-26 Known addresses give closer points: a longer name is not a shorter street, and a district is not a street', () => {
  const five = (a: string, lat: number) => [2, 4, 6, 8, 10].map((n) => at(`${n} ${a}, Hà Nội`, lat));
  const strayed = geocoder([...five('Phố Cổ', 21.03), at('12 Phố Cổ, Hà Nội', 21.09)]);
  assert.equal(strayed.find('12 Phố Cổ')?.lat, 21.03);                          // the pin far from the rest is not believed
  assert.equal(geocoder(five('Phố Cổ', 21.03)).find('4 Phố Dài Phố Cổ'), null); // a street named further on is not the street
  const s = geocoder([...five('Phố Cổ', 21.03), ...five('Cầu Giấy', 21.035), ...five('Văn Quán', 20.98)]);
  assert.deepEqual([s.find('162 Cổ Nhuế'), s.find('Cầu Giấy'), s.find('6 Cầu Giấy')?.precision, s.find('phố Cầu Giấy')?.precision, s.find('130 Vạn Xuân'), s.find('6 VănQuán')?.precision], [null, null, 'house', 'street', null, 'house']);
});

test('LOC-26 Known addresses give closer points: a street is not placed by a stray pin, unless the owner put it there', () => {
  assert.equal(geocoder([at('45 Đường Xa, Hà Nội', 21.01)]).find('45 Đường Xa'), null);
  assert.equal(geocoder([{ ...at('45 Đường Xa, Hà Nội', 21.01), sure: true }]).find('45 Đường Xa')?.precision, 'house');
});

test('LOC-26 Known addresses give closer points: a name most of a map\'s names share in one area stands for that area', () => {
  const names = Array.from({ length: 12 }, (_, i): [string, [number, number][]] => [`Ngõ ${i} Đường Làng Mẫu`, [[21.06 + i / 10000, 105.78]]]);
  assert.equal(area(names, 'Làng_Mẫu')?.lat.toFixed(2), '21.06');
  assert.equal(area([...names, ...names.map(([n]): [string, [number, number][]] => [n, [[21.2, 105.9]]])], 'Làng Mẫu'), null);   // in two places
  assert.equal(area(names, 'Mẫu'), null);
});

test('LOC-26 Known addresses give closer points: two streets of one name need to be told apart', () => {
  assert.equal(g.find('Thử Nghiệm'), null);
  assert.equal(g.find('Thử Nghiệm, Phía Nam')?.lat.toFixed(3), '20.970');
});

test('LOC-26 Known addresses give closer points: a number with its ngõ and ngách is split, and compared from the street inward', () => {
  assert.deepEqual(parse('số 3 132/72 đường Ví Dụ'), { house: '3', lanes: ['132', '72'], street: 'vi du', areas: [] });
  assert.deepEqual(parse('168ViDu'), { house: '168', lanes: [], street: 'vidu', areas: [] });
  assert.equal(parse('Tầng 3 nhà G7 ngõ 477 Ví Dụ').street, 'vi du');
  assert.deepEqual(parse('ngõ 40.9.10 Ví Dụ').lanes, ['40', '9', '10']);
});

test('LOC-26 Known addresses give closer points: the map\'s alleys answer what the list does not know, and "7x" takes the first number that fits', () => {
  const list = [140, 142, 144, 146, 148].map((n) => ({ address: `${n} Ví Dụ`, lat: 21.04 + n / 1e6, lon: 105.765 }));
  const roads: [string, [number, number][]][] = [
    ['Đường Ví Dụ', [[21.04, 105.765], [21.048, 105.747], [21.052, 105.74]]],
    ['Ngõ 132 Đường Ví Dụ', [[21.052, 105.7403]]],
    ['Ngõ 74 Đường Ví Dụ', [[21.0478, 105.7476]]],
    ['Ngõ 70 Đường Ví Dụ', [[21.0468, 105.749]]],
  ];
  const map = geocoder(list, roads);
  assert.equal(map.find('số 3 132/72 đường Ví Dụ')?.matched, 'Ngõ 132 Đường Ví Dụ');
  assert.equal(map.find('số 3 132/72 đường Ví Dụ')?.from, 'map');
  assert.equal(map.find('ngõ 7x Ví Dụ')?.matched, 'Ngõ 70 Đường Ví Dụ');
  assert.equal(map.find('ngõ 72 Ví Dụ')?.matched, 'Ngõ 74 Đường Ví Dụ');     // same side, closest number
  assert.equal(geocoder(list).find('ngõ 72 Ví Dụ')?.precision, 'street');
});

test('LOC-26 Known addresses give closer points: a ngách the map does not draw is placed by the closest one it does, in the same ngõ', () => {
  const roads: [string, [number, number][]][] = [
    ['Ngõ 132 Đường Ví Dụ', [[21.052, 105.74]]], ['Ngách 132/12 Đường Ví Dụ', [[21.051, 105.741]]], ['Ngách 132/78 Đường Ví Dụ', [[21.0536, 105.7388]]],
  ];
  const found = geocoder([], roads).find('số 3 132/72 đường Ví Dụ');
  assert.deepEqual([found?.matched, found?.precision, found?.lanes], ['Ngách 132/78 Đường Ví Dụ', 'lane', 1]);
});

test('LOC-26 Known addresses give closer points: numbers said in separate parts, smallest first, are one address, and a house with a letter comes before its ngách', () => {
  assert.deepEqual(parse('hẻm 15, ngách 99, ngõ 43 Ví Dụ').lanes, ['43', '99', '15']);
  assert.deepEqual([parse('nhà 6B, ngõ 31 Ví Dụ').house, parse('nhà 6B, ngõ 31 Ví Dụ').lanes], ['6b', ['31']]);
  assert.deepEqual([parse('số 3, 132/72 Ví Dụ').house, parse('số 3, 132/72 Ví Dụ').lanes], ['3', ['132', '72']]);
  assert.deepEqual([parse('28a/41 Ví Dụ').house, parse('28a/41 Ví Dụ').lanes], ['28a', ['41']]);
});

test('LOC-26 Known addresses give closer points: a house with no number near it is taken to mean the alley of that number', () => {
  const drawn = geocoder([2, 4, 6, 8, 10].map((n) => at(`${n} P. Ví Dụ, Hà Nội`, 21 + n / 100000)), [['Ngõ 200 Ví Dụ', [[21.003, 105.8]]]]);
  const f = drawn.find('200 Ví Dụ')!;
  assert.deepEqual([f.precision, f.lat, f.lanes], ['near', 21.003, 0]);
  assert.equal(drawn.find('400 Ví Dụ')!.precision, 'street');
});

test('LOC-26 Known addresses give closer points: a number with no street is no address, in a question or on the list', () => {
  for (const a of ['Ngõ 204', '347', 'Số 75', 'Ngõ 20/15', 'tổ 5', 'Ngõ 80 Quận Ba Đình', 'ngõ 68, Cầu Giấy', '18 Ngõ 95, Ba Đình, Hà Nội']) assert.equal(nameless(a), true, a);
  // a street named after a district, a road called by a number, an alley or a place with a name, a building
  for (const a of ['Ngõ 68 Cầu Giấy', 'Ngõ 5 Đường 800A', '12 QL6', '25 Ng. Huyện', 'Ngõ 33, Làng Mẫu', 'Ngõ 78 Phương Mẫu', 'CT2', 'Nhà B1', 'Cầu Giấy']) assert.equal(nameless(a), false, a);
  // a map's own address ends with the ward
  assert.deepEqual([nameless('1 Ngõ 59, Phường Mẫu', true), nameless('1 Ngõ 59 Ví Dụ, Phường Mẫu', true)], [true, false]);
  assert.deepEqual([alleyOnly('Ngõ 71'), alleyOnly('50'), alleyOnly('Ngô 2')], [true, false, false]);
  const ward = geocoder([2, 4, 6, 8, 10].map((n) => at(`${n} Ngõ 95, Ba Đình, Hà Nội`, 21.03)));
  assert.deepEqual([ward.find('Ngõ 95, Ba Đình'), g.find('Ngõ 82')], [null, null]);
  assert.deepEqual([parse('Ví Dụ, ngõ 82').street, g.find('Ví Dụ, ngõ 82')?.precision], ['vi du', 'lane']);   // the street said first
});
