/* Breakout — ring breaker. Fixes: ball can no longer pass through two bricks in one frame (sub-stepped
 * collisions, correct side detection), no endless vertical bounce, frame-rate independent speed, a real
 * level progression instead of stopping after one wall. Adds power-ups, tough bricks and tap-to-serve. */
import { boot } from '../core/shell.js';
import { rr } from '../core/canvas.js';
import { clamp } from '../core/util.js';

const W = 400, H = 580, COLS = 10, BH = 18, TOP = 70, PAD = 4;
const BW = (W - PAD * (COLS + 1)) / COLS;
const LEVELS = [
  ['1111111111', '1111111111', '2222222222', '2222222222', '1111111111'],
  ['0011111100', '0122222210', '1223333221', '0122222210', '0011111100'],
  ['1010101010', '0101010101', '2020202020', '0202020202', '3030303030', '0303030303'],
  ['3333333333', '1000000001', '1022222201', '1020000201', '1022222201', '1000000001'],
  ['0000330000', '0002332000', '0023333200', '0233113320', '2331111332', '1111111111'],
  ['2200000022', '3320000233', '1132002311', '0113333110', '0011221100', '0001111000'],
  ['1212121212', '2121212121', '3333333333', '1212121212', '2121212121', '3333333333'],
  ['3000000003', '3300000033', '3330000333', '2223333222', '1111111111', '2222222222', '1111111111'],
];
const HP_COL = { 1: ['#38bdf8', '#0ea5e9'], 2: ['#a78bfa', '#7c3aed'], 3: ['#f472b6', '#db2777'] };
const POWERS = { wide: '#34d399', multi: '#fbbf24', slow: '#22d3ee', life: '#f87171' };

boot({
  id: 'breakout',
  strings: {
    en: {
      'bo.classicSub': '8 levels, then it loops faster', 'bo.hardSub': 'Faster ball, smaller paddle',
      'bo.serve': 'Tap, click or press Space to launch', 'bo.level': 'Level {n} cleared!',
      'bo.h1': 'Move the paddle with the mouse, your finger, or ← →.', 'bo.h2': 'Tap / Space launches the ball. Hit the paddle edges to angle your shots.',
      'bo.h3': 'Tough bricks take several hits. Catch falling power-ups: wide paddle, multi-ball, slow-mo, extra life.',
    },
    id: {
      'bo.classicSub': '8 level, lalu berulang lebih cepat', 'bo.hardSub': 'Bola lebih cepat, raket lebih kecil',
      'bo.serve': 'Tap, klik, atau tekan Spasi untuk meluncurkan', 'bo.level': 'Level {n} selesai!',
      'bo.h1': 'Gerakkan raket dengan mouse, jari, atau ← →.', 'bo.h2': 'Tap / Spasi meluncurkan bola. Pukul dengan ujung raket untuk membelokkan arah.',
      'bo.h3': 'Bata kuat butuh beberapa pukulan. Tangkap power-up: raket lebar, multi-bola, gerak lambat, nyawa tambahan.',
    },
  },
  modes: [{ id: 'classic', label: 'mode.classic', sub: 'bo.classicSub' }, { id: 'hard', label: 'mode.hard', sub: 'bo.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'level', label: 'hud.level' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['bo.h1', 'bo.h2', 'bo.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const basePW = hard ? 70 : 90;
    const paddle = { x: W / 2, y: H - 36, w: basePW, target: W / 2, wideT: 0 };
    let balls = [], bricks = [], drops = [], parts = [], score = 0, lives = 3, level = 1, loop = 0, slowT = 0, served = false, over = false, banner = 0;
    const keys = {};

    function speed() { return (hard ? 400 : 330) + (level - 1) * 14 + loop * 60; }
    function build() {
      const pat = LEVELS[(level - 1) % LEVELS.length];
      bricks = [];
      pat.forEach((row, r) => [...row].forEach((ch, c) => {
        const hp = +ch; if (!hp) return;
        bricks.push({ x: PAD + c * (BW + PAD), y: TOP + r * (BH + PAD), hp, max: hp });
      }));
    }
    function resetBall() { served = false; balls = [{ x: paddle.x, y: paddle.y - 9, r: 7, vx: 0, vy: 0, sp: speed() }]; api.status(api.t('bo.serve')); }
    function serve() {
      if (served || over) return;
      served = true; api.status('');
      const a = (-90 + (Math.random() * 40 - 20)) * Math.PI / 180;
      balls.forEach(b => { b.vx = Math.cos(a) * b.sp; b.vy = Math.sin(a) * b.sp; });
      api.sfx('bounce');
    }
    function hud() { api.hud('score', api.fmt(score)); api.hud('level', level); api.hud('lives', lives); }
    build(); resetBall(); hud();

    function burst(x, y, col, n = 10) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, t: 0.5, col }); }

    function hitBrick(b, ball) {
      // circle vs rect with side resolution
      const nx = clamp(ball.x, b.x, b.x + BW), ny = clamp(ball.y, b.y, b.y + BH);
      const dx = ball.x - nx, dy = ball.y - ny;
      if (dx * dx + dy * dy > ball.r * ball.r) return false;
      const overlapX = Math.min(ball.x + ball.r - b.x, b.x + BW - (ball.x - ball.r));
      const overlapY = Math.min(ball.y + ball.r - b.y, b.y + BH - (ball.y - ball.r));
      if (overlapX < overlapY) { ball.vx = ball.x < b.x + BW / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx); }
      else { ball.vy = ball.y < b.y + BH / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy); }
      b.hp--;
      score += 10 * level;
      if (b.hp <= 0) {
        score += 10 * b.max;
        burst(b.x + BW / 2, b.y + BH / 2, HP_COL[b.max][0]);
        if (Math.random() < 0.14) { const types = Object.keys(POWERS); const k = Math.random() < 0.08 ? 'life' : types[Math.floor(Math.random() * 3)]; drops.push({ x: b.x + BW / 2, y: b.y, k }); }
        api.sfx('pop');
      } else api.sfx('hit');
      hud();
      return true;
    }

    function stepBall(ball, dt) {
      const sp = Math.hypot(ball.vx, ball.vy), steps = Math.max(1, Math.ceil(sp * dt / 3));
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
        if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); api.sfx('bounce'); }
        if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); api.sfx('bounce'); }
        if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); api.sfx('bounce'); }
        // paddle
        if (ball.vy > 0 && ball.y + ball.r >= paddle.y && ball.y - ball.r <= paddle.y + 12 && ball.x >= paddle.x - paddle.w / 2 - ball.r && ball.x <= paddle.x + paddle.w / 2 + ball.r) {
          let off = clamp((ball.x - paddle.x) / (paddle.w / 2), -1, 1);
          if (Math.abs(off) < 0.1) off = off < 0 ? -0.1 : 0.1;
          const ang = off * 62 * Math.PI / 180;
          ball.sp = Math.min(ball.sp * 1.015, 640 + loop * 60);
          ball.vx = Math.sin(ang) * ball.sp; ball.vy = -Math.cos(ang) * ball.sp;
          ball.y = paddle.y - ball.r;
          api.sfx('hit'); api.haptic(8);
        }
        for (const b of bricks) if (b.hp > 0 && hitBrick(b, ball)) break;
        if (ball.y > H + 20) { ball.dead = true; return; }
      }
    }

    api.loop(dt => {
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.t -= dt; });
      parts = parts.filter(p => p.t > 0);
      banner = Math.max(0, banner - dt);
      if (over) return;
      // paddle
      const kspeed = 520;
      if (keys.ArrowLeft) paddle.target = paddle.x - kspeed * dt;
      if (keys.ArrowRight) paddle.target = paddle.x + kspeed * dt;
      const maxMove = 1400 * dt;
      paddle.x += clamp(paddle.target - paddle.x, -maxMove, maxMove);
      if (paddle.wideT > 0) { paddle.wideT -= dt; paddle.w = Math.min(paddle.w + 200 * dt, basePW * 1.6); } else paddle.w = Math.max(basePW, paddle.w - 200 * dt);
      paddle.x = clamp(paddle.x, paddle.w / 2, W - paddle.w / 2);
      if (!served) { balls[0].x = paddle.x; balls[0].y = paddle.y - 9; return; }
      const f = slowT > 0 ? 0.6 : 1;
      slowT = Math.max(0, slowT - dt);
      balls.forEach(b => stepBall(b, dt * f));
      balls = balls.filter(b => !b.dead);
      // drops
      for (const d of drops) {
        d.y += 150 * dt;
        if (d.y > paddle.y - 8 && d.y < paddle.y + 14 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 10) {
          d.got = true; api.sfx('coin');
          if (d.k === 'wide') paddle.wideT = 12;
          if (d.k === 'slow') slowT = 8;
          if (d.k === 'life') { lives++; hud(); }
          if (d.k === 'multi' && balls.length) {
            const src = balls[0];
            for (const a of [-25, 25]) { const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); balls.push({ ...src, vx: src.vx * c - src.vy * s, vy: src.vx * s + src.vy * c }); }
          }
        }
      }
      drops = drops.filter(d => !d.got && d.y < H + 20);
      if (!balls.length) {
        lives--; hud(); api.sfx('hurt'); api.haptic(60);
        if (lives <= 0) { over = true; api.sfx('over'); api.end({ score, won: false, stats: [['hud.level', level]] }); return; }
        paddle.wideT = 0; slowT = 0; drops = [];
        resetBall();
      }
      if (bricks.every(b => b.hp <= 0)) {
        score += 500 * level; api.sfx('levelup'); banner = 1.6;
        api.toast(api.t('bo.level', { n: level }), { duration: 1500 });
        level++; if ((level - 1) % LEVELS.length === 0) loop++;
        build(); drops = []; paddle.wideT = 0; resetBall(); hud();
      }
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, -60, 20, W / 2, -60, 340);
      g.addColorStop(0, 'rgba(124,92,255,.35)'); g.addColorStop(1, 'rgba(124,92,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        const [c1, c2] = HP_COL[b.hp];
        const gr = ctx.createLinearGradient(b.x, b.y, b.x, b.y + BH);
        gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        ctx.fillStyle = gr; rr(ctx, b.x, b.y, BW, BH, 5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(b.x + 3, b.y + 2, BW - 6, 3);
        if (b.max > 1) { ctx.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < b.hp; k++) ctx.fillRect(b.x + BW / 2 - (b.hp * 5) / 2 + k * 5, b.y + BH - 6, 3, 3); }
      }
      for (const d of drops) {
        ctx.fillStyle = POWERS[d.k]; ctx.shadowColor = POWERS[d.k]; ctx.shadowBlur = 12;
        rr(ctx, d.x - 14, d.y - 8, 28, 16, 8); ctx.fill(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#05060f'; ctx.font = '800 10px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText({ wide: 'W', multi: 'M', slow: 'S', life: '+1' }[d.k], d.x, d.y + 1);
      }
      for (const p of parts) { ctx.globalAlpha = p.t * 2; ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
      ctx.globalAlpha = 1;
      const pg = ctx.createLinearGradient(paddle.x - paddle.w / 2, 0, paddle.x + paddle.w / 2, 0);
      pg.addColorStop(0, '#22d3ee'); pg.addColorStop(1, '#7c5cff');
      ctx.fillStyle = pg; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14;
      rr(ctx, paddle.x - paddle.w / 2, paddle.y, paddle.w, 12, 6); ctx.fill();
      ctx.fillStyle = slowT > 0 ? '#a5f3fc' : '#fff'; ctx.shadowColor = '#fff';
      for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); }
      ctx.shadowBlur = 0;
      if (banner > 0) {
        ctx.globalAlpha = Math.min(1, banner); ctx.fillStyle = '#fbbf24'; ctx.font = '700 28px "Space Grotesk", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(`${api.t('hud.level')} ${level}`, W / 2, H / 2); ctx.globalAlpha = 1;
      }
    }

    const cv = view.canvas;
    const aim = e => { paddle.target = view.toLocal(e).x; };
    cv.addEventListener('pointermove', e => { if (api.isPlaying()) aim(e); });
    cv.addEventListener('pointerdown', e => { if (!api.isPlaying()) return; cv.setPointerCapture(e.pointerId); aim(e); if (!served) serve(); });
    api.onKey(e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keys[e.key] = true; }
      if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); serve(); }
    });
    api.onKey(e => { keys[e.key] = false; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') paddle.target = paddle.x; }, 'keyup');
    return { partial: () => ({ score }) };
  },
});
