import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLimiter } from '../src/shared/limit.ts';

// also: SHA-06 A refusal says how long to wait
test('SHA-05 Counting limits: the limit holds over a minute and over a day', () => {
  let now = 0;
  const check = createLimiter(() => now), limit = { minute: 2, day: 3 };
  assert.deepEqual([check('a', limit), check('a', limit), check('a', limit) > 0], [0, 0, true]);
  now += 61_000;                              // a new minute, the same day: one more is allowed, then none
  assert.equal(check('a', limit), 0);
  assert.ok(check('a', limit) > 3600);
  now += 86_400_000;
  assert.equal(check('a', limit), 0);
});
