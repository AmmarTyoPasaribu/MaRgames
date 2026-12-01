import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shuffled, solved } from '../slide15/game.js';
import { press, solve } from '../lightsout/game.js';
import { build } from '../wordsearch/game.js';

test('slide puzzle shuffles stay solvable (even permutation parity check for 4×4)', () => {
  for (let k = 0; k < 20; k++) {
    const t = shuffled(4);
    const arr = t.filter(v => v), gapRow = Math.floor(t.indexOf(0) / 4);
    let inv = 0; for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) if (arr[i] > arr[j]) inv++;
    assert.equal((inv + (3 - gapRow)) % 2, 0);
  }
  assert.ok(solved([1, 2, 3, 4, 5, 6, 7, 8, 0]));
});
test('lights out solver lights every star', () => {
  for (const n of [3, 5, 7]) {
    const b = Array(n * n).fill(1);
    for (let k = 0; k < 15; k++) press(b, n, Math.floor(Math.random() * n * n));
    const s = solve(b, n);
    assert.ok(s);
    s.forEach((v, i) => { if (v) press(b, n, i); });
    assert.ok(b.every(Boolean));
  }
});
test('word search places every word on the grid', () => {
  for (const lv of ['easy', 'medium', 'hard']) for (const lang of ['en', 'id']) {
    const { g, placed } = build(lv, lang);
    for (const p of placed) {
      const dr = Math.sign(p.r1 - p.r0), dc = Math.sign(p.c1 - p.c0);
      assert.equal([...p.w].map((_, k) => g[p.r0 + dr * k][p.c0 + dc * k]).join(''), p.w);
    }
  }
});

import { makeLevel } from '../cargobay/game.js';
test('cargo bay: all 30 levels generate deterministically', () => {
  for (let n = 1; n <= 30; n++) {
    const a = makeLevel(n), b = makeLevel(n);
    assert.ok(a, `level ${n}`);
    assert.deepEqual(a.boxes, b.boxes);
    assert.equal(a.boxes.length, a.targets.length);
  }
});
