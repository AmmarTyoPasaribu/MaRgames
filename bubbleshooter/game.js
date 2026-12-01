/* Nebula Pop — bubble shooter on a hex grid. Aim, bounce off walls, pop 3+ of a colour, drop floating clusters. */
import { boot } from '../core/shell.js';

const COLS = 9, RAD = 19, W = COLS * RAD * 2 + RAD, H = 600, RH = RAD * Math.sqrt(3), MAXR = 14;
const COLORS = ['#f472b6', '#22d3ee', '#fbbf24', '#34d399', '#a78bfa', '#f87171'];

boot({
  id: 'bubbleshooter',
  strings: {
    en: {
      'bs.classicSub': 'The ceiling drops every 6 shots', 'bs.zenSub': 'No ceiling — relax and clear the board',
      'bs.swap': 'Swap bubble', 'bs.cleared': 'Board cleared! +{n}', 'bs.shots': 'Shots',
      'bs.h1': 'Drag or move to aim, release / click to shoot. Bubbles bounce off the walls.',
      'bs.h2': 'Connect 3 or more of the same colour to pop them. Anything left hanging falls for bonus points.',
      'bs.h3': "Tap the bubble at the bottom (or press S) to swap with the next one. Don't let bubbles reach the line.",
    },
    id: {
      'bs.classicSub': 'Langit-langit turun tiap 6 tembakan', 'bs.zenSub': 'Tanpa langit-langit — santai bersihkan papan',
      'bs.swap': 'Tukar gelembung', 'bs.cleared': 'Papan bersih! +{n}', 'bs.shots': 'Tembakan',
      'bs.h1': 'Seret atau gerakkan untuk membidik, lepas / klik untuk menembak. Gelembung memantul di dinding.',
      'bs.h2': 'Hubungkan 3 atau lebih warna sama untuk meletuskan. Yang menggantung akan jatuh dan memberi bonus.',
      'bs.h3': 'Tap gelembung di bawah (atau tekan S) untuk menukar dengan berikutnya. Jangan biarkan gelembung mencapai garis.',
    },
  },
  modes: [{ id: 'classic', label: 'mode.classic', sub: 'bs.classicSub' }, { id: 'zen', label: 'mode.zen', sub: 'bs.zenSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'level', label: 'hud.level' }],
  howTo: ['bs.h1', 'bs.h2', 'bs.h3'],
  create(api) {
    const zen = api.mode === 'zen';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    let grid = new Map(), parity = 0, score = 0, level = 1, shots = 0, cur = null, next = null, shot = null, aim = -Math.PI / 2, pops = [], over = false, t = 0;
    const SX = W / 2, SY = H - 50, DANGER = RAD + (MAXR - 1) * RH;
    const key = (r, c) => r * 100 + c;
    const odd = r => (r + parity) % 2 === 1;
    const colsIn = r => odd(r) ? COLS - 1 : COLS;
    const pos = (r, c) => ({ x: RAD + c * RAD * 2 + (odd(r) ? RAD : 0), y: RAD + r * RH });
    function neighbours(r, c) {
      const o = odd(r);
      const d = o ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]] : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
      return d.map(([dr, dc]) => [r + dr, c + dc]).filter(([rr, cc]) => rr >= 0 && cc >= 0 && cc < colsIn(rr));
    }
    const palette = () => COLORS.slice(0, Math.min(COLORS.length, 3 + Math.floor(level / 2)));
    function fill(rows) {
      grid = new Map(); parity = 0;
      const pal = palette();
      for (let r = 0; r < rows; r++) for (let c = 0; c < colsIn(r); c++) {
        let col = pal[Math.floor(Math.random() * pal.length)];
        if (c > 0 && Math.random() < 0.45 && grid.get(key(r, c - 1))) col = grid.get(key(r, c - 1));
        grid.set(key(r, c), col);
      }
    }
    const present = () => { const s = new Set(grid.values()); return s.size ? [...s] : palette(); };
    const randColor = () => { const p = present(); return p[Math.floor(Math.random() * p.length)]; };
    function load() { cur = next || randColor(); next = randColor(); if (!present().includes(cur)) cur = randColor(); }
    function hud() { api.hud('score', api.fmt(score)); api.hud('level', level); }
    function addRow() {
      parity ^= 1;
      const ng = new Map();
      for (const [k, v] of grid) { const r = Math.floor(k / 100), c = k % 100; ng.set(key(r + 1, c), v); }
      grid = ng;
      const pal = present();
      for (let c = 0; c < colsIn(0); c++) grid.set(key(0, c), pal[Math.floor(Math.random() * pal.length)]);
      api.sfx('drop');
    }
    function fire() {
      if (shot || over || !api.isPlaying()) return;
      shot = { x: SX, y: SY, vx: Math.cos(aim) * 900, vy: Math.sin(aim) * 900, c: cur };
      load(); api.sfx('shoot');
    }
    function snap() {
      let best = null, bd = Infinity;
      const rGuess = Math.round((shot.y - RAD) / RH);
      for (let r = Math.max(0, rGuess - 1); r <= rGuess + 1; r++) for (let c = 0; c < colsIn(r); c++) {
        if (grid.has(key(r, c))) continue;
        if (r > 0 && !neighbours(r, c).some(([a, b]) => grid.has(key(a, b)))) continue;
        const p = pos(r, c), d = (p.x - shot.x) ** 2 + (p.y - shot.y) ** 2;
        if (d < bd) { bd = d; best = [r, c]; }
      }
      if (!best) best = [Math.max(0, rGuess), Math.min(colsIn(Math.max(0, rGuess)) - 1, Math.max(0, Math.round((shot.x - RAD) / (RAD * 2))))];
      const [r, c] = best;
      grid.set(key(r, c), shot.c);
      const color = shot.c; shot = null;
      // match
      const group = [[r, c]], seen = new Set([key(r, c)]);
      for (let i = 0; i < group.length; i++) for (const [a, b] of neighbours(...group[i])) { const k = key(a, b); if (!seen.has(k) && grid.get(k) === color) { seen.add(k); group.push([a, b]); } }
      let popped = 0, dropped = 0;
      if (group.length >= 3) {
        for (const [a, b] of group) { const p = pos(a, b); pops.push({ ...p, c: color, t: 0.4, vy: 0 }); grid.delete(key(a, b)); }
        popped = group.length;
        // floating
        const anchored = new Set(), stack = [];
        for (let c2 = 0; c2 < COLS; c2++) if (grid.has(key(0, c2))) { anchored.add(key(0, c2)); stack.push([0, c2]); }
        while (stack.length) { const [a, b] = stack.pop(); for (const [x, y] of neighbours(a, b)) { const k = key(x, y); if (grid.has(k) && !anchored.has(k)) { anchored.add(k); stack.push([x, y]); } } }
        for (const k of [...grid.keys()]) if (!anchored.has(k)) { const p = pos(Math.floor(k / 100), k % 100); pops.push({ ...p, c: grid.get(k), t: 1.2, vy: -60, fall: true }); grid.delete(k); dropped++; }
        score += popped * 10 + dropped * 25 * (1 + Math.floor(dropped / 5));
        api.sfx(dropped ? 'match' : 'pop'); api.haptic(dropped ? 25 : 10);
      } else { api.sfx('place'); shots++; if (!zen && shots % 6 === 0) addRow(); }
      if (!grid.size) {
        const bonus = 500 * level; score += bonus; level++;
        api.toast(api.t('bs.cleared', { n: bonus }), { duration: 1500 }); api.sfx('levelup');
        fill(Math.min(9, 4 + level)); shots = 0; next = randColor();
      }
      hud();
      if ([...grid.keys()].some(k => pos(Math.floor(k / 100), k % 100).y + RAD > DANGER + RAD)) {
        over = true; api.sfx('over');
        api.end({ score, stats: [['hud.level', level]], delay: 800 });
      }
    }
    api.loop(dt => {
      t += dt;
      pops.forEach(p => { p.t -= dt; if (p.fall) { p.vy += 900 * dt; p.y += p.vy * dt; } }); pops = pops.filter(p => p.t > 0);
      if (over || !shot) return;
      const steps = 6;
      for (let s = 0; s < steps && shot; s++) {
        shot.x += shot.vx * dt / steps; shot.y += shot.vy * dt / steps;
        if (shot.x < RAD) { shot.x = RAD; shot.vx = Math.abs(shot.vx); api.sfx('bounce'); }
        if (shot.x > W - RAD) { shot.x = W - RAD; shot.vx = -Math.abs(shot.vx); api.sfx('bounce'); }
        if (shot.y <= RAD) { snap(); break; }
        for (const k of grid.keys()) { const p = pos(Math.floor(k / 100), k % 100); if ((p.x - shot.x) ** 2 + (p.y - shot.y) ** 2 < (RAD * 1.7) ** 2) { snap(); break; } }
      }
    }, render, { always: true });

    function bubble(x, y, c, a = 1, r = RAD - 1) {
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c); g.addColorStop(1, c);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
      const neb = ctx.createRadialGradient(W * 0.7, H * 0.3, 10, W * 0.7, H * 0.3, 300);
      neb.addColorStop(0, 'rgba(192,132,252,.18)'); neb.addColorStop(1, 'rgba(192,132,252,0)');
      ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(248,113,113,.45)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, DANGER + RAD); ctx.lineTo(W, DANGER + RAD); ctx.stroke(); ctx.setLineDash([]);
      for (const [k, c] of grid) { const p = pos(Math.floor(k / 100), k % 100); bubble(p.x, p.y, c); }
      for (const p of pops) { if (p.fall) bubble(p.x, p.y, p.c, Math.min(1, p.t)); else { ctx.globalAlpha = p.t * 2.5; ctx.strokeStyle = p.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, RAD * (1.6 - p.t), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } }
      // aim guide with one bounce
      if (!over) {
        ctx.strokeStyle = 'rgba(232,235,255,.35)'; ctx.setLineDash([4, 8]); ctx.lineWidth = 2; ctx.beginPath();
        let x = SX, y = SY, vx = Math.cos(aim), vy = Math.sin(aim), len = 0;
        ctx.moveTo(x, y);
        while (len < 520 && y > 0) { x += vx * 6; y += vy * 6; len += 6; if (x < RAD || x > W - RAD) { vx = -vx; ctx.lineTo(x, y); } }
        ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
      }
      if (shot) bubble(shot.x, shot.y, shot.c);
      ctx.fillStyle = '#151a3d'; ctx.beginPath(); ctx.arc(SX, SY, 30, 0, 7); ctx.fill();
      if (cur && !over) bubble(SX, SY, cur);
      if (next && !over) bubble(SX + 62, SY + 14, next, 0.9, RAD * 0.7);
    }

    const cv = view.canvas;
    const setAim = e => {
      const p = view.toLocal(e);
      let a = Math.atan2(p.y - SY, p.x - SX);
      if (a > 0) a = a > Math.PI / 2 ? -Math.PI + 0.12 : -0.12;
      aim = Math.max(-Math.PI + 0.12, Math.min(-0.12, a));
    };
    let down = null;
    cv.addEventListener('pointermove', e => { if (api.isPlaying() && (down || e.pointerType === 'mouse')) setAim(e); });
    cv.addEventListener('pointerdown', e => {
      if (!api.isPlaying()) return;
      const p = view.toLocal(e);
      if (Math.hypot(p.x - SX, p.y - SY) < 34 || Math.hypot(p.x - SX - 62, p.y - SY - 14) < 24) { [cur, next] = [next, cur]; api.sfx('flip'); return; }
      cv.setPointerCapture(e.pointerId); down = true; setAim(e);
    });
    cv.addEventListener('pointerup', e => { if (!down) return; down = false; setAim(e); fire(); });
    api.onKey(e => {
      if (e.key === 'ArrowLeft') { aim = Math.max(-Math.PI + 0.12, aim - 0.06); e.preventDefault(); }
      if (e.key === 'ArrowRight') { aim = Math.min(-0.12, aim + 0.06); e.preventDefault(); }
      if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); fire(); }
      if (e.key === 's' || e.key === 'S') { [cur, next] = [next, cur]; api.sfx('flip'); }
    });
    fill(5); load(); hud();
    return { partial: () => ({ score }) };
  },
});
