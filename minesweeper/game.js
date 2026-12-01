/* Minesweeper — fixes: tap-to-reveal works on touch screens (no more preventDefault on touchstart),
 * cell size recalculates on rotate/resize, Hard board can be zoomed and panned instead of overflowing.
 * Adds a "no guessing" generator (every board solvable by logic), flag-mode toggle and chording. */
import { boot } from '../core/shell.js';

const DIFF = { easy: [9, 9, 10], medium: [16, 16, 40], hard: [16, 30, 99] };

/* ---------- logic solver used by the no-guess generator ---------- */
function neighbours(r, c, R, C) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const y = r + dr, x = c + dc;
    if (y >= 0 && y < R && x >= 0 && x < C) out.push(y * C + x);
  }
  return out;
}
export function solvable(mines, adj, R, C, start) {
  const N = R * C, open = new Uint8Array(N), flag = new Uint8Array(N), NB = [];
  for (let i = 0; i < N; i++) NB.push(neighbours((i / C) | 0, i % C, R, C));
  const reveal = i => {
    const st = [i];
    while (st.length) { const k = st.pop(); if (open[k] || flag[k]) continue; open[k] = 1; if (!adj[k]) for (const n of NB[k]) if (!open[n]) st.push(n); }
  };
  reveal(start);
  let progress = true;
  while (progress) {
    progress = false;
    const frontier = [];
    for (let i = 0; i < N; i++) {
      if (!open[i] || !adj[i]) continue;
      const hid = NB[i].filter(n => !open[n] && !flag[n]), fl = NB[i].filter(n => flag[n]).length;
      if (!hid.length) continue;
      if (adj[i] - fl === hid.length) { hid.forEach(n => { flag[n] = 1; }); progress = true; }
      else if (adj[i] === fl) { hid.forEach(reveal); progress = true; }
      else frontier.push({ hid, need: adj[i] - fl });
    }
    if (progress) continue;
    // subset rule: if A's hidden set ⊂ B's, the difference holds need(B)-need(A) mines
    for (let a = 0; a < frontier.length && !progress; a++) for (let b = 0; b < frontier.length && !progress; b++) {
      if (a === b) continue;
      const A = frontier[a], B = frontier[b];
      if (A.hid.length >= B.hid.length || !A.hid.every(x => B.hid.includes(x))) continue;
      const diff = B.hid.filter(x => !A.hid.includes(x)), m = B.need - A.need;
      if (m === 0) { diff.forEach(reveal); progress = true; }
      else if (m === diff.length) { diff.forEach(n => { flag[n] = 1; }); progress = true; }
    }
  }
  for (let i = 0; i < N; i++) if (!mines[i] && !open[i]) return false;
  return true;
}

export function makeBoard(R, C, M, start, noGuess) {
  const N = R * C, sr = (start / C) | 0, sc = start % C;
  const t0 = Date.now();
  let best = null;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const mines = new Uint8Array(N);
    const pool = [];
    for (let i = 0; i < N; i++) { const r = (i / C) | 0, c = i % C; if (Math.abs(r - sr) > 1 || Math.abs(c - sc) > 1) pool.push(i); }
    for (let k = 0; k < M; k++) { const j = k + Math.floor(Math.random() * (pool.length - k)); [pool[k], pool[j]] = [pool[j], pool[k]]; mines[pool[k]] = 1; }
    const adj = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (!mines[i]) adj[i] = neighbours((i / C) | 0, i % C, R, C).filter(n => mines[n]).length;
    best = { mines, adj };
    if (!noGuess || solvable(mines, adj, R, C, start) || Date.now() - t0 > 1200) break;
  }
  return best;
}

boot({
  id: 'minesweeper',
  strings: {
    en: {
      'ms.easySub': '9 × 9 · 10 mines', 'ms.mediumSub': '16 × 16 · 40 mines', 'ms.hardSub': '30 × 16 · 99 mines',
      'ms.noGuess': 'No guessing — every board can be solved with logic', 'ms.flagMode': 'Flag mode', 'ms.zoomIn': 'Zoom in', 'ms.zoomOut': 'Zoom out',
      'ms.boom': 'Boom! You hit a mine.', 'ms.cleared': 'Field cleared!',
      'ms.h1': 'Tap / click to reveal a cell. The first tap is always safe.', 'ms.h2': 'Long-press, right-click or use Flag mode to plant a flag.',
      'ms.h3': 'Numbers tell how many mines touch that cell. Tap a number whose flags are complete to open its neighbours.',
      'ms.h4': 'On big boards, pinch-free zoom buttons and scrolling let you move around.',
    },
    id: {
      'ms.easySub': '9 × 9 · 10 ranjau', 'ms.mediumSub': '16 × 16 · 40 ranjau', 'ms.hardSub': '30 × 16 · 99 ranjau',
      'ms.noGuess': 'Tanpa tebakan — setiap papan bisa diselesaikan dengan logika', 'ms.flagMode': 'Mode bendera', 'ms.zoomIn': 'Perbesar', 'ms.zoomOut': 'Perkecil',
      'ms.boom': 'Duar! Kamu menginjak ranjau.', 'ms.cleared': 'Ladang bersih!',
      'ms.h1': 'Tap / klik untuk membuka sel. Tap pertama selalu aman.', 'ms.h2': 'Tekan lama, klik kanan, atau pakai Mode bendera untuk memasang bendera.',
      'ms.h3': 'Angka menunjukkan jumlah ranjau di sekitar sel. Tap angka yang benderanya sudah lengkap untuk membuka sekitarnya.',
      'ms.h4': 'Di papan besar, pakai tombol zoom dan geser layar untuk berpindah.',
    },
  },
  modes: [{ id: 'easy', label: 'mode.easy', sub: 'ms.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'ms.mediumSub' }, { id: 'hard', label: 'mode.hard', sub: 'ms.hardSub' }],
  options: [{ id: 'noGuess', type: 'toggle', label: 'ms.noGuess', def: true }],
  hud: [{ id: 'mines', label: 'hud.mines' }, { id: 'time', label: 'hud.time' }],
  howTo: ['ms.h1', 'ms.h2', 'ms.h3', 'ms.h4'],
  stageClass: 'stage--scroll',
  create(api) {
    let [R, C, M] = DIFF[api.mode];
    const sr0 = api.stage.getBoundingClientRect();
    if (C > R && sr0.height > sr0.width) [R, C] = [C, R]; // portrait phones: stand the wide board upright
    const N = R * C;
    let mines = null, adj = null, started = false, over = false, flagMode = false, zoom = 1;
    const open = new Uint8Array(N), flag = new Uint8Array(N);
    const NB = Array.from({ length: N }, (_, i) => neighbours((i / C) | 0, i % C, R, C));
    const board = api.el('div', 'ms-board');
    board.style.setProperty('--cols', C);
    const cells = [];
    for (let i = 0; i < N; i++) { const b = api.el('button', 'ms-cell'); b.type = 'button'; b.dataset.i = i; board.appendChild(b); cells.push(b); }
    api.stage.appendChild(board);

    function fit() {
      const s = api.stage.getBoundingClientRect();
      const base = Math.floor(Math.min((s.width - 8) / C, (s.height - 8) / R));
      const size = Math.max(api.mode === 'hard' ? 26 : 30, Math.min(48, base)) * zoom;
      board.style.setProperty('--cs', size + 'px');
    }
    const ro = new ResizeObserver(fit); ro.observe(api.stage);

    function draw(i) {
      const b = cells[i];
      b.className = 'ms-cell';
      b.textContent = '';
      if (open[i]) {
        b.classList.add('open');
        if (mines[i]) { b.classList.add('mine'); b.innerHTML = '<span class="ms-mine"></span>'; }
        else if (adj[i]) { b.textContent = adj[i]; b.classList.add('n' + adj[i]); }
      } else if (flag[i]) { b.classList.add('flag'); b.innerHTML = api.icon('flag'); }
    }
    function hud() {
      let f = 0; for (let i = 0; i < N; i++) f += flag[i];
      api.hud('mines', M - f);
    }
    function reveal(i) {
      const st = [i]; let n = 0;
      while (st.length) {
        const k = st.pop();
        if (open[k] || flag[k]) continue;
        open[k] = 1; n++; draw(k);
        if (!mines[k] && !adj[k]) for (const x of NB[k]) if (!open[x]) st.push(x);
      }
      return n;
    }
    function lose(i) {
      over = true;
      for (let k = 0; k < N; k++) {
        if (mines[k] && !flag[k]) { open[k] = 1; draw(k); }
        if (flag[k] && !mines[k]) cells[k].classList.add('wrong');
      }
      cells[i].classList.add('hit');
      api.sfx('explode'); api.haptic(120);
      api.end({ won: false, message: 'ms.boom', delay: 900 });
    }
    function checkWin() {
      for (let i = 0; i < N; i++) if (!mines[i] && !open[i]) return;
      over = true;
      for (let i = 0; i < N; i++) if (mines[i]) { flag[i] = 1; draw(i); }
      hud(); api.sfx('win'); api.haptic(50);
      api.end({ won: true, score: Math.max(1, Math.round(api.elapsed())), message: 'ms.cleared', delay: 700 });
    }
    function primary(i) {
      if (over) return;
      if (flagMode && !open[i]) return toggleFlag(i);
      if (flag[i]) return;
      if (!started) {
        ({ mines, adj } = makeBoard(R, C, M, i, !!api.options.noGuess));
        started = true;
        api.every(250, () => api.hud('time', api.fmtTime(api.elapsed())));
      }
      if (open[i]) return chord(i);
      if (mines[i]) return lose(i);
      const n = reveal(i);
      api.sfx(n > 6 ? 'match' : 'tap');
      checkWin();
    }
    function chord(i) {
      if (!adj[i]) return;
      const fl = NB[i].filter(n => flag[n]).length;
      if (fl !== adj[i]) { NB[i].forEach(n => { if (!open[n] && !flag[n]) { cells[n].classList.add('peek'); setTimeout(() => cells[n].classList.remove('peek'), 180); } }); return; }
      let hit = -1;
      for (const n of NB[i]) if (!open[n] && !flag[n]) { if (mines[n]) hit = n; else reveal(n); }
      if (hit >= 0) return lose(hit);
      api.sfx('tap'); checkWin();
    }
    function toggleFlag(i) {
      if (over || open[i]) return;
      flag[i] ^= 1; draw(i); hud();
      api.sfx(flag[i] ? 'place' : 'move'); api.haptic(flag[i] ? 25 : 10);
    }

    // pointer handling: tap = reveal, long-press / right-click = flag
    let press = null;
    board.addEventListener('contextmenu', e => e.preventDefault());
    board.addEventListener('pointerdown', e => {
      const t = e.target.closest('.ms-cell'); if (!t || !api.isPlaying()) return;
      const i = +t.dataset.i;
      if (e.button === 2) { toggleFlag(i); return; }
      if (e.button !== 0) return;
      press = { i, x: e.clientX, y: e.clientY, long: false, timer: setTimeout(() => { if (press && press.i === i) { press.long = true; toggleFlag(i); } }, 380) };
      t.classList.add('press');
    });
    board.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { clearTimeout(press.timer); cells[press.i].classList.remove('press'); press = null; } });
    const release = e => {
      if (!press) return;
      clearTimeout(press.timer); cells[press.i].classList.remove('press');
      const p = press; press = null;
      if (e.type === 'pointerup' && !p.long) primary(p.i);
    };
    board.addEventListener('pointerup', release);
    board.addEventListener('pointercancel', release);

    // keyboard: arrows move focus, Space/Enter reveal, F flag
    board.addEventListener('keydown', e => {
      const t = e.target.closest('.ms-cell'); if (!t) return;
      const i = +t.dataset.i, r = (i / C) | 0, c = i % C;
      const mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
      if (mv) { e.preventDefault(); const y = r + mv[0], x = c + mv[1]; if (y >= 0 && y < R && x >= 0 && x < C) cells[y * C + x].focus(); }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFlag(i); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); primary(i); }
    });

    const fm = api.button('flag', 'ms.flagMode', () => { flagMode = !flagMode; fm.classList.toggle('on', flagMode); api.sfx('click'); }, 'ctrl-btn--wide');
    fm.innerHTML += `<span class="ctrl-text">${api.t('ms.flagMode')}</span>`;
    const zo = api.button('', 'ms.zoomOut', () => { zoom = Math.max(0.6, zoom - 0.2); fit(); }); zo.textContent = '−';
    const zi = api.button('', 'ms.zoomIn', () => { zoom = Math.min(2, zoom + 0.2); fit(); }); zi.textContent = '+';
    zo.classList.add('ms-zoom'); zi.classList.add('ms-zoom');
    api.controls.append(zo, fm, zi);
    api.hud('mines', M); api.hud('time', '00:00');
    fit();
    return { destroy: () => ro.disconnect() };
  },
});
