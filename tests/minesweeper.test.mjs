import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBoard, solvable } from '../minesweeper/game.js';

test('first click area is always mine-free and mine count is exact', () => {
  for (let k = 0; k < 30; k++) {
    const R = 16, C = 30, M = 99, start = Math.floor(Math.random() * R * C);
    const { mines } = makeBoard(R, C, M, start, false);
    assert.equal(mines.reduce((a, b) => a + b, 0), M);
    const sr = Math.floor(start / C), sc = start % C;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const r = sr + dr, c = sc + dc;
      if (r >= 0 && r < R && c >= 0 && c < C) assert.equal(mines[r * C + c], 0);
    }
  }
});

test('no-guess boards for medium are solvable by logic', () => {
  for (let k = 0; k < 5; k++) {
    const start = 120;
    const { mines, adj } = makeBoard(16, 16, 40, start, true);
    assert.ok(solvable(mines, adj, 16, 16, start));
  }
});
