/* Flappy Bird — space edition. Fixes: frame-rate independent physics, hitbox includes pipe caps,
 * gap shrinks with score, keys only act on the game screen, medals. */
import { boot } from '../core/shell.js';
import { rr } from '../core/canvas.js';

const W = 320, H = 520, GROUND = 60, PW = 54;

boot({
  id: 'flappybird',
  strings: {
    en: {
      'fb.normalSub': 'Wide gates, gentle speed-up', 'fb.hardSub': 'Narrow gates, faster from the start',
      'fb.tap': 'Tap, click or press Space to fly', 'fb.medal': 'Medal',
      'fb.none': '—', 'fb.bronze': 'Bronze', 'fb.silver': 'Silver', 'fb.gold': 'Gold', 'fb.platinum': 'Platinum',
      'fb.h1': 'Tap, click, Space or ↑ to flap.', 'fb.h2': 'Fly through the gaps between the asteroid pillars.',
      'fb.h3': 'Medals: bronze 10 · silver 25 · gold 50 · platinum 100.',
    },
    id: {
      'fb.normalSub': 'Gerbang lebar, makin cepat perlahan', 'fb.hardSub': 'Gerbang sempit, cepat sejak awal',
      'fb.tap': 'Tap, klik, atau tekan Spasi untuk terbang', 'fb.medal': 'Medali',
      'fb.none': '—', 'fb.bronze': 'Perunggu', 'fb.silver': 'Perak', 'fb.gold': 'Emas', 'fb.platinum': 'Platinum',
      'fb.h1': 'Tap, klik, Spasi, atau ↑ untuk mengepak.', 'fb.h2': 'Terbang melewati celah di antara pilar asteroid.',
      'fb.h3': 'Medali: perunggu 10 · perak 25 · emas 50 · platinum 100.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'fb.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'fb.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }],
  howTo: ['fb.h1', 'fb.h2', 'fb.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const bird = { x: 86, y: H / 2 - 40, vy: 0, r: 13 };
    let pipes = [], score = 0, started = false, dead = false, t = 0, spawnT = 0, groundX = 0, deadT = 0;
    const stars = Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * (H - GROUND), s: Math.random() * 1.5 + 0.4, z: Math.random() * 0.6 + 0.2 }));
    api.status(api.t('fb.tap'));
    const speed = () => (hard ? 150 : 130) + Math.min(score, 60) * (hard ? 1.6 : 1.2);
    const gap = () => Math.max(hard ? 102 : 116, (hard ? 128 : 152) - score * 1.1);

    function flap() {
      if (dead) return;
      if (!started) { started = true; api.status(''); }
      bird.vy = -330; api.tone(420, 0.07, 'triangle', 0.08, 560);
    }
    function addPipe() {
      const g = gap(), top = 50 + Math.random() * (H - GROUND - g - 100);
      pipes.push({ x: W + 10, top, gap: g, scored: false, seed: Math.random() * 1000 });
    }
    function medal() {
      if (score >= 100) return 'fb.platinum'; if (score >= 50) return 'fb.gold';
      if (score >= 25) return 'fb.silver'; if (score >= 10) return 'fb.bronze'; return 'fb.none';
    }
    function crash() {
      if (dead) return;
      dead = true; deadT = 0; api.sfx('explode'); api.haptic(70);
      api.end({ score, won: false, stats: [['fb.medal', api.t(medal())]], delay: 900 });
    }
    const hit = (cx, cy, r, x, y, w, h) => {
      const nx = Math.max(x, Math.min(cx, x + w)), ny = Math.max(y, Math.min(cy, y + h));
      return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
    };

    api.loop(dt => {
      t += dt;
      for (const s of stars) { s.x -= s.z * (started && !dead ? 20 : 6) * dt; if (s.x < 0) s.x += W; }
      if (dead) { deadT += dt; bird.vy += 1500 * dt; bird.y = Math.min(H - GROUND - bird.r, bird.y + bird.vy * dt); return; }
      if (!started) { bird.y = H / 2 - 40 + Math.sin(t * 3) * 8; return; }
      bird.vy = Math.min(520, bird.vy + 1250 * dt);
      bird.y += bird.vy * dt;
      const sp = speed();
      groundX = (groundX - sp * dt) % 24;
      spawnT -= dt;
      if (spawnT <= 0) { addPipe(); spawnT = (hard ? 200 : 215) / sp + 1.05; }
      for (const p of pipes) {
        p.x -= sp * dt;
        if (!p.scored && p.x + PW < bird.x - bird.r) { p.scored = true; score++; api.hud('score', score); api.sfx('score'); }
      }
      pipes = pipes.filter(p => p.x > -PW - 20);
      if (bird.y + bird.r >= H - GROUND || bird.y - bird.r <= 0) return crash();
      for (const p of pipes) {
        if (hit(bird.x, bird.y, bird.r - 1, p.x - 4, 0, PW + 8, p.top) || hit(bird.x, bird.y, bird.r - 1, p.x - 4, p.top + p.gap, PW + 8, H)) return crash();
      }
    }, render, { always: true });

    function pillar(x, y, h, capAtBottom) {
      const g = ctx.createLinearGradient(x, 0, x + PW, 0);
      g.addColorStop(0, '#3b2f6b'); g.addColorStop(0.45, '#7c5cff'); g.addColorStop(1, '#2a1f55');
      ctx.fillStyle = g; ctx.fillRect(x, y, PW, h);
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      for (let i = y + 10; i < y + h - 10; i += 26) ctx.fillRect(x + 8, i, PW - 16, 3);
      const cy = capAtBottom ? y + h - 18 : y;
      ctx.fillStyle = '#9a82ff'; rr(ctx, x - 4, cy, PW + 8, 18, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, cy + 3, PW, 3);
    }

    function render() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#070918'); g.addColorStop(1, '#151a3d');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (const s of stars) { ctx.fillStyle = `rgba(232,235,255,${s.z})`; ctx.fillRect(s.x, s.y, s.s, s.s); }
      ctx.fillStyle = 'rgba(244,114,182,.18)'; ctx.beginPath(); ctx.arc(250, 110, 38, 0, 7); ctx.fill();
      for (const p of pipes) { pillar(p.x, 0, p.top, true); pillar(p.x, p.top + p.gap, H - GROUND - p.top - p.gap, false); }
      // ground (moon surface)
      ctx.fillStyle = '#1e2547'; ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.fillStyle = '#2b3466';
      for (let x = groundX; x < W; x += 24) { ctx.beginPath(); ctx.ellipse(x + 12, H - GROUND + 22, 7, 3, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(0, H - GROUND, W, 2);
      // bird (little rocket-bird)
      ctx.save(); ctx.translate(bird.x, bird.y);
      ctx.rotate(Math.max(-0.5, Math.min(1.2, bird.vy / 500)));
      if (started && !dead && bird.vy < 0) { ctx.fillStyle = 'rgba(251,146,60,.9)'; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-24 - Math.random() * 6, 0); ctx.lineTo(-12, 4); ctx.fill(); }
      ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(0, 0, bird.r + 1, bird.r - 2, 0, 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.ellipse(-4, 3 + Math.sin(t * 20) * 2, 7, 4, -0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(5, -3, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#05060f'; ctx.beginPath(); ctx.arc(6.5, -3, 2.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#f87171'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(19, 2); ctx.lineTo(11, 5); ctx.fill();
      ctx.restore();
      if (started) {
        ctx.fillStyle = '#fff'; ctx.font = '700 44px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
        ctx.globalAlpha = 0.9; ctx.fillText(score, W / 2, 70); ctx.globalAlpha = 1;
      }
      if (dead && deadT < 0.15) { ctx.fillStyle = `rgba(255,255,255,${0.6 - deadT * 4})`; ctx.fillRect(0, 0, W, H); }
    }

    api.onKey(e => { if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') { e.preventDefault(); if (!e.repeat) flap(); } });
    view.canvas.addEventListener('pointerdown', e => { e.preventDefault(); if (api.isPlaying()) flap(); });
    api.stage.addEventListener('pointerdown', e => { if (e.target === api.stage && api.isPlaying()) flap(); });
    return {};
  },
});
