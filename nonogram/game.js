/* Pixel Nebula — nonograms. Every generated puzzle is solvable by pure line logic (so it is also unique). */
import { boot } from '../core/shell.js';

export const clues = line => { const out = []; let n = 0; for (const v of line) { if (v) n++; else if (n) { out.push(n); n = 0; } } if (n) out.push(n); return out.length ? out : [0]; };

/** Deduce a line: cells 1 filled, 0 empty, -1 unknown. Returns new array or null if contradiction. */
function solveLine(cl, cells) {
  const n = cells.length, blocks = cl[0] === 0 ? [] : cl;
  const can1 = Array(n).fill(false), can0 = Array(n).fill(false);
  let any = false;
  const cur = Array(n).fill(0);
  (function place(bi, start) {
    if (bi === blocks.length) {
      for (let i = start; i < n; i++) if (cells[i] === 1) return;
      any = true;
      for (let i = 0; i < n; i++) { const v = i < start ? cur[i] : 0; if (v) can1[i] = true; else can0[i] = true; }
      return;
    }
    const len = blocks[bi], rest = blocks.slice(bi + 1).reduce((a, b) => a + b + 1, 0);
    for (let s = start; s + len + rest <= n; s++) {
      if (s > start && cells[s - 1] === 1) break;
      let ok = true;
      for (let k = s; k < s + len; k++) if (cells[k] === 0) { ok = false; break; }
      if (ok && s + len < n && cells[s + len] === 1) ok = false;
      if (ok) {
        for (let k = start; k < s; k++) cur[k] = 0;
        for (let k = s; k < s + len; k++) cur[k] = 1;
        if (s + len < n) cur[s + len] = 0;
        place(bi + 1, Math.min(n, s + len + 1));
      }
      if (cells[s] === 1) break;
    }
  })(0, 0);
  if (!any) return null;
  return cells.map((v, i) => (v !== -1 ? v : can1[i] && !can0[i] ? 1 : can0[i] && !can1[i] ? 0 : -1));
}

export function logicSolvable(sol) {
  const n = sol.length;
  const rc = sol.map(clues), cc = sol[0].map((_, c) => clues(sol.map(r => r[c])));
  const g = Array.from({ length: n }, () => Array(n).fill(-1));
  for (let changed = true; changed;) {
    changed = false;
    for (let r = 0; r < n; r++) { const res = solveLine(rc[r], g[r]); if (!res) return false; res.forEach((v, c) => { if (v !== g[r][c]) { g[r][c] = v; changed = true; } }); }
    for (let c = 0; c < n; c++) { const res = solveLine(cc[c], g.map(r => r[c])); if (!res) return false; res.forEach((v, r) => { if (v !== g[r][c]) { g[r][c] = v; changed = true; } }); }
  }
  return g.every((row, r) => row.every((v, c) => v === sol[r][c]));
}

export function makePuzzle(n) {
  for (let attempt = 0; attempt < 400; attempt++) {
    let g = Array.from({ length: n }, () => Array.from({ length: n }, () => (Math.random() < 0.5 ? 1 : 0)));
    // smooth into blobs (looks like pictures, solves better)
    g = g.map((row, r) => row.map((v, c) => {
      let s = v * 2; for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) s += g[r + dr]?.[c + dc] || 0;
      return s >= 3 ? 1 : 0;
    }));
    const filled = g.flat().filter(Boolean).length;
    if (filled < n * n * 0.35 || filled > n * n * 0.65) continue;
    if (logicSolvable(g)) return g;
  }
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => ((r + c) % 2 ? 1 : 0)));
}

boot({
  id: 'nonogram',
  strings: {
    en: {
      'ng.s5': '5 × 5', 'ng.s5Sub': 'Quick warm-up', 'ng.s10': '10 × 10', 'ng.s10Sub': 'Classic size', 'ng.s15': '15 × 15', 'ng.s15Sub': 'Big picture',
      'ng.fill': 'Fill', 'ng.mark': 'Mark ✕', 'ng.done': 'Picture complete!',
      'ng.h1': 'Numbers show the runs of filled cells in each row and column, in order.', 'ng.h2': 'Fill cells to match every clue. Mark cells you know are empty with ✕.',
      'ng.h3': 'Drag to fill several cells at once. Every puzzle can be solved with logic alone. Hint: +20 s.',
    },
    id: {
      'ng.s5': '5 × 5', 'ng.s5Sub': 'Pemanasan cepat', 'ng.s10': '10 × 10', 'ng.s10Sub': 'Ukuran klasik', 'ng.s15': '15 × 15', 'ng.s15Sub': 'Gambar besar',
      'ng.fill': 'Isi', 'ng.mark': 'Tandai ✕', 'ng.done': 'Gambar selesai!',
      'ng.h1': 'Angka menunjukkan deretan sel terisi di setiap baris dan kolom, berurutan.', 'ng.h2': 'Isi sel agar sesuai semua petunjuk. Tandai sel yang pasti kosong dengan ✕.',
      'ng.h3': 'Seret untuk mengisi banyak sel sekaligus. Setiap puzzle bisa diselesaikan dengan logika. Petunjuk: +20 dtk.',
    },
  },
  modes: [{ id: '5', label: 'ng.s5', sub: 'ng.s5Sub' }, { id: '10', label: 'ng.s10', sub: 'ng.s10Sub' }, { id: '15', label: 'ng.s15', sub: 'ng.s15Sub' }],
  hud: [{ id: 'time', label: 'hud.time' }],
  howTo: ['ng.h1', 'ng.h2', 'ng.h3'],
  create(api) {
    const n = +api.mode;
    const sol = makePuzzle(n);
    const rc = sol.map(clues), cc = sol[0].map((_, c) => clues(sol.map(r => r[c])));
    const st = Array.from({ length: n }, () => Array(n).fill(0)); // 0 empty, 1 filled, 2 marked
    let mode = 1, hints = 0, done = false;
    const maxRow = Math.max(...rc.map(x => x.length)), maxCol = Math.max(...cc.map(x => x.length));
    const board = api.el('div', 'ng-board');
    board.style.setProperty('--n', n); board.style.setProperty('--rcw', maxRow); board.style.setProperty('--cch', maxCol);
    board.innerHTML = '<div class="ng-corner"></div>' +
      `<div class="ng-cols">${cc.map((cl, c) => `<div class="ng-cc" data-c="${c}">${cl.map(v => `<span>${v}</span>`).join('')}</div>`).join('')}</div>` +
      `<div class="ng-rows">${rc.map((cl, r) => `<div class="ng-rc" data-r="${r}">${cl.map(v => `<span>${v}</span>`).join('')}</div>`).join('')}</div>`;
    const grid = api.el('div', 'ng-grid');
    const cells = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const e = api.el('div', 'ng-cell'); e.dataset.r = r; e.dataset.c = c;
      if (c % 5 === 4 && c < n - 1) e.classList.add('bR'); if (r % 5 === 4 && r < n - 1) e.classList.add('bB');
      grid.appendChild(e); cells.push(e);
    }
    board.appendChild(grid);
    api.stage.appendChild(board);
    const seg = api.el('div', 'seg ng-seg');
    seg.innerHTML = `<button data-m="1" class="on">${api.t('ng.fill')}</button><button data-m="2">${api.t('ng.mark')}</button>`;
    seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { mode = +b.dataset.m; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); api.sfx('click'); }));
    const hintB = api.button('bulb', 'btn.hint', hint, 'ctrl-btn--wide'); hintB.innerHTML += `<span class="ctrl-text">${api.t('btn.hint')}</span>`;
    api.controls.append(seg, hintB);

    function paint(r, c) {
      const e = cells[r * n + c], v = st[r][c];
      e.className = 'ng-cell' + (v === 1 ? ' on' : v === 2 ? ' x' : '') + (c % 5 === 4 && c < n - 1 ? ' bR' : '') + (r % 5 === 4 && r < n - 1 ? ' bB' : '');
    }
    function checkLines(r, c) {
      const rowOk = JSON.stringify(clues(st[r].map(v => v === 1 ? 1 : 0))) === JSON.stringify(rc[r]);
      const colOk = JSON.stringify(clues(st.map(x => x[c] === 1 ? 1 : 0))) === JSON.stringify(cc[c]);
      board.querySelector(`.ng-rc[data-r="${r}"]`).classList.toggle('ok', rowOk);
      board.querySelector(`.ng-cc[data-c="${c}"]`).classList.toggle('ok', colOk);
      if (!done && st.every((row, y) => row.every((v, x) => (v === 1) === !!sol[y][x]))) {
        done = true; board.classList.add('won'); api.sfx('win');
        api.end({ score: Math.round(api.elapsed()) + hints * 20, won: true, message: 'ng.done', stats: [['btn.hint', hints]], delay: 1200 });
      }
    }
    function set(r, c, v) { if (st[r][c] === v) return; st[r][c] = v; paint(r, c); checkLines(r, c); }
    function hint() {
      if (done) return;
      const wrong = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if ((st[r][c] === 1) !== !!sol[r][c]) wrong.push([r, c]);
      if (!wrong.length) return;
      const [r, c] = wrong[Math.floor(Math.random() * wrong.length)];
      hints++; api.sfx('coin'); set(r, c, sol[r][c] ? 1 : 2);
      cells[r * n + c].classList.add('hinted');
    }
    let drag = null;
    grid.addEventListener('pointerdown', e => {
      const t = e.target.closest('.ng-cell'); if (!t || done || !api.isPlaying()) return;
      e.preventDefault();
      const r = +t.dataset.r, c = +t.dataset.c;
      const m = e.button === 2 ? 2 : mode;
      const target = st[r][c] === m ? 0 : m;
      drag = { target, axis: null, r, c };
      set(r, c, target); api.sfx(target === 1 ? 'tap' : 'move');
    });
    grid.addEventListener('pointermove', e => {
      if (!drag) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const t = el && el.closest('.ng-cell'); if (!t) return;
      let r = +t.dataset.r, c = +t.dataset.c;
      if (!drag.axis && (r !== drag.r || c !== drag.c)) drag.axis = r === drag.r ? 'h' : 'v';
      if (drag.axis === 'h') r = drag.r; if (drag.axis === 'v') c = drag.c;
      if (st[r][c] !== drag.target) set(r, c, drag.target);
    });
    const endDrag = () => { drag = null; };
    window.addEventListener('pointerup', endDrag);
    grid.addEventListener('contextmenu', e => e.preventDefault());
    api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00');
    return { destroy: () => window.removeEventListener('pointerup', endDrag) };
  },
});
