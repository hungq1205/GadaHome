import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSwarm, type MapNames } from './swarm.ts';

// made-up places: a long street running north, and a market near its far end
const street = Array.from({ length: 21 }, (_, i): [number, number] => [21.0 + i * 0.001, 105.8]);
const map: MapNames = { streets: { 'Phố Hoa Sữa': street }, buildings: {}, places: {} };
const list = [
  { name: 'Chợ Bến Cũ', lat: 21.019, lon: 105.801, reviews: 50 },
  { name: 'Quán Mây Trắng', lat: 21.04, lon: 105.75 },
  { name: 'Quán Mây Trắng', lat: 20.98, lon: 105.86 },
  { name: 'Quán Mây Trắng', lat: 21.01, lon: 105.84 },
];
const place = createSwarm([], list, map, {});
const part = (type: string, text: string) => ({ type, text });

test('a street alone is pinned half way', () => {
  const a = place('Hoa Sữa', null, [part('street', 'Hoa Sữa')]);
  assert.equal(a.lat, 21.01);
});

test('a venue named near the street moves the pin to that end of it', () => {
  const a = place('Hoa Sữa gần chợ Bến Cũ', null, [part('street', 'Hoa Sữa'), part('landmark', 'gần chợ Bến Cũ')]);
  assert.ok(a.lat! > 21.016, String(a.lat));
  assert.equal(a.lon, 105.8);
  assert.deepEqual(a.agree.sort(), ['nearby', 'street']);
});

test('a venue is a location with no street at all', () => {
  const a = place('gần chợ Bến Cũ', null, [part('landmark', 'gần chợ Bến Cũ')]);
  assert.deepEqual([a.lat, a.lon, a.level], [21.019, 105.801, 'point']);
});

test('a name spread over the city pins nothing alone', () => {
  assert.equal(place('gần quán Mây Trắng', null, [part('landmark', 'gần quán Mây Trắng')]).level, 'none');
});

test('words that name no one thing pin nothing', () => {
  for (const text of ['chợ', 'chung cư', 'trường đại học']) assert.equal(place(text, null, [part('landmark', text)]).level, 'none', text);
});

test('text with no location part pins nothing', () => {
  assert.equal(place('cần tìm phòng giá rẻ', null, []).level, 'none');
});
