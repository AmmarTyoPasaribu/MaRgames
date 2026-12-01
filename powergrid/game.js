/* Power Grid — rotate cable tiles so power from the reactor reaches every module.
 * The network is a random spanning tree, so a full solution always exists. Bits: N=1 E=2 S=4 W=8. */
import { boot } from '../core/shell.js';
import { shuffle } from '../core/util.js';

const D = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; // dx, dy, bit, opposite bit
export const rot = (m, k = 1) => { for (let i = 0; i < k; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

export function generate(n) {
  const conn = Array(n * n).fill(0), src = Math.floor(n / 2) * n + Math.floor(n / 2);
  const seen = new Set([src]), frontier = [src];
  while (frontier.length) {
    const i = frontier[Math.random() < 0.65 ? frontier.length - 1 : Math.floor(Math.random() * frontier.length)];
    const x = i % n, y = Math.floor(i / n);
    const opts = shuffle(D.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < n && ny < n && !seen.has(ny * n + nx); }));
    const deg = [1, 2, 4, 8].filter(b => conn[i] & b).length;
    if (!opts.length || deg >= 3) { frontier.splice(frontier.indexOf(i), 1); continue; }
    const [dx, dy, b, ob] = opts[0], j = (y + dy) * n + x + dx;
    conn[i] |= b; conn[j] |= ob; seen.add(j); frontier.push(j);
  }
  return { conn, src };
}
export function powered(tiles, n, src) {
  const on = new Set([src]), st = [src];
  while (st.length) {
    const i = st.pop(), x = i % n, y = Math.floor(i / n);
    for (const [dx, dy, b, ob] of D) {
      const nx = x + dx, ny = y + dy, j = ny * n + nx;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n || on.has(j)) continue;
      if ((tiles[i] & b) && (tiles[j] & ob)) { on.add(j); st.push(j); }
    }
  }
  return on;
}

boot({
  id: 'powergrid',
  strings: {
    en: {
      'pg.s5': '5 × 5', 'pg.s5Sub': 'Small station', 'pg.s7': '7 × 7', 'pg.s7Sub': 'Orbital ring', 'pg.s9': '9 × 9', 'pg.s9Sub': 'Mega base',
      'pg.done': 'Every module is powered!', 'pg.power': 'Powered', 'pg.taps': 'Rotations',
      'pg.h1': 'Tap a tile to rotate it clockwise (right-click: counter-clockwise).', 'pg.h2': 'Connect every module to the reactor in the middle — powered cables glow.',
      'pg.h3': 'There are no loops: every module has exactly one path to the reactor.',
    },
    id: {
      'pg.s5': '5 × 5', 'pg.s5Sub': 'Stasiun kecil', 'pg.s7': '7 × 7', 'pg.s7Sub': 'Cincin orbit', 'pg.s9': '9 × 9', 'pg.s9Sub': 'Pangkalan raksasa',
      'pg.done': 'Semua modul teraliri daya!', 'pg.power': 'Berdaya', 'pg.taps': 'Putaran',
      'pg.h1': 'Tap ubin untuk memutarnya searah jarum jam (klik kanan: berlawanan).', 'pg.h2': 'Hubungkan semua modul ke reaktor di tengah — kabel yang teraliri akan menyala.',
      'pg.h3': 'Tidak ada lingkaran: setiap modul punya tepat satu jalur ke reaktor.',
    },
  },
  modes: [{ id: '5', label: 'pg.s5', sub: 'pg.s5Sub' }, { id: '7', label: 'pg.s7', sub: 'pg.s7Sub' }, { id: '9', label: 'pg.s9', sub: 'pg.s9Sub' }],
  hud: [{ id: 'p', label: 'pg.power' }, { id: 'time', label: 'hud.time' }],
  howTo: ['pg.h1', 'pg.h2', 'pg.h3'],
  create(api) {
    const n = +api.mode;
    const { conn, src } = generate(n);
    const tiles = conn.slice(), turns = conn.map(() => 0);
    for (let i = 0; i < tiles.length; i++) { const k = Math.floor(Math.random() * 4); tiles[i] = rot(tiles[i], k); turns[i] = k; }
    if (powered(tiles, n, src).size === n * n) { tiles[0] = rot(tiles[0]); turns[0]++; }
    let taps = 0, done = false;
    const angle = tiles.map(() => 0);
    const board = api.el('div', 'pg-board board-fit');
    board.style.setProperty('--n', n);
    const els = tiles.map((_, i) => {
      const e = api.el('button', 'pg-tile' + (i === src ? ' src' : '')); e.type = 'button';
      e.innerHTML = svgFor(conn[i], i === src, [1, 2, 4, 8].filter(b => conn[i] & b).length === 1);
      // draw base shape from the original connections; current orientation is a CSS rotation
      angle[i] = turns[i] * 90; e.style.setProperty('--a', angle[i] + 'deg');
      e.addEventListener('click', () => spin(i, 1));
      e.addEventListener('contextmenu', ev => { ev.preventDefault(); spin(i, -1); });
      board.appendChild(e); return e;
    });
    api.stage.appendChild(board);
    function svgFor(m, isSrc, leaf) {
      const seg = { 1: 'M50 50V0', 2: 'M50 50H100', 4: 'M50 50V100', 8: 'M50 50H0' };
      const d = [1, 2, 4, 8].filter(b => m & b).map(b => seg[b]).join('');
      return `<svg viewBox="0 0 100 100"><path class="pg-wire" d="${d}"/>` +
        (isSrc ? '<circle class="pg-core" cx="50" cy="50" r="22"/><path class="pg-bolt" d="M54 30L40 54h10l-4 18 16-26H52z"/>'
          : leaf ? '<rect class="pg-mod" x="30" y="30" width="40" height="40" rx="8"/><rect class="pg-win" x="40" y="40" width="20" height="20" rx="3"/>' : '<circle class="pg-node" cx="50" cy="50" r="8"/>') + '</svg>';
    }
    function draw() {
      const on = powered(tiles, n, src);
      els.forEach((e, i) => e.classList.toggle('on', on.has(i)));
      api.hud('p', `${on.size}/${n * n}`);
      if (!done && on.size === n * n) {
        done = true; board.classList.add('won'); api.sfx('win');
        api.end({ score: Math.max(1, Math.round(api.elapsed())), won: true, message: 'pg.done', stats: [['pg.taps', taps]], delay: 1000 });
      }
    }
    function spin(i, dir) {
      if (done || !api.isPlaying()) return;
      tiles[i] = rot(tiles[i], dir > 0 ? 1 : 3);
      angle[i] += dir * 90; els[i].style.setProperty('--a', angle[i] + 'deg');
      taps++; api.sfx('rotate'); draw();
    }
    api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00');
    draw();
    return {};
  },
});
