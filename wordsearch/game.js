/* Word Search Cosmos — find hidden words by dragging across them. EN / ID themed lists. */
import { boot } from '../core/shell.js';
import { shuffle } from '../core/util.js';

const LISTS = {
  en: 'PLANET COMET ORBIT ROCKET GALAXY NEBULA METEOR LUNAR SOLAR STAR MOON EARTH MARS VENUS SATURN JUPITER COSMOS ALIEN CRATER SPACE PROBE LAUNCH GRAVITY ASTRONAUT ECLIPSE QUASAR PULSAR UNIVERSE SHUTTLE CAPSULE TELESCOPE AURORA HELMET ROVER STATION SIGNAL',
  id: 'PLANET KOMET ORBIT ROKET GALAKSI NEBULA METEOR BULAN BINTANG BUMI MARS VENUS SATURNUS YUPITER KOSMOS ALIEN KAWAH ANGKASA WAHANA LUNCUR GRAVITASI ASTRONOT GERHANA SEMESTA KAPSUL TELESKOP AURORA HELM STASIUN SINYAL MATAHARI CAHAYA ORBIT LANGIT TATA SURYA',
};
const LEVELS = { easy: { n: 8, words: 6, dirs: [[0, 1], [1, 0]] }, medium: { n: 10, words: 8, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1]] }, hard: { n: 12, words: 10, dirs: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]] } };

export function build(level, lang) {
  const { n, words, dirs } = LEVELS[level];
  const pool = shuffle([...new Set(LISTS[lang].split(' '))].filter(w => w.length <= n));
  for (let attempt = 0; attempt < 50; attempt++) {
    const g = Array.from({ length: n }, () => Array(n).fill('')), placed = [];
    for (const w of pool) {
      if (placed.length >= words) break;
      let ok = false;
      for (let tries = 0; tries < 120 && !ok; tries++) {
        const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
        const r0 = Math.floor(Math.random() * n), c0 = Math.floor(Math.random() * n);
        const r1 = r0 + dr * (w.length - 1), c1 = c0 + dc * (w.length - 1);
        if (r1 < 0 || r1 >= n || c1 < 0 || c1 >= n) continue;
        if ([...w].every((ch, k) => { const v = g[r0 + dr * k][c0 + dc * k]; return !v || v === ch; })) {
          [...w].forEach((ch, k) => { g[r0 + dr * k][c0 + dc * k] = ch; });
          placed.push({ w, r0, c0, r1, c1 }); ok = true;
        }
      }
    }
    if (placed.length < words) continue;
    const AZ = 'ABCDEFGHIJKLMNOPRSTUAEIO';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!g[r][c]) g[r][c] = AZ[Math.floor(Math.random() * AZ.length)];
    return { g, placed, n };
  }
  return null;
}

boot({
  id: 'wordsearch',
  strings: {
    en: {
      'ws.easySub': '8 × 8 · across and down', 'ws.mediumSub': '10 × 10 · plus diagonals', 'ws.hardSub': '12 × 12 · every direction, even backwards',
      'ws.lang': 'Word language', 'ws.auto': 'Same as site', 'ws.done': 'All words found!',
      'ws.h1': 'Drag from the first letter to the last letter of a word.', 'ws.h2': 'Words can run across, down, diagonally — and backwards on Hard.', 'ws.h3': 'Find every word in the list as fast as you can.',
    },
    id: {
      'ws.easySub': '8 × 8 · mendatar dan menurun', 'ws.mediumSub': '10 × 10 · plus diagonal', 'ws.hardSub': '12 × 12 · semua arah, termasuk terbalik',
      'ws.lang': 'Bahasa kata', 'ws.auto': 'Ikuti bahasa situs', 'ws.done': 'Semua kata ketemu!',
      'ws.h1': 'Seret dari huruf pertama sampai huruf terakhir sebuah kata.', 'ws.h2': 'Kata bisa mendatar, menurun, diagonal — dan terbalik di mode Sulit.', 'ws.h3': 'Temukan semua kata di daftar secepat mungkin.',
    },
  },
  modes: [{ id: 'medium', label: 'mode.medium', sub: 'ws.mediumSub' }, { id: 'easy', label: 'mode.easy', sub: 'ws.easySub' }, { id: 'hard', label: 'mode.hard', sub: 'ws.hardSub' }],
  options: [{ id: 'lang', type: 'select', label: 'ws.lang', def: 'auto', choices: [{ id: 'auto', label: 'ws.auto' }, { id: 'en', label: { en: 'English', id: 'Inggris' } }, { id: 'id', label: { en: 'Indonesian', id: 'Indonesia' } }] }],
  hud: [{ id: 'found', label: 'hud.found' }, { id: 'time', label: 'hud.time' }],
  howTo: ['ws.h1', 'ws.h2', 'ws.h3'],
  create(api) {
    const lang = api.options.lang === 'auto' ? api.lang() : api.options.lang;
    const { g, placed, n } = build(api.mode, lang);
    const found = new Set();
    let done = false, sel = null;
    const COLORS = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#fb923c', '#a78bfa', '#38bdf8', '#f87171', '#a3e635'];
    const board = api.el('div', 'ws-board board-fit');
    board.style.setProperty('--n', n);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${n} ${n}`); svg.classList.add('ws-svg');
    board.appendChild(svg);
    const cells = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const e = api.el('div', 'ws-cell', g[r][c]); e.dataset.r = r; e.dataset.c = c; board.appendChild(e); cells.push(e); }
    api.stage.appendChild(board);
    const list = api.el('div', 'ws-list');
    list.innerHTML = placed.map(p => `<span data-w="${p.w}">${p.w}</span>`).join('');
    api.controls.appendChild(list);
    const live = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    live.classList.add('ws-live'); svg.appendChild(live);
    function line(el, r0, c0, r1, c1) { el.setAttribute('x1', c0 + 0.5); el.setAttribute('y1', r0 + 0.5); el.setAttribute('x2', c1 + 0.5); el.setAttribute('y2', r1 + 0.5); }
    function cellAt(e) { const el = document.elementFromPoint(e.clientX, e.clientY); const t = el && el.closest('.ws-cell'); return t ? [+t.dataset.r, +t.dataset.c] : null; }
    function snapEnd(r0, c0, r, c) {
      const dr = r - r0, dc = c - c0;
      if (!dr && !dc) return [r0, c0];
      const ang = Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) * (Math.PI / 4);
      const len = Math.max(Math.abs(dr), Math.abs(dc));
      return [Math.max(0, Math.min(n - 1, r0 + Math.round(Math.sin(ang)) * len)), Math.max(0, Math.min(n - 1, c0 + Math.round(Math.cos(ang)) * len))];
    }
    board.addEventListener('pointerdown', e => {
      const p = cellAt(e); if (!p || done || !api.isPlaying()) return;
      e.preventDefault(); sel = { r0: p[0], c0: p[1], r1: p[0], c1: p[1] };
      line(live, p[0], p[1], p[0], p[1]); live.style.display = 'block'; api.sfx('tap');
    });
    board.addEventListener('pointermove', e => {
      if (!sel) return; const p = cellAt(e); if (!p) return;
      [sel.r1, sel.c1] = snapEnd(sel.r0, sel.c0, p[0], p[1]);
      line(live, sel.r0, sel.c0, sel.r1, sel.c1);
    });
    const finish = () => {
      if (!sel) return;
      live.style.display = 'none';
      const s = sel; sel = null;
      const hit = placed.find(p => !found.has(p.w) && ((p.r0 === s.r0 && p.c0 === s.c0 && p.r1 === s.r1 && p.c1 === s.c1) || (p.r0 === s.r1 && p.c0 === s.c1 && p.r1 === s.r0 && p.c1 === s.c0)));
      if (!hit) { if (s.r0 !== s.r1 || s.c0 !== s.c1) api.sfx('wrong'); return; }
      found.add(hit.w);
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.classList.add('ws-found'); l.style.stroke = COLORS[(found.size - 1) % COLORS.length];
      line(l, hit.r0, hit.c0, hit.r1, hit.c1); svg.insertBefore(l, live);
      list.querySelector(`[data-w="${hit.w}"]`).classList.add('got');
      api.sfx('match'); api.haptic(15); hud();
      if (found.size === placed.length) { done = true; api.sfx('win'); api.end({ score: Math.max(1, Math.round(api.elapsed())), won: true, message: 'ws.done', delay: 900 }); }
    };
    window.addEventListener('pointerup', finish);
    function hud() { api.hud('found', `${found.size}/${placed.length}`); }
    api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00'); hud();
    return { destroy: () => window.removeEventListener('pointerup', finish) };
  },
});
