/* Dot Colony — dots and boxes. Draw lines; completing a box claims it and gives you another turn. */
import { boot } from '../core/shell.js';

/** State: n boxes per side. lines: Map key → owner (1/2). keys: 'h r c' (r 0..n, c 0..n-1), 'v r c' (r 0..n-1, c 0..n). */
export function allLines(n) {
  const out = [];
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) out.push(`h ${r} ${c}`);
  for (let r = 0; r < n; r++) for (let c = 0; c <= n; c++) out.push(`v ${r} ${c}`);
  return out;
}
export const boxSides = (r, c) => [`h ${r} ${c}`, `h ${r + 1} ${c}`, `v ${r} ${c}`, `v ${r} ${c + 1}`];
export function boxesOf(key, n) {
  const [k, r, c] = key.split(' '); const R = +r, C = +c, out = [];
  if (k === 'h') { if (R > 0) out.push([R - 1, C]); if (R < n) out.push([R, C]); }
  else { if (C > 0) out.push([R, C - 1]); if (C < n) out.push([R, C]); }
  return out;
}
const count = (lines, r, c) => boxSides(r, c).filter(s => lines.has(s)).length;
function chainGiven(lines, key, n) {
  // how many boxes the opponent could grab after we play `key` (greedy simulation)
  const L = new Set(lines); L.add(key);
  let taken = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (count(L, r, c) === 3) { boxSides(r, c).forEach(s => L.add(s)); taken++; changed = true; }
  }
  return taken;
}
export function aiPick(lines, n, level) {
  const free = allLines(n).filter(k => !lines.has(k));
  const completes = free.filter(k => boxesOf(k, n).some(([r, c]) => count(lines, r, c) === 3));
  if (completes.length && (level === 'hard' || Math.random() < 0.75)) return completes[0];
  if (level === 'easy') return free[Math.floor(Math.random() * free.length)];
  const safe = free.filter(k => boxesOf(k, n).every(([r, c]) => count(lines, r, c) < 2));
  if (safe.length) return safe[Math.floor(Math.random() * safe.length)];
  let best = free[0], bv = Infinity;
  for (const k of free) { const v = chainGiven(lines, k, n); if (v < bv) { bv = v; best = k; } }
  return best;
}

boot({
  id: 'dotsboxes',
  strings: {
    en: {
      'db.easySub': 'Casual opponent', 'db.hardSub': 'Avoids giving boxes away', 'db.pvpSub': 'Pass the device',
      'db.size': 'Board size', 'db.p1': 'Pink claims more colonies!', 'db.p2': 'Cyan claims more colonies!', 'db.tie': 'Equal colonies — a tie',
      'db.again': 'Box claimed — go again!',
      'db.h1': 'Take turns drawing a line between two neighbouring dots.', 'db.h2': 'Close the fourth side of a box to claim it — then you move again.',
      'db.h3': 'Careful: drawing the third side of a box hands it to your opponent. Most boxes wins.',
    },
    id: {
      'db.easySub': 'Lawan santai', 'db.hardSub': 'Menghindari memberi kotak', 'db.pvpSub': 'Bergantian di satu perangkat',
      'db.size': 'Ukuran papan', 'db.p1': 'Merah muda menguasai lebih banyak koloni!', 'db.p2': 'Biru muda menguasai lebih banyak koloni!', 'db.tie': 'Koloni sama banyak — seri',
      'db.again': 'Kotak diklaim — jalan lagi!',
      'db.h1': 'Bergantian menarik garis di antara dua titik bersebelahan.', 'db.h2': 'Tutup sisi keempat sebuah kotak untuk mengklaimnya — lalu jalan lagi.',
      'db.h3': 'Hati-hati: menggambar sisi ketiga memberi kotak itu ke lawan. Kotak terbanyak menang.',
    },
  },
  modes: [{ id: 'easy', label: 'mode.easy', sub: 'db.easySub' }, { id: 'hard', label: 'mode.hard', sub: 'db.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'db.pvpSub' }],
  options: [{ id: 'size', type: 'select', label: 'db.size', def: '4', choices: [{ id: '3', label: { en: '3 × 3', id: '3 × 3' } }, { id: '4', label: { en: '4 × 4', id: '4 × 4' } }, { id: '6', label: { en: '6 × 6', id: '6 × 6' } }] }],
  hud: [{ id: 'p1', label: 'hud.you' }, { id: 'p2', label: 'hud.ai' }],
  howTo: ['db.h1', 'db.h2', 'db.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    if (pvp) { api.hudLabel('p1', 'hud.p1'); api.hudLabel('p2', 'hud.p2'); }
    const n = +api.options.size || 4;
    const lines = new Map(), owner = {};
    let turn = 1, over = false;
    const S = 100 / n, NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-6 -6 112 112'); svg.classList.add('db-svg', 'board-fit');
    const gBox = document.createElementNS(NS, 'g'), gLine = document.createElementNS(NS, 'g'), gHit = document.createElementNS(NS, 'g'), gDot = document.createElementNS(NS, 'g');
    svg.append(gBox, gLine, gHit, gDot);
    const lineEl = {}, boxEl = {};
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const b = document.createElementNS(NS, 'rect');
      Object.entries({ x: c * S + 1.2, y: r * S + 1.2, width: S - 2.4, height: S - 2.4, rx: 2 }).forEach(([k, v]) => b.setAttribute(k, v));
      b.classList.add('db-box'); gBox.appendChild(b); boxEl[`${r} ${c}`] = b;
    }
    for (const key of allLines(n)) {
      const [k, r, c] = key.split(' '); const R = +r, C = +c;
      const [x1, y1, x2, y2] = k === 'h' ? [C * S, R * S, (C + 1) * S, R * S] : [C * S, R * S, C * S, (R + 1) * S];
      const l = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2, y2 }).forEach(([a, v]) => l.setAttribute(a, v));
      l.classList.add('db-line'); gLine.appendChild(l); lineEl[key] = l;
      const hit = document.createElementNS(NS, 'rect');
      const pad = S * 0.22;
      Object.entries(k === 'h' ? { x: x1 + 2, y: y1 - pad, width: S - 4, height: pad * 2 } : { x: x1 - pad, y: y1 + 2, width: pad * 2, height: S - 4 }).forEach(([a, v]) => hit.setAttribute(a, v));
      hit.classList.add('db-hit'); hit.dataset.k = key;
      hit.addEventListener('click', () => human(key));
      hit.addEventListener('pointerenter', () => l.classList.add('hover'));
      hit.addEventListener('pointerleave', () => l.classList.remove('hover'));
      gHit.appendChild(hit);
    }
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) { const d = document.createElementNS(NS, 'circle'); d.setAttribute('cx', c * S); d.setAttribute('cy', r * S); d.setAttribute('r', 1.8); d.classList.add('db-dot'); gDot.appendChild(d); }
    api.stage.appendChild(svg);
    const score = p => Object.values(owner).filter(o => o === p).length;
    function status() {
      if (over) return;
      svg.dataset.turn = turn;
      api.status(pvp ? api.t(turn === 1 ? 'turn.p1' : 'turn.p2') : api.t(turn === 1 ? 'turn.you' : 'turn.ai'));
    }
    function play(key) {
      lines.set(key, turn);
      lineEl[key].classList.add('p' + turn);
      gHit.querySelector(`[data-k="${key}"]`).remove();
      let got = 0;
      for (const [r, c] of boxesOf(key, n)) if (!owner[`${r} ${c}`] && boxSides(r, c).every(s => lines.has(s))) { owner[`${r} ${c}`] = turn; boxEl[`${r} ${c}`].classList.add('p' + turn); got++; }
      api.hud('p1', score(1)); api.hud('p2', score(2));
      if (got) { api.sfx('coin'); api.haptic(15); } else api.sfx(turn === 1 ? 'place' : 'place2');
      if (lines.size === allLines(n).length) return finish();
      if (!got) turn = turn === 1 ? 2 : 1;
      else if (turn === 1 || pvp) api.toast(api.t('db.again'), { duration: 900 });
      status();
      if (!pvp && turn === 2) api.after(420, () => { if (!over) play(aiPick(new Set(lines.keys()), n, api.mode)); });
    }
    function human(key) {
      if (over || lines.has(key) || !api.isPlaying() || (!pvp && turn === 2)) return;
      play(key);
    }
    function finish() {
      over = true;
      const a = score(1), b = score(2);
      const msg = a === b ? api.t('db.tie') : api.t(a > b ? 'db.p1' : 'db.p2');
      api.status(msg); api.sfx(a === b ? 'draw' : (pvp || a > b) ? 'win' : 'lose');
      api.end({ won: pvp || a === b ? undefined : a > b, draw: a === b, title: pvp ? msg : null, stats: [['hud.score', `${a} – ${b}`]], delay: 900 });
    }
    api.hud('p1', 0); api.hud('p2', 0); status();
    return {};
  },
});
