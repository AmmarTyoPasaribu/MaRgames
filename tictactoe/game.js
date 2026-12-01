/* Tic Tac Toe — fixes: AI is no longer always unbeatable (3 levels), wins vs AI are tracked separately from
 * 2-player games, corrupted saved stats can't crash the page. Adds "who starts" option and win-line animation. */
import { boot } from '../core/shell.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function winner(b) {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return { p: b[l[0]], line: l };
  return b.every(Boolean) ? { p: 'draw' } : null;
}
function minimax(b, me, turn, depth) {
  const w = winner(b);
  if (w) return w.p === 'draw' ? 0 : (w.p === me ? 10 - depth : depth - 10);
  let best = turn === me ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = turn;
    const v = minimax(b, me, turn === 'X' ? 'O' : 'X', depth + 1);
    b[i] = null;
    best = turn === me ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}
export function aiMove(b, me, level) {
  const free = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
  const random = () => free[Math.floor(Math.random() * free.length)];
  const mistake = { easy: 0.65, medium: 0.25, hard: 0 }[level];
  if (Math.random() < mistake) return random();
  let best = -Infinity, moves = [];
  for (const i of free) {
    b[i] = me;
    const v = minimax(b, me, me === 'X' ? 'O' : 'X', 1);
    b[i] = null;
    if (v > best) { best = v; moves = [i]; } else if (v === best) moves.push(i);
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

boot({
  id: 'tictactoe',
  strings: {
    en: {
      'tt.easySub': 'Makes plenty of mistakes', 'tt.mediumSub': 'Solid but beatable', 'tt.hardSub': 'Perfect play — can you draw?', 'tt.pvpSub': 'Pass the device',
      'tt.start': 'Who starts', 'tt.startYou': 'You', 'tt.startAi': 'Opponent', 'tt.startAlt': 'Take turns',
      'tt.xWins': '✕ wins!', 'tt.oWins': '◯ wins!', 'tt.turnX': '✕ to move', 'tt.turnO': '◯ to move',
      'tt.h1': 'Place three of your marks in a row — across, down or diagonally.', 'tt.h2': 'You play ✕. In 2-player mode, take turns on the same device.',
      'tt.h3': 'Keyboard: number keys 1–9 match the grid like a phone keypad.',
    },
    id: {
      'tt.easySub': 'Sering membuat kesalahan', 'tt.mediumSub': 'Lumayan tapi bisa dikalahkan', 'tt.hardSub': 'Main sempurna — bisakah kamu seri?', 'tt.pvpSub': 'Bergantian di satu perangkat',
      'tt.start': 'Siapa mulai', 'tt.startYou': 'Kamu', 'tt.startAi': 'Lawan', 'tt.startAlt': 'Bergantian',
      'tt.xWins': '✕ menang!', 'tt.oWins': '◯ menang!', 'tt.turnX': 'Giliran ✕', 'tt.turnO': 'Giliran ◯',
      'tt.h1': 'Susun tiga tandamu sejajar — mendatar, menurun, atau diagonal.', 'tt.h2': 'Kamu bermain ✕. Di mode 2 pemain, bergantian di perangkat yang sama.',
      'tt.h3': 'Keyboard: tombol angka 1–9 sesuai posisi grid.',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'tt.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'tt.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'tt.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'tt.pvpSub' },
  ],
  options: [{ id: 'start', type: 'select', label: 'tt.start', def: 'alt', choices: [{ id: 'you', label: 'tt.startYou' }, { id: 'ai', label: 'tt.startAi' }, { id: 'alt', label: 'tt.startAlt' }] }],
  hud: [{ id: 'x', label: { en: '✕', id: '✕' } }, { id: 'd', label: { en: 'Draws', id: 'Seri' } }, { id: 'o', label: { en: '◯', id: '◯' } }],
  howTo: ['tt.h1', 'tt.h2', 'tt.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    const ex = api.data().extra;
    const tally = ex.tally && ex.tally[api.mode] ? ex.tally[api.mode] : { x: 0, o: 0, d: 0, n: 0 };
    let first = api.options.start === 'ai' ? 'O' : api.options.start === 'you' ? 'X' : (tally.n % 2 ? 'O' : 'X');
    const b = Array(9).fill(null);
    let turn = first, over = false;
    const board = api.el('div', 'tt-board board-fit');
    const cells = [];
    for (let i = 0; i < 9; i++) {
      const c = api.el('button', 'tt-cell'); c.type = 'button';
      c.setAttribute('aria-label', String(i + 1));
      c.addEventListener('click', () => human(i));
      board.appendChild(c); cells.push(c);
    }
    const svgLine = api.el('div', 'tt-line');
    board.appendChild(svgLine);
    api.stage.appendChild(board);
    const updHud = () => { api.hud('x', tally.x); api.hud('o', tally.o); api.hud('d', tally.d); };
    updHud();

    const mark = p => p === 'X'
      ? '<svg viewBox="0 0 100 100" class="tt-x"><path d="M24 24L76 76M76 24L24 76"/></svg>'
      : '<svg viewBox="0 0 100 100" class="tt-o"><circle cx="50" cy="50" r="28"/></svg>';
    function status() {
      if (over) return;
      if (pvp) api.status(api.t(turn === 'X' ? 'tt.turnX' : 'tt.turnO'));
      else api.status(api.t(turn === 'X' ? 'turn.you' : 'turn.ai'));
    }
    function place(i) {
      b[i] = turn; cells[i].innerHTML = mark(turn); cells[i].disabled = true;
      api.sfx(turn === 'X' ? 'place' : 'place2');
      const w = winner(b);
      if (w) return finish(w);
      turn = turn === 'X' ? 'O' : 'X';
      status();
      if (!pvp && turn === 'O') { board.classList.add('wait'); api.after(380 + Math.random() * 250, () => { board.classList.remove('wait'); place(aiMove(b, 'O', api.mode)); }); }
    }
    function human(i) {
      if (over || b[i] || (!pvp && turn === 'O') || !api.isPlaying()) return;
      place(i);
    }
    function finish(w) {
      over = true;
      tally.n++;
      if (w.p === 'draw') tally.d++; else tally[w.p.toLowerCase()]++;
      api.saveExtra({ tally: { ...(api.data().extra.tally || {}), [api.mode]: tally } });
      updHud();
      if (w.line) {
        w.line.forEach(i => cells[i].classList.add('win'));
        const [a, , c] = w.line;
        svgLine.style.cssText = `--x1:${a % 3};--y1:${Math.floor(a / 3)};--x2:${c % 3};--y2:${Math.floor(c / 3)}`;
        svgLine.classList.add('on');
      }
      api.status('');
      if (pvp) {
        api.sfx(w.p === 'draw' ? 'draw' : 'win');
        api.end({ won: undefined, draw: w.p === 'draw', title: w.p === 'draw' ? null : api.t(w.p === 'X' ? 'tt.xWins' : 'tt.oWins'), delay: 900 });
      } else {
        const won = w.p === 'X';
        api.sfx(w.p === 'draw' ? 'draw' : won ? 'win' : 'lose');
        api.end({ won: w.p === 'draw' ? undefined : won, draw: w.p === 'draw', delay: 900 });
      }
    }
    api.onKey(e => {
      const map = { 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 };
      if (e.key in map) human(map[e.key]);
    });
    status();
    if (!pvp && turn === 'O') api.after(450, () => place(aiMove(b, 'O', api.mode)));
    return {};
  },
});
