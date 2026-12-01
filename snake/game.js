/* Snake — comet edition. Fixes: buffered input (no lost turns), no infinite loop when the board is full,
 * swipe controls, delta-time speed, wrap & asteroid modes. */
import { boot } from '../core/shell.js';
import { swipe, rr } from '../core/canvas.js';

const N = 20, C = 20, W = N * C;

boot({
  id: 'snake',
  strings: {
    en: {
      'sn.classic': 'Walls are deadly', 'sn.wrap': 'Wrap-around', 'sn.wrapSub': 'Fly through the edges',
      'sn.rocks': 'Asteroid field', 'sn.rocksSub': 'Rocks appear as you grow',
      'sn.speed': 'Speed', 'sn.slow': 'Slow', 'sn.normal': 'Normal', 'sn.fast': 'Fast',
      'sn.start': 'Press an arrow key or swipe to start', 'sn.length': 'Length',
      'sn.h1': 'Steer with the arrow keys / WASD, swipe, or the on-screen pad.',
      'sn.h2': 'Eat stardust to grow. Golden comets are worth 5 points but vanish quickly.',
      'sn.h3': "Don't hit yourself — or the walls in Classic mode.",
      'sn.full': 'You filled the whole galaxy!',
    },
    id: {
      'sn.classic': 'Dinding mematikan', 'sn.wrap': 'Tembus dinding', 'sn.wrapSub': 'Terbang melewati tepi',
      'sn.rocks': 'Ladang asteroid', 'sn.rocksSub': 'Batu muncul saat kamu tumbuh',
      'sn.speed': 'Kecepatan', 'sn.slow': 'Lambat', 'sn.normal': 'Normal', 'sn.fast': 'Cepat',
      'sn.start': 'Tekan tombol panah atau swipe untuk mulai', 'sn.length': 'Panjang',
      'sn.h1': 'Kendalikan dengan tombol panah / WASD, swipe, atau d-pad di layar.',
      'sn.h2': 'Makan debu bintang untuk tumbuh. Komet emas bernilai 5 poin tapi cepat hilang.',
      'sn.h3': 'Jangan menabrak tubuhmu sendiri — atau dinding di mode Klasik.',
      'sn.full': 'Kamu memenuhi seluruh galaksi!',
    },
  },
  modes: [
    { id: 'classic', label: 'mode.classic', sub: 'sn.classic' },
    { id: 'wrap', label: 'sn.wrap', sub: 'sn.wrapSub' },
    { id: 'rocks', label: 'sn.rocks', sub: 'sn.rocksSub' },
  ],
  options: [{ id: 'speed', type: 'select', label: 'sn.speed', def: 'normal', choices: [{ id: 'slow', label: 'sn.slow' }, { id: 'normal', label: 'sn.normal' }, { id: 'fast', label: 'sn.fast' }] }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'len', label: 'sn.length' }],
  howTo: ['sn.h1', 'sn.h2', 'sn.h3'],
  create(api) {
    const view = api.canvas(W, W);
    const ctx = view.ctx;
    const base = { slow: 0.16, normal: 0.125, fast: 0.095 }[api.options.speed] || 0.125;
    const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    let snake = [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
    let dir = DIRS.right, queue = [], started = false, acc = 0, interval = base;
    let score = 0, food = null, bonus = null, rocks = [], eaten = 0, t = 0, dead = false, flash = 0;
    const occupied = (x, y) => snake.some(s => s.x === x && s.y === y) || rocks.some(r => r.x === x && r.y === y);
    const freeCells = () => {
      const out = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!occupied(x, y) && !(food && food.x === x && food.y === y)) out.push({ x, y });
      return out;
    };
    const place = () => { const f = freeCells(); return f.length ? f[Math.floor(Math.random() * f.length)] : null; };
    food = place();
    api.hud('len', snake.length);
    api.status(api.t('sn.start'));

    function turn(name) {
      const d = DIRS[name]; if (!d) return;
      const last = queue.length ? queue[queue.length - 1] : dir;
      if ((d[0] === -last[0] && d[1] === -last[1]) || (d[0] === last[0] && d[1] === last[1])) return;
      if (queue.length < 3) queue.push(d);
      if (!started) { started = true; api.status(''); }
      api.sfx('move');
    }

    function step() {
      if (queue.length) dir = queue.shift();
      let nx = snake[0].x + dir[0], ny = snake[0].y + dir[1];
      if (api.mode === 'wrap') { nx = (nx + N) % N; ny = (ny + N) % N; }
      const hitsWall = nx < 0 || ny < 0 || nx >= N || ny >= N;
      const tail = snake[snake.length - 1];
      const willEat = food && nx === food.x && ny === food.y;
      const bodyHit = snake.some((s, i) => s.x === nx && s.y === ny && !(i === snake.length - 1 && !willEat && s === tail));
      if (hitsWall || bodyHit || rocks.some(r => r.x === nx && r.y === ny)) return die();
      snake.unshift({ x: nx, y: ny });
      let grow = false;
      if (willEat) {
        grow = true; score++; eaten++; api.sfx('coin'); api.haptic(10);
        interval = Math.max(0.06, base - eaten * 0.0018);
        if (api.mode === 'rocks' && eaten % 4 === 0) addRock(nx, ny);
        food = place();
        if (!bonus && Math.random() < 0.18) { const b = place(); if (b) bonus = { ...b, ttl: 6 }; }
      } else if (bonus && nx === bonus.x && ny === bonus.y) {
        score += 5; api.sfx('levelup'); api.haptic(20); bonus = null; flash = 0.3;
      }
      if (!grow) snake.pop();
      api.hud('score', score); api.hud('len', snake.length);
      if (!food) win();
    }

    function addRock(hx, hy) {
      const f = freeCells().filter(c => Math.abs(c.x - hx) + Math.abs(c.y - hy) > 4);
      if (f.length) rocks.push(f[Math.floor(Math.random() * f.length)]);
    }

    function die() { dead = true; api.sfx('explode'); api.haptic(60); api.end({ score, won: false, stats: [['sn.length', snake.length]] }); }
    function win() { dead = true; api.sfx('win'); api.end({ score: score + 100, won: true, message: 'sn.full' }); }

    api.loop(dt => {
      t += dt; flash = Math.max(0, flash - dt);
      if (bonus) { bonus.ttl -= dt; if (bonus.ttl <= 0) bonus = null; }
      if (!started || dead) return;
      acc += dt;
      while (acc >= interval && !dead) { acc -= interval; step(); }
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, W);
      ctx.fillStyle = 'rgba(255,255,255,.035)';
      for (let y = 0; y < N; y++) for (let x = (y % 2); x < N; x += 2) ctx.fillRect(x * C, y * C, C, C);
      if (api.mode !== 'wrap') { ctx.strokeStyle = 'rgba(248,113,113,.35)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, W - 2); }
      for (const r of rocks) {
        ctx.fillStyle = '#64748b'; rr(ctx, r.x * C + 2, r.y * C + 2, C - 4, C - 4, 6); ctx.fill();
        ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(r.x * C + 8, r.y * C + 8, 2.5, 0, 7); ctx.fill();
      }
      const star = (x, y, rad, col) => {
        const cx = x * C + C / 2, cy = y * C + C / 2;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 1.5);
        ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.fillStyle = col; ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, rr2 = i % 2 ? rad * 0.45 : rad; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
        ctx.fill(); ctx.restore();
      };
      if (food) star(food.x, food.y, 7 + Math.sin(t * 5), '#22d3ee');
      if (bonus && (bonus.ttl > 2 || Math.sin(t * 20) > 0)) star(bonus.x, bonus.y, 9, '#fbbf24');
      snake.forEach((s, i) => {
        const k = 1 - i / snake.length;
        ctx.fillStyle = `hsl(${265 - k * 80}, 90%, ${55 + k * 15}%)`;
        ctx.shadowColor = '#7c5cff'; ctx.shadowBlur = i === 0 ? 16 : 6;
        const p = i === 0 ? 1 : 2.5;
        rr(ctx, s.x * C + p, s.y * C + p, C - p * 2, C - p * 2, i === 0 ? 7 : 5); ctx.fill();
      });
      ctx.shadowBlur = 0;
      const h = snake[0];
      ctx.fillStyle = '#05060f';
      const ex = h.x * C + C / 2 + dir[0] * 4, ey = h.y * C + C / 2 + dir[1] * 4;
      ctx.beginPath(); ctx.arc(ex - dir[1] * 4, ey - dir[0] * 4, 2.4, 0, 7); ctx.arc(ex + dir[1] * 4, ey + dir[0] * 4, 2.4, 0, 7); ctx.fill();
      if (flash) { ctx.fillStyle = `rgba(251,191,36,${flash})`; ctx.fillRect(0, 0, W, W); }
    }

    api.onKey(e => {
      const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' }[e.key];
      if (k) { e.preventDefault(); turn(k); }
    });
    const unSwipe = swipe(view.canvas, turn, { threshold: 18 });
    const pad = api.el('div', 'dpad touch-only');
    for (const d of ['up', 'left', 'down', 'right']) {
      const b = api.button('arrow' + d[0].toUpperCase() + d.slice(1), null, null);
      b.dataset.d = d;
      b.addEventListener('pointerdown', e => { e.preventDefault(); turn(d); });
      pad.appendChild(b);
    }
    api.controls.appendChild(pad);
    return { destroy: unSwipe };
  },
});
