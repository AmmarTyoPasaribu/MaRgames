/* Moon Landing — rotate and thrust to touch down gently on a landing pad before the fuel runs out. */
import { boot } from '../core/shell.js';
import { holdState } from '../core/canvas.js';

const W = 520, H = 520;

boot({
  id: 'moonlanding',
  strings: {
    en: {
      'ml.normalSub': 'Moon gravity, generous fuel', 'ml.hardSub': 'Stronger gravity, less fuel',
      'ml.landed': 'Landed! +{n}', 'ml.crash': 'Crashed: {why}', 'ml.tooFast': 'too fast', 'ml.tilted': 'not upright', 'ml.rough': 'not on a pad',
      'ml.speed': 'Speed', 'ml.landings': 'Landings', 'ml.thrust': 'Thrust', 'ml.left': 'Rotate left', 'ml.right': 'Rotate right',
      'ml.h1': '← → rotate · ↑ or Space thrust.', 'ml.h2': 'Land upright on a flat pad, slower than 40 m/s down and 25 m/s sideways.',
      'ml.h3': 'Narrow pads multiply your points. Leftover fuel carries a bonus. 3 lives.',
    },
    id: {
      'ml.normalSub': 'Gravitasi bulan, bahan bakar cukup', 'ml.hardSub': 'Gravitasi lebih kuat, bahan bakar sedikit',
      'ml.landed': 'Mendarat! +{n}', 'ml.crash': 'Jatuh: {why}', 'ml.tooFast': 'terlalu cepat', 'ml.tilted': 'tidak tegak', 'ml.rough': 'bukan di landasan',
      'ml.speed': 'Kecepatan', 'ml.landings': 'Pendaratan', 'ml.thrust': 'Dorong', 'ml.left': 'Putar kiri', 'ml.right': 'Putar kanan',
      'ml.h1': '← → putar · ↑ atau Spasi dorong.', 'ml.h2': 'Mendarat tegak di landasan datar, lebih lambat dari 40 m/dtk turun dan 25 m/dtk menyamping.',
      'ml.h3': 'Landasan sempit melipatgandakan poin. Sisa bahan bakar jadi bonus. 3 nyawa.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'ml.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'ml.hardSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'fuel', label: 'hud.fuel' }, { id: 'speed', label: 'ml.speed' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['ml.h1', 'ml.h2', 'ml.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    let score = 0, lives = 3, level = 0, landings = 0, over = false, state = 'fly', stateT = 0, msg = '', t = 0;
    let terrain = [], pads = [], lander = null, parts = [];
    const keys = { left: false, right: false, thrust: false };
    function newLevel() {
      level++;
      const pts = 40, step = W / pts;
      terrain = [];
      let y = H - 120;
      for (let i = 0; i <= pts; i++) { y += (Math.random() - 0.5) * 60; y = Math.max(H - 220, Math.min(H - 30, y)); terrain.push({ x: i * step, y }); }
      pads = [];
      const mults = [2, 3, 5];
      const used = new Set();
      for (const m of mults) {
        const width = m === 5 ? 2 : m === 3 ? 3 : 4;
        let s; let tries = 0;
        do { s = 2 + Math.floor(Math.random() * (pts - width - 4)); tries++; } while (tries < 50 && [...Array(width + 2).keys()].some(k => used.has(s + k - 1)));
        for (let k = 0; k <= width; k++) { used.add(s + k); terrain[s + k].y = terrain[s].y; }
        pads.push({ x1: terrain[s].x, x2: terrain[s + width].x, y: terrain[s].y, m });
      }
      const fuel = Math.max(380, (hard ? 700 : 1000) - (level - 1) * 60);
      lander = { x: 60 + Math.random() * (W - 120), y: 50, vx: (Math.random() - 0.5) * 60, vy: 10, a: 0, fuel, max: fuel };
      state = 'fly';
    }
    const grav = () => (hard ? 34 : 24) + level * 1.5;
    const groundAt = x => {
      const i = Math.min(terrain.length - 2, Math.max(0, Math.floor(x / (W / (terrain.length - 1)))));
      const a = terrain[i], b = terrain[i + 1], k = (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * k;
    };
    function hud() {
      api.hud('score', api.fmt(score)); api.hud('lives', lives);
      if (lander) { api.hud('fuel', Math.max(0, Math.round(lander.fuel / lander.max * 100)) + '%'); api.hud('speed', Math.round(Math.hypot(lander.vx, lander.vy))); }
    }
    newLevel(); hud();

    function touchdown() {
      const L = lander;
      const pad = pads.find(p => L.x - 10 >= p.x1 - 2 && L.x + 10 <= p.x2 + 2);
      const why = Math.abs(L.vy) > 40 || Math.abs(L.vx) > 25 ? 'ml.tooFast' : Math.abs(L.a) > 0.22 ? 'ml.tilted' : !pad ? 'ml.rough' : null;
      if (!why) {
        const pts = 50 * pad.m * level + Math.round(L.fuel / 4);
        score += pts; landings++; state = 'landed'; stateT = 2; msg = api.t('ml.landed', { n: pts });
        api.sfx('win'); api.haptic(30);
      } else {
        lives--; state = 'crash'; stateT = 2; msg = api.t('ml.crash', { why: api.t(why) });
        for (let i = 0; i < 50; i++) { const a = Math.random() * 7, s = 30 + Math.random() * 180; parts.push({ x: L.x, y: L.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, t: 1 + Math.random() }); }
        api.sfx('explode'); api.haptic(100);
      }
      hud();
    }

    api.loop(dt => {
      t += dt;
      parts.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.t -= dt; }); parts = parts.filter(p => p.t > 0);
      if (over) return;
      if (state !== 'fly') {
        stateT -= dt;
        if (stateT <= 0) {
          if (lives <= 0) { over = true; api.sfx('over'); api.end({ score, won: false, stats: [['ml.landings', landings], ['hud.level', level]], delay: 300 }); return; }
          if (state === 'landed') newLevel(); else { const keepLevel = level; level--; newLevel(); level = keepLevel; }
          hud();
        }
        return;
      }
      const L = lander;
      if (keys.left) L.a -= 2.4 * dt;
      if (keys.right) L.a += 2.4 * dt;
      L.a = Math.max(-1.6, Math.min(1.6, L.a));
      const firing = keys.thrust && L.fuel > 0;
      if (firing) {
        L.vx += Math.sin(L.a) * 70 * dt; L.vy -= Math.cos(L.a) * 70 * dt; L.fuel -= 60 * dt;
        if (Math.random() < 0.7) parts.push({ x: L.x - Math.sin(L.a) * 12, y: L.y + Math.cos(L.a) * 12, vx: -Math.sin(L.a) * 90 + (Math.random() - 0.5) * 30, vy: Math.cos(L.a) * 90, t: 0.3 });
        if (Math.random() < 0.1) api.sfx('thrust');
      }
      L.vy += grav() * dt;
      L.x += L.vx * dt; L.y += L.vy * dt;
      if (L.x < 10) { L.x = 10; L.vx = Math.abs(L.vx) * 0.5; }
      if (L.x > W - 10) { L.x = W - 10; L.vx = -Math.abs(L.vx) * 0.5; }
      if (L.y < 10) { L.y = 10; L.vy = Math.max(0, L.vy); }
      const gy = Math.min(groundAt(L.x - 9), groundAt(L.x + 9));
      if (L.y + 12 >= gy) { L.y = gy - 12; touchdown(); }
      if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) hud();
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 80; i++) { ctx.fillStyle = `rgba(232,235,255,${0.1 + (i % 4) * 0.1})`; ctx.fillRect((i * 113) % W, (i * 67) % (H - 150), 1.3, 1.3); }
      ctx.fillStyle = 'rgba(96,165,250,.25)'; ctx.beginPath(); ctx.arc(W - 80, 80, 30, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, H); terrain.forEach(p => ctx.lineTo(p.x, p.y)); ctx.lineTo(W, H); ctx.closePath();
      const g = ctx.createLinearGradient(0, H - 220, 0, H); g.addColorStop(0, '#475569'); g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.beginPath(); terrain.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
      for (const p of pads) {
        ctx.strokeStyle = '#34d399'; ctx.lineWidth = 4; ctx.shadowColor = '#34d399'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(p.x1, p.y); ctx.lineTo(p.x2, p.y); ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#34d399'; ctx.font = '700 13px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('×' + p.m, (p.x1 + p.x2) / 2, p.y + 18);
      }
      for (const p of parts) { ctx.globalAlpha = Math.min(1, p.t * 2); ctx.fillStyle = state === 'crash' ? '#fb923c' : '#fde68a'; ctx.fillRect(p.x, p.y, 2.5, 2.5); }
      ctx.globalAlpha = 1;
      const L = lander;
      if (L && state !== 'crash') {
        ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
        ctx.strokeStyle = '#e2e8f0'; ctx.fillStyle = '#334155'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-11, 12); ctx.moveTo(8, 2); ctx.lineTo(11, 12); ctx.moveTo(-14, 12); ctx.lineTo(-8, 12); ctx.moveTo(8, 12); ctx.lineTo(14, 12); ctx.stroke();
        ctx.beginPath(); ctx.rect(-9, -4, 18, 8); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -9, 7, 0, 7); ctx.fillStyle = '#7c5cff'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#a5f3fc'; ctx.beginPath(); ctx.arc(1.5, -10, 2.5, 0, 7); ctx.fill();
        ctx.restore();
        // speed indicator
        const bad = Math.abs(L.vy) > 40 || Math.abs(L.vx) > 25;
        ctx.fillStyle = bad ? '#f87171' : '#34d399'; ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
        ctx.fillText(`↓${Math.round(L.vy)} →${Math.round(L.vx)}`, 10, 18);
        ctx.fillStyle = '#1e293b'; ctx.fillRect(10, 26, 100, 6); ctx.fillStyle = '#fbbf24'; ctx.fillRect(10, 26, Math.max(0, L.fuel / L.max) * 100, 6);
      }
      if (state !== 'fly') { ctx.fillStyle = state === 'landed' ? '#34d399' : '#f87171'; ctx.font = '700 24px "Space Grotesk", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(msg, W / 2, H / 2 - 40); }
    }

    const map = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'thrust', w: 'thrust', ' ': 'thrust' };
    api.onKey(e => { const k = map[e.key]; if (k) { e.preventDefault(); keys[k] = true; } });
    api.onKey(e => { const k = map[e.key]; if (k) keys[k] = false; }, 'keyup');
    const row = api.el('div', 'ctl-row touch-only');
    const mk = (ic, label, k, cls = '') => { const b = api.button(ic, label, null, cls); holdState(b, v => { keys[k] = v; }); return b; };
    const th = mk('arrowUp', 'ml.thrust', 'thrust', 'ctrl-btn--wide'); th.innerHTML += `<span class="ctrl-text">${api.t('ml.thrust')}</span>`;
    row.append(mk('undo', 'ml.left', 'left'), th, mk('rotate', 'ml.right', 'right'));
    api.controls.appendChild(row);
    return { partial: () => ({ score }) };
  },
});
