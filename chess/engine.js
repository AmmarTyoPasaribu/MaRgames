/* Cosmic Chess engine — full rules (castling, en passant, promotion, mate/stalemate, 50-move rule,
 * threefold repetition, insufficient material) and an alpha-beta AI with quiescence search.
 * Squares: 0 = a8 … 63 = h1 (row 0 is rank 8). White pieces are uppercase. */

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const isW = p => p >= 'A' && p <= 'Z';
export const colorOf = p => (p ? (isW(p) ? 'w' : 'b') : null);
const R = s => s >> 3, C = s => s & 7;
export const sqName = s => 'abcdefgh'[C(s)] + (8 - R(s));
export const sqFrom = n => (8 - +n[1]) * 8 + 'abcdefgh'.indexOf(n[0]);

export function parseFEN(fen) {
  const [pos, turn, cas, ep, half, full] = fen.split(' ');
  const b = [];
  for (const ch of pos.replace(/\//g, '')) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) b.push(''); else b.push(ch); }
  return { b, turn, castle: cas === '-' ? '' : cas, ep: ep === '-' ? -1 : sqFrom(ep), half: +half || 0, full: +full || 1, hist: [] };
}
export function toFEN(s) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let e = 0;
    for (let c = 0; c < 8; c++) { const p = s.b[r * 8 + c]; if (!p) e++; else { if (e) out += e; e = 0; out += p; } }
    if (e) out += e; if (r < 7) out += '/';
  }
  return `${out} ${s.turn} ${s.castle || '-'} ${s.ep >= 0 ? sqName(s.ep) : '-'} ${s.half} ${s.full}`;
}
export const posKey = s => s.b.join(',') + s.turn + s.castle + s.ep;

const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function attacked(s, sq, by) {
  const r = R(sq), c = C(sq), b = s.b;
  const pc = (rr, cc) => (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 ? b[rr * 8 + cc] : null);
  const own = p => p && colorOf(p) === by;
  // pawns
  const pr = by === 'w' ? r + 1 : r - 1;
  for (const dc of [-1, 1]) { const p = pc(pr, c + dc); if (own(p) && p.toLowerCase() === 'p') return true; }
  for (const [dr, dc] of KN) { const p = pc(r + dr, c + dc); if (own(p) && p.toLowerCase() === 'n') return true; }
  for (const [dr, dc] of KG) { const p = pc(r + dr, c + dc); if (own(p) && p.toLowerCase() === 'k') return true; }
  for (const [dirs, kinds] of [[DIAG, 'bq'], [ORTH, 'rq']]) for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
      const p = b[rr * 8 + cc];
      if (p) { if (own(p) && kinds.includes(p.toLowerCase())) return true; break; }
      rr += dr; cc += dc;
    }
  }
  return false;
}
export const kingSq = (s, col) => s.b.indexOf(col === 'w' ? 'K' : 'k');
export const inCheck = (s, col = s.turn) => attacked(s, kingSq(s, col), col === 'w' ? 'b' : 'w');

function pseudo(s, capsOnly = false) {
  const out = [], b = s.b, me = s.turn, op = me === 'w' ? 'b' : 'w';
  const add = (from, to, extra = {}) => out.push({ from, to, piece: b[from], cap: b[to] || (extra.ep ? (me === 'w' ? 'p' : 'P') : ''), ...extra });
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]; if (!p || colorOf(p) !== me) continue;
    const r = R(sq), c = C(sq), k = p.toLowerCase();
    if (k === 'p') {
      const dir = me === 'w' ? -1 : 1, start = me === 'w' ? 6 : 1, last = me === 'w' ? 0 : 7;
      const pushProm = (to, cap) => {
        if (R(to) === last) for (const pr of 'qrbn') add(sq, to, { promo: me === 'w' ? pr.toUpperCase() : pr });
        else if (!capsOnly || cap) add(sq, to);
      };
      const one = sq + dir * 8;
      if (one >= 0 && one < 64 && !b[one]) {
        if (!capsOnly || R(one) === last) pushProm(one, false);
        const two = sq + dir * 16;
        if (!capsOnly && r === start && !b[two]) add(sq, two, { dbl: true });
      }
      for (const dc of [-1, 1]) {
        const cc = c + dc, rr = r + dir; if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue;
        const to = rr * 8 + cc;
        if (b[to] && colorOf(b[to]) === op) pushProm(to, true);
        else if (to === s.ep) add(sq, to, { ep: true });
      }
    } else if (k === 'n' || k === 'k') {
      for (const [dr, dc] of k === 'n' ? KN : KG) {
        const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue;
        const to = rr * 8 + cc;
        if (!b[to] ? !capsOnly : colorOf(b[to]) === op) add(sq, to);
      }
      if (k === 'k' && !capsOnly && !inCheck(s, me)) {
        const row = me === 'w' ? 7 : 0, K = me === 'w' ? 'K' : 'k', Q = me === 'w' ? 'Q' : 'q';
        if (s.castle.includes(K) && !b[row * 8 + 5] && !b[row * 8 + 6] && !attacked(s, row * 8 + 5, op) && !attacked(s, row * 8 + 6, op)) add(sq, row * 8 + 6, { castle: 'k' });
        if (s.castle.includes(Q) && !b[row * 8 + 3] && !b[row * 8 + 2] && !b[row * 8 + 1] && !attacked(s, row * 8 + 3, op) && !attacked(s, row * 8 + 2, op)) add(sq, row * 8 + 2, { castle: 'q' });
      }
    } else {
      const dirs = k === 'b' ? DIAG : k === 'r' ? ORTH : DIAG.concat(ORTH);
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
          const to = rr * 8 + cc;
          if (!b[to]) { if (!capsOnly) add(sq, to); }
          else { if (colorOf(b[to]) === op) add(sq, to); break; }
          rr += dr; cc += dc;
        }
      }
    }
  }
  return out;
}

export function make(s, m) {
  const b = s.b;
  s.hist.push({ m, castle: s.castle, ep: s.ep, half: s.half, captured: b[m.to] });
  b[m.to] = m.promo || b[m.from];
  b[m.from] = '';
  if (m.ep) b[m.to + (s.turn === 'w' ? 8 : -8)] = '';
  if (m.castle) {
    const row = s.turn === 'w' ? 7 : 0;
    if (m.castle === 'k') { b[row * 8 + 5] = b[row * 8 + 7]; b[row * 8 + 7] = ''; }
    else { b[row * 8 + 3] = b[row * 8]; b[row * 8] = ''; }
  }
  let cas = s.castle;
  const strip = chars => { for (const ch of chars) cas = cas.replace(ch, ''); };
  if (m.piece === 'K') strip('KQ'); if (m.piece === 'k') strip('kq');
  for (const sq of [m.from, m.to]) { if (sq === 63) strip('K'); if (sq === 56) strip('Q'); if (sq === 7) strip('k'); if (sq === 0) strip('q'); }
  s.castle = cas;
  s.ep = m.dbl ? (m.from + m.to) / 2 : -1;
  s.half = m.piece.toLowerCase() === 'p' || m.cap ? 0 : s.half + 1;
  if (s.turn === 'b') s.full++;
  s.turn = s.turn === 'w' ? 'b' : 'w';
}
export function unmake(s) {
  const h = s.hist.pop(), m = h.m, b = s.b;
  s.turn = s.turn === 'w' ? 'b' : 'w';
  if (s.turn === 'b') s.full--;
  b[m.from] = m.piece;
  b[m.to] = h.captured;
  if (m.ep) b[m.to + (s.turn === 'w' ? 8 : -8)] = s.turn === 'w' ? 'p' : 'P';
  if (m.castle) {
    const row = s.turn === 'w' ? 7 : 0;
    if (m.castle === 'k') { b[row * 8 + 7] = b[row * 8 + 5]; b[row * 8 + 5] = ''; }
    else { b[row * 8] = b[row * 8 + 3]; b[row * 8 + 3] = ''; }
  }
  s.castle = h.castle; s.ep = h.ep; s.half = h.half;
}

export function legalMoves(s, capsOnly = false) {
  const me = s.turn;
  return pseudo(s, capsOnly).filter(m => { make(s, m); const ok = !inCheck(s, me); unmake(s); return ok; });
}

export function insufficient(s) {
  const pcs = s.b.filter(p => p && p.toLowerCase() !== 'k');
  if (!pcs.length) return true;
  return pcs.length === 1 && 'nb'.includes(pcs[0].toLowerCase());
}

export function san(s, m, legal = legalMoves(s)) {
  let out;
  if (m.castle) out = m.castle === 'k' ? 'O-O' : 'O-O-O';
  else {
    const k = m.piece.toUpperCase();
    const cap = m.cap ? 'x' : '';
    if (k === 'P') out = (cap ? 'abcdefgh'[C(m.from)] : '') + cap + sqName(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
    else {
      const twins = legal.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from);
      let dis = '';
      if (twins.length) dis = twins.some(o => C(o.from) === C(m.from)) ? (twins.some(o => R(o.from) === R(m.from)) ? sqName(m.from) : String(8 - R(m.from))) : 'abcdefgh'[C(m.from)];
      out = k + dis + cap + sqName(m.to);
    }
  }
  make(s, m);
  if (inCheck(s)) out += legalMoves(s).length ? '+' : '#';
  unmake(s);
  return out;
}

/* ---------- evaluation ---------- */
const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const PST = {
  p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
};
export function evaluate(s) {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = s.b[sq]; if (!p) continue;
    const k = p.toLowerCase();
    if (isW(p)) score += VAL[k] + PST[k][sq];
    else score -= VAL[k] + PST[k][(7 - R(sq)) * 8 + C(sq)];
  }
  return s.turn === 'w' ? score : -score;
}

const order = ms => ms.sort((a, b) => ((b.cap ? VAL[b.cap.toLowerCase()] * 10 - VAL[b.piece.toLowerCase()] : 0) + (b.promo ? 800 : 0)) - ((a.cap ? VAL[a.cap.toLowerCase()] * 10 - VAL[a.piece.toLowerCase()] : 0) + (a.promo ? 800 : 0)));

export function search(s, depth, { nodeLimit = 120000, random = 0 } = {}) {
  let nodes = 0;
  const MATE = 100000;
  function quiesce(alpha, beta, qd) {
    nodes++;
    const stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qd <= 0 || nodes > nodeLimit) return alpha;
    for (const m of order(legalMoves(s, true))) {
      make(s, m); const v = -quiesce(-beta, -alpha, qd - 1); unmake(s);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function negamax(d, alpha, beta, ply) {
    nodes++;
    const moves = legalMoves(s);
    if (!moves.length) return inCheck(s) ? -MATE + ply : 0;
    if (s.half >= 100) return 0;
    if (d <= 0) return quiesce(alpha, beta, 4);
    for (const m of order(moves)) {
      make(s, m); const v = -negamax(d - 1, -beta, -alpha, ply + 1); unmake(s);
      if (v >= beta) return beta;
      if (v > alpha) alpha = v;
      if (nodes > nodeLimit) break;
    }
    return alpha;
  }
  const root = order(legalMoves(s));
  let scored = [];
  for (const m of root) {
    make(s, m); const v = -negamax(depth - 1, -MATE - 1, MATE + 1, 1); unmake(s);
    scored.push({ m, v: v + (random ? (Math.random() - 0.5) * random : 0) });
  }
  scored.sort((a, b) => b.v - a.v);
  return scored.length ? scored[0].m : null;
}
