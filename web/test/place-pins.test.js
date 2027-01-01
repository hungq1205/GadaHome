// Which places get a marker. Everything here is made up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placePins } from '../src/search/place-pins.js';

const view = zoom => ({ zoom, west: 105.7, south: 20.9, east: 105.9, north: 21.1 });
const at = p => ({ x: p.ll[1] * 100000, y: p.ll[0] * 100000 });   // 0.001 degrees is 100 px
const here = { ll: [21.0004, 105.8004] }, beside = { ll: [21.0005, 105.8005] }, away = { ll: [21.5, 105.8] };
/** `first`, then enough places far out of view to make the list a long one. */
const long = (...first) => [...first, ...Array.from({ length: 400 }, () => away)];

test('SEA-38 Places are drawn where the map looks: a place out of view has no marker, and none far out', () => {
  assert.deepEqual(placePins([here, away, beside], view(12), at), [0, 2]);
  assert.deepEqual(placePins([here], view(11.5), at), []);
});

test('SEA-39 A long list of places is thinned: none before zoom 14, one to a square until zoom 17, then all', () => {
  const places = long(here, beside, { ll: [21.01, 105.81] });
  assert.deepEqual(placePins(places, view(13.5), at), []);
  assert.deepEqual(placePins(places, view(15), at), [0, 2]);
  assert.deepEqual(placePins(places, view(17), at), [0, 1, 2]);
});
