import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deal, canTab, canFound } from '../solitaire/game.js';

test('klondike deal: 28 tableau cards, 24 in stock, only top cards face-up', () => {
  const s = deal();
  assert.equal(s.tab.flat().length, 28);
  assert.equal(s.stock.length, 24);
  s.tab.forEach((p, i) => { assert.equal(p.length, i + 1); p.forEach((c, k) => assert.equal(c.up, k === i)); });
  assert.equal(new Set([...s.stock, ...s.tab.flat()].map(c => c.id)).size, 52);
});
test('klondike rules', () => {
  const K = { s: 0, r: 13, up: true }, Qh = { s: 1, r: 12, up: true }, Qs = { s: 3, r: 12, up: true };
  assert.ok(canTab(K, []));
  assert.ok(canTab(Qh, [K]));
  assert.ok(!canTab(Qs, [K]));
  assert.ok(canFound({ s: 2, r: 1 }, []));
  assert.ok(!canFound({ s: 2, r: 2 }, []));
});
