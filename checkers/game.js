/* Orbit Checkers — English draughts: forced captures, multi-jumps, kings; AI (minimax) or 2 players.
 * Board: 64 squares, pieces: 1 = player man (moves up), 2 = player king, -1 = AI man, -2 = AI king. */
import { boot } from '../core/shell.js';

const R = i => i >> 3, C = i => i & 7, at = (r, c) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);

export function initial() {
  const b = Array(64).fill(0);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2) { if (r < 3) b[r * 8 + c] = -1; else if (r > 4) b[r * 8 + c] = 1; }
  return b;
}
const dirsFor = p => Math.abs(p) === 2 ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : p > 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];

/** All legal moves for side (1 or -1). Each move: { path: [squares], caps: [squares] }. Captures are mandatory. */
export function moves(b, side) {
  const caps = [], simple = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || Math.sign(p) !== side) continue;
    const jumps = [];
    (function jump(sq, piece, path, taken) {
      let more = false;
      for (const [dr, dc] of dirsFor(piece)) {
        const mid = at(R(sq) + dr, C(sq) + dc), to = at(R(sq) + 2 * dr, C(sq) + 2 * dc);
        if (mid < 0 || to < 0 || !b[mid] || Math.sign(b[mid]) === side || taken.includes(mid) || (b[to] && to !== i)) continue;
        more = true;
        const promote = Math.abs(piece) === 1 && (side > 0 ? R(to) === 0 : R(to) === 7);
        if (promote) jumps.push({ path: [...path, to], caps: [...taken, mid] });
        else jump(to, piece, [...path, to], [...taken, mid]);
      }
      if (!more && taken.length) jumps.push({ path, caps: taken });
    })(i, p, [i], []);
    caps.push(...jumps);
    if (!caps.length) for (const [dr, dc] of dirsFor(p)) { const to = at(R(i) + dr, C(i) + dc); if (to >= 0 && !b[to]) simple.push({ path: [i, to], caps: [] }); }
  }
  return caps.length ? caps : simple;
}
export function apply(b, m) {
  const n = b.slice(), from = m.path[0], to = m.path[m.path.length - 1];
  let p = n[from]; n[from] = 0;
  for (const c of m.caps) n[c] = 0;
  if (p === 1 && R(to) === 0) p = 2; if (p === -1 && R(to) === 7) p = -2;
  n[to] = p;
  return n;
}
function evaluate(b, side) {
  let s = 0;
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p) continue;
    const v = Math.abs(p) === 2 ? 175 : 100 + (p > 0 ? 7 - R(i) : R(i)) * 4 + ((C(i) === 0 || C(i) === 7) ? 4 : 0);
    s += Math.sign(p) === side ? v : -v;
  }
  return s;
}
export function bestMove(b, side, depth) {
  function nm(bb, s, d, a, be) {
    const ms = moves(bb, s);
    if (!ms.length) return -10000 - d;
    if (d === 0) return evaluate(bb, s);
    for (const m of ms) { const v = -nm(apply(bb, m), -s, d - 1, -be, -a); if (v > a) a = v; if (a >= be) break; }
    return a;
  }
  let best = -Infinity, pick = [];
  for (const m of moves(b, side)) {
    const v = -nm(apply(b, m), -side, depth - 1, -Infinity, Infinity) + Math.random() * 0.5;
    if (v > best) { best = v; pick = [m]; }
  }
  return pick[0];
}

boot({
  id: 'checkers',
  strings: {
    en: {
      'ck.easySub': 'Plays loosely', 'ck.mediumSub': 'Looks 4 moves ahead', 'ck.hardSub': 'Looks 6 moves ahead', 'ck.pvpSub': 'Pass the device',
      'ck.must': 'You must capture!', 'ck.pink': 'Pink', 'ck.cyan': 'Cyan', 'ck.pinkWins': 'Pink wins!', 'ck.cyanWins': 'Cyan wins!', 'ck.noMoves': 'No moves left',
      'ck.h1': 'Move diagonally forward on the dark squares. Kings move both ways.', 'ck.h2': 'Jump over an enemy piece to capture it. Captures are compulsory and can chain.',
      'ck.h3': 'Reach the far row to crown a king. Take all enemy pieces — or block them — to win.',
    },
    id: {
      'ck.easySub': 'Main santai', 'ck.mediumSub': 'Melihat 4 langkah ke depan', 'ck.hardSub': 'Melihat 6 langkah ke depan', 'ck.pvpSub': 'Bergantian di satu perangkat',
      'ck.must': 'Kamu wajib makan!', 'ck.pink': 'Merah muda', 'ck.cyan': 'Biru muda', 'ck.pinkWins': 'Merah muda menang!', 'ck.cyanWins': 'Biru muda menang!', 'ck.noMoves': 'Tidak ada langkah tersisa',
      'ck.h1': 'Bergerak diagonal ke depan di kotak gelap. Raja bisa maju dan mundur.', 'ck.h2': 'Lompati bidak lawan untuk memakannya. Makan wajib dan bisa beruntun.',
      'ck.h3': 'Capai baris terjauh untuk menjadi raja. Habisi atau kunci semua bidak lawan untuk menang.',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'ck.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'ck.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'ck.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'ck.pvpSub' },
  ],
  hud: [{ id: 'me', label: 'hud.you' }, { id: 'op', label: 'hud.ai' }],
  howTo: ['ck.h1', 'ck.h2', 'ck.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    if (pvp) { api.hudLabel('me', 'ck.pink'); api.hudLabel('op', 'ck.cyan'); }
    const depth = { easy: 2, medium: 4, hard: 6 }[api.mode];
    let b = initial(), turn = 1, sel = -1, opts = [], over = false, last = null, history = [];
    const board = api.el('div', 'ck-board');
    const sq = [];
    for (let i = 0; i < 64; i++) {
      const e = api.el('button', 'ck-sq ' + ((R(i) + C(i)) % 2 ? 'dark' : 'light'));
      e.type = 'button'; e.addEventListener('click', () => tap(i));
      board.appendChild(e); sq.push(e);
    }
    api.stage.appendChild(board);
    if (pvp) { const u = api.button('undo', 'btn.undo', undo, 'ctrl-btn--wide'); u.innerHTML += `<span class="ctrl-text">${api.t('btn.undo')}</span>`; api.controls.appendChild(u); }

    function draw() {
      const legal = !over ? moves(b, turn) : [];
      const movable = new Set(legal.map(m => m.path[0]));
      for (let i = 0; i < 64; i++) {
        const p = b[i], e = sq[i];
        e.classList.toggle('sel', i === sel);
        e.classList.toggle('tgt', opts.some(m => m.path[m.path.length - 1] === i));
        e.classList.toggle('last', !!last && last.path.includes(i));
        e.classList.toggle('can', (pvp || turn === 1) && movable.has(i) && sel < 0);
        e.innerHTML = p ? `<span class="ck-pc ${p > 0 ? 'p1' : 'p2'} ${Math.abs(p) === 2 ? 'king' : ''}"></span>` : '';
      }
      api.hud('me', b.filter(p => p > 0).length); api.hud('op', b.filter(p => p < 0).length);
      if (!over) {
        const mustCap = legal.length && legal[0].caps.length;
        api.status((pvp ? api.t(turn > 0 ? 'ck.pink' : 'ck.cyan') + ' · ' : (turn > 0 ? api.t('turn.you') : api.t('turn.ai'))) + (mustCap && (pvp || turn > 0) ? ' — ' + api.t('ck.must') : ''));
      }
    }
    function doMove(m) {
      history.push({ b, turn, last });
      b = apply(b, m); last = m; sel = -1; opts = [];
      api.sfx(m.caps.length ? 'hit' : 'place'); if (m.caps.length > 1) api.sfx('match');
      turn = -turn;
      draw();
      if (!moves(b, turn).length) return finish(-turn);
      if (!pvp && turn === -1) api.after(450, () => { if (!over) doMove(bestMove(b, -1, depth)); });
    }
    function tap(i) {
      if (over || !api.isPlaying() || (!pvp && turn !== 1)) return;
      const hit = opts.filter(m => m.path[m.path.length - 1] === i);
      if (hit.length) { hit.sort((a, c) => c.caps.length - a.caps.length); return doMove(hit[0]); }
      const legal = moves(b, turn).filter(m => m.path[0] === i);
      if (legal.length) { sel = i; opts = legal; api.sfx('tap'); }
      else { sel = -1; opts = []; if (b[i] && Math.sign(b[i]) === turn) { api.sfx('wrong'); api.toast(api.t('ck.must'), { duration: 1200 }); } }
      draw();
    }
    function undo() {
      if (!history.length || over) return;
      ({ b, turn, last } = history.pop()); sel = -1; opts = []; api.sfx('rotate'); draw();
    }
    function finish(winner) {
      over = true; api.status(api.t('ck.noMoves')); draw();
      if (pvp) { api.sfx('win'); api.end({ title: api.t(winner > 0 ? 'ck.pinkWins' : 'ck.cyanWins'), delay: 900 }); }
      else { api.sfx(winner > 0 ? 'win' : 'lose'); api.end({ won: winner > 0, delay: 900 }); }
    }
    draw();
    return {};
  },
});
