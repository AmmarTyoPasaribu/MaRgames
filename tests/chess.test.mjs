import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFEN, legalMoves, make, unmake, inCheck, search, START, toFEN, san } from '../chess/engine.js';

function perft(s, d) {
  if (d === 0) return 1;
  let n = 0;
  for (const m of legalMoves(s)) { make(s, m); n += perft(s, d - 1); unmake(s); }
  return n;
}
test('perft from the start position', () => {
  const s = parseFEN(START);
  assert.equal(perft(s, 1), 20);
  assert.equal(perft(s, 2), 400);
  assert.equal(perft(s, 3), 8902);
  assert.equal(toFEN(s), START);
});
test('perft "kiwipete" (castling, en passant, promotion)', () => {
  const s = parseFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(s, 1), 48);
  assert.equal(perft(s, 2), 2039);
});
test('perft position 3 (en passant pins)', () => {
  const s = parseFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.equal(perft(s, 3), 2812);
});
test('AI finds mate in one', () => {
  const s = parseFEN('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  const m = search(s, 2);
  make(s, m);
  assert.ok(inCheck(s) && legalMoves(s).length === 0);
  unmake(s);
  assert.equal(san(s, m), 'Rd8#');
});
