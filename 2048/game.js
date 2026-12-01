/* 2048 — planets edition. Fixes: win message/sound no longer repeats every move; real slide/merge
 * animations; undo; keep playing after the target; 3×3 to 6×6 boards. */
import { boot } from '../core/shell.js';
import { swipe } from '../core/canvas.js';

boot({
  id: '2048',
  strings: {
    en: {
      'tw.s3': '3 × 3', 'tw.s3sub': 'Tiny board, reach 512', 'tw.s4': '4 × 4', 'tw.s4sub': 'The classic, reach 2048',
      'tw.s5': '5 × 5', 'tw.s5sub': 'More room, reach 4096', 'tw.s6': '6 × 6', 'tw.s6sub': 'Huge board, reach 8192',
      'tw.reached': 'You reached {n}! Keep going for a higher score.', 'tw.noMoves': 'No moves left',
      'tw.undo': 'Undo (U)', 'tw.biggest': 'Biggest planet',
      'tw.h1': 'Swipe or use the arrow keys / WASD to slide every tile.',
      'tw.h2': 'Two planets with the same number merge into one.', 'tw.h3': 'Press U or the undo button to take back one move.',
    },
    id: {
      'tw.s3': '3 × 3', 'tw.s3sub': 'Papan mini, capai 512', 'tw.s4': '4 × 4', 'tw.s4sub': 'Klasik, capai 2048',
      'tw.s5': '5 × 5', 'tw.s5sub': 'Lebih luas, capai 4096', 'tw.s6': '6 × 6', 'tw.s6sub': 'Papan besar, capai 8192',
      'tw.reached': 'Kamu mencapai {n}! Lanjutkan untuk skor lebih tinggi.', 'tw.noMoves': 'Tidak ada langkah tersisa',
      'tw.undo': 'Urungkan (U)', 'tw.biggest': 'Planet terbesar',
      'tw.h1': 'Swipe atau pakai tombol panah / WASD untuk menggeser semua ubin.',
      'tw.h2': 'Dua planet dengan angka sama bergabung jadi satu.', 'tw.h3': 'Tekan U atau tombol urungkan untuk membatalkan satu langkah.',
    },
  },
  modes: [
    { id: '4', label: 'tw.s4', sub: 'tw.s4sub' }, { id: '3', label: 'tw.s3', sub: 'tw.s3sub' },
    { id: '5', label: 'tw.s5', sub: 'tw.s5sub' }, { id: '6', label: 'tw.s6', sub: 'tw.s6sub' },
  ],
  hud: [{ id: 'score', label: 'hud.score' }],
  howTo: ['tw.h1', 'tw.h2', 'tw.h3'],
  pausable: false,
  create(api) {
    const N = +api.mode;
    const target = { 3: 512, 4: 2048, 5: 4096, 6: 8192 }[N];
    const board = api.el('div', 'tw-board');
    board.style.setProperty('--n', N);
    for (let i = 0; i < N * N; i++) board.appendChild(api.el('div', 'tw-cell'));
    const layer = api.el('div', 'tw-layer');
    board.appendChild(layer);
    api.stage.appendChild(board);
    let tiles = [], seq = 0, score = 0, won = false, over = false, history = null, busy = false;
    const els = new Map();

    function add() {
      const free = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!tiles.some(t => t.r === r && t.c === c)) free.push([r, c]);
      if (!free.length) return;
      const [r, c] = free[Math.floor(Math.random() * free.length)];
      tiles.push({ id: ++seq, v: Math.random() < 0.9 ? 2 : 4, r, c, isNew: true });
    }
    function draw() {
      const alive = new Set(tiles.map(t => t.id));
      for (const [id, el] of els) if (!alive.has(id)) { el.remove(); els.delete(id); }
      for (const t of tiles) {
        let el = els.get(t.id);
        if (!el) { el = api.el('div', 'tw-tile'); layer.appendChild(el); els.set(t.id, el); }
        el.style.setProperty('--r', t.r); el.style.setProperty('--c', t.c);
        el.dataset.v = t.v > 8192 ? 'big' : t.v;
        el.textContent = t.v;
        el.classList.toggle('pop', !!t.isNew);
        el.classList.toggle('merge', !!t.merged);
        el.style.fontSize = `calc(var(--cell) * ${t.v >= 1024 ? 0.28 : t.v >= 128 ? 0.34 : 0.42})`;
      }
      api.hud('score', api.fmt(score));
    }

    function move(dir) {
      if (over || busy) return;
      const vec = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] }[dir];
      if (!vec) return;
      const snapshot = { tiles: tiles.map(t => ({ ...t, isNew: false, merged: false })), score };
      tiles.forEach(t => { t.isNew = false; t.merged = false; });
      let moved = false, gained = 0;
      const removed = [];
      for (let line = 0; line < N; line++) {
        const order = [];
        for (let k = 0; k < N; k++) {
          const idx = (vec[0] + vec[1]) > 0 ? N - 1 - k : k;
          const r = vec[0] ? idx : line, c = vec[0] ? line : idx;
          const t = tiles.find(x => x.r === r && x.c === c);
          if (t) order.push(t);
        }
        let pos = 0, last = null;
        for (const t of order) {
          if (last && last.v === t.v && !last.merged) {
            last.v *= 2; last.merged = true; gained += last.v;
            t.r = last.r; t.c = last.c; removed.push(t); moved = true;
            continue;
          }
          const idx = (vec[0] + vec[1]) > 0 ? N - 1 - pos : pos;
          const r = vec[0] ? idx : line, c = vec[0] ? line : idx;
          if (t.r !== r || t.c !== c) moved = true;
          t.r = r; t.c = c; last = t; pos++;
        }
      }
      if (!moved) return;
      history = snapshot;
      score += gained;
      busy = true;
      // animate the slide (removed tiles slide into their partner, then disappear)
      for (const t of removed) { const el = els.get(t.id); if (el) { el.style.setProperty('--r', t.r); el.style.setProperty('--c', t.c); el.style.zIndex = 1; } }
      const merging = tiles.filter(t => t.merged);
      merging.forEach(t => { t.merged = false; t.vShow = t.v / 2; });
      tiles.forEach(t => { const el = els.get(t.id); if (el) { el.style.setProperty('--r', t.r); el.style.setProperty('--c', t.c); } });
      api.sfx(gained ? 'pop' : 'move');
      setTimeout(() => {
        tiles = tiles.filter(t => !removed.includes(t));
        merging.forEach(t => { t.merged = true; delete t.vShow; });
        add(); draw(); busy = false;
        const top = Math.max(...tiles.map(t => t.v));
        if (!won && top >= target) { won = true; api.sfx('win'); api.status(api.t('tw.reached', { n: target })); api.haptic(30); }
        if (!canMove()) finish();
      }, 115);
    }

    function canMove() {
      if (tiles.length < N * N) return true;
      const at = (r, c) => tiles.find(t => t.r === r && t.c === c);
      for (const t of tiles) {
        const right = at(t.r, t.c + 1), down = at(t.r + 1, t.c);
        if ((right && right.v === t.v) || (down && down.v === t.v)) return true;
      }
      return false;
    }
    function finish() {
      over = true; api.sfx(won ? 'win' : 'over');
      api.end({ score, won: won || undefined, message: 'tw.noMoves', stats: [['tw.biggest', Math.max(...tiles.map(t => t.v))]] });
    }
    function undo() {
      if (!history || over || busy) return;
      tiles = history.tiles.map(t => ({ ...t })); score = history.score; history = null;
      api.sfx('rotate'); draw();
    }

    add(); add(); draw();
    api.onKey(e => {
      const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key];
      if (d) { e.preventDefault(); move(d); }
      if (e.key === 'u' || e.key === 'U') undo();
    });
    const un = swipe(api.stage, move, { threshold: 22 });
    const ub = api.button('undo', 'tw.undo', undo, 'ctrl-btn--wide');
    ub.innerHTML += `<span class="ctrl-text">${api.t('btn.undo')}</span>`;
    api.controls.appendChild(ub);
    return { destroy: un, partial: () => ({ score }) };
  },
});
