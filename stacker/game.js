/* Station Stacker — a module slides back and forth; tap to drop it on the tower. Overhangs are sliced off. */
import { boot } from '../core/shell.js';

const W = 360, H = 560, BH = 26;

boot({
  id: 'stacker',
  strings: {
    en: {
      'st.normalSub': 'Steady speed-up', 'st.hardSub': 'Faster modules, narrower start', 'st.perfect': 'Perfect!', 'st.height': 'Height', 'st.perfects': 'Perfect drops',
      'st.h1': 'Tap, click or press Space to drop the moving module.', 'st.h2': 'Whatever hangs over the edge is cut off — the tower gets narrower.',
      'st.h3': 'Perfect drops (almost exact) restore a little width and score a bonus.',
    },
    id: {
      'st.normalSub': 'Makin cepat perlahan', 'st.hardSub': 'Modul lebih cepat, awal lebih sempit', 'st.perfect': 'Sempurna!', 'st.height': 'Tinggi', 'st.perfects': 'Jatuh sempurna',
      'st.h1': 'Tap, klik, atau tekan Spasi untuk menjatuhkan modul yang bergerak.', 'st.h2': 'Bagian yang menggantung akan terpotong — menara makin sempit.',
      'st.h3': 'Jatuh sempurna (hampir pas) menambah sedikit lebar dan memberi bonus.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'st.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'st.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'h', label: 'st.height' }],
  howTo: ['st.h1', 'st.h2', 'st.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const startW = hard ? 150 : 200;
    let tower = [{ x: (W - startW) / 2, w: startW, hue: 260 }], cur = null, falling = [], score = 0, perfects = 0, streak = 0, camY = 0, over = false, t = 0, flash = 0, popup = null;
    function spawn() {
      const top = tower[tower.length - 1];
      const fromLeft = tower.length % 2 === 0;
      const sp = (hard ? 200 : 150) + tower.length * (hard ? 7 : 5);
      cur = { x: fromLeft ? -top.w : W, w: top.w, dir: fromLeft ? 1 : -1, sp: Math.min(sp, 520), hue: (top.hue + 12) % 360 };
    }
    function drop() {
      if (!cur || over) return;
      const top = tower[tower.length - 1];
      const left = Math.max(cur.x, top.x), right = Math.min(cur.x + cur.w, top.x + top.w);
      const overlap = right - left;
      if (overlap <= 0) {
        falling.push({ ...cur, y: tower.length, vy: 0 }); cur = null; over = true;
        api.sfx('explode'); api.haptic(80);
        api.end({ score, stats: [['st.height', tower.length - 1], ['st.perfects', perfects]], delay: 1000 });
        return;
      }
      const diff = Math.abs(cur.x - top.x);
      let block;
      if (diff < 4) {
        streak++; perfects++;
        const grow = Math.min(W * 0.8, top.w + (streak >= 3 ? 8 : 0));
        block = { x: top.x - (grow - top.w) / 2, w: grow, hue: cur.hue };
        score += 2 + streak; flash = 0.25; popup = { t: 0.9 };
        api.tone(523 + streak * 60, 0.15, 'sine', 0.12); api.haptic(20);
      } else {
        streak = 0;
        block = { x: left, w: overlap, hue: cur.hue };
        const cutX = cur.x < top.x ? cur.x : right, cutW = cur.w - overlap;
        falling.push({ x: cutX, w: cutW, y: tower.length, vy: 0, hue: cur.hue });
        score += 1; api.sfx('drop');
      }
      tower.push(block); cur = null;
      api.hud('score', score); api.hud('h', tower.length - 1);
      spawn();
    }
    api.loop(dt => {
      t += dt; flash = Math.max(0, flash - dt);
      if (popup) { popup.t -= dt; if (popup.t <= 0) popup = null; }
      for (const f of falling) { f.vy += 900 * dt; f.y -= f.vy * dt / BH; }
      falling = falling.filter(f => f.y > -40);
      const target = Math.max(0, tower.length - 12) * BH;
      camY += (target - camY) * Math.min(1, dt * 5);
      if (over || !cur) return;
      cur.x += cur.dir * cur.sp * dt;
      const top = tower[tower.length - 1];
      if (cur.dir > 0 && cur.x > W - cur.w * 0.15 && cur.x > top.x + 10) cur.dir = -1;
      if (cur.dir < 0 && cur.x < -cur.w * 0.85 && cur.x + cur.w < top.x + top.w - 10) cur.dir = 1;
    }, render, { always: true });
    const yOf = i => H - 60 - i * BH + camY;
    function block(x, y, w, hue, a = 1) {
      ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, y, 0, y + BH);
      g.addColorStop(0, `hsl(${hue},85%,68%)`); g.addColorStop(1, `hsl(${hue},70%,45%)`);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, BH - 2);
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(5,6,15,.35)';
      for (let k = x + 8; k < x + w - 8; k += 16) ctx.fillRect(k, y + 9, 8, 6);
      ctx.globalAlpha = 1;
    }
    function render() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      const k = Math.min(1, camY / 2000);
      g.addColorStop(0, `hsl(${250 - k * 30},60%,${6 + (1 - k) * 4}%)`); g.addColorStop(1, '#1a1440');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { ctx.fillStyle = `rgba(232,235,255,${0.1 + (i % 4) * 0.12})`; ctx.fillRect((i * 83) % W, ((i * 59) + camY * 0.2) % H, 1.4, 1.4); }
      ctx.fillStyle = '#2b3466'; ctx.fillRect(0, yOf(0) + BH, W, 400);
      tower.forEach((b, i) => block(b.x, yOf(i), b.w, b.hue));
      for (const f of falling) block(f.x, yOf(f.y), f.w, f.hue, 0.8);
      if (cur) block(cur.x, yOf(tower.length), cur.w, cur.hue);
      if (flash) { const top = tower[tower.length - 1]; ctx.strokeStyle = `rgba(255,255,255,${flash * 4})`; ctx.lineWidth = 3; ctx.strokeRect(top.x - 3, yOf(tower.length - 1) - 3, top.w + 6, BH + 4); }
      if (popup) { ctx.globalAlpha = popup.t; ctx.fillStyle = '#fbbf24'; ctx.font = '700 22px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(api.t('st.perfect'), W / 2, yOf(tower.length) - 30 - (0.9 - popup.t) * 30); ctx.globalAlpha = 1; }
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '700 40px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tower.length - 1, W / 2, 60);
    }
    api.onKey(e => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); if (!e.repeat) drop(); } });
    view.canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (api.isPlaying()) drop(); });
    api.stage.addEventListener('pointerdown', e => { if (e.target === api.stage && api.isPlaying()) drop(); });
    spawn(); api.hud('score', 0); api.hud('h', 0);
    return {};
  },
});
