import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../src/sentence-search/index.js';

const names = ['ngõ 12 Trần Duy Hưng Cầu Giấy', 'đường Láng Đống Đa', 'phố Đội Cấn Ba Đình'];
const read = (s, o) => parse(s, { names, ...o });

// also: District from the sentence
test('Kind from the sentence: a room wish: kind, district, a price the house range cannot hold', () => {
  const r = read('phòng trọ Cầu Giấy dưới 4tr');
  assert.deepEqual([r.types, r.area, r.lo, r.hi], [['room'], 'Cầu Giấy', 1, 4]);
});
test('Prices as written: prices as people write them', () => {
  assert.equal(read('phòng trọ dưới 3tr5').hi, 3.5);
  assert.equal(read('phòng trọ tầm 3 triệu rưỡi').lo, 2.5);
  assert.deepEqual([read('nhà riêng từ 12 đến 18 triệu').lo, read('nhà riêng từ 12 đến 18 triệu').hi], [12, 18]);
  assert.equal(read('phòng trọ dưới 4 củ').hi, 4);
  assert.equal(read('nhà nguyên căn trên 20tr').lo, 20);
});
// also: Amenities
// also: District from the sentence
test('Bedrooms from the sentence: a house wish as before', () => {
  const r = read('3 phòng ngủ ở Long Biên, dưới 20 triệu, có sân vườn, nuôi mèo');
  assert.deepEqual([r.types, r.room, r.area, r.hi, r.am], [null, '3', 'Long Biên', 20, { pet: true, yard: true }]);
});
test('A price no chosen kind has: a small price with no kind searches both kinds', () => {
  const r = read('dưới 5 triệu ở Đống Đa');
  assert.deepEqual([r.types, r.lo, r.hi], [['house', 'room'], 1, 5]);
  assert.equal(read('dưới 5 triệu', { kinds: ['room'] }).types, null);
});
// also: Accents are optional
test('Streets only from listings: a street is found only when a listing has it', () => {
  assert.equal(read('phòng trọ Trần Duy Hưng dưới 5 triệu').street, 'Trần Duy Hưng');
  assert.equal(read('tìm phòng gần đường Láng').street, 'Láng');
  assert.equal(read('phòng trọ Đội Cấn').street, 'Đội Cấn');
  assert.equal(read('phong tro tran duy hung').street, 'tran duy hung');
  assert.equal(read('phòng đẹp thoáng mát yên tĩnh').street, null);
});
test('Renting a room is not one bedroom: renting one room is not asking for one bedroom', () => assert.equal(read('cần thuê 1 phòng').room, null));

// also: Accents are optional
test('Amenities: a yard is read with or without accents, and an airport is not one', () => {
  assert.equal(read('nha co vuon').am.yard, true);
  assert.equal(read('nhà có sân').am.yard, true);
  assert.equal(read('nhà gần sân bay').am.yard, undefined);
  assert.equal(read('nha gan san bay').am.yard, undefined);
  assert.deepEqual(read('đủ đồ, có chỗ để xe').am, { furn: true, park: true });
});

test('District from the sentence: a district is read from whole words only', () => {
  for (const [sentence, area] of [['nhà ở phố Tây Hoà', null], ['nha o tay hoang mai', 'Hoàng Mai'], ['tay hoa, tay ho', 'Tây Hồ'], ['phong tro tay ho', 'Tây Hồ']])
    assert.equal(read(sentence).area, area, sentence);
});
