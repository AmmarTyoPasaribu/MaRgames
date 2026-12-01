/* Pong — fixes: ball speed is capped and sub-stepped so it can't tunnel through paddles; frame-rate
 * independent; results are saved. Adds AI levels, local 2-player (split screen) and a vertical field on
 * portrait phones. */
import { boot } from '../core/shell.js';
import { rr } from '../core/canvas.js';
import { clamp } from '../core/util.js';

const LONG = 600, SHORT = 360, PL = 72, PT = 12, WIN = 7;

boot({
  id: 'pong',
  strings: {
    en: {
      'po.easySub': 'Relaxed rallies', 'po.mediumSub': 'A fair fight', 'po.hardSub': 'Lightning reflexes', 'po.pvpSub': 'Split screen, one device',
      'po.first': 'First to {n} points wins', 'po.p1': 'Player 1 wins!', 'po.p2': 'Player 2 wins!',
      'po.h1': 'Move your paddle with the mouse, your finger, or the arrow keys.', 'po.h2': 'Hit the ball with the paddle edge to angle it. The ball speeds up every hit.',
      'po.h3': '2 players: each player uses their half of the screen (keyboard: W/S or A/D for player 2).',
    },
    id: {
      'po.easySub': 'Reli santai', 'po.mediumSub': 'Pertarungan seimbang', 'po.hardSub': 'Refleks kilat', 'po.pvpSub': 'Layar dibagi, satu perangkat',
      'po.first': 'Pertama mencapai {n} poin menang', 'po.p1': 'Pemain 1 menang!', 'po.p2': 'Pemain 2 menang!',
      'po.h1': 'Gerakkan raket dengan mouse, jari, atau tombol panah.', 'po.h2': 'Pukul bola dengan ujung raket untuk membelokkan. Bola makin cepat tiap pukulan.',
      'po.h3': '2 pemain: setiap pemain memakai separuh layarnya (keyboard: W/S atau A/D untuk pemain 2).',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'po.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'po.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'po.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'po.pvpSub' },
  ],
  hud: [{ id: 'me', label: 'hud.you' }, { id: 'op', label: 'hud.ai' }],
  howTo: ['po.h1', 'po.h2', 'po.h3'],
  create(api) {
    const pvp = api.mode === 'pvp';
    if (pvp) { api.hudLabel('me', 'hud.p1'); api.hudLabel('op', 'hud.p2'); }
    const sr = api.stage.getBoundingClientRect();
    const vertical = sr.height > sr.width;
    const W = vertical ? SHORT : LONG, H = vertical ? LONG : SHORT;
    const U = SHORT, V = LONG; // u = along paddles, v = between paddles
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const ai = { easy: { sp: 250, err: 60, react: 0.22 }, medium: { sp: 380, err: 30, react: 0.12 }, hard: { sp: 560, err: 10, react: 0.05 } }[api.mode];
    const me = { u: U / 2, target: U / 2, score: 0 }, op = { u: U / 2, target: U / 2, score: 0 };
    let ball = null, wait = 0.9, over = false, aiTimer = 0, aiAim = U / 2, flash = 0;
    const keys = {};
    // map (u, v) → screen. Player 1 at v = V - 30 (bottom / left).
    const toXY = (u, v) => vertical ? [u, v] : [V - v, u];
    const fromXY = (x, y) => vertical ? { u: x, v: y } : { u: y, v: V - x };
    api.status(api.t('po.first', { n: WIN }));
    api.after(1500, () => api.status(''));

    function serve(dir) {
      const a = (Math.random() * 50 - 25) * Math.PI / 180;
      ball = { u: U / 2, v: V / 2, r: 8, sp: 320, du: Math.sin(a), dv: Math.cos(a) * dir };
    }
    function point(winner) {
      winner.score++; flash = 0.4;
      api.hud('me', me.score); api.hud('op', op.score);
      api.sfx(winner === me ? 'score' : 'hurt');
      ball = null; wait = 0.9;
      if (me.score >= WIN || op.score >= WIN) {
        over = true;
        const p1 = me.score >= WIN;
        api.sfx(p1 || pvp ? 'win' : 'lose');
        api.end({ won: pvp ? undefined : p1, title: pvp ? api.t(p1 ? 'po.p1' : 'po.p2') : null, stats: [['result.score', `${me.score} – ${op.score}`]] });
      }
    }
    function predict() {
      // where will the ball cross the opponent line (v = 30)?
      if (!ball || ball.dv > 0) return U / 2;
      let u = ball.u, v = ball.v, du = ball.du, dv = ball.dv;
      const t = (v - 30) / -dv;
      u += du * t;
      const span = U - 2 * ball.r;
      u = ((u - ball.r) % (2 * span) + 2 * span) % (2 * span);
      return (u > span ? 2 * span - u : u) + ball.r;
    }

    api.loop(dt => {
      flash = Math.max(0, flash - dt);
      if (over) return;
      // player 1 paddle
      if (keys.p1) me.target = me.u + keys.p1 * 520 * dt;
      me.u += clamp(me.target - me.u, -900 * dt, 900 * dt);
      me.u = clamp(me.u, PL / 2, U - PL / 2);
      // opponent
      if (pvp) {
        if (keys.p2) op.target = op.u + keys.p2 * 520 * dt;
        op.u += clamp(op.target - op.u, -900 * dt, 900 * dt);
      } else {
        aiTimer -= dt;
        if (aiTimer <= 0) { aiTimer = ai.react; aiAim = (ball && ball.dv < 0 ? predict() : U / 2) + (Math.random() - 0.5) * ai.err * 2; }
        op.u += clamp(aiAim - op.u, -ai.sp * dt, ai.sp * dt);
      }
      op.u = clamp(op.u, PL / 2, U - PL / 2);
      if (!ball) { wait -= dt; if (wait <= 0) serve(Math.random() < 0.5 ? 1 : -1); return; }
      const steps = Math.ceil(ball.sp * dt / 4), sdt = dt / steps;
      for (let s = 0; s < steps && ball; s++) {
        ball.u += ball.du * ball.sp * sdt; ball.v += ball.dv * ball.sp * sdt;
        if (ball.u < ball.r) { ball.u = ball.r; ball.du = Math.abs(ball.du); api.sfx('bounce'); }
        if (ball.u > U - ball.r) { ball.u = U - ball.r; ball.du = -Math.abs(ball.du); api.sfx('bounce'); }
        for (const [p, pv, dir] of [[me, V - 30, -1], [op, 30, 1]]) {
          const facing = dir === -1 ? ball.dv > 0 : ball.dv < 0;
          if (!facing) continue;
          const edge = dir === -1 ? pv - PT / 2 : pv + PT / 2;
          const reach = dir === -1 ? ball.v + ball.r >= edge && ball.v < pv + PT : ball.v - ball.r <= edge && ball.v > pv - PT;
          if (reach && Math.abs(ball.u - p.u) <= PL / 2 + ball.r) {
            const off = clamp((ball.u - p.u) / (PL / 2), -1, 1);
            const ang = off * 55 * Math.PI / 180;
            ball.du = Math.sin(ang); ball.dv = Math.cos(ang) * dir;
            ball.sp = Math.min(ball.sp * 1.06, 780);
            ball.v = edge + dir * ball.r;
            api.sfx('hit'); api.haptic(8);
          }
        }
        if (ball.v > V + 20) point(op); else if (ball && ball.v < -20) point(me);
      }
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(160,170,255,.18)'; ctx.setLineDash([10, 12]); ctx.lineWidth = 2;
      ctx.beginPath();
      if (vertical) { ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); } else { ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232,235,255,.07)'; ctx.font = '700 90px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const [ax, ay] = toXY(U / 2, V * 0.75), [bx, by] = toXY(U / 2, V * 0.25);
      ctx.fillText(me.score, ax, ay); ctx.fillText(op.score, bx, by);
      const paddle = (p, v, col) => {
        const [x, y] = toXY(p.u, v);
        ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 16;
        if (vertical) rr(ctx, x - PL / 2, y - PT / 2, PL, PT, 6); else rr(ctx, x - PT / 2, y - PL / 2, PT, PL, 6);
        ctx.fill(); ctx.shadowBlur = 0;
      };
      paddle(me, V - 30, '#22d3ee'); paddle(op, 30, '#f472b6');
      if (ball) {
        const [x, y] = toXY(ball.u, ball.v);
        ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 16;
        ctx.beginPath(); ctx.arc(x, y, ball.r, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      }
      if (flash) { ctx.fillStyle = `rgba(124,92,255,${flash * 0.5})`; ctx.fillRect(0, 0, W, H); }
    }

    const cv = view.canvas;
    const pointers = new Map();
    const steer = e => {
      const { u, v } = fromXY(view.toLocal(e).x, view.toLocal(e).y);
      if (pvp && v < V / 2) op.target = u; else me.target = u;
    };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pointers.set(e.pointerId, 1); steer(e); });
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || pointers.has(e.pointerId)) steer(e); });
    ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, e => pointers.delete(e.pointerId)));
    // Both arrow pairs steer player 1; W/S/A/D steer player 2 (u axis = along the paddle).
    const kmap = {
      ArrowLeft: ['p1', -1], ArrowUp: ['p1', -1], ArrowRight: ['p1', 1], ArrowDown: ['p1', 1],
      a: ['p2', -1], w: ['p2', -1], d: ['p2', 1], s: ['p2', 1],
    };
    api.onKey(e => {
      const m = kmap[e.key];
      if (!m) return;
      e.preventDefault(); keys[m[0]] = m[1];
    });
    api.onKey(e => {
      const m = kmap[e.key];
      if (m && keys[m[0]] === m[1]) { keys[m[0]] = 0; (m[0] === 'p1' ? me : op).target = (m[0] === 'p1' ? me : op).u; }
    }, 'keyup');
    api.hud('me', 0); api.hud('op', 0);
    return {};
  },
});
