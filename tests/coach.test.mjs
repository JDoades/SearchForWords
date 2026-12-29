import test from 'node:test';
import assert from 'node:assert/strict';
import { asked, found, weakest, stuckMoments, marksOf } from '../js/coach.js';
test('two hints make a habit, and finding one unaided halves it', () => {
  const c = {}; asked(c, 'down'); assert.deepEqual(weakest(c), []); asked(c, 'down'); asked(c, 'down');
  assert.deepEqual(weakest(c), [{ key: 'down', n: 3 }]); found(c, 'down'); assert.deepEqual(weakest(c), []);
});
test('long pauses are found, and wrong swipes don’t hide them', () => {
  const log = [[3, 0, 0], [6, 1, 4], [20, -1, 1, 5], [50, 2, 3], [54, 3, 0], [58, 4, 0]], s = stuckMoments(log);
  assert.deepEqual(s, [{ at: 3, wait: 44, from: 6, i: 2, hinted: true }]); assert.deepEqual(marksOf(log), [0, 4, 3, 0, 0]);
});
