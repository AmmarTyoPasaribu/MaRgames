/* Star Runner — endless runner: jump rocks, duck drones, collect stars. */
import { boot } from '../core/shell.js';
import { holdState, swipe, rr } from '../core/canvas.js';

const W = 480, H = 320, GROUND = 260;

boot({
  id: 'runner',
  strings: {
    en: {
      'ru.normalSub': 'Starts easy, speeds up', 'ru.hardSub': 'Fast from the first step', 'ru.jump': 'Jump', 'ru.duck': 'Duck', 'ru.stars': 'Stars', 'ru.dist': 'Distance',
      'ru.h1': 'Space / ↑ / tap to jump — hold for a higher jump, press again in the air for a double jump.',
      'ru.h2': '↓ / swipe down / Duck button to slide under flying drones.', 'ru.h3': 'Collect stars for bonus points. The track keeps getting faster.',
    },
    id: {
      'ru.normalSub': 'Mulai mudah, makin cepat', 'ru.hardSub': 'Cepat sejak langkah pertama', 'ru.jump': 'Lompat', 'ru.duck': 'Menunduk', 'ru.stars': 'Bintang', 'ru.dist': 'Jarak',
      'ru.h1': 'Spasi / ↑ / tap untuk melompat — tahan untuk lompatan lebih tinggi, tekan lagi di udara untuk lompat ganda.',
      'ru.h2': '↓ / swipe ke bawah / tombol Menunduk untuk meluncur di bawah drone.', 'ru.h3': 'Kumpulkan bintang untuk bonus. Lintasan terus bertambah cepat.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'ru.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'ru.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'stars', label: 'ru.stars' }],
  howTo: ['ru.h1', 'ru.h2', 'ru.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const p = { x: 80, y: GROUND, vy: 0, air: false, jumps: 0, duck: false, holding: false, holdT: 0 };
    let obs = [], stars = [], parts = [], speed = hard ? 300 : 230, dist = 0, collected = 0, spawnT = 1.2, over = false, t = 0, scroll = 0;
    const score = () => Math.floor(dist / 10) + collected * 50;
    function jump() {
      if (over) return;
      if (!p.air) { p.vy = -560; p.air = true; p.jumps = 1; p.holding = true; p.holdT = 0; api.sfx('tap'); api.tone(500, 0.08, 'triangle', 0.08, 800); }
      else if (p.jumps < 2) { p.vy = -480; p.jumps = 2; p.holding = true; p.holdT = 0; api.tone(700, 0.08, 'triangle', 0.08, 1000); }
    }
    function spawn() {
      const r = Math.random();
      if (r < 0.55) obs.push({ k: 'rock', x: W + 20, w: 22 + Math.random() * 22, h: 22 + Math.random() * 20 });
      else if (r < 0.85) obs.push({ k: 'drone', x: W + 20, w: 34, h: 18, y: GROUND - 58 - Math.random() * 8 });
      else { obs.push({ k: 'rock', x: W + 20, w: 26, h: 30 }); obs.push({ k: 'rock', x: W + 20 + 160 + Math.random() * 60, w: 24, h: 26 }); }
      if (Math.random() < 0.6) { const n = 3 + Math.floor(Math.random() * 3), y = GROUND - 40 - Math.random() * 90; for (let i = 0; i < n; i++) stars.push({ x: W + 220 + i * 28, y, got: false }); }
    }
    api.loop(dt => {
      t += dt;
      parts.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 600 * dt; q.t -= dt; }); parts = parts.filter(q => q.t > 0);
      if (over) return;
      speed += dt * (hard ? 9 : 7); dist += speed * dt; scroll += speed * dt;
      // physics
      if (p.holding && p.vy < 0 && p.holdT < 0.18) { p.holdT += dt; p.vy -= 900 * dt; }
      p.vy += (p.duck && p.air ? 3600 : 1800) * dt; p.y += p.vy * dt;
      if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; if (p.air) { p.air = false; p.jumps = 0; } }
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = Math.max(0.65, 1.6 - speed / 600) * (0.75 + Math.random() * 0.6); }
      const ph = p.duck && !p.air ? 22 : 40, pw = p.duck && !p.air ? 34 : 24;
      const px = p.x - pw / 2, py = p.y - ph;
      for (const o of obs) {
        o.x -= speed * dt;
        const oy = o.k === 'rock' ? GROUND - o.h : o.y;
        if (px + pw - 4 > o.x && px + 4 < o.x + o.w && py + ph - 2 > oy && py + 4 < oy + o.h) {
          over = true; api.sfx('explode'); api.haptic(90);
          for (let i = 0; i < 30; i++) parts.push({ x: p.x, y: p.y - 20, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 300, t: 0.8, c: '#22d3ee' });
          api.end({ score: score(), stats: [['ru.dist', Math.floor(dist / 10) + ' m'], ['ru.stars', collected]], delay: 900 });
          return;
        }
      }
      obs = obs.filter(o => o.x > -80);
      for (const s of stars) {
        s.x -= speed * dt;
        if (!s.got && Math.abs(s.x - p.x) < 18 && Math.abs(s.y - (p.y - ph / 2)) < ph / 2 + 10) { s.got = true; collected++; api.sfx('coin'); }
      }
      stars = stars.filter(s => s.x > -20 && !s.got);
      api.hud('score', score()); api.hud('stars', collected);
    }, render, { always: true });

    function render() {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#090b1f'); g.addColorStop(1, '#1d1645');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 50; i++) { const x = ((i * 97) - scroll * 0.1 * (1 + i % 3)) % W; ctx.fillStyle = `rgba(232,235,255,${0.15 + (i % 3) * 0.15})`; ctx.fillRect((x + W) % W, (i * 41) % 200, 1.5, 1.5); }
      ctx.fillStyle = 'rgba(124,92,255,.35)';
      for (let i = 0; i < 4; i++) { const x = ((i * 180 - scroll * 0.3) % (W + 200) + W + 200) % (W + 200) - 100; ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x + 70, GROUND - 90 - i * 10); ctx.lineTo(x + 150, GROUND); ctx.fill(); }
      ctx.fillStyle = '#1e2547'; ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(0, GROUND, W, 2);
      ctx.fillStyle = 'rgba(34,211,238,.25)';
      for (let x = -(scroll % 40); x < W; x += 40) ctx.fillRect(x, GROUND + 14, 20, 3);
      for (const s of stars) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(t * 3); ctx.fillStyle = '#fbbf24'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 10; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 3.5 : 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.restore(); }
      for (const o of obs) {
        if (o.k === 'rock') { ctx.fillStyle = '#64748b'; rr(ctx, o.x, GROUND - o.h, o.w, o.h, 6); ctx.fill(); ctx.fillStyle = '#94a3b8'; ctx.fillRect(o.x + 4, GROUND - o.h + 4, o.w * 0.3, 3); }
        else { ctx.fillStyle = '#f472b6'; ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 12; rr(ctx, o.x, o.y, o.w, o.h, 8); ctx.fill(); ctx.shadowBlur = 0; ctx.fillStyle = '#05060f'; ctx.fillRect(o.x + 8, o.y + 6, 18, 5); ctx.fillStyle = 'rgba(244,114,182,.6)'; ctx.fillRect(o.x + 2, o.y - 3 + Math.sin(t * 30) * 1, 30, 2); }
      }
      // runner (astronaut)
      const ducking = p.duck && !p.air;
      ctx.save(); ctx.translate(p.x, p.y);
      if (!over) {
        const leg = p.air ? 0 : Math.sin(t * 18) * 6;
        ctx.fillStyle = '#e8ebff';
        if (ducking) { rr(ctx, -17, -22, 34, 18, 8); ctx.fill(); ctx.fillStyle = '#22d3ee'; rr(ctx, 4, -19, 11, 8, 3); ctx.fill(); }
        else {
          ctx.fillRect(-7 + leg * 0.5, -12, 5, 12); ctx.fillRect(2 - leg * 0.5, -12, 5, 12);
          rr(ctx, -10, -32, 20, 22, 6); ctx.fill();
          ctx.beginPath(); ctx.arc(0, -36, 10, 0, 7); ctx.fill();
          ctx.fillStyle = '#22d3ee'; rr(ctx, -2, -41, 11, 8, 3); ctx.fill();
          ctx.fillStyle = '#7c5cff'; ctx.fillRect(-14, -30, 5, 14);
        }
      }
      ctx.restore();
      for (const q of parts) { ctx.globalAlpha = q.t; ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, 3, 3); }
      ctx.globalAlpha = 1;
    }

    const setDuck = v => { p.duck = v; if (v) api.sfx('whoosh'); };
    api.onKey(e => {
      if ([' ', 'ArrowUp', 'w'].includes(e.key)) { e.preventDefault(); if (!e.repeat) jump(); }
      if (['ArrowDown', 's'].includes(e.key)) { e.preventDefault(); if (!p.duck) setDuck(true); }
    });
    api.onKey(e => {
      if ([' ', 'ArrowUp', 'w'].includes(e.key)) p.holding = false;
      if (['ArrowDown', 's'].includes(e.key)) setDuck(false);
    }, 'keyup');
    const cv = view.canvas;
    const un = swipe(cv, d => { if (d === 'down') { setDuck(true); setTimeout(() => setDuck(false), 450); } else if (d === 'up') jump(); }, { onTap: () => {} });
    cv.addEventListener('pointerdown', () => { if (api.isPlaying()) jump(); });
    cv.addEventListener('pointerup', () => { p.holding = false; });
    const row = api.el('div', 'ctl-row touch-only');
    const jb = api.button('arrowUp', 'ru.jump', null, 'ctrl-btn--wide'); jb.innerHTML += `<span class="ctrl-text">${api.t('ru.jump')}</span>`;
    holdState(jb, v => { if (v) jump(); else p.holding = false; });
    const db = api.button('arrowDown', 'ru.duck', null, 'ctrl-btn--wide'); db.innerHTML += `<span class="ctrl-text">${api.t('ru.duck')}</span>`;
    holdState(db, setDuck);
    row.append(db, jb);
    api.controls.appendChild(row);
    return { destroy: un, partial: () => ({ score: score() }) };
  },
});
