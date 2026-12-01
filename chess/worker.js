/* Runs the chess AI off the main thread so the board stays responsive. */
import { parseFEN, search } from './engine.js';

self.onmessage = e => {
  const { fen, depth, random, nodeLimit } = e.data;
  const s = parseFEN(fen);
  const m = search(s, depth, { random, nodeLimit });
  self.postMessage(m ? { from: m.from, to: m.to, promo: m.promo || null } : null);
};
