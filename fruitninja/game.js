/* Fruit Ninja — fixes: slicing uses the whole swipe segment (fast swipes no longer skip fruit), a still tap
 * doesn't slice, game over can't fire several times, frame-rate independent physics.
 * Adds combos, sliced halves, Classic / Arcade / Zen modes. */
import { boot } from '../core/shell.js';
import { segPointDist2 } from '../core/util.js';

const W = 360, H = 560, G = 520;
const FRUITS = [['🍎', '#ef4444'], ['🍊', '#f97316'], ['🍋', '#facc15'], ['🍇', '#a855f7'], ['🍉', '#22c55e'], ['🍑', '#fb923c'], ['🍓', '#e11d48'], ['🥝', '#84cc16'], ['🍍', '#eab308'], ['🥥', '#a8a29e']];

boot({
  id: 'fruitninja',
  strings: {
    en: {
      'fn.classicSub': '3 lives · bombs cost a life', 'fn.arcadeSub': '60 s · bombs cost 10 points · golden fruit', 'fn.zenSub': '90 s · no bombs, just slicing',
      'fn.combo': '{n} fruit combo! +{b}', 'fn.best': 'Best combo',
      'fn.h1': 'Swipe across fruit to slice it. A tap without moving does nothing.', 'fn.h2': 'Slice 3 or more in one swipe for a combo bonus.',
      'fn.h3': 'Avoid the bombs. In Classic, every missed fruit costs a life.',
    },
    id: {
      'fn.classicSub': '3 nyawa · bom mengurangi nyawa', 'fn.arcadeSub': '60 dtk · bom −10 poin · buah emas', 'fn.zenSub': '90 dtk · tanpa bom, potong saja',
      'fn.combo': 'Kombo {n} buah! +{b}', 'fn.best': 'Kombo terbaik',
      'fn.h1': 'Swipe melewati buah untuk memotongnya. Tap tanpa bergerak tidak memotong.', 'fn.h2': 'Potong 3 buah atau lebih dalam satu swipe untuk bonus kombo.',
      'fn.h3': 'Hindari bom. Di mode Klasik, setiap buah yang lolos mengurangi nyawa.',
    },
  },
  modes: [
    { id: 'classic', label: 'mode.classic', sub: 'fn.classicSub' }, { id: 'arcade', label: 'mode.arcade', sub: 'fn.arcadeSub' },
    { id: 'zen', label: 'mode.zen', sub: 'fn.zenSub' },
  ],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['fn.h1', 'fn.h2', 'fn.h3'],
  create(api) {
    const mode = api.mode;
    const timed = mode !== 'classic';
    if (timed) api.hudLabel('lives', 'hud.time');
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    let items = [], halves = [], splats = [], pops = [], trail = [];
    let score = 0, lives = 3, timeLeft = mode === 'zen' ? 90 : 60, spawnT = 0.6, t = 0, over = false, bestCombo = 0;
    let swipe = null;

    function spawn() {
      const n = 1 + Math.floor(Math.random() * Math.min(4, 1 + t / 15));
      for (let i = 0; i < n; i++) {
        const bomb = mode !== 'zen' && Math.random() < Math.min(0.22, 0.1 + t / 400);
        const gold = mode === 'arcade' && !bomb && Math.random() < 0.06;
        const [e, c] = bomb ? ['💣', '#64748b'] : FRUITS[Math.floor(Math.random() * FRUITS.length)];
        const x = 40 + Math.random() * (W - 80);
        items.push({ x, y: H + 30, vx: (W / 2 - x) * (0.3 + Math.random() * 0.5) + (Math.random() - 0.5) * 60, vy: -(560 + Math.random() * 160), r: bomb ? 22 : 26, e: gold ? '🌟' : e, c: gold ? '#fbbf24' : c, bomb, gold, rot: 0, vr: (Math.random() - 0.5) * 5 });
      }
    }
    function hud() { api.hud('score', score); api.hud('lives', timed ? Math.ceil(timeLeft) : '❤'.repeat(Math.max(0, lives)) || '0'); }
    function finish() {
      if (over) return;
      over = true; api.sfx('over');
      api.end({ score, won: timed ? undefined : false, stats: [['fn.best', bestCombo]], delay: 900 });
    }
    function slice(it) {
      it.dead = true;
      if (it.bomb) {
        api.sfx('explode'); api.haptic(90);
        splats.push({ x: it.x, y: it.y, c: '#f8fafc', t: 0.6, flash: true });
        if (mode === 'classic') { lives--; hud(); if (lives <= 0) finish(); }
        else { score = Math.max(0, score - 10); pops.push({ x: it.x, y: it.y, txt: '−10', t: 1, c: '#f87171' }); hud(); }
        return 0;
      }
      const ang = Math.atan2(swipe ? swipe.dy : 1, swipe ? swipe.dx : 0) + Math.PI / 2;
      for (const s of [-1, 1]) halves.push({ x: it.x, y: it.y, vx: it.vx + Math.cos(ang) * 90 * s, vy: it.vy * 0.4 - 60, e: it.e, rot: it.rot, vr: s * 4, side: s, t: 1.6 });
      splats.push({ x: it.x, y: it.y, c: it.c, t: 1.2 });
      const pts = it.gold ? 10 : 1;
      score += pts; api.sfx('slice'); api.haptic(6);
      if (it.gold) pops.push({ x: it.x, y: it.y, txt: '+10', t: 1, c: '#fbbf24' });
      return 1;
    }

    api.loop(dt => {
      t += dt;
      for (const h of halves) { h.x += h.vx * dt; h.y += h.vy * dt; h.vy += G * dt; h.rot += h.vr * dt; h.t -= dt; }
      halves = halves.filter(h => h.t > 0 && h.y < H + 60);
      splats.forEach(s => { s.t -= dt; }); splats = splats.filter(s => s.t > 0);
      pops.forEach(p => { p.t -= dt; p.y -= 40 * dt; }); pops = pops.filter(p => p.t > 0);
      trail = trail.filter(p => t - p.t < 0.14);
      if (over) return;
      if (timed) { timeLeft -= dt; if (Math.ceil(timeLeft) !== Math.ceil(timeLeft + dt)) { hud(); if (timeLeft <= 5) api.sfx('tick'); } if (timeLeft <= 0) { timeLeft = 0; hud(); return finish(); } }
      spawnT -= dt;
      if (spawnT <= 0) { spawn(); spawnT = Math.max(0.55, 1.4 - t / 60) * (0.7 + Math.random() * 0.6); }
      for (const it of items) {
        it.x += it.vx * dt; it.y += it.vy * dt; it.vy += G * dt; it.rot += it.vr * dt;
        if (it.x < it.r || it.x > W - it.r) it.vx *= -1;
        if (it.y > H + 40 && it.vy > 0) {
          it.dead = true;
          if (!it.bomb && mode === 'classic') { lives--; hud(); api.sfx('hurt'); if (lives <= 0) finish(); }
        }
      }
      items = items.filter(i => !i.dead);
    }, render, { always: true });

    function render() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0b0e22'); g.addColorStop(1, '#1a1340');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(232,235,255,${0.12 + (i % 4) * 0.08})`; ctx.fillRect((i * 89) % W, (i * 61) % H, 1.5, 1.5); }
      for (const s of splats) {
        if (s.flash) { ctx.fillStyle = `rgba(255,255,255,${s.t * 0.6})`; ctx.fillRect(0, 0, W, H); continue; }
        ctx.globalAlpha = s.t * 0.35; ctx.fillStyle = s.c;
        ctx.beginPath(); ctx.arc(s.x, s.y, 30, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const it of items) {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        if (it.bomb) { ctx.shadowColor = '#f87171'; ctx.shadowBlur = 18 + Math.sin(t * 12) * 6; }
        if (it.gold) { ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 22; }
        ctx.font = `${it.r * 2}px serif`; ctx.fillText(it.e, 0, 2);
        ctx.restore();
      }
      for (const h of halves) {
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot);
        ctx.beginPath(); ctx.rect(h.side < 0 ? -40 : 0, -40, 40, 80); ctx.clip();
        ctx.globalAlpha = Math.min(1, h.t); ctx.font = '52px serif'; ctx.fillText(h.e, 0, 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1], b = trail[i], k = i / trail.length;
          ctx.strokeStyle = `rgba(165,243,252,${k})`; ctx.lineWidth = 2 + k * 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      for (const p of pops) { ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = p.c; ctx.font = '700 20px "Space Grotesk", sans-serif'; ctx.fillText(p.txt, p.x, p.y); }
      ctx.globalAlpha = 1;
    }

    const cv = view.canvas;
    cv.addEventListener('pointerdown', e => {
      if (!api.isPlaying()) return;
      cv.setPointerCapture(e.pointerId);
      const p = view.toLocal(e);
      swipe = { x: p.x, y: p.y, dx: 0, dy: 0, hits: 0 };
      trail = [{ x: p.x, y: p.y, t }];
    });
    cv.addEventListener('pointermove', e => {
      if (!swipe || !api.isPlaying()) return;
      const p = view.toLocal(e);
      const dx = p.x - swipe.x, dy = p.y - swipe.y;
      if (dx * dx + dy * dy < 16) return;
      swipe.dx = dx; swipe.dy = dy;
      for (const it of items) {
        if (it.dead) continue;
        if (segPointDist2(swipe.x, swipe.y, p.x, p.y, it.x, it.y) < (it.r + 4) ** 2) swipe.hits += slice(it);
      }
      items = items.filter(i => !i.dead);
      swipe.x = p.x; swipe.y = p.y;
      trail.push({ x: p.x, y: p.y, t });
      hud();
    });
    const endSwipe = () => {
      if (swipe && swipe.hits >= 3 && !over) {
        const b = swipe.hits * 2; score += b; bestCombo = Math.max(bestCombo, swipe.hits);
        pops.push({ x: swipe.x, y: swipe.y - 20, txt: api.t('fn.combo', { n: swipe.hits, b }), t: 1.2, c: '#a5f3fc' });
        api.sfx('match'); hud();
      } else if (swipe) bestCombo = Math.max(bestCombo, swipe.hits);
      swipe = null;
    };
    cv.addEventListener('pointerup', endSwipe);
    cv.addEventListener('pointercancel', endSwipe);
    hud();
    return {};
  },
});
