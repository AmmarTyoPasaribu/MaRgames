/* Connect Four — adds 3 AI levels (was a single depth-5 AI), who-starts option, undo in 2-player mode,
 * keyboard play (1–7), falling-disc animation and colour-blind friendly discs. */
import { boot } from '../core/shell.js';

const R = 6, C = 7;
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const idx = (r, c) => r * C + c;
export function dropRow(b, c) { for (let r = R - 1; r >= 0; r--) if (!b[idx(r, c)]) return r; return -1; }
export function findWin(b, r, c) {
  const p = b[idx(r, c)]; if (!p) return null;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [[r, c]];
    for (const s of [1, -1]) {
      let y = r + dr * s, x = c + dc * s;
      while (y >= 0 && y < R && x >= 0 && x < C && b[idx(y, x)] === p) { cells.push([y, x]); y += dr * s; x += dc * s; }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}
function evaluate(b, me) {
  const op = me === 1 ? 2 : 1;
  let s = 0;
  for (let r = 0; r < R; r++) if (b[idx(r, 3)] === me) s += 3; else if (b[idx(r, 3)] === op) s -= 3;
  const win = (cells) => {
    let m = 0, o = 0;
    for (const [y, x] of cells) { const v = b[idx(y, x)]; if (v === me) m++; else if (v === op) o++; }
    if (m && o) return 0;
    if (m === 3) return 5; if (m === 2) return 2;
    if (o === 3) return -6; if (o === 2) return -2;
    return 0;
  };
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const er = r + dr * 3, ec = c + dc * 3;
    if (er < 0 || er >= R || ec < 0 || ec >= C) continue;
    s += win([0, 1, 2, 3].map(k => [r + dr * k, c + dc * k]));
  }
  return s;
}
export function bestMove(b, me, depth) {
  const op = me === 1 ? 2 : 1;
  function ab(d, alpha, beta, turn, lastR, lastC) {
    if (lastR >= 0 && findWin(b, lastR, lastC)) return turn === me ? -100000 - d : 100000 + d;
    if (b.every(Boolean)) return 0;
    if (d === 0) return evaluate(b, me);
    let best = turn === me ? -Infinity : Infinity;
    for (const c of ORDER) {
      const r = dropRow(b, c); if (r < 0) continue;
      b[idx(r, c)] = turn;
      const v = ab(d - 1, alpha, beta, turn === me ? op : me, r, c);
      b[idx(r, c)] = 0;
      if (turn === me) { best = Math.max(best, v); alpha = Math.max(alpha, v); }
      else { best = Math.min(best, v); beta = Math.min(beta, v); }
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = -Infinity, moves = [];
  for (const c of ORDER) {
    const r = dropRow(b, c); if (r < 0) continue;
    b[idx(r, c)] = me;
    const v = ab(depth - 1, -Infinity, Infinity, op, r, c);
    b[idx(r, c)] = 0;
    if (v > best) { best = v; moves = [c]; } else if (v === best) moves.push(c);
  }
  return moves[Math.floor(Math.random() * moves.length)] ?? -1;
}

boot({
  id: 'connectfour',
  strings: {
    en: {
      'cf.easySub': 'Casual opponent', 'cf.mediumSub': 'Looks 4 moves ahead', 'cf.hardSub': 'Looks 7 moves ahead', 'cf.pvpSub': 'Pass the device',
      'cf.start': 'Who starts', 'cf.you': 'You', 'cf.ai': 'Opponent', 'cf.alt': 'Take turns',
      'cf.p1': 'Pink wins!', 'cf.p2': 'Cyan wins!', 'cf.turn1': 'Pink to move', 'cf.turn2': 'Cyan to move',
      'cf.h1': 'Drop discs into the columns. Four in a row — across, down or diagonally — wins.',
      'cf.h2': 'Tap a column or press 1–7. You play pink.', 'cf.h3': '2-player mode has undo (U).',
    },
    id: {
      'cf.easySub': 'Lawan santai', 'cf.mediumSub': 'Melihat 4 langkah ke depan', 'cf.hardSub': 'Melihat 7 langkah ke depan', 'cf.pvpSub': 'Bergantian di satu perangkat',
      'cf.start': 'Siapa mulai', 'cf.you': 'Kamu', 'cf.ai': 'Lawan', 'cf.alt': 'Bergantian',
      'cf.p1': 'Merah muda menang!', 'cf.p2': 'Biru muda menang!', 'cf.turn1': 'Giliran merah muda', 'cf.turn2': 'Giliran biru muda',
      'cf.h1': 'Jatuhkan cakram ke kolom. Empat sejajar — mendatar, menurun, atau diagonal — menang.',
      'cf.h2': 'Tap kolom atau tekan 1–7. Kamu bermain merah muda.', 'cf.h3': 'Mode 2 pemain punya urungkan (U).',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'cf.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'cf.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'cf.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'cf.pvpSub' },
  ],
  options: [{ id: 'start', type: 'select', label: 'cf.start', def: 'alt', choices: [{ id: 'you', label: 'cf.you' }, { id: 'ai', label: 'cf.ai' }, { id: 'alt', label: 'cf.alt' }] }],
  hud: [{ id: 'p1', label: 'hud.p1' }, { id: 'd', label: { en: 'Draws', id: 'Seri' } }, { id: 'p2', label: 'hud.p2' }],
  howTo: ['cf.h1', 'cf.h2', 'cf.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    const depth = { easy: 2, medium: 4, hard: 7 }[api.mode];
    const ex = api.data().extra;
    const tally = (ex.tally && ex.tally[api.mode]) || { p1: 0, p2: 0, d: 0, n: 0 };
    let turn = api.options.start === 'ai' ? 2 : api.options.start === 'you' ? 1 : (tally.n % 2 ? 2 : 1);
    const b = Array(R * C).fill(0), history = [];
    let over = false, thinking = false;
    const board = api.el('div', 'cf-board');
    const cells = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const cell = api.el('button', 'cf-cell'); cell.type = 'button'; cell.dataset.c = c;
      cell.setAttribute('aria-label', `${c + 1}`);
      cell.addEventListener('click', () => human(c));
      board.appendChild(cell); cells.push(cell);
    }
    api.stage.appendChild(board);
    board.addEventListener('pointerover', e => { const t = e.target.closest('.cf-cell'); board.dataset.hover = t ? t.dataset.c : ''; });
    board.addEventListener('pointerleave', () => { board.dataset.hover = ''; });
    const hud = () => { api.hud('p1', tally.p1); api.hud('p2', tally.p2); api.hud('d', tally.d); };
    if (!pvp) { api.hudLabel('p1', 'hud.you'); api.hudLabel('p2', 'hud.ai'); }
    hud();
    function status() {
      if (over) return;
      board.dataset.turn = turn;
      api.status(pvp ? api.t(turn === 1 ? 'cf.turn1' : 'cf.turn2') : api.t(turn === 1 ? 'turn.you' : 'turn.ai'));
    }
    function drop(c) {
      const r = dropRow(b, c); if (r < 0) return false;
      b[idx(r, c)] = turn; history.push([r, c]);
      const disc = api.el('span', `cf-disc p${turn}`);
      disc.style.setProperty('--fall', r + 1);
      cells[idx(r, c)].appendChild(disc);
      api.sfx(turn === 1 ? 'place' : 'place2'); api.haptic(10);
      const w = findWin(b, r, c);
      if (w) { finish(turn, w); return true; }
      if (b.every(Boolean)) { finish(0); return true; }
      turn = turn === 1 ? 2 : 1; status();
      if (!pvp && turn === 2) aiTurn();
      return true;
    }
    function aiTurn() {
      thinking = true;
      api.after(350, () => {
        let c;
        if (api.mode === 'easy' && Math.random() < 0.35) { const free = ORDER.filter(x => dropRow(b, x) >= 0); c = free[Math.floor(Math.random() * free.length)]; }
        else c = bestMove(b, 2, depth);
        thinking = false;
        if (!over && c >= 0) drop(c);
      });
    }
    function human(c) {
      if (over || thinking || !api.isPlaying() || (!pvp && turn === 2)) return;
      drop(c);
    }
    function undo() {
      if (!pvp || over || !history.length) return;
      const [r, c] = history.pop();
      b[idx(r, c)] = 0; cells[idx(r, c)].innerHTML = '';
      turn = turn === 1 ? 2 : 1; status(); api.sfx('rotate');
    }
    function finish(p, cellsWin) {
      over = true; tally.n++;
      if (p === 0) tally.d++; else tally['p' + p]++;
      api.saveExtra({ tally: { ...(api.data().extra.tally || {}), [api.mode]: tally } });
      hud(); api.status('');
      if (cellsWin) cellsWin.forEach(([y, x]) => cells[idx(y, x)].classList.add('win'));
      board.dataset.turn = '';
      if (pvp) { api.sfx(p ? 'win' : 'draw'); api.end({ draw: !p, title: p ? api.t(p === 1 ? 'cf.p1' : 'cf.p2') : null, delay: 1000 }); }
      else { api.sfx(!p ? 'draw' : p === 1 ? 'win' : 'lose'); api.end({ won: p ? p === 1 : undefined, draw: !p, delay: 1000 }); }
    }
    api.onKey(e => {
      if (e.key >= '1' && e.key <= '7') human(+e.key - 1);
      if (e.key === 'u' || e.key === 'U') undo();
    });
    if (pvp) { const u = api.button('undo', 'btn.undo', undo, 'ctrl-btn--wide'); u.innerHTML += `<span class="ctrl-text">${api.t('btn.undo')}</span>`; api.controls.appendChild(u); }
    status();
    if (!pvp && turn === 2) aiTurn();
    return {};
  },
});
