/* Orbit Defense — light tower defense. Build satellites along the route, upgrade them, survive the waves. */
import { boot } from '../core/shell.js';
import { rr } from '../core/canvas.js';

const G = 12, CS = 40, W = G * CS, H = G * CS;
const PATH_CELLS = [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [9, 1], [9, 2], [9, 3], [9, 4], [8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [2, 5], [2, 6], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7], [10, 7], [10, 8], [10, 9], [10, 10], [9, 10], [8, 10], [7, 10], [6, 10], [5, 10], [4, 10], [3, 10], [2, 10], [1, 10], [0, 10]];
const TOWERS = {
  laser: { cost: 50, range: 2.3, rate: 4, dmg: 9, col: '#22d3ee' },
  pulse: { cost: 80, range: 2.0, rate: 0.9, dmg: 26, splash: 1.1, col: '#f472b6' },
  frost: { cost: 60, range: 2.0, rate: 1.4, dmg: 3, slow: 0.5, col: '#a5f3fc' },
};

boot({
  id: 'orbitdefense',
  strings: {
    en: {
      'od.normalSub': '20 shields, steady waves', 'od.hardSub': '10 shields, tougher enemies',
      'od.laser': 'Laser', 'od.pulse': 'Pulse', 'od.frost': 'Frost', 'od.wave': 'Next wave', 'od.upgrade': 'Upgrade ({c})', 'od.sell': 'Sell (+{c})', 'od.max': 'Max level',
      'od.cant': 'Not enough credits', 'od.place': 'Tap an empty tile to build', 'od.kills': 'Kills', 'od.boss': 'Boss incoming!',
      'od.h1': 'Pick a satellite, then tap an empty tile next to the route to build it.', 'od.h2': 'Laser: fast single shots · Pulse: area damage · Frost: slows enemies.',
      'od.h3': 'Tap a satellite to upgrade or sell it. Start each wave when ready. Every 5th wave brings a boss.',
    },
    id: {
      'od.normalSub': '20 perisai, gelombang stabil', 'od.hardSub': '10 perisai, musuh lebih kuat',
      'od.laser': 'Laser', 'od.pulse': 'Pulsa', 'od.frost': 'Beku', 'od.wave': 'Gelombang berikut', 'od.upgrade': 'Tingkatkan ({c})', 'od.sell': 'Jual (+{c})', 'od.max': 'Level maks',
      'od.cant': 'Kredit tidak cukup', 'od.place': 'Tap petak kosong untuk membangun', 'od.kills': 'Dihancurkan', 'od.boss': 'Bos datang!',
      'od.h1': 'Pilih satelit, lalu tap petak kosong di samping jalur untuk membangunnya.', 'od.h2': 'Laser: tembakan cepat · Pulsa: kerusakan area · Beku: memperlambat musuh.',
      'od.h3': 'Tap satelit untuk meningkatkan atau menjualnya. Mulai gelombang saat siap. Setiap gelombang ke-5 membawa bos.',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'od.normalSub' }, { id: 'hard', label: 'mode.hard', sub: 'od.hardSub' }],
  hud: [{ id: 'wave', label: 'hud.wave' }, { id: 'money', label: 'hud.money' }, { id: 'lives', label: 'hud.lives' }, { id: 'score', label: 'hud.score' }],
  howTo: ['od.h1', 'od.h2', 'od.h3'],
  create(api) {
    const hard = api.mode === 'hard';
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    const onPath = new Set(PATH_CELLS.map(([x, y]) => y * G + x));
    const pts = PATH_CELLS.map(([x, y]) => ({ x: x * CS + CS / 2, y: y * CS + CS / 2 }));
    pts.unshift({ x: -CS / 2, y: pts[0].y }); pts.push({ x: W + CS / 2, y: pts[pts.length - 1].y });
    let towers = [], enemies = [], shots = [], rings = [], money = 150, lives = hard ? 10 : 20, wave = 0, score = 0, kills = 0;
    let pick = 'laser', sel = null, spawning = 0, spawnT = 0, waveActive = false, over = false, t = 0;
    const hud = () => { api.hud('wave', wave); api.hud('money', money); api.hud('lives', lives); api.hud('score', api.fmt(score)); };
    function startWave() {
      if (waveActive || over) return;
      wave++; waveActive = true; spawning = 8 + wave * 2; spawnT = 0;
      if (wave % 5 === 0) { spawning = 1 + Math.floor(wave / 2); api.toast(api.t('od.boss'), { duration: 1400 }); }
      waveBtn.disabled = true; api.sfx('levelup'); hud();
    }
    function spawn() {
      const boss = wave % 5 === 0 && spawning === 1;
      const hp = (24 + wave * 14 + wave * wave * 1.6) * (hard ? 1.35 : 1) * (boss ? 12 : wave % 5 === 0 ? 2.2 : 1);
      enemies.push({ d: 0, hp, max: hp, sp: boss ? 34 : 52 + wave * 1.5 + Math.random() * 10, slow: 0, boss, reward: boss ? 120 : 6 + Math.floor(wave / 2) });
    }
    function posAt(d) {
      let i = 0;
      while (i < pts.length - 1) {
        const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.y - a.y);
        if (d <= len) return { x: a.x + (b.x - a.x) * d / len, y: a.y + (b.y - a.y) * d / len };
        d -= len; i++;
      }
      return null;
    }
    const tStats = tw => { const b = TOWERS[tw.k], m = 1 + (tw.lv - 1) * 0.55; return { ...b, dmg: b.dmg * m, range: b.range * (1 + (tw.lv - 1) * 0.12), rate: b.rate * (1 + (tw.lv - 1) * 0.15) }; };
    api.loop(dt => {
      t += dt;
      shots.forEach(s => { s.t -= dt; }); shots = shots.filter(s => s.t > 0);
      rings.forEach(r => { r.t -= dt; }); rings = rings.filter(r => r.t > 0);
      if (over) return;
      if (spawning > 0) { spawnT -= dt; if (spawnT <= 0) { spawn(); spawning--; spawnT = Math.max(0.35, 0.9 - wave * 0.03); } }
      for (const e of enemies) {
        e.slow = Math.max(0, e.slow - dt);
        e.d += e.sp * (e.slow > 0 ? 0.5 : 1) * dt;
        e.p = posAt(e.d);
        if (!e.p) { e.dead = true; e.leaked = true; lives -= e.boss ? 5 : 1; api.sfx('hurt'); api.haptic(40); }
      }
      for (const tw of towers) {
        const s = tStats(tw);
        tw.cd -= dt;
        if (tw.cd > 0) continue;
        const cx = tw.x * CS + CS / 2, cy = tw.y * CS + CS / 2, R = s.range * CS;
        const targets = enemies.filter(e => !e.dead && e.p && (e.p.x - cx) ** 2 + (e.p.y - cy) ** 2 < R * R).sort((a, b) => b.d - a.d);
        if (!targets.length) continue;
        const tg = targets[0];
        tw.cd = 1 / s.rate; tw.ang = Math.atan2(tg.p.y - cy, tg.p.x - cx);
        if (tw.k === 'pulse') {
          for (const e of enemies) if (!e.dead && e.p && (e.p.x - tg.p.x) ** 2 + (e.p.y - tg.p.y) ** 2 < (s.splash * CS) ** 2) e.hp -= s.dmg;
          rings.push({ x: tg.p.x, y: tg.p.y, r: s.splash * CS, t: 0.3, col: s.col });
        } else {
          tg.hp -= s.dmg;
          if (tw.k === 'frost') tg.slow = 1.6;
        }
        shots.push({ x1: cx, y1: cy, x2: tg.p.x, y2: tg.p.y, t: 0.08, col: s.col });
        if (Math.random() < 0.25) api.tone(tw.k === 'laser' ? 1400 : tw.k === 'pulse' ? 300 : 900, 0.04, 'square', 0.025);
      }
      for (const e of enemies) if (!e.dead && e.hp <= 0) { e.dead = true; money += e.reward; score += e.reward * 5; kills++; rings.push({ x: e.p.x, y: e.p.y, r: 14, t: 0.25, col: '#fbbf24' }); }
      enemies = enemies.filter(e => !e.dead);
      if (lives <= 0) { lives = 0; over = true; hud(); api.sfx('over'); api.end({ score, won: false, stats: [['hud.wave', wave], ['od.kills', kills]], delay: 800 }); return; }
      if (waveActive && !spawning && !enemies.length) { waveActive = false; waveBtn.disabled = false; money += 25 + wave * 5; score += wave * 100; api.sfx('coin'); }
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) hud();
    }, render, { always: true });

    function render() {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) { ctx.fillStyle = `rgba(232,235,255,${0.1 + (i % 4) * 0.08})`; ctx.fillRect((i * 97) % W, (i * 61) % H, 1.3, 1.3); }
      for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
        if (onPath.has(y * G + x)) { ctx.fillStyle = '#1c2250'; ctx.fillRect(x * CS, y * CS, CS, CS); }
        else { ctx.strokeStyle = 'rgba(255,255,255,.04)'; ctx.strokeRect(x * CS + 0.5, y * CS + 0.5, CS - 1, CS - 1); }
      }
      ctx.strokeStyle = 'rgba(34,211,238,.25)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
      // station at the exit
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(10, 10 * CS + CS / 2, 16, -Math.PI / 2, Math.PI / 2); ctx.fill();
      if (sel) { const s = tStats(sel); ctx.strokeStyle = 'rgba(251,191,36,.6)'; ctx.fillStyle = 'rgba(251,191,36,.08)'; ctx.beginPath(); ctx.arc(sel.x * CS + CS / 2, sel.y * CS + CS / 2, s.range * CS, 0, 7); ctx.fill(); ctx.stroke(); }
      for (const tw of towers) {
        const cx = tw.x * CS + CS / 2, cy = tw.y * CS + CS / 2, col = TOWERS[tw.k].col;
        ctx.fillStyle = '#1e2547'; rr(ctx, tw.x * CS + 4, tw.y * CS + 4, CS - 8, CS - 8, 8); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(tw.ang || 0);
        ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8;
        if (tw.k === 'laser') ctx.fillRect(-4, -3, 16, 6); else if (tw.k === 'pulse') { ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); } else { ctx.fillRect(-9, -2, 18, 4); ctx.fillRect(-2, -9, 4, 18); }
        ctx.restore(); ctx.shadowBlur = 0;
        ctx.fillStyle = '#fbbf24'; for (let k = 0; k < tw.lv; k++) ctx.fillRect(tw.x * CS + 7 + k * 6, tw.y * CS + CS - 9, 4, 4);
      }
      for (const s of shots) { ctx.strokeStyle = s.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke(); }
      for (const r of rings) { ctx.globalAlpha = r.t * 3; ctx.strokeStyle = r.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1.2 - r.t * 2), 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
      for (const e of enemies) {
        if (!e.p) continue;
        const sz = e.boss ? 15 : 9;
        ctx.save(); ctx.translate(e.p.x, e.p.y); ctx.rotate(t * 3);
        ctx.fillStyle = e.slow > 0 ? '#a5f3fc' : e.boss ? '#f87171' : '#c084fc';
        ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * sz, Math.sin(a) * sz); } ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#05060f'; ctx.fillRect(e.p.x - 12, e.p.y - sz - 8, 24, 4);
        ctx.fillStyle = '#34d399'; ctx.fillRect(e.p.x - 12, e.p.y - sz - 8, 24 * Math.max(0, e.hp / e.max), 4);
      }
    }

    // controls
    const bar = api.el('div', 'od-bar');
    const btns = {};
    for (const k of Object.keys(TOWERS)) {
      const b = api.el('button', 'od-tower', `<i style="background:${TOWERS[k].col}"></i><span>${api.t('od.' + k)}</span><small>${TOWERS[k].cost}</small>`);
      b.type = 'button'; b.addEventListener('click', () => { pick = k; sel = null; info(); api.sfx('click'); });
      bar.appendChild(b); btns[k] = b;
    }
    const waveBtn = api.button('play', 'od.wave', startWave, 'ctrl-btn--wide od-wave');
    waveBtn.innerHTML += `<span class="ctrl-text">${api.t('od.wave')}</span>`;
    const infoEl = api.el('div', 'od-info');
    api.controls.classList.add('od-controls');
    api.controls.append(bar, waveBtn, infoEl);
    function info() {
      Object.entries(btns).forEach(([k, b]) => { b.classList.toggle('on', k === pick && !sel); b.classList.toggle('poor', money < TOWERS[k].cost); });
      if (!sel) { infoEl.innerHTML = `<span class="muted">${api.t('od.place')}</span>`; return; }
      const up = Math.round(TOWERS[sel.k].cost * 1.5 * sel.lv), refund = Math.round(sel.spent * 0.6);
      infoEl.innerHTML = '';
      const u = api.el('button', 'btn btn--sm', sel.lv >= 3 ? api.t('od.max') : api.t('od.upgrade', { c: up }));
      u.disabled = sel.lv >= 3 || money < up;
      u.addEventListener('click', () => { if (money < up || sel.lv >= 3) return; money -= up; sel.spent += up; sel.lv++; api.sfx('levelup'); hud(); info(); });
      const s = api.el('button', 'btn btn--sm btn--ghost', api.t('od.sell', { c: refund }));
      s.addEventListener('click', () => { money += refund; towers = towers.filter(x => x !== sel); sel = null; api.sfx('coin'); hud(); info(); });
      infoEl.append(u, s);
    }
    view.canvas.addEventListener('pointerdown', e => {
      if (!api.isPlaying() || over) return;
      const p = view.toLocal(e), x = Math.floor(p.x / CS), y = Math.floor(p.y / CS);
      if (x < 0 || y < 0 || x >= G || y >= G) return;
      const tw = towers.find(q => q.x === x && q.y === y);
      if (tw) { sel = sel === tw ? null : tw; api.sfx('tap'); info(); return; }
      if (onPath.has(y * G + x)) { sel = null; info(); return; }
      const cost = TOWERS[pick].cost;
      if (money < cost) { api.toast(api.t('od.cant'), { duration: 1000 }); api.sfx('wrong'); return; }
      money -= cost; towers.push({ x, y, k: pick, lv: 1, cd: 0, spent: cost }); sel = null;
      api.sfx('place'); hud(); info();
    });
    api.onKey(e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); startWave(); } if (e.key === '1') pick = 'laser'; if (e.key === '2') pick = 'pulse'; if (e.key === '3') pick = 'frost'; if ('123'.includes(e.key)) { sel = null; info(); } });
    hud(); info();
    return { partial: () => ({ score }) };
  },
});
