import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeQuestion } from '../mathquiz/game.js';

test('math questions: 4 distinct non-negative choices incl. the answer; division is exact', () => {
  for (const lv of ['easy', 'medium', 'hard']) for (let i = 0; i < 300; i++) {
    const q = makeQuestion(lv);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.choices.includes(q.ans));
    assert.ok(q.choices.every(c => c >= 0 && Number.isInteger(c)));
    const [a, op, b] = q.text.split(' ');
    const v = { '+': +a + +b, '−': a - b, '×': a * b, '÷': a / b }[op];
    assert.equal(v, q.ans);
  }
});
