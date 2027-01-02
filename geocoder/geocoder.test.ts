/** On made-up addresses. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { area, geocoder, parse } from './index.ts';

const at = (address: string, lat: number, lon = 105.8) => ({ address, lat, lon });
const g = geocoder([
  at('10 P. Ví Dụ, Phường Mẫu, Hà Nội 10000, Vietnam', 21.0001), at('14 P. Ví Dụ, Phường Mẫu, Hà Nội', 21.0002), at('300 Ví Dụ, Hà Nội', 21.004),
  at('1 Ngách 20 Ngõ 82 Ví Dụ Hà Nội, Phường Mẫu, Hà Nội 100000, Vietnam', 21.0010, 105.801), at('5 Ngõ 82 Ví Dụ, Hà Nội', 21.0012, 105.801),
  ...[8, 10, 12, 14, 16].map((n) => at(`${n === 8 ? '08' : n} Đ. Thử Nghiệm, Phía Bắc, Hà Nội`, 21.05 + (n - 8) / 100000)),
  ...[9, 11, 13, 15, 17].map((n) => at(`${n} Đ. Thử Nghiệm, Phía Nam, Hà Nội`, 20.97 + (n - 9) / 100000)),
  at('XR9H+69H, Phường Mẫu, Hà Nội', 21.02),
]);

test('an address is taken apart, lanes from the outermost', () => {
  assert.deepEqual(parse('Số 1 ngách 20 ngõ 82 phố Ví Dụ, Phường Mẫu, Hà Nội'), { house: '1', lanes: ['82', '20'], street: 'vi du', areas: ['phuong mau'] });
  assert.deepEqual(parse('82/20/1 Ví Dụ').lanes, ['82', '20']);
  assert.deepEqual([parse('Tầng 2, 08 P. Ví Dụ').house, parse('12 ngõ 5, Ví Dụ').street], ['8', 'vi du']);
});

test('the house, a house near it, the lane and the street are told apart', () => {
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

test('a name without accents or misspelt is still found, and an unknown one is not', () => {
  assert.equal(g.find('10 vi du gan truong hoc')?.precision, 'house');
  assert.equal(g.find('8 thu nghiem', { lat: 21.05, lon: 105.8, km: 3 })?.precision, 'house');
  assert.equal(g.find('8 thu nghiwm', { lat: 21.05, lon: 105.8, km: 3 })?.precision, 'house');
  assert.equal(g.find('5 Không Có Đâu'), null);
});

test('a place is found by its whole name', () => {
  const named = geocoder([
    { address: '3 Ví Dụ, Hà Nội', name: 'Quán Mẫu', lat: 21.01, lon: 105.8 },
    { address: '2RHM+4M3, Chợ Mẫu, Hà Nội', name: 'Xóm Thử', lat: 21.02, lon: 105.8 },
  ]);
  const by = (a: string) => named.find(a, undefined, true);
  assert.deepEqual([by('quan mau')?.precision, by('gần Quán Mẫu')?.lat, by('quan'), named.find('quan mau'), by('Xóm Thử'), by('phố Quán Mẫu')], ['place', 21.01, null, null, null, null]);
});

test('a longer name is not a shorter street, and a district is not a street', () => {
  const five = (a: string, lat: number) => [2, 4, 6, 8, 10].map((n) => at(`${n} ${a}, Hà Nội`, lat));
  const strayed = geocoder([...five('Phố Cổ', 21.03), at('12 Phố Cổ, Hà Nội', 21.09)]);
  assert.equal(strayed.find('12 Phố Cổ')?.lat, 21.03);                          // the pin far from the rest is not believed
  assert.equal(geocoder(five('Phố Cổ', 21.03)).find('4 Phố Dài Phố Cổ'), null); // a street named further on is not the street
  const s = geocoder([...five('Phố Cổ', 21.03), ...five('Cầu Giấy', 21.035), ...five('Văn Quán', 20.98)]);
  assert.deepEqual([s.find('162 Cổ Nhuế'), s.find('Cầu Giấy'), s.find('6 Cầu Giấy')?.precision, s.find('phố Cầu Giấy')?.precision, s.find('130 Vạn Xuân'), s.find('6 VănQuán')?.precision], [null, null, 'house', 'street', null, 'house']);
});

test('a street is not placed by a stray pin, unless the owner put it there', () => {
  assert.equal(geocoder([at('45 Đường Xa, Hà Nội', 21.01)]).find('45 Đường Xa'), null);
  assert.equal(geocoder([{ ...at('45 Đường Xa, Hà Nội', 21.01), sure: true }]).find('45 Đường Xa')?.precision, 'house');
});

test('a name most of a map\'s names share in one area stands for that area', () => {
  const names = Array.from({ length: 12 }, (_, i): [string, [number, number][]] => [`Ngõ ${i} Đường Làng Mẫu`, [[21.06 + i / 10000, 105.78]]]);
  assert.equal(area(names, 'Làng_Mẫu')?.lat.toFixed(2), '21.06');
  assert.equal(area([...names, ...names.map(([n]): [string, [number, number][]] => [n, [[21.2, 105.9]]])], 'Làng Mẫu'), null);   // in two places
  assert.equal(area(names, 'Mẫu'), null);
});

test('two streets of one name need to be told apart', () => {
  assert.equal(g.find('Thử Nghiệm'), null);
  assert.equal(g.find('Thử Nghiệm, Phía Nam')?.lat.toFixed(3), '20.970');
});
