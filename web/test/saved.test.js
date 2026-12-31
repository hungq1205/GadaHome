import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { read, write } from '../src/saved/on-device/store.js';

const storage = () => { const kept = new Map(); return { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), kept }; };

test('SAV-01 Marks are kept: marks are still there after a reload, and only the marked ones', () => {
  globalThis.localStorage = storage();
  assert.equal(read('saved'), null);
  write('saved', { a: true, b: false, c: true });
  assert.deepEqual(read('saved'), { a: true, c: true });
});

test('SAV-03 Storage refused or damaged: storage that refuses or holds nonsense breaks nothing', () => {
  globalThis.localStorage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
  assert.equal(read('saved'), null);
  assert.doesNotThrow(() => write('saved', { a: true }));
  globalThis.localStorage = storage();
  for (const bad of ['{', '"a"', '{"a":1}']) { localStorage.setItem('saved', bad); assert.equal(read('saved'), null, bad); }
});

test('SAV-02 Marks are never sent: the saved list has no way to send anything', async () => {
  for (const file of ['saved.js', 'store.js']) {
    const code = await readFile(new URL('../src/saved/on-device/' + file, import.meta.url), 'utf8');
    assert.doesNotMatch(code, /fetch|XMLHttpRequest|sendBeacon|WebSocket|new Image/, file);
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) assert.ok(['react', './store.js'].includes(from), `${file} imports ${from}`);
  }
});
