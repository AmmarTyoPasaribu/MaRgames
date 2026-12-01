/* Reflex Lab — reaction-time test (average of 5) and a 30-second aim trainer. */
import { boot } from '../core/shell.js';

boot({
  id: 'reflexlab',
  strings: {
    en: {
      'rl.reaction': 'Reaction time', 'rl.reactionSub': 'Average of 5 taps — lower is better', 'rl.aim': 'Aim trainer', 'rl.aimSub': '30 seconds · hit as many targets as you can',
      'rl.wait': 'Wait for green…', 'rl.go': 'TAP!', 'rl.soon': 'Too soon! Wait for green.', 'rl.tapStart': 'Tap to start', 'rl.result': '{ms} ms', 'rl.trial': 'Try {n}/5',
      'rl.avg': 'Average', 'rl.bestTry': 'Fastest', 'rl.hits': 'Hits', 'rl.acc': 'Accuracy',
      'rl.h1': 'Reaction: when the panel turns green, tap as fast as you can. Tapping early restarts that try.',
      'rl.h2': 'Aim: tap the targets before they shrink away. Misses lower your accuracy.', 'rl.h3': 'Keyboard: Space also works for the reaction test.',
    },
    id: {
      'rl.reaction': 'Waktu reaksi', 'rl.reactionSub': 'Rata-rata 5 tap — makin kecil makin baik', 'rl.aim': 'Latihan bidik', 'rl.aimSub': '30 detik · kena target sebanyak mungkin',
      'rl.wait': 'Tunggu hijau…', 'rl.go': 'TAP!', 'rl.soon': 'Terlalu cepat! Tunggu hijau.', 'rl.tapStart': 'Tap untuk mulai', 'rl.result': '{ms} ms', 'rl.trial': 'Percobaan {n}/5',
      'rl.avg': 'Rata-rata', 'rl.bestTry': 'Tercepat', 'rl.hits': 'Kena', 'rl.acc': 'Akurasi',
      'rl.h1': 'Reaksi: saat panel jadi hijau, tap secepat mungkin. Tap terlalu cepat mengulang percobaan itu.',
      'rl.h2': 'Bidik: tap target sebelum mengecil hilang. Meleset menurunkan akurasi.', 'rl.h3': 'Keyboard: Spasi juga bisa untuk tes reaksi.',
    },
  },
  modes: [{ id: 'reaction', label: 'rl.reaction', sub: 'rl.reactionSub', kind: 'ms' }, { id: 'aim', label: 'rl.aim', sub: 'rl.aimSub', kind: 'score' }],
  hud: [{ id: 'a', label: { en: 'Try', id: 'Coba' } }, { id: 'b', label: 'rl.avg' }],
  howTo: ['rl.h1', 'rl.h2', 'rl.h3'],
  create(api) {
    return api.mode === 'reaction' ? reaction(api) : aim(api);
  },
});

function reaction(api) {
  const pad = api.el('button', 'rl-pad', '<b></b><small></small>'); pad.type = 'button';
  api.stage.appendChild(pad);
  const big = pad.querySelector('b'), small = pad.querySelector('small');
  let state = 'idle', goAt = 0, timer = 0, results = [];
  api.hudLabel('a', { en: 'Try', id: 'Coba' });
  const hud = () => { api.hud('a', `${Math.min(results.length + 1, 5)}/5`); api.hud('b', results.length ? Math.round(results.reduce((x, y) => x + y, 0) / results.length) + ' ms' : '—'); };
  function set(s, text, sub = '') { state = s; pad.className = 'rl-pad ' + s; big.textContent = text; small.textContent = sub; }
  function arm() { set('wait', api.t('rl.wait'), api.t('rl.trial', { n: results.length + 1 })); timer = api.after(1200 + Math.random() * 2600, () => { set('go', api.t('rl.go')); goAt = performance.now(); api.tone(880, 0.08, 'square', 0.08); }); }
  function tap() {
    if (!api.isPlaying()) return;
    if (state === 'idle' || state === 'shown') return arm();
    if (state === 'wait') { api.cancel(timer); api.sfx('wrong'); set('early', api.t('rl.soon'), api.t('rl.tapStart')); state = 'shown'; return; }
    if (state === 'go') {
      const ms = Math.round(performance.now() - goAt);
      results.push(ms); hud(); api.sfx('correct'); api.haptic(15);
      if (results.length >= 5) {
        const avg = Math.round(results.reduce((x, y) => x + y, 0) / 5);
        set('done', api.t('rl.result', { ms: avg }));
        api.end({ score: avg, won: true, stats: [['rl.bestTry', Math.min(...results) + ' ms'], ['rl.avg', avg + ' ms']], delay: 600 });
        return;
      }
      set('shown', api.t('rl.result', { ms }), api.t('rl.tapStart'));
    }
  }
  pad.addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
  api.onKey(e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tap(); } });
  set('idle', api.t('rl.tapStart')); hud();
  return { pause: () => { if (state === 'wait' || state === 'go') { api.cancel(timer); set('shown', api.t('rl.tapStart')); } } };
}

function aim(api) {
  const W = 400, H = 400;
  const view = api.canvas(W, H);
  const ctx = view.ctx;
  api.hudLabel('a', 'rl.hits'); api.hudLabel('b', 'hud.time');
  let targets = [], hits = 0, shots = 0, left = 30, spawnT = 0, over = false, pops = [];
  function spawn() { targets.push({ x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80), r: 30, life: 1.6 }); }
  api.loop(dt => {
    pops.forEach(p => { p.t -= dt; }); pops = pops.filter(p => p.t > 0);
    if (over) return;
    left -= dt; spawnT -= dt;
    if (spawnT <= 0) { spawn(); spawnT = Math.max(0.35, 0.8 - (30 - left) * 0.012); }
    for (const t of targets) { t.life -= dt; t.r = 30 * Math.max(0, t.life / 1.6); }
    targets = targets.filter(t => t.life > 0);
    api.hud('a', hits); api.hud('b', Math.ceil(Math.max(0, left)));
    if (left <= 0) {
      over = true;
      const acc = shots ? Math.round(hits / shots * 100) : 0;
      const score = Math.round(hits * 10 * (0.5 + acc / 200));
      api.sfx('over'); api.end({ score, stats: [['rl.hits', hits], ['rl.acc', acc + '%']] });
    }
  }, () => {
    ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.04)';
    for (let i = 40; i < W; i += 40) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); }
    for (const t of targets) {
      for (const [k, c] of [[1, '#f87171'], [0.66, '#fff'], [0.33, '#f87171']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t.x, t.y, t.r * k, 0, 7); ctx.fill(); }
    }
    for (const p of pops) { ctx.globalAlpha = p.t * 2; ctx.strokeStyle = p.ok ? '#34d399' : '#f87171'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 34 - p.t * 30, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
  });
  view.canvas.addEventListener('pointerdown', e => {
    if (!api.isPlaying() || over) return;
    const p = view.toLocal(e); shots++;
    const t = targets.find(q => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= (q.r + 3) ** 2);
    if (t) { hits++; t.life = 0; api.sfx('pop'); pops.push({ x: t.x, y: t.y, t: 0.4, ok: true }); }
    else { api.sfx('move'); pops.push({ x: p.x, y: p.y, t: 0.3, ok: false }); }
  });
  return {};
}
