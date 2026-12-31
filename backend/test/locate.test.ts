import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocator } from '../src/modules/locator/index.ts';
import { missing, publishStatus, toRecord } from '../src/modules/listings/index.ts';

const locate = createLocator({
  streets: {
    'Phố Trần Vỹ': [[21.04, 105.775]], 'Ngõ 999': [[20.98, 105.84]], 'Đường Láng': [[21.015, 105.81], [21.02, 105.805]],
    'Phố Cầu Giấy': [[21.033, 105.795]], 'Phố Lê Lợi': [[20.97, 105.775], [21.14, 105.85]], 'Ngõ Yên Xá': [[20.975, 105.795], [21.14, 105.9]], 'Phố Yên Xá': [[20.97, 105.775], [21.14, 105.85]], 'Phố Phú Đô': [[21.012, 105.762]], 'Phố Lê Quang Đạo': [[21.016, 105.768]],
  },
  buildings: {}, places: { 'Lê Lợi': [[20.75, 105.5]], 'Yên Xá': [[20.975, 105.795]] },
});

test('LOC-08 Numbers place nothing: a numbered alley name is ignored in favour of the street', () => assert.equal(locate('Ngõ 999 trần vỹ', null).name, 'Phố Trần Vỹ'));
test('LOC-10 One-word names need a road word: a one-word street needs a road word before it', () => {
  assert.equal(locate('999 đường Láng', 'Đống Đa').name, 'Đường Láng');
  assert.equal(locate('toà Láng', null).match, 'none');
});
test('LOC-11 A road wins: the road said to be a road wins over an earlier name', () => assert.equal(locate('Xóm Phú Đô, số 999 đường Lê Quang Đạo', null).name, 'Phố Lê Quang Đạo'));
// also: LOC-20 No district and several places
test('LOC-17 A point stays in its district: a shared street name is chosen by district, and left alone without one', () => {
  assert.equal(locate('Lê Lợi', 'Hà Đông').lat, 20.97);
  assert.equal(locate('Lê Lợi', 'Đông Anh').lat, 21.14);
  assert.equal(locate('Lê Lợi', null).match, 'none');
});
test('LOC-21 A far village does not stand in: a far village does not stand in for a street name shared across the city', () => assert.equal(locate('12 Lê Lợi', null).match, 'none'));
test('LOC-21 A far village does not stand in: a village in the city with that name is still used', () => assert.equal(locate('999 Yên Xá', null).match, 'area'));
test('LOC-18 District as a fallback: only a district gives its centre', () => assert.equal(locate('168 ngõ nhỏ', 'Hoàng Mai').match, 'district'));
// also: LIS-12 Held for review
// also: LIS-13 Rough listings are still shown
test('LIS-11 When a listing is shown: publishing needs a pin, a price and a way to reach someone', () => {
  const whole = { pinned: true, priced: true, phones: ['09'], posterUrl: null, postUrl: null };
  assert.equal(publishStatus(whole), 'published');
  assert.equal(publishStatus({ ...whole, phones: [], postUrl: 'u' }), 'published');
  assert.equal(publishStatus({ ...whole, phones: [], posterUrl: 'u' }), 'published');
  assert.equal(publishStatus({ ...whole, phones: [] }), 'review');
  assert.equal(publishStatus({ ...whole, pinned: false }), 'review');
  assert.equal(publishStatus({ ...whole, priced: false }), 'review');
  assert.deepEqual(missing({ ...whole, pinned: false, priced: false, phones: [] }), ['location', 'price', 'contact']);
  // a point that is only the district's centre is a point
  assert.equal(publishStatus({ ...whole, pinned: locate('168 ngõ nhỏ', 'Hoàng Mai').lat !== null }), 'published');
});
// also: LIS-05 No phone numbers in card text
test('LIS-03 Hidden price kept as written: a hidden price is kept as written, and a phone number never stays in the address', () => {
  const r = toRecord({ type: 'room', price_from: '5x', address: 'ngõ 1 Láng 0900 000 000', phones: ['0900000000'], deposit_months: 1 });
  assert.equal(r.columns.price_from, undefined);
  assert.equal(r.details.price_from_text, '5x');
  assert.equal(r.details.deposit_months, 1);
  assert.equal(r.columns.address, 'ngõ 1 Láng');
});

// also: LOC-16 Known districts
test('LOC-19 A district name is not a street: the district\'s own name is not taken for a street in it, and an unheard-of district counts as unknown', () => {
  assert.equal(locate('Cầu Giấy', 'Cầu Giấy').match, 'district');
  assert.deepEqual(locate('ngõ nhỏ', 'toString'), { lat: null, lon: null, match: 'none', name: null });
});

test('LIS-05 No phone numbers in card text: a phone number is taken out of any text, however it is spelled', () => {
  const spelled = ['0900/000/000', '0900\u00a0000\u00a0000', '0900 - 000 - 000', '(090) 000 0000', '+84 900.000.000', '(+84) 900-000-000', '0900000000',
    '0900,000,000', '0900_000_000', '0900\u2014000\u2014000', '0900, 000, 000', '0900*000*000', '0900|000|000', '0900\u00b7000\u00b7000', '0900~000~000', '+84,900,000,000', '0900\u2026000..000', '0900\u2764\uFE0F000\u2764\uFE0F000', '0900\u2212000\u2212000'];
  for (const phone of spelled) {
    const { columns, details } = toRecord({ type: 'room', address: 'ngõ 10 Trần Vỹ ' + phone, available: 'gọi ' + phone, budget: [{ note: 'gọi ' + phone }] });
    assert.doesNotMatch(JSON.stringify([columns, details]), /\d{3}[^a-z0-9"]*\d{3}/i, phone);
    assert.match(String(columns.address), /^ngõ 10 Trần Vỹ/);
  }
  assert.equal(toRecord({ type: 'room', note: '840,000 = 9,240,000' }).details.note, '840,000 = 9,240,000');   // a sum is not a number to call
});
