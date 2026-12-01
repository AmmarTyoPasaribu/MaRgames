/* Star Switch — Lights Out. Each tap toggles a star and its neighbours; light every star.
 * Puzzles are made by random presses (always solvable); hints come from a GF(2) solver. */
import { boot } from '../core/shell.js';

export function press(b, n, i) {
  const r = Math.floor(i / n), c = i % n;
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = r + dr, x = c + dc; if (y >= 0 && y < n && x >= 0 && x < n) b[y * n + x] ^= 1; }
}
/** Solve over GF(2): which cells to press so every star is lit (state 1). Returns array of 0/1 or null. */
export function solve(b, n) {
  const N = n * n, M = [];
  for (let i = 0; i < N; i++) {
    const row = Array(N + 1).fill(0);
    const r = Math.floor(i / n), c = i % n;
    for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = r + dr, x = c + dc; if (y >= 0 && y < n && x >= 0 && x < n) row[y * n + x] = 1; }
    row[N] = 1 ^ b[i];
    M.push(row);
  }
  const where = Array(N).fill(-1);
  let row = 0;
  for (let col = 0; col < N && row < N; col++) {
    let piv = -1; for (let r = row; r < N; r++) if (M[r][col]) { piv = r; break; }
    if (piv < 0) continue;
    [M[row], M[piv]] = [M[piv], M[row]];
    for (let r = 0; r < N; r++) if (r !== row && M[r][col]) for (let k = col; k <= N; k++) M[r][k] ^= M[row][k];
    where[col] = row; row++;
  }
  for (let r = row; r < N; r++) if (M[r][N]) return null;
  return where.map(w => (w >= 0 ? M[w][N] : 0));
}

boot({
  id: 'lightsout',
  strings: {
    en: {
      'lo.s3': '3 × 3', 'lo.s3Sub': 'A gentle start', 'lo.s5': '5 × 5', 'lo.s5Sub': 'The classic', 'lo.s7': '7 × 7', 'lo.s7Sub': 'Galaxy-sized',
      'lo.done': 'Every star is shining!', 'lo.h1': 'Tapping a cell flips it and its four neighbours between dark and lit.',
      'lo.h2': 'Light up every star in as few taps as possible.', 'lo.h3': 'Stuck? The hint shows one tap from a known solution (+1 move).',
    },
    id: {
      'lo.s3': '3 × 3', 'lo.s3Sub': 'Awal yang ringan', 'lo.s5': '5 × 5', 'lo.s5Sub': 'Klasik', 'lo.s7': '7 × 7', 'lo.s7Sub': 'Seukuran galaksi',
      'lo.done': 'Semua bintang bersinar!', 'lo.h1': 'Tap sel untuk membalik sel itu dan empat tetangganya antara gelap dan menyala.',
      'lo.h2': 'Nyalakan semua bintang dengan tap sesedikit mungkin.', 'lo.h3': 'Buntu? Petunjuk menunjukkan satu tap dari solusi (+1 langkah).',
    },
  },
  modes: [{ id: '5', label: 'lo.s5', sub: 'lo.s5Sub' }, { id: '3', label: 'lo.s3', sub: 'lo.s3Sub' }, { id: '7', label: 'lo.s7', sub: 'lo.s7Sub' }],
  hud: [{ id: 'moves', label: 'hud.moves' }, { id: 'lit', label: { en: 'Lit', id: 'Menyala' } }],
  howTo: ['lo.h1', 'lo.h2', 'lo.h3'],
  pausable: false,
  create(api) {
    const n = +api.mode;
    const b = Array(n * n).fill(1);
    do { for (let k = 0; k < n * n * 0.6; k++) press(b, n, Math.floor(Math.random() * n * n)); } while (b.every(Boolean));
    let moves = 0, done = false;
    const board = api.el('div', 'lo-board board-fit');
    board.style.setProperty('--n', n);
    const cells = b.map((_, i) => {
      const e = api.el('button', 'lo-cell', '<span class="lo-star"></span>'); e.type = 'button';
      e.addEventListener('click', () => tap(i));
      board.appendChild(e); return e;
    });
    api.stage.appendChild(board);
    const hintB = api.button('bulb', 'btn.hint', hint, 'ctrl-btn--wide'); hintB.innerHTML += `<span class="ctrl-text">${api.t('btn.hint')}</span>`;
    api.controls.appendChild(hintB);
    function draw() { cells.forEach((e, i) => e.classList.toggle('on', !!b[i])); api.hud('moves', moves); api.hud('lit', `${b.filter(Boolean).length}/${n * n}`); }
    function tap(i) {
      if (done || !api.isPlaying()) return;
      cells.forEach(e => e.classList.remove('hint'));
      press(b, n, i); moves++; api.tone(b[i] ? 660 : 440, 0.08, 'triangle', 0.1);
      draw();
      if (b.every(Boolean)) { done = true; board.classList.add('won'); api.sfx('win'); api.end({ score: moves, won: true, message: 'lo.done', delay: 900 }); }
    }
    function hint() {
      if (done) return;
      const s = solve(b, n); if (!s) return;
      const i = s.findIndex(Boolean); if (i < 0) return;
      cells[i].classList.add('hint'); moves++; api.sfx('coin'); draw();
    }
    let focus = 0;
    api.onKey(e => {
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
      if (mv) { e.preventDefault(); focus = Math.max(0, Math.min(n * n - 1, focus + mv)); cells[focus].focus(); }
    });
    draw();
    return {};
  },
});
