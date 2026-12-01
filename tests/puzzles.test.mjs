import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePuzzle, logicSolvable, clues } from '../nonogram/game.js';
import { findMatches, hasMove } from '../match3/game.js';

test('nonogram clues', () => {
  assert.deepEqual(clues([1, 1, 0, 1, 0]), [2, 1]);
  assert.deepEqual(clues([0, 0, 0]), [0]);
});
for (const n of [5, 10, 15]) test(`nonogram ${n}×${n} is logic-solvable and generated quickly`, () => {
  const t0 = Date.now();
  const p = makePuzzle(n);
  assert.equal(p.length, n);
  assert.ok(logicSolvable(p));
  assert.ok(Date.now() - t0 < 5000);
});
test('match-3 detects runs and moves', () => {
  const g = Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => ({ t: (r * 3 + c * 2) % 5 })));
  g[0][0].t = g[0][1].t = g[0][2].t = 7;
  assert.equal(findMatches(g).length, 1);
  assert.equal(typeof hasMove(g), 'boolean');
});

import { generate, powered, rot } from '../powergrid/game.js';
test('power grid: generated network powers every module when unrotated', () => {
  for (const n of [5, 7, 9]) {
    const { conn, src } = generate(n);
    assert.equal(powered(conn, n, src).size, n * n);
  }
  assert.equal(rot(1), 2); assert.equal(rot(8), 1); assert.equal(rot(5, 1), 10);
});
