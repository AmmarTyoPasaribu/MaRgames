import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, countSolutions } from '../sudoku/game.js';

for (const level of ['easy', 'medium', 'hard', 'expert']) {
  test(`sudoku ${level}: unique solution, consistent with puzzle`, () => {
    const t0 = Date.now();
    const { puzzle, solution } = generate(level);
    assert.equal(countSolutions(puzzle, 2), 1);
    puzzle.forEach((v, i) => { if (v) assert.equal(v, solution[i]); });
    assert.ok(Date.now() - t0 < 4000, 'generation is fast enough');
  });
}
