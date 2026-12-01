/* Eclipse — Reversi. Outflank to flip discs; legal moves are highlighted; AI or 2 players. 1 = player (pink), -1 = AI (cyan). */
import { boot } from '../core/shell.js';

const D = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const WEIGHTS = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100,
];
export function start() { const b = Array(64).fill(0); b[27] = b[36] = -1; b[28] = b[35] = 1; return b; }
export function flips(b, i, side) {
  if (b[i]) return [];
  const out = [];
  for (const [dr, dc] of D) {
    let r = (i >> 3) + dr, c = (i & 7) + dc; const line = [];
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === -side) { line.push(r * 8 + c); r += dr; c += dc; }
    if (line.length && r >= 0 && r < 8 && c >= 0 && c < 8 && b[r * 8 + c] === side) out.push(...line);
  }
  return out;
}
export const legal = (b, side) => { const m = []; for (let i = 0; i < 64; i++) if (flips(b, i, side).length) m.push(i); return m; };
export function play(b, i, side) { const n = b.slice(); for (const f of flips(b, i, side)) n[f] = side; n[i] = side; return n; }
function score(b, side) {
  let w = 0;
  for (let i = 0; i < 64; i++) w += b[i] * WEIGHTS[i];
  const mob = legal(b, side).length - legal(b, -side).length;
  return w * side + mob * 8;
}
export function aiMove(b, side, level) {
  const ms = legal(b, side);
  if (!ms.length) return -1;
  if (level === 'easy') { if (Math.random() < 0.5) return ms[Math.floor(Math.random() * ms.length)]; return ms.sort((a, c) => flips(b, c, side).length - flips(b, a, side).length)[0]; }
  const depth = level === 'medium' ? 2 : 4;
  function nm(bb, s, d, a, be) {
    const mv = legal(bb, s);
    if (d === 0 || (!mv.length && !legal(bb, -s).length)) {
      if (!mv.length && !legal(bb, -s).length) { const diff = bb.reduce((x, y) => x + y, 0) * s; return diff * 1000; }
      return score(bb, s);
    }
    if (!mv.length) return -nm(bb, -s, d - 1, -be, -a);
    for (const m of mv) { const v = -nm(play(bb, m, s), -s, d - 1, -be, -a); if (v > a) a = v; if (a >= be) break; }
    return a;
  }
  let best = -Infinity, pick = ms[0];
  for (const m of ms) { const v = -nm(play(b, m, side), -side, depth - 1, -Infinity, Infinity) + Math.random(); if (v > best) { best = v; pick = m; } }
  return pick;
}

boot({
  id: 'reversi',
  strings: {
    en: {
      're.easySub': 'Grabs whatever it can', 're.mediumSub': 'Knows the corners matter', 're.hardSub': 'Plans 4 moves ahead', 're.pvpSub': 'Pass the device',
      're.pass': '{p} has no move and passes', 're.pink': 'Pink', 're.cyan': 'Cyan', 're.pinkWins': 'Pink wins {a}–{b}!', 're.cyanWins': 'Cyan wins {a}–{b}!', 're.tie': 'Tie {a}–{b}',
      're.h1': 'Place a disc so that it traps a line of opponent discs between two of yours — they flip to your colour.',
      're.h2': 'Dots show your legal moves. If you have none, your turn is skipped.', 're.h3': 'Most discs when the board is full (or nobody can move) wins. Corners are valuable!',
    },
    id: {
      're.easySub': 'Mengambil apa saja', 're.mediumSub': 'Tahu sudut itu penting', 're.hardSub': 'Merencanakan 4 langkah', 're.pvpSub': 'Bergantian di satu perangkat',
      're.pass': '{p} tidak punya langkah dan dilewati', 're.pink': 'Merah muda', 're.cyan': 'Biru muda', 're.pinkWins': 'Merah muda menang {a}–{b}!', 're.cyanWins': 'Biru muda menang {a}–{b}!', 're.tie': 'Seri {a}–{b}',
      're.h1': 'Letakkan cakram sehingga mengapit barisan cakram lawan di antara dua cakrammu — semuanya berubah warna.',
      're.h2': 'Titik menunjukkan langkah sahmu. Jika tidak ada, giliranmu dilewati.', 're.h3': 'Cakram terbanyak saat papan penuh (atau tak ada yang bisa bergerak) menang. Sudut sangat berharga!',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 're.easySub' }, { id: 'medium', label: 'mode.medium', sub: 're.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 're.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 're.pvpSub' },
  ],
  hud: [{ id: 'me', label: 'hud.you' }, { id: 'op', label: 'hud.ai' }],
  howTo: ['re.h1', 're.h2', 're.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    if (pvp) { api.hudLabel('me', 're.pink'); api.hudLabel('op', 're.cyan'); }
    let b = start(), turn = 1, over = false, lastMove = -1;
    const board = api.el('div', 're-board');
    const cells = [];
    for (let i = 0; i < 64; i++) { const e = api.el('button', 're-sq'); e.type = 'button'; e.addEventListener('click', () => tap(i)); board.appendChild(e); cells.push(e); }
    api.stage.appendChild(board);
    const name = s => api.t(s > 0 ? 're.pink' : 're.cyan');
    function draw(flipped = []) {
      const lg = new Set(over || (!pvp && turn < 0) ? [] : legal(b, turn));
      for (let i = 0; i < 64; i++) {
        const e = cells[i];
        e.classList.toggle('hint', lg.has(i));
        e.classList.toggle('last', i === lastMove);
        if (b[i]) {
          let d = e.firstChild;
          if (!d) { d = api.el('span', 're-disc'); e.appendChild(d); }
          d.className = 're-disc ' + (b[i] > 0 ? 'p1' : 'p2') + (flipped.includes(i) ? ' flip' : '');
        } else e.innerHTML = '';
      }
      api.hud('me', b.filter(x => x > 0).length); api.hud('op', b.filter(x => x < 0).length);
      if (!over) api.status(pvp ? name(turn) : api.t(turn > 0 ? 'turn.you' : 'turn.ai'));
    }
    function move(i) {
      const f = flips(b, i, turn);
      b = play(b, i, turn); lastMove = i;
      api.sfx(turn > 0 ? 'place' : 'place2'); if (f.length >= 4) api.sfx('match');
      turn = -turn;
      draw(f);
      advance();
    }
    function advance() {
      if (!legal(b, turn).length) {
        if (!legal(b, -turn).length) return finish();
        api.toast(api.t('re.pass', { p: pvp ? name(turn) : api.t(turn > 0 ? 'hud.you' : 'hud.ai') }), { duration: 1600 });
        turn = -turn; draw();
      }
      if (!pvp && turn < 0) api.after(500, () => { if (!over) move(aiMove(b, -1, api.mode)); });
    }
    function tap(i) {
      if (over || !api.isPlaying() || (!pvp && turn < 0)) return;
      if (!flips(b, i, turn).length) { api.sfx('wrong'); return; }
      move(i);
    }
    function finish() {
      over = true;
      const a = b.filter(x => x > 0).length, c = b.filter(x => x < 0).length;
      const msg = a === c ? api.t('re.tie', { a, b: c }) : api.t(a > c ? 're.pinkWins' : 're.cyanWins', { a: Math.max(a, c), b: Math.min(a, c) });
      api.status(msg); draw();
      api.sfx(a === c ? 'draw' : (pvp || a > c) ? 'win' : 'lose');
      api.end({ won: pvp || a === c ? undefined : a > c, draw: a === c, title: pvp ? msg : null, message: msg, delay: 1000 });
    }
    draw();
    return {};
  },
});
