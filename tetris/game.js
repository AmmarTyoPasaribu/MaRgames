/* Tetris — 7-bag, hold, 3-piece preview, SRS rotation with wall kicks, lock delay, DAS/ARR,
 * T-spins, combos, Marathon + Sprint 40. Fixes: best score now saved at game end (incl. drop points). */
import { boot } from '../core/shell.js';
import { rr, holdRepeat } from '../core/canvas.js';
import { shuffle } from '../core/util.js';

const COLS = 10, ROWS = 22, HIDDEN = 2, CS = 24;
const BW = COLS * CS, BH = (ROWS - HIDDEN) * CS, SIDE = 92, W = BW + SIDE * 2, H = BH;
const COLORS = { I: '#22d3ee', O: '#fbbf24', T: '#a78bfa', S: '#34d399', Z: '#f87171', J: '#60a5fa', L: '#fb923c' };
const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], O: [[1, 1], [1, 1]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
};
const rotCW = m => m[0].map((_, c) => m.map(r => r[c]).reverse());
const ROT = {};
for (const k of Object.keys(SHAPES)) { ROT[k] = [SHAPES[k]]; for (let i = 1; i < 4; i++) ROT[k].push(rotCW(ROT[k][i - 1])); }
// SRS kicks, y converted to screen-down. key: from*10+to
const K = (a) => a.map(([x, y]) => [x, -y]);
const JLSTZ = {
  1: K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]), 10: K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]),
  12: K([[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]), 21: K([[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]),
  23: K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]), 32: K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]),
  30: K([[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]), 3: K([[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]),
};
const IK = {
  1: K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]), 10: K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]),
  12: K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]), 21: K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]),
  23: K([[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]]), 32: K([[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]]),
  30: K([[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]]), 3: K([[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]),
};

boot({
  id: 'tetris',
  strings: {
    en: {
      'te.marathon': 'Marathon', 'te.marathonSub': 'Speed rises every 10 lines',
      'te.sprint': 'Sprint 40', 'te.sprintSub': 'Clear 40 lines as fast as you can',
      'te.hold': 'HOLD', 'te.next': 'NEXT', 'te.tspin': 'T-SPIN', 'te.tetris': 'TETRIS!', 'te.combo': 'COMBO ×{n}', 'te.b2b': 'BACK-TO-BACK',
      'te.h1': '← → move · ↓ soft drop · Space hard drop',
      'te.h2': '↑ / X rotate right · Z rotate left · C / Shift hold',
      'te.h3': 'Touch: drag sideways to move, tap to rotate, flick down to drop — or use the buttons.',
      'te.h4': 'T-spins, combos and back-to-back clears score extra.',
      'te.sprintDone': '40 lines cleared!',
    },
    id: {
      'te.marathon': 'Maraton', 'te.marathonSub': 'Makin cepat tiap 10 baris',
      'te.sprint': 'Sprint 40', 'te.sprintSub': 'Hapus 40 baris secepat mungkin',
      'te.hold': 'SIMPAN', 'te.next': 'BERIKUT', 'te.tspin': 'T-SPIN', 'te.tetris': 'TETRIS!', 'te.combo': 'KOMBO ×{n}', 'te.b2b': 'BERUNTUN',
      'te.h1': '← → geser · ↓ turun pelan · Spasi jatuhkan',
      'te.h2': '↑ / X putar kanan · Z putar kiri · C / Shift simpan',
      'te.h3': 'Sentuh: geser ke samping, tap untuk memutar, sentak ke bawah untuk menjatuhkan — atau pakai tombol.',
      'te.h4': 'T-spin, kombo, dan hapus beruntun memberi skor tambahan.',
      'te.sprintDone': '40 baris terhapus!',
    },
  },
  modes: [
    { id: 'marathon', label: 'te.marathon', sub: 'te.marathonSub' },
    { id: 'sprint', label: 'te.sprint', sub: 'te.sprintSub', kind: 'time' },
  ],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'level', label: 'hud.level' }, { id: 'lines', label: 'hud.lines' }],
  howTo: ['te.h1', 'te.h2', 'te.h3', 'te.h4'],
  create(api) {
    const sprint = api.mode === 'sprint';
    if (sprint) { api.hudLabel('score', 'hud.time'); api.hudLabel('level', 'hud.score'); }
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    let bag = [], queue = [], cur = null, hold = null, holdUsed = false;
    let score = 0, lines = 0, level = 1, combo = -1, b2b = false, over = false;
    let fall = 0, lockT = 0, lockResets = 0, lastRotate = false, softDrop = false;
    let popups = [], flashRows = [], timeAcc = 0;
    const keys = {}; let das = { dir: 0, t: 0, arr: 0 };

    const nextFromBag = () => { if (!bag.length) bag = shuffle(Object.keys(SHAPES)); return bag.pop(); };
    while (queue.length < 5) queue.push(nextFromBag());

    const cells = (p, r = p.r, x = p.x, y = p.y) => {
      const m = ROT[p.k][r], out = [];
      for (let i = 0; i < m.length; i++) for (let j = 0; j < m[i].length; j++) if (m[i][j]) out.push([x + j, y + i]);
      return out;
    };
    const fits = (p, r = p.r, x = p.x, y = p.y) => cells(p, r, x, y).every(([cx, cy]) => cx >= 0 && cx < COLS && cy < ROWS && (cy < 0 || !grid[cy][cx]));

    function spawn(k) {
      cur = { k, r: 0, x: k === 'O' ? 4 : 3, y: k === 'I' ? 0 : 0 };
      fall = 0; lockT = 0; lockResets = 0; lastRotate = false;
      if (!fits(cur)) { cur.y -= 1; if (!fits(cur)) return gameOver(); }
      if (fits(cur, cur.r, cur.x, cur.y + 1)) cur.y += 1; // drop into view like the guideline
    }
    function next() { spawn(queue.shift()); queue.push(nextFromBag()); holdUsed = false; }

    const gravity = () => Math.pow(Math.max(0.05, 0.8 - (level - 1) * 0.007), level - 1);
    const onGround = () => !fits(cur, cur.r, cur.x, cur.y + 1);
    function resetLock() { if (onGround() && lockResets < 15) { lockT = 0; lockResets++; } }

    function move(dx) {
      if (!cur || over) return false;
      if (fits(cur, cur.r, cur.x + dx, cur.y)) { cur.x += dx; lastRotate = false; resetLock(); api.sfx('move'); return true; }
      return false;
    }
    function rotate(dir) {
      if (!cur || over || cur.k === 'O') return;
      const from = cur.r, to = (cur.r + (dir > 0 ? 1 : 3)) % 4;
      const table = cur.k === 'I' ? IK : JLSTZ;
      for (const [kx, ky] of table[from * 10 + to]) {
        if (fits(cur, to, cur.x + kx, cur.y + ky)) {
          cur.r = to; cur.x += kx; cur.y += ky; lastRotate = true; resetLock(); api.sfx('rotate'); return;
        }
      }
    }
    function hardDrop() {
      if (!cur || over) return;
      let n = 0; while (fits(cur, cur.r, cur.x, cur.y + 1)) { cur.y++; n++; }
      if (n) lastRotate = false;
      score += n * 2; api.sfx('drop'); api.haptic(12);
      lock();
    }
    function doHold() {
      if (!cur || holdUsed || over) return;
      const k = cur.k;
      if (hold) spawn(hold); else next();
      hold = k; holdUsed = true; api.sfx('flip');
    }

    function tSpin() {
      if (cur.k !== 'T' || !lastRotate) return false;
      const cx = cur.x + 1, cy = cur.y + 1;
      const corners = [[cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1]];
      return corners.filter(([x, y]) => x < 0 || x >= COLS || y >= ROWS || (y >= 0 && grid[y][x])).length >= 3;
    }

    function lock() {
      const spin = tSpin();
      let above = true;
      for (const [x, y] of cells(cur)) { if (y >= 0) grid[y][x] = cur.k; if (y >= HIDDEN) above = false; }
      if (above) return gameOver();
      const full = [];
      for (let y = 0; y < ROWS; y++) if (grid[y].every(Boolean)) full.push(y);
      for (const y of full) { grid.splice(y, 1); grid.unshift(Array(COLS).fill(null)); }
      const n = full.length;
      let gained = 0, label = '';
      if (spin) { gained = [400, 800, 1200, 1600][n] * level; label = api.t('te.tspin'); }
      else if (n) { gained = [0, 100, 300, 500, 800][n] * level; if (n === 4) label = api.t('te.tetris'); }
      const hard = n === 4 || (spin && n > 0);
      if (n) {
        if (hard && b2b) { gained = Math.floor(gained * 1.5); label += ' ' + api.t('te.b2b'); }
        b2b = hard ? true : false;
        combo++;
        if (combo > 0) { gained += 50 * combo * level; label += (label ? ' · ' : '') + api.t('te.combo', { n: combo }); }
        flashRows = full.map(y => ({ y, t: 0.25 }));
        api.sfx(n >= 4 || spin ? 'levelup' : 'score'); api.haptic(n >= 4 ? 40 : 15);
      } else { combo = -1; api.sfx('lock'); }
      score += gained;
      lines += n;
      if (label) popups.push({ text: label.trim(), t: 1.2 });
      const lv = Math.floor(lines / 10) + 1;
      if (!sprint && lv > level) { level = lv; api.sfx('levelup'); }
      updHud();
      if (sprint && lines >= 40) { over = true; api.sfx('win'); api.end({ score: Math.round(api.elapsed() * 10) / 10, won: true, message: 'te.sprintDone', stats: [['hud.score', api.fmt(score)], ['hud.lines', lines]] }); return; }
      next();
    }

    function gameOver() {
      over = true; cur = null; api.sfx('over'); api.haptic(80);
      if (sprint) api.end({ won: false, stats: [['hud.lines', `${lines}/40`]] });
      else api.end({ score, won: undefined, stats: [['hud.level', level], ['hud.lines', lines]] });
    }

    function updHud() {
      if (sprint) { api.hud('score', api.fmtTime(api.elapsed())); api.hud('level', api.fmt(score)); api.hud('lines', `${lines}/40`); }
      else { api.hud('score', api.fmt(score)); api.hud('level', level); api.hud('lines', lines); }
    }

    next(); updHud();

    api.loop(dt => {
      if (over || !cur) return;
      // DAS / ARR
      if (das.dir) {
        das.t += dt;
        if (das.t > 0.17) { das.arr += dt; while (das.arr >= 0.045) { das.arr -= 0.045; if (!move(das.dir)) break; } }
      }
      const g = softDrop ? Math.min(gravity(), 0.035) : gravity();
      fall += dt;
      while (fall >= g && cur) {
        fall -= g;
        if (fits(cur, cur.r, cur.x, cur.y + 1)) { cur.y++; lastRotate = false; if (softDrop) score += 1; }
        else break;
      }
      if (cur && onGround()) { lockT += dt; if (lockT >= 0.5) lock(); } else lockT = 0;
      popups.forEach(p => p.t -= dt); popups = popups.filter(p => p.t > 0);
      flashRows.forEach(f => f.t -= dt); flashRows = flashRows.filter(f => f.t > 0);
      timeAcc += dt; if (timeAcc > 0.1) { timeAcc = 0; updHud(); }
    }, render, { always: true });

    function block(x, y, k, size = CS, alpha = 1) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS[k];
      rr(ctx, x + 1, y + 1, size - 2, size - 2, size * 0.18); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + 3, y + 2, size - 6, size * 0.14);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + 3, y + size - 4, size - 6, 2);
      ctx.globalAlpha = 1;
    }
    function mini(k, cx, cy, size = 16) {
      const m = SHAPES[k];
      const cols = m[0].length, rowsUsed = m.filter(r => r.some(Boolean));
      const rows = rowsUsed.length;
      const ox = cx - cols * size / 2, oy = cy - rows * size / 2;
      let ri = 0;
      m.forEach(r => { if (!r.some(Boolean)) return; r.forEach((v, j) => v && block(ox + j * size, oy + ri * size, k, size)); ri++; });
    }

    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
      const bx = SIDE;
      ctx.fillStyle = '#0b0e22'; ctx.fillRect(bx, 0, BW, BH);
      ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
      for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(bx + x * CS + .5, 0); ctx.lineTo(bx + x * CS + .5, BH); ctx.stroke(); }
      for (let y = 1; y < ROWS - HIDDEN; y++) { ctx.beginPath(); ctx.moveTo(bx, y * CS + .5); ctx.lineTo(bx + BW, y * CS + .5); ctx.stroke(); }
      for (let y = HIDDEN; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x]) block(bx + x * CS, (y - HIDDEN) * CS, grid[y][x]);
      for (const f of flashRows) { ctx.fillStyle = `rgba(255,255,255,${f.t * 2.4})`; ctx.fillRect(bx, (f.y - HIDDEN) * CS, BW, CS); }
      if (cur) {
        let gy = cur.y; while (fits(cur, cur.r, cur.x, gy + 1)) gy++;
        ctx.strokeStyle = COLORS[cur.k]; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5;
        for (const [x, y] of cells(cur, cur.r, cur.x, gy)) if (y >= HIDDEN) { rr(ctx, bx + x * CS + 3, (y - HIDDEN) * CS + 3, CS - 6, CS - 6, 4); ctx.stroke(); }
        ctx.globalAlpha = 1;
        const lockFade = onGround() ? 1 - lockT * 0.8 : 1;
        for (const [x, y] of cells(cur)) if (y >= HIDDEN) block(bx + x * CS, (y - HIDDEN) * CS, cur.k, CS, Math.max(0.5, lockFade));
      }
      ctx.strokeStyle = 'rgba(160,170,255,.28)'; ctx.lineWidth = 2; ctx.strokeRect(bx - 1, -1, BW + 2, BH + 2);
      // side panels
      ctx.fillStyle = '#8d93b8'; ctx.font = '700 11px Inter, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(api.t('te.hold'), SIDE / 2, 22);
      ctx.fillText(api.t('te.next'), SIDE + BW + SIDE / 2, 22);
      ctx.strokeStyle = 'rgba(160,170,255,.18)';
      rr(ctx, 8, 30, SIDE - 16, 64, 10); ctx.stroke();
      if (hold) { ctx.globalAlpha = holdUsed ? 0.35 : 1; mini(hold, SIDE / 2, 62); ctx.globalAlpha = 1; }
      rr(ctx, SIDE + BW + 8, 30, SIDE - 16, 190, 10); ctx.stroke();
      queue.slice(0, 3).forEach((k, i) => mini(k, SIDE + BW + SIDE / 2, 64 + i * 58, i ? 13 : 16));
      // popups
      popups.forEach((p, i) => {
        ctx.globalAlpha = Math.min(1, p.t * 2);
        ctx.fillStyle = '#fbbf24'; ctx.font = '700 15px "Space Grotesk", sans-serif';
        ctx.fillText(p.text, SIDE + BW / 2, BH / 2 - 30 * i - (1.2 - p.t) * 30);
        ctx.globalAlpha = 1;
      });
    }

    // keyboard
    api.onKey(e => {
      const k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      if (k === 'ArrowLeft' || k === 'ArrowRight') { const d = k === 'ArrowLeft' ? -1 : 1; keys[k] = true; move(d); das = { dir: d, t: 0, arr: 0 }; }
      else if (k === 'ArrowDown') softDrop = true;
      else if (k === 'ArrowUp' || k === 'x' || k === 'X') rotate(1);
      else if (k === 'z' || k === 'Z' || k === 'Control') rotate(-1);
      else if (k === ' ') hardDrop();
      else if (k === 'c' || k === 'C' || k === 'Shift') doHold();
    });
    api.onKey(e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        keys[e.key] = false;
        const other = e.key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
        das = keys[other] ? { dir: other === 'ArrowLeft' ? -1 : 1, t: 0, arr: 0 } : { dir: 0, t: 0, arr: 0 };
      }
      if (e.key === 'ArrowDown') softDrop = false;
    }, 'keyup');

    // touch gestures on the board
    let g = null;
    const cv = view.canvas;
    cv.addEventListener('pointerdown', e => { g = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!g || !api.isPlaying()) return;
      const cell = CS * view.scale;
      while (e.clientX - g.x > cell) { move(1); g.x += cell; g.moved = true; }
      while (g.x - e.clientX > cell) { move(-1); g.x -= cell; g.moved = true; }
      if (e.clientY - g.y > cell * 1.2 && Math.abs(e.clientX - g.sx) < cell) { if (cur && fits(cur, cur.r, cur.x, cur.y + 1)) { cur.y++; score++; } g.y += cell; g.moved = true; }
    });
    cv.addEventListener('pointerup', e => {
      if (!g || !api.isPlaying()) { g = null; return; }
      const dt = performance.now() - g.t, dy = e.clientY - g.sy, dx = e.clientX - g.sx;
      if (dy > 60 && dt < 260 && Math.abs(dx) < 50) hardDrop();
      else if (dy < -50 && dt < 300) doHold();
      else if (!g.moved && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        const r = cv.getBoundingClientRect();
        rotate(e.clientX - r.left < r.width * 0.33 ? -1 : 1);
      }
      g = null;
    });

    // on-screen buttons
    const row1 = api.el('div', 'te-row touch-only'), row2 = api.el('div', 'te-row touch-only');
    const b = (ic, label, fn, repeat) => { const btn = api.button(ic, label, null); if (repeat) holdRepeat(btn, () => api.isPlaying() && fn()); else btn.addEventListener('pointerdown', e => { e.preventDefault(); api.isPlaying() && fn(); }); return btn; };
    const holdBtn = b('layers', 'te.hold', doHold);
    const rl = b('undo', 'te.h2', () => rotate(-1));
    const rrBtn = b('rotate', 'te.h2', () => rotate(1));
    const drop = b('download', 'te.h1', hardDrop); drop.classList.add('ctrl-btn--wide');
    row1.append(holdBtn, rl, rrBtn, drop);
    row2.append(b('arrowLeft', null, () => move(-1), true), b('arrowDown', null, () => { if (cur && fits(cur, cur.r, cur.x, cur.y + 1)) { cur.y++; score++; fall = 0; } }, true), b('arrowRight', null, () => move(1), true));
    api.controls.classList.add('te-controls');
    api.controls.append(row1, row2);
    return {};
  },
});
