import { test } from 'node:test';
import assert from 'node:assert/strict';
import { winner, aiMove } from '../tictactoe/game.js';
import { bestMove, dropRow } from '../connectfour/game.js';

test('tic tac toe: hard AI never loses against random play', () => {
  for (let g = 0; g < 60; g++) {
    const b = Array(9).fill(null); let turn = g % 2 ? 'O' : 'X';
    while (!winner(b)) {
      const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
      const i = turn === 'O' ? aiMove(b, 'O', 'hard') : free[Math.floor(Math.random() * free.length)];
      b[i] = turn; turn = turn === 'X' ? 'O' : 'X';
    }
    assert.notEqual(winner(b).p, 'X');
  }
});

test('connect four: AI takes an immediate win and blocks', () => {
  const b = Array(42).fill(0);
  // AI (2) has three in the bottom row at columns 0..2 → must play column 3
  [0, 1, 2].forEach(c => { b[dropRow(b, c) * 7 + c] = 2; });
  [5, 6].forEach(c => { b[dropRow(b, c) * 7 + c] = 1; });
  assert.equal(bestMove(b, 2, 4), 3);
  const b2 = Array(42).fill(0);
  [0, 1, 2].forEach(c => { b2[dropRow(b2, c) * 7 + c] = 1; });
  b2[dropRow(b2, 6) * 7 + 6] = 2;
  assert.equal(bestMove(b2, 2, 4), 3);
});
