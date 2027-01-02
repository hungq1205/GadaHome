/** On made-up addresses. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { geocoder, parse } from './index.ts';

const at = (address: string, lat: number, lon = 105.8) => ({ address, lat, lon });
const g = geocoder([
  at('10 P. Ví Dụ, Phường Mẫu, Hà Nội 10000, Vietnam', 21.0001), at('14 P. Ví Dụ, Phường Mẫu, Hà Nội', 21.0002), at('300 Ví Dụ, Hà Nội', 21.004),
  at('1 Ngách 20 Ngõ 82 Ví Dụ Hà Nội, Phường Mẫu, Hà Nội 100000, Vietnam', 21.0010, 105.801), at('5 Ngõ 82 Ví Dụ, Hà Nội', 21.0012, 105.801),
  at('08 Đ. Thử Nghiệm, Phía Bắc, Hà Nội', 21.05), at('9 Đ. Thử Nghiệm, Phía Nam, Hà Nội', 20.97),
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
  const named = geocoder([{ address: '', name: 'Quán Mẫu', lat: 21.01, lon: 105.8 }, at('3 Ví Dụ', 21.02)]);
  const by = (a: string) => named.find(a, undefined, true);
  assert.deepEqual([by('quan mau')?.precision, by('gần Quán Mẫu')?.lat, by('quan'), named.find('quan mau')], ['place', 21.01, null, null]);
});

test('a longer name is not a shorter street, and a district is not a street', () => {
  const s = geocoder([at('4 Phố Cổ, Hà Nội', 21.03), at('6 Cầu Giấy, Hà Nội', 21.035)]);
  assert.deepEqual([s.find('162 Cổ Nhuế'), s.find('Cầu Giấy'), s.find('6 Cầu Giấy')?.precision, s.find('phố Cầu Giấy')?.precision], [null, null, 'house', 'street']);
});

test('two streets of one name need to be told apart', () => {
  assert.equal(g.find('Thử Nghiệm'), null);
  assert.equal(g.find('Thử Nghiệm, Phía Nam')?.lat, 20.97);
});
