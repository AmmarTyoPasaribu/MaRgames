/* Asteroid Drift — rotate, thrust and blast drifting rocks that split into smaller pieces. */
import { boot } from '../core/shell.js';
import { holdState } from '../core/canvas.js';

const W = 480, H = 480;

boot({
  id: 'asteroids',
  strings: {
    en: {
      'as.classicSub': 'Waves get bigger and faster', 'as.hardSub': 'Faster rocks, 2 lives',
      'as.thrust': 'Thrust', 'as.fire': 'Fire', 'as.left': 'Turn left', 'as.right': 'Turn right', 'as.wave': 'Wave {n}',
      'as.h1': '← → rotate · ↑ thrust · Space fire · H hyperspace.', 'as.h2': 'Big rocks split into smaller, faster ones. Small rocks are worth the most.',
      'as.h3': 'The edges wrap around. An extra life every 10 000 points.',
    },
    id: {
      'as.classicSub': 'Gelombang makin besar dan cepat', 'as.hardSub': 'Batu lebih cepat, 2 nyawa',
      'as.thrust': 'Dorong', 'as.fire': 'Tembak', 'as.left': 'Putar kiri', 'as.right': 'Putar kanan', 'as.wave': 'Gelombang {n}',
      'as.h1': '← → putar · ↑ dorong · Spasi tembak · H hiperspasi.', 'as.h2': 'Batu besar pecah jadi batu kecil yang lebih cepat. Batu kecil paling bernilai.',
      'as.h3': 'Tepi layar tersambung. Nyawa tambahan tiap 10.000 poin.',
    },
  },
  modes: [{ id: 'classic', label: 'mode.classic', sub: 'as.classicSub' }, { id: 'hard', label: 'mode.hard', sub: 'as.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'wave', label: 'hud.wave' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['as.h1', 'as.h2', 'as.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, inv: 2, thrust: false };
    let rocks = [], shots = [], parts = [], score = 0, lives = hard ? 2 : 3, wave = 0, cool = 0, over = false, banner = 0, nextLife = 10000, t = 0, respawn = 0;
    const keys = { left: false, right: false, thrust: false, fire: false };
    const wrap = o => { o.x = (o.x + W) % W; o.y = (o.y + H) % H; };
    function rock(x, y, size) {
      const sp = (40 + Math.random() * 50) * (4 - size) * 0.5 * (hard ? 1.35 : 1) * (1 + wave * 0.04);
      const a = Math.random() * Math.PI * 2;
      const verts = Array.from({ length: 11 }, (_, i) => ({ a: i / 11 * Math.PI * 2, r: 0.75 + Math.random() * 0.35 }));
      return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size, r: [0, 12, 22, 40][size], rot: 0, vr: (Math.random() - 0.5) * 1.5, verts };
    }
    function newWave() {
      wave++; banner = 1.5; api.hud('wave', wave);
      for (let i = 0; i < 3 + wave; i++) {
        let x, y;
        do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - ship.x, y - ship.y) < 140);
        rocks.push(rock(x, y, 3));
      }
    }
    const hud = () => { api.hud('score', api.fmt(score)); api.hud('lives', lives); };
    function burst(x, y, n, col) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 40 + Math.random() * 160; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0.4 + Math.random() * 0.5, col }); } }
    function fire() {
      if (cool > 0 || respawn > 0 || shots.length >= 6) return;
      shots.push({ x: ship.x + Math.cos(ship.a) * 14, y: ship.y + Math.sin(ship.a) * 14, vx: ship.vx + Math.cos(ship.a) * 480, vy: ship.vy + Math.sin(ship.a) * 480, t: 0.9 });
      cool = 0.2; api.sfx('laser');
    }
    function hyper() { if (respawn > 0) return; ship.x = Math.random() * W; ship.y = Math.random() * H; ship.vx = ship.vy = 0; ship.inv = 0.6; api.sfx('whoosh'); }
    function die() {
      lives--; hud(); burst(ship.x, ship.y, 40, '#22d3ee'); api.sfx('explode'); api.haptic(90);
      if (lives <= 0) { over = true; api.end({ score, won: false, stats: [['hud.wave', wave]], delay: 1200 }); return; }
      respawn = 1.4;
    }
    newWave(); hud();

    api.loop(dt => {
      t += dt; banner = Math.max(0, banner - dt);
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }); parts = parts.filter(p => p.t > 0);
      for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r); }
      if (over) return;
      cool -= dt; ship.inv -= dt;
      if (respawn > 0) { respawn -= dt; if (respawn <= 0) { Object.assign(ship, { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 2.5 }); } return; }
      if (keys.left) ship.a -= 4.2 * dt;
      if (keys.right) ship.a += 4.2 * dt;
      ship.thrust = keys.thrust;
      if (keys.thrust) { ship.vx += Math.cos(ship.a) * 260 * dt; ship.vy += Math.sin(ship.a) * 260 * dt; if (Math.random() < 0.5) parts.push({ x: ship.x - Math.cos(ship.a) * 10, y: ship.y - Math.sin(ship.a) * 10, vx: -Math.cos(ship.a) * 120 + (Math.random() - 0.5) * 40, vy: -Math.sin(ship.a) * 120 + (Math.random() - 0.5) * 40, t: 0.25, col: '#fb923c' }); }
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 320) { ship.vx *= 320 / sp; ship.vy *= 320 / sp; }
      ship.vx *= Math.pow(0.6, dt); ship.vy *= Math.pow(0.6, dt);
      ship.x += ship.vx * dt; ship.y += ship.vy * dt; wrap(ship);
      if (keys.fire) fire();
      for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; wrap(s); }
      const born = [];
      for (const s of shots) {
        if (s.t <= 0) continue;
        for (const r of rocks) {
          if (r.dead) continue;
          if ((s.x - r.x) ** 2 + (s.y - r.y) ** 2 < r.r * r.r) {
            s.t = 0; r.dead = true;
            score += [0, 100, 50, 20][r.size];
            burst(r.x, r.y, 10 + r.size * 4, '#cbd5e1');
            api.sfx(r.size === 1 ? 'pop' : 'explode');
            if (r.size > 1) born.push(rock(r.x, r.y, r.size - 1), rock(r.x, r.y, r.size - 1));
            break;
          }
        }
      }
      shots = shots.filter(s => s.t > 0);
      rocks = rocks.filter(r => !r.dead).concat(born);
      if (score >= nextLife) { nextLife += 10000; lives++; api.sfx('levelup'); }
      hud();
      if (ship.inv <= 0) for (const r of rocks) if ((ship.x - r.x) ** 2 + (ship.y - r.y) ** 2 < (r.r + 9) ** 2) { die(); break; }
      if (!rocks.length) { score += 250 * wave; api.sfx('levelup'); newWave(); }
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(232,235,255,${0.1 + (i % 5) * 0.08})`; ctx.fillRect((i * 131) % W, (i * 71) % H, 1.4, 1.4); }
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.8; ctx.fillStyle = 'rgba(148,163,184,.12)';
      for (const r of rocks) {
        ctx.beginPath();
        r.verts.forEach((v, i) => { const a = v.a + r.rot, x = r.x + Math.cos(a) * r.r * v.r, y = r.y + Math.sin(a) * r.r * v.r; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#fbbf24';
      for (const s of shots) { ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, 7); ctx.fill(); }
      for (const p of parts) { ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 2, 2); }
      ctx.globalAlpha = 1;
      if (!over && respawn <= 0 && (ship.inv <= 0 || Math.floor(t * 10) % 2)) {
        ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(ship.a);
        ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.stroke();
        if (ship.thrust && Math.random() < 0.8) { ctx.strokeStyle = '#fb923c'; ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(-16 - Math.random() * 6, 0); ctx.lineTo(-7, 4); ctx.stroke(); }
        ctx.restore(); ctx.shadowBlur = 0;
      }
      if (banner > 0) { ctx.globalAlpha = Math.min(1, banner); ctx.fillStyle = '#fbbf24'; ctx.font = '700 26px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(api.t('as.wave', { n: wave }), W / 2, H / 2 - 60); ctx.globalAlpha = 1; }
    }

    const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'thrust', w: 'thrust', ' ': 'fire' };
    api.onKey(e => { const k = map[e.key]; if (k) { e.preventDefault(); keys[k] = true; if (k === 'fire') fire(); } if (e.key === 'h' || e.key === 'H') hyper(); });
    api.onKey(e => { const k = map[e.key]; if (k) keys[k] = false; }, 'keyup');
    const row = api.el('div', 'ctl-row touch-only');
    const mk = (ic, label, k, cls = '') => { const b = api.button(ic, label, null, cls); holdState(b, v => { keys[k] = v; if (v && k === 'fire') fire(); }); return b; };
    const fireB = mk('target', 'as.fire', 'fire', 'ctrl-btn--wide');
    row.append(mk('undo', 'as.left', 'left'), mk('rotate', 'as.right', 'right'), mk('arrowUp', 'as.thrust', 'thrust'), fireB);
    api.controls.appendChild(row);
    return { partial: () => ({ score }) };
  },
});
