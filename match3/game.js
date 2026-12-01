/* Gem Galaxy — match-3. Swap neighbours to line up 3+. Match 4 = line gem (clears a row/column),
 * match 5 = nova (clears every gem of the colour it is swapped with). Levels with move limits, or Zen. */
import { boot } from '../core/shell.js';

const N = 8, CS = 48, W = N * CS, H = N * CS, TYPES = 6;
const COLS = ['#f472b6', '#22d3ee', '#fbbf24', '#34d399', '#a78bfa', '#f87171'];

export function findMatches(g) {
  const runs = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N;) {
    const t = g[r][c]?.t; let e = c + 1;
    while (e < N && t != null && g[r][e]?.t === t) e++;
    if (t != null && e - c >= 3) runs.push({ cells: Array.from({ length: e - c }, (_, k) => [r, c + k]), dir: 'h' });
    c = e;
  }
  for (let c = 0; c < N; c++) for (let r = 0; r < N;) {
    const t = g[r][c]?.t; let e = r + 1;
    while (e < N && t != null && g[e][c]?.t === t) e++;
    if (t != null && e - r >= 3) runs.push({ cells: Array.from({ length: e - r }, (_, k) => [r + k, c]), dir: 'v' });
    r = e;
  }
  return runs;
}
export function hasMove(g) {
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
    const r2 = r + dr, c2 = c + dc; if (r2 >= N || c2 >= N) continue;
    if (g[r][c].sp === 'nova' || g[r2][c2].sp === 'nova') return true;
    [g[r][c], g[r2][c2]] = [g[r2][c2], g[r][c]];
    const ok = findMatches(g).length > 0;
    [g[r][c], g[r2][c2]] = [g[r2][c2], g[r][c]];
    if (ok) return true;
  }
  return false;
}

boot({
  id: 'match3',
  strings: {
    en: {
      'm3.levelsSub': 'Hit the target score before you run out of moves', 'm3.zenSub': 'No limits — endless cascades',
      'm3.movesLeft': 'Moves', 'm3.goal': 'Level {n}: reach {s} in {m} moves', 'm3.levelUp': 'Level complete!', 'm3.shuffle': 'No moves left — shuffling',
      'm3.h1': 'Swipe a gem (or tap two neighbours) to swap them. Only swaps that make a line of 3+ count.',
      'm3.h2': 'Match 4 to create a line gem that clears its row or column. Match 5 to create a nova.',
      'm3.h3': 'Swap a nova with any gem to clear every gem of that colour. Chain cascades for big scores.',
    },
    id: {
      'm3.levelsSub': 'Capai target skor sebelum langkah habis', 'm3.zenSub': 'Tanpa batas — kaskade tanpa akhir',
      'm3.movesLeft': 'Langkah', 'm3.goal': 'Level {n}: capai {s} dalam {m} langkah', 'm3.levelUp': 'Level selesai!', 'm3.shuffle': 'Tidak ada langkah — diacak ulang',
      'm3.h1': 'Swipe permata (atau tap dua yang bersebelahan) untuk menukar. Hanya tukaran yang membuat deret 3+ yang berlaku.',
      'm3.h2': 'Cocokkan 4 untuk membuat permata garis yang menghapus baris/kolomnya. Cocokkan 5 untuk membuat nova.',
      'm3.h3': 'Tukar nova dengan permata apa pun untuk menghapus semua permata warna itu. Rangkai kaskade untuk skor besar.',
    },
  },
  modes: [{ id: 'levels', label: { en: 'Levels', id: 'Level' }, sub: 'm3.levelsSub' }, { id: 'zen', label: 'mode.zen', sub: 'm3.zenSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'target', label: 'hud.target' }, { id: 'moves', label: 'm3.movesLeft' }],
  howTo: ['m3.h1', 'm3.h2', 'm3.h3'],
  create(api) {
    const zen = api.mode === 'zen';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    let g, score = 0, level = 1, moves = 20, target = 1000, busy = false, sel = null, parts = [], over = false, combo = 0, t = 0;
    const gem = (tp, r) => ({ t: tp, sp: null, x: 0, y: (r ?? 0) * CS, scale: 1, dying: 0 });
    function fresh() {
      g = Array.from({ length: N }, () => Array(N));
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        let tp;
        do { tp = Math.floor(Math.random() * TYPES); } while ((c >= 2 && g[r][c - 1].t === tp && g[r][c - 2].t === tp) || (r >= 2 && g[r - 1][c].t === tp && g[r - 2][c].t === tp));
        g[r][c] = gem(tp, r - N); g[r][c].x = c * CS;
      }
      if (!hasMove(g)) fresh();
    }
    function setGoal() { target = 1000 + (level - 1) * 700; moves = Math.max(14, 22 - Math.floor(level / 2)); api.status(api.t('m3.goal', { n: level, s: api.fmt(target), m: moves })); }
    function hud() { api.hud('score', api.fmt(score)); api.hud('target', zen ? '∞' : api.fmt(target)); api.hud('moves', zen ? '∞' : moves); }
    const wait = ms => new Promise(res => api.after(ms, res));
    async function trySwap(a, b) {
      if (busy || over) return;
      busy = true; sel = null;
      const A = g[a[0]][a[1]], B = g[b[0]][b[1]];
      g[a[0]][a[1]] = B; g[b[0]][b[1]] = A;
      api.sfx('move');
      await wait(160);
      let special = null;
      if (A.sp === 'nova' || B.sp === 'nova') special = A.sp === 'nova' ? { nova: A, other: B } : { nova: B, other: A };
      if (!special && !findMatches(g).length) {
        g[a[0]][a[1]] = A; g[b[0]][b[1]] = B; api.sfx('wrong'); await wait(160); busy = false; return;
      }
      if (!zen) moves--;
      combo = 0;
      if (special) {
        const tp = special.other.t, kill = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] === special.nova || g[r][c].t === tp) kill.push([r, c]);
        await clear(kill, new Set());
      }
      await resolve(b);
      hud();
      if (!zen && score >= target) { level++; api.sfx('levelup'); api.toast(api.t('m3.levelUp'), { duration: 1400 }); setGoal(); hud(); }
      else if (!zen && moves <= 0) { over = true; api.sfx('over'); api.end({ score, won: false, stats: [['hud.level', level]], delay: 600 }); }
      if (!over && !hasMove(g)) { api.toast(api.t('m3.shuffle'), { duration: 1400 }); await wait(500); fresh(); }
      busy = false;
    }
    async function clear(cells, keep) {
      const set = new Map();
      const addLine = (r, c) => {
        const s = g[r][c];
        if (s.sp === 'h') for (let k = 0; k < N; k++) set.set(r * N + k, [r, k]);
        if (s.sp === 'v') for (let k = 0; k < N; k++) set.set(k * N + c, [k, c]);
      };
      for (const [r, c] of cells) { set.set(r * N + c, [r, c]); }
      let grew = true;
      while (grew) { const n = set.size; for (const [r, c] of [...set.values()]) addLine(r, c); grew = set.size > n; }
      for (const k of keep) set.delete(k);
      for (const [r, c] of set.values()) {
        const s = g[r][c];
        for (let i = 0; i < 6; i++) parts.push({ x: c * CS + CS / 2, y: r * CS + CS / 2, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, t: 0.5, col: COLS[s.t] ?? '#fff' });
        s.dying = 1;
      }
      combo++;
      score += set.size * 10 * combo;
      api.tone(500 + combo * 90, 0.12, 'sine', 0.1);
      await wait(200);
      for (const [r, c] of set.values()) g[r][c] = null;
      // gravity
      for (let c = 0; c < N; c++) {
        let w = N - 1;
        for (let r = N - 1; r >= 0; r--) if (g[r][c]) { const s = g[r][c]; g[r][c] = null; g[w][c] = s; w--; }
        for (let r = w, k = 1; r >= 0; r--, k++) { const s = gem(Math.floor(Math.random() * TYPES), -k); s.x = c * CS; g[r][c] = s; }
      }
      await wait(220);
    }
    async function resolve(focus) {
      for (;;) {
        const runs = findMatches(g);
        if (!runs.length) break;
        const cells = [], keep = new Set(), make = [];
        for (const run of runs) {
          cells.push(...run.cells);
          if (run.cells.length >= 4) {
            const at = run.cells.find(([r, c]) => focus && r === focus[0] && c === focus[1]) || run.cells[Math.floor(run.cells.length / 2)];
            keep.add(at[0] * N + at[1]);
            make.push({ at, sp: run.cells.length >= 5 ? 'nova' : run.dir === 'h' ? 'v' : 'h' });
          }
        }
        await clear(cells, keep);
        for (const m of make) {
          for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (g[r][c] && g[r][c].dying === 0 && r === m.at[0] && c === m.at[1]) { g[r][c].sp = m.sp; if (m.sp === 'nova') g[r][c].t = 99; }
        }
        if (make.length) api.sfx('levelup');
        focus = null;
      }
    }
    api.loop(dt => {
      t += dt;
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }); parts = parts.filter(p => p.t > 0);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const s = g[r][c]; if (!s) continue;
        s.x += (c * CS - s.x) * Math.min(1, dt * 14);
        s.y += (r * CS - s.y) * Math.min(1, dt * 12);
        if (s.dying) s.scale = Math.max(0, s.scale - dt * 6);
      }
    }, render, { always: true });

    function shape(tp, x, y, s) {
      ctx.beginPath();
      const R = 17 * s;
      if (tp === 99) { const gr = ctx.createRadialGradient(x, y, 2, x, y, R); gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#a78bfa'); gr.addColorStop(1, '#22d3ee'); ctx.fillStyle = gr; ctx.arc(x, y, R, 0, 7); ctx.fill(); return; }
      ctx.fillStyle = COLS[tp];
      const poly = (n, rot = -Math.PI / 2, rad = R) => { for (let i = 0; i < n; i++) { const a = rot + i * Math.PI * 2 / n; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); };
      if (tp === 0) poly(4); else if (tp === 1) ctx.arc(x, y, R * 0.9, 0, 7); else if (tp === 2) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.5 : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
      else if (tp === 3) poly(6, 0); else if (tp === 4) poly(3, -Math.PI / 2, R * 1.1); else poly(4, -Math.PI / 4, R * 0.95);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x - R * 0.3, y - R * 0.3, R * 0.25, 0, 7); ctx.fill();
    }
    function render() {
      ctx.fillStyle = '#0b0e22'; ctx.fillRect(0, 0, W, H);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.07)'; ctx.fillRect(c * CS, r * CS, CS, CS); }
      if (sel) { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.strokeRect(sel[1] * CS + 2, sel[0] * CS + 2, CS - 4, CS - 4); }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const s = g[r][c]; if (!s) continue;
        const x = s.x + CS / 2, y = s.y + CS / 2;
        shape(s.t, x, y, s.scale);
        if (s.sp === 'h' || s.sp === 'v') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); if (s.sp === 'h') { ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); } else { ctx.moveTo(x, y - 12); ctx.lineTo(x, y + 12); } ctx.stroke(); }
        if (s.sp === 'nova') { ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 6) * 0.3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.stroke(); }
      }
      ctx.restore();
      for (const p of parts) { ctx.globalAlpha = p.t * 2; ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
      ctx.globalAlpha = 1;
    }
    const cv = view.canvas;
    let start = null;
    const cell = e => { const p = view.toLocal(e); return [Math.floor(p.y / CS), Math.floor(p.x / CS)]; };
    cv.addEventListener('pointerdown', e => { if (!api.isPlaying() || busy) return; start = { c: cell(e), x: e.clientX, y: e.clientY }; });
    cv.addEventListener('pointermove', e => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      const [r, c] = start.c, d = Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dx)] : [Math.sign(dy), 0];
      const to = [r + d[0], c + d[1]]; start = null;
      if (to[0] >= 0 && to[0] < N && to[1] >= 0 && to[1] < N) trySwap([r, c], to);
    });
    cv.addEventListener('pointerup', () => {
      if (!start) return;
      const [r, c] = start.c; start = null;
      if (r < 0 || r >= N || c < 0 || c >= N) return;
      if (sel && Math.abs(sel[0] - r) + Math.abs(sel[1] - c) === 1) trySwap(sel, [r, c]);
      else { sel = sel && sel[0] === r && sel[1] === c ? null : [r, c]; api.sfx('tap'); }
    });
    fresh(); if (!zen) setGoal(); hud();
    return { partial: () => ({ score }) };
  },
});
