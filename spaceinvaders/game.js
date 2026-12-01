/* Space Invaders — fixes: Space on the intro screen no longer starts a hidden game, frame-rate independent,
 * alien fire scales with the wave, touch players get fire/move buttons. Adds shields, UFO bonus, three
 * alien types, rapid-fire power-up, extra life at 2000 points, march speed-up as the swarm thins out. */
import { boot } from '../core/shell.js';
import { holdState, rr } from '../core/canvas.js';

const W = 360, H = 520, COLS = 8, ROWS = 5;
const TYPES = [{ pts: 30, col: '#f472b6' }, { pts: 20, col: '#a78bfa' }, { pts: 20, col: '#a78bfa' }, { pts: 10, col: '#22d3ee' }, { pts: 10, col: '#22d3ee' }];

boot({
  id: 'spaceinvaders',
  strings: {
    en: {
      'si.classicSub': 'Endless waves, rising speed', 'si.hardSub': 'Faster swarm, fewer lives',
      'si.fire': 'Fire', 'si.wave': 'Wave {n}', 'si.rapid': 'Rapid fire!',
      'si.h1': 'Move with ← → (or drag / the buttons), fire with Space or the Fire button.',
      'si.h2': 'Hide behind the shields. Shoot the UFO for bonus points.', 'si.h3': 'If the swarm reaches your ship, the station falls.',
    },
    id: {
      'si.classicSub': 'Gelombang tanpa akhir, makin cepat', 'si.hardSub': 'Gerombolan lebih cepat, nyawa lebih sedikit',
      'si.fire': 'Tembak', 'si.wave': 'Gelombang {n}', 'si.rapid': 'Tembakan cepat!',
      'si.h1': 'Bergerak dengan ← → (atau geser / tombol), tembak dengan Spasi atau tombol Tembak.',
      'si.h2': 'Berlindung di balik perisai. Tembak UFO untuk bonus poin.', 'si.h3': 'Jika gerombolan mencapai kapalmu, stasiun jatuh.',
    },
  },
  modes: [{ id: 'classic', label: 'mode.classic', sub: 'si.classicSub' }, { id: 'hard', label: 'mode.hard', sub: 'si.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'wave', label: 'hud.wave' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['si.h1', 'si.h2', 'si.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const ship = { x: W / 2, y: H - 40, w: 30, inv: 0 };
    let aliens = [], bullets = [], bombs = [], shields = [], parts = [], ufo = null;
    let score = 0, lives = hard ? 2 : 3, wave = 0, dir = 1, stepT = 0, cool = 0, rapid = 0, bombT = 1.5, ufoT = 12, over = false, banner = 0, frame = 0, bonusLife = false;
    const keys = { left: false, right: false, fire: false };

    function newWave() {
      wave++; aliens = [];
      const top = 70 + Math.min(wave - 1, 5) * 10;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) aliens.push({ x: 40 + c * 36, y: top + r * 30, t: r, alive: true });
      dir = 1; banner = 1.4; bombs = [];
      api.hud('wave', wave);
      if (wave === 1 || wave % 3 === 1) buildShields();
    }
    function buildShields() {
      shields = [];
      for (let s = 0; s < 4; s++) {
        const bx = 30 + s * 86;
        for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) {
          if ((y === 0 && (x === 0 || x === 8)) || (y >= 3 && x >= 3 && x <= 5)) continue;
          shields.push({ x: bx + x * 5, y: H - 110 + y * 5, hp: 2 });
        }
      }
    }
    const hud = () => { api.hud('score', api.fmt(score)); api.hud('lives', lives); };
    newWave(); hud();

    function boom(x, y, col, n = 12) { for (let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, t: 0.5, col }); }
    function fire() {
      if (cool > 0 || over || bullets.length >= (rapid > 0 ? 4 : 2)) return;
      bullets.push({ x: ship.x, y: ship.y - 12 });
      cool = rapid > 0 ? 0.14 : 0.32; api.sfx('shoot');
    }
    function hitShield(b, dmg = 1) {
      for (const s of shields) if (s.hp > 0 && b.x > s.x - 1 && b.x < s.x + 6 && b.y > s.y - 2 && b.y < s.y + 7) { s.hp -= dmg; return true; }
      return false;
    }
    function addScore(n) {
      score += n; hud();
      if (!bonusLife && score >= 2000) { bonusLife = true; lives++; hud(); api.sfx('levelup'); }
    }
    function loseLife() {
      lives--; hud(); ship.inv = 2; api.sfx('explode'); api.haptic(80);
      boom(ship.x, ship.y, '#22d3ee', 24);
      if (lives <= 0) { over = true; api.sfx('over'); api.end({ score, won: false, stats: [['hud.wave', wave]], delay: 900 }); }
    }

    api.loop(dt => {
      frame += dt; banner = Math.max(0, banner - dt);
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }); parts = parts.filter(p => p.t > 0);
      if (over) return;
      cool -= dt; rapid -= dt; ship.inv -= dt;
      if (keys.left) ship.x -= 210 * dt;
      if (keys.right) ship.x += 210 * dt;
      ship.x = Math.max(18, Math.min(W - 18, ship.x));
      if (keys.fire) fire();
      // march
      const alive = aliens.filter(a => a.alive);
      const interval = Math.max(0.05, (hard ? 0.55 : 0.7) * (alive.length / 40) + 0.04 - wave * 0.02);
      stepT += dt;
      if (stepT >= interval) {
        stepT = 0;
        const edge = alive.some(a => (dir > 0 && a.x + 14 + 8 > W - 6) || (dir < 0 && a.x - 14 - 8 < 6));
        if (edge) { dir = -dir; alive.forEach(a => { a.y += 14; }); } else alive.forEach(a => { a.x += 8 * dir; });
        api.tone(90 + (Math.floor(frame * 4) % 4) * 15, 0.06, 'square', 0.03);
      }
      // alien fire
      bombT -= dt;
      if (bombT <= 0 && alive.length) {
        const cols = {}; alive.forEach(a => { const k = Math.round(a.x); if (!cols[k] || cols[k].y < a.y) cols[k] = a; });
        const shooters = Object.values(cols);
        const s = shooters[Math.floor(Math.random() * shooters.length)];
        bombs.push({ x: s.x, y: s.y + 10, v: 150 + wave * 12 });
        bombT = Math.max(0.35, (hard ? 1.0 : 1.3) - wave * 0.1) * (0.6 + Math.random() * 0.8);
      }
      // ufo
      ufoT -= dt;
      if (ufoT <= 0 && !ufo) { const l = Math.random() < 0.5; ufo = { x: l ? -30 : W + 30, v: l ? 90 : -90 }; ufoT = 14 + Math.random() * 10; }
      if (ufo) { ufo.x += ufo.v * dt; if (ufo.x < -40 || ufo.x > W + 40) ufo = null; }
      // bullets
      for (const b of bullets) {
        b.y -= 460 * dt;
        if (hitShield(b)) { b.dead = true; continue; }
        if (ufo && Math.abs(b.x - ufo.x) < 20 && Math.abs(b.y - 44) < 10) {
          const pts = [50, 100, 150, 300][Math.floor(Math.random() * 4)];
          addScore(pts); boom(ufo.x, 44, '#fbbf24', 20); api.sfx('coin');
          if (Math.random() < 0.6) { rapid = 10; api.toast(api.t('si.rapid'), { duration: 1200 }); }
          ufo = null; b.dead = true; continue;
        }
        for (const a of alive) {
          if (!a.alive) continue;
          if (Math.abs(b.x - a.x) < 14 && Math.abs(b.y - a.y) < 11) {
            a.alive = false; b.dead = true; addScore(TYPES[a.t].pts * (hard ? 2 : 1));
            boom(a.x, a.y, TYPES[a.t].col); api.sfx('hit'); break;
          }
        }
        if (b.y < -10) b.dead = true;
      }
      bullets = bullets.filter(b => !b.dead);
      for (const b of bombs) {
        b.y += b.v * dt;
        if (hitShield(b)) { b.dead = true; continue; }
        if (ship.inv <= 0 && Math.abs(b.x - ship.x) < 15 && b.y > ship.y - 10 && b.y < ship.y + 10) { b.dead = true; loseLife(); if (over) return; }
        if (b.y > H) b.dead = true;
      }
      bombs = bombs.filter(b => !b.dead);
      // aliens crush shields / reach ship
      for (const a of alive) {
        if (!a.alive) continue;
        shields.forEach(s => { if (s.hp > 0 && Math.abs(s.x - a.x) < 16 && Math.abs(s.y - a.y) < 12) s.hp = 0; });
        if (a.y + 10 >= ship.y - 10) { lives = 1; loseLife(); return; }
      }
      if (!aliens.some(a => a.alive)) { addScore(100 * wave); api.sfx('levelup'); newWave(); }
    }, render, { always: true });

    function alienSprite(a) {
      const col = TYPES[a.t].col, f = Math.floor(frame * 2.5) % 2;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8;
      const x = a.x, y = a.y;
      if (a.t === 0) { ctx.beginPath(); ctx.ellipse(x, y, 9, 8, 0, Math.PI, 0); ctx.lineTo(x + 9, y + 4); ctx.lineTo(x - 9, y + 4); ctx.fill(); ctx.fillRect(x - (f ? 9 : 6), y + 4, 4, 4); ctx.fillRect(x + (f ? 5 : 2), y + 4, 4, 4); }
      else if (a.t < 3) { rr(ctx, x - 11, y - 7, 22, 12, 4); ctx.fill(); ctx.fillRect(x - 13, y + (f ? -6 : 0), 3, 8); ctx.fillRect(x + 10, y + (f ? -6 : 0), 3, 8); ctx.fillRect(x - 7, y - 11, 2, 4); ctx.fillRect(x + 5, y - 11, 2, 4); }
      else { ctx.beginPath(); ctx.arc(x, y - 1, 11, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 11, y - 1, 22, 6); for (let k = -2; k <= 2; k++) ctx.fillRect(x + k * 5 - 1, y + 5, 3, f ? 4 : 2); }
      ctx.shadowBlur = 0; ctx.fillStyle = '#05060f';
      ctx.fillRect(x - 5, y - 3, 3, 3); ctx.fillRect(x + 2, y - 3, 3, 3);
    }

    function render() {
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const sx = (i * 97) % W, sy = (i * 53 + frame * (8 + (i % 3) * 6)) % H; ctx.fillStyle = `rgba(232,235,255,${0.15 + (i % 3) * 0.15})`; ctx.fillRect(sx, sy, 1.4, 1.4); }
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(0, H - 18, W, 1);
      for (const s of shields) if (s.hp > 0) { ctx.fillStyle = s.hp === 2 ? '#34d399' : 'rgba(52,211,153,.45)'; ctx.fillRect(s.x, s.y, 5, 5); }
      aliens.forEach(a => a.alive && alienSprite(a));
      if (ufo) {
        ctx.fillStyle = '#fbbf24'; ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.ellipse(ufo.x, 46, 20, 6, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(ufo.x, 41, 9, 7, 0, Math.PI, 0); ctx.fill(); ctx.shadowBlur = 0;
      }
      ctx.fillStyle = rapid > 0 ? '#fbbf24' : '#22d3ee';
      for (const b of bullets) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8; ctx.fillRect(b.x - 1.5, b.y - 8, 3, 12); }
      ctx.fillStyle = '#f87171'; ctx.shadowColor = '#f87171';
      for (const b of bombs) { ctx.beginPath(); ctx.moveTo(b.x, b.y + 8); ctx.lineTo(b.x - 3, b.y); ctx.lineTo(b.x + 3, b.y); ctx.fill(); }
      ctx.shadowBlur = 0;
      if (!over && (ship.inv <= 0 || Math.floor(frame * 12) % 2)) {
        ctx.save(); ctx.translate(ship.x, ship.y);
        ctx.fillStyle = '#e8ebff'; ctx.shadowColor = '#22d3ee'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(15, 10); ctx.lineTo(5, 6); ctx.lineTo(0, 10); ctx.lineTo(-5, 6); ctx.lineTo(-15, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(0, -2, 3.5, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(251,146,60,.85)'; ctx.fillRect(-3, 10, 6, 3 + Math.random() * 4);
        ctx.restore(); ctx.shadowBlur = 0;
      }
      for (const p of parts) { ctx.globalAlpha = p.t * 2; ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, 3, 3); }
      ctx.globalAlpha = 1;
      if (banner > 0) { ctx.globalAlpha = Math.min(1, banner); ctx.fillStyle = '#fbbf24'; ctx.font = '700 26px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(api.t('si.wave', { n: wave }), W / 2, H / 2); ctx.globalAlpha = 1; }
    }

    api.onKey(e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') { e.preventDefault(); keys.left = true; }
      if (e.key === 'ArrowRight' || e.key === 'd') { e.preventDefault(); keys.right = true; }
      if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); keys.fire = true; fire(); }
    });
    api.onKey(e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
      if (e.code === 'Space' || e.key === 'ArrowUp') keys.fire = false;
    }, 'keyup');
    // drag on canvas moves the ship; tap fires
    const cv = view.canvas;
    let drag = null;
    cv.addEventListener('pointerdown', e => { if (!api.isPlaying()) return; cv.setPointerCapture(e.pointerId); drag = { x: view.toLocal(e).x, sx: ship.x, moved: false }; });
    cv.addEventListener('pointermove', e => { if (!drag) return; const dx = view.toLocal(e).x - drag.x; if (Math.abs(dx) > 4) drag.moved = true; ship.x = Math.max(18, Math.min(W - 18, drag.sx + dx)); });
    cv.addEventListener('pointerup', () => { if (drag && !drag.moved) fire(); drag = null; });
    const row = api.el('div', 'si-row touch-only');
    const l = api.button('arrowLeft', null), r = api.button('arrowRight', null), f = api.button('target', 'si.fire', null, 'ctrl-btn--wide si-fire');
    f.innerHTML += `<span class="ctrl-text">${api.t('si.fire')}</span>`;
    holdState(l, v => { keys.left = v; }); holdState(r, v => { keys.right = v; }); holdState(f, v => { keys.fire = v; if (v) fire(); });
    row.append(l, f, r);
    api.controls.appendChild(row);
    return { partial: () => ({ score }) };
  },
});
