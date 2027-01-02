// Which places get a marker. Everything here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placePins } from '../src/search/place-pins.js';

const view = zoom => ({ zoom, west: 105.7, south: 20.9, east: 105.9, north: 21.1 });
const here = { ll: [21.0004, 105.8004] }, beside = { ll: [21.0004, 105.8004] }, away = { ll: [21.5, 105.8] };

test('SEA-38 Places are drawn where the map looks: a place out of view has no marker, and none far out', () => {
  assert.deepEqual(placePins([here, away, beside], view(12)), [0, 2]);
  assert.deepEqual(placePins([here], view(11.5)), []);
});

test('SEA-40 A long list of places shows close up: none before zoom 16, then every one, also two on the same spot', () => {
  const long = [here, beside, ...Array.from({ length: 400 }, () => away)];
  assert.deepEqual(placePins(long, view(15.5)), []);
  assert.deepEqual(placePins(long, view(16)), [0, 1]);
});
