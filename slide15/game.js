/* Slide 15 — sliding tile puzzle (3×3 to 5×5). Shuffles are made from legal moves, so every puzzle is solvable. */
import { boot } from '../core/shell.js';
import { swipe } from '../core/canvas.js';

export function shuffled(n, steps = n * n * 40, r = Math.random) {
  const t = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));
  let gap = n * n - 1, prev = -1;
  for (let s = 0; s < steps; s++) {
    const gr = Math.floor(gap / n), gc = gap % n;
    const opts = [[gr - 1, gc], [gr + 1, gc], [gr, gc - 1], [gr, gc + 1]].filter(([a, b]) => a >= 0 && a < n && b >= 0 && b < n).map(([a, b]) => a * n + b).filter(x => x !== prev);
    const pick = opts[Math.floor(r() * opts.length)];
    [t[gap], t[pick]] = [t[pick], t[gap]]; prev = gap; gap = pick;
  }
  return t;
}
export const solved = t => t.every((v, i) => v === (i + 1) % t.length);

boot({
  id: 'slide15',
  strings: {
    en: {
      's1.s3': '3 × 3', 's1.s3Sub': '8 tiles · warm-up', 's1.s4': '4 × 4', 's1.s4Sub': 'The classic 15 puzzle', 's1.s5': '5 × 5', 's1.s5Sub': '24 tiles · marathon',
      's1.done': 'In order!', 's1.h1': 'Slide tiles into the gap to put them in order 1, 2, 3… with the gap last.',
      's1.h2': 'Tap a tile in the same row or column as the gap to slide a whole line, or swipe / use the arrow keys.',
      's1.h3': 'Fewest moves wins.',
    },
    id: {
      's1.s3': '3 × 3', 's1.s3Sub': '8 ubin · pemanasan', 's1.s4': '4 × 4', 's1.s4Sub': 'Puzzle 15 klasik', 's1.s5': '5 × 5', 's1.s5Sub': '24 ubin · maraton',
      's1.done': 'Berurutan!', 's1.h1': 'Geser ubin ke celah untuk mengurutkannya 1, 2, 3… dengan celah di akhir.',
      's1.h2': 'Tap ubin sebaris atau sekolom dengan celah untuk menggeser satu deret, atau swipe / pakai tombol panah.',
      's1.h3': 'Langkah paling sedikit menang.',
    },
  },
  modes: [{ id: '4', label: 's1.s4', sub: 's1.s4Sub' }, { id: '3', label: 's1.s3', sub: 's1.s3Sub' }, { id: '5', label: 's1.s5', sub: 's1.s5Sub' }],
  hud: [{ id: 'moves', label: 'hud.moves' }, { id: 'time', label: 'hud.time' }],
  howTo: ['s1.h1', 's1.h2', 's1.h3'],
  create(api) {
    const n = +api.mode;
    let t; do { t = shuffled(n); } while (solved(t));
    let moves = 0, done = false;
    const board = api.el('div', 's1-board board-fit');
    board.style.setProperty('--n', n);
    const els = {};
    for (let v = 1; v < n * n; v++) {
      const e = api.el('button', 's1-tile', `<span>${v}</span>`); e.type = 'button';
      const r = Math.floor((v - 1) / n), c = (v - 1) % n;
      e.style.setProperty('--hue', 200 + (v / (n * n)) * 140);
      e.style.backgroundPosition = `${c / (n - 1) * 100}% ${r / (n - 1) * 100}%`;
      e.addEventListener('click', () => tap(t.indexOf(v)));
      board.appendChild(e); els[v] = e;
    }
    api.stage.appendChild(board);
    function draw() {
      t.forEach((v, i) => { if (!v) return; const e = els[v]; e.style.setProperty('--r', Math.floor(i / n)); e.style.setProperty('--c', i % n); e.classList.toggle('home', v === i + 1); });
      api.hud('moves', moves);
    }
    function slideFrom(i) {
      const gap = t.indexOf(0), gr = Math.floor(gap / n), gc = gap % n, r = Math.floor(i / n), c = i % n;
      if (r !== gr && c !== gc) return false;
      const step = r === gr ? Math.sign(c - gc) : Math.sign(r - gr) * n;
      let g = gap;
      while (g !== i) { const nx = g + step; [t[g], t[nx]] = [t[nx], t[g]]; g = nx; moves++; }
      return true;
    }
    function tap(i) {
      if (done || !api.isPlaying()) return;
      if (!slideFrom(i)) { api.sfx('wrong'); return; }
      api.sfx('move'); draw(); check();
    }
    function dir(d) {
      const gap = t.indexOf(0), gr = Math.floor(gap / n), gc = gap % n;
      // move the tile that sits opposite to the swipe direction into the gap
      const from = { left: [gr, gc + 1], right: [gr, gc - 1], up: [gr + 1, gc], down: [gr - 1, gc] }[d];
      if (from[0] < 0 || from[0] >= n || from[1] < 0 || from[1] >= n) return;
      tap(from[0] * n + from[1]);
    }
    function check() {
      if (!solved(t)) return;
      done = true; board.classList.add('won'); api.sfx('win');
      api.end({ score: moves, won: true, message: 's1.done', stats: [['hud.time', api.fmtTime(api.elapsed())]], delay: 800 });
    }
    api.onKey(e => { const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key]; if (d) { e.preventDefault(); dir(d); } });
    const un = swipe(board, dir, { threshold: 20 });
    api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00');
    draw();
    return { destroy: un };
  },
});
