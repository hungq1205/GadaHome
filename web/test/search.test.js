import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FILTERS, matches } from '../src/search/data.js';

const home = (name, addr) => ({ type: 'house', name, addr, price_from: 12000000 });
const listed = (filters, d) => matches({ ...DEFAULT_FILTERS, ...filters }, d);

test('SEA-16 A place in the text narrows: a district is not found inside other words', () => {
  // streets whose letters spell a district only across or inside words
  const inside = { 'Tây Hồ': 'phố Tây Sơn', 'Đống Đa': 'phố Đặng Tiến Đông', 'Ba Đình': 'đường Đình Bắc Lãm', 'Hà Đông': 'đường Phạm Văn Đồng',
    'Đông Anh': 'đường Đồng Thanh', 'Hoàng Mai': 'đường Khoang Mái', 'Thanh Trì': 'đường Hoàng Trình Thanh' };
  for (const [district, street] of Object.entries(inside)) {
    assert.equal(listed({ places: [district] }, home(street, 'Hà Nội')), false, `${district} in ${street}`);
    assert.equal(listed({ places: [district] }, home(street, district)), true, district);
  }
});

test('SEA-16 A place in the text narrows: a street is found by its whole words, with or without accents', () => {
  const d = home('ngõ 12, Trần Duy Hưng', 'Cầu Giấy');
  assert.equal(listed({ places: ['tran duy hung', 'Cầu Giấy'] }, d), true);
  assert.equal(listed({ places: ['Trần Duy Hư'] }, d), false);
});

test('SEA-17 Text that is not understood narrows: half a typed word still finds', () => {
  assert.equal(listed({ q: 'keang' }, home('toà Keangnam', 'Nam Từ Liêm')), true);
  assert.equal(listed({ q: 'keang' }, home('toà Sông Đà', 'Nam Từ Liêm')), false);
});
