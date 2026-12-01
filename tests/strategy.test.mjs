import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initial, moves, apply } from '../checkers/game.js';
import { start, legal, play, aiMove } from '../reversi/game.js';

test('checkers: 7 opening moves, captures are compulsory, multi-jump works', () => {
  const b = initial();
  assert.equal(moves(b, 1).length, 7);
  const c = Array(64).fill(0);
  c[7 * 8 + 0] = 1; c[6 * 8 + 1] = -1; c[4 * 8 + 3] = -1; c[7 * 8 + 6] = 1;
  const ms = moves(c, 1);
  assert.ok(ms.every(m => m.caps.length > 0));
  assert.equal(Math.max(...ms.map(m => m.caps.length)), 2);
  const after = apply(c, ms.find(m => m.caps.length === 2));
  assert.equal(after.filter(p => p < 0).length, 0);
});
test('reversi: 4 opening moves, flips are applied, AI returns a legal move', () => {
  const b = start();
  assert.deepEqual(legal(b, 1), [19, 26, 37, 44]);
  const n = play(b, legal(b, 1)[0], 1);
  assert.equal(n.filter(x => x > 0).length, 4);
  for (const lv of ['easy', 'medium', 'hard']) assert.ok(legal(n, -1).includes(aiMove(n, -1, lv)));
});

import { start as cgStart, sow, canMove, finishBoard } from '../congklak/game.js';
test('congklak: seeds are conserved and games terminate', () => {
  for (let g = 0; g < 30; g++) {
    let b = cgStart(), side = 0, turns = 0;
    while (canMove(b, side).length && turns++ < 500) {
      const ms = canMove(b, side);
      const r = sow(b, side, ms[Math.floor(Math.random() * ms.length)]);
      assert.equal(r.board.reduce((a, c) => a + c, 0), 98);
      b = r.board; if (!r.extra) side = 1 - side;
    }
    assert.equal(finishBoard(b)[7] + finishBoard(b)[15], 98);
  }
});
test('congklak: landing in your own store gives another turn', () => {
  const b = Array(16).fill(0); b[6] = 1;
  assert.equal(sow(b, 0, 6).extra, true);
});
