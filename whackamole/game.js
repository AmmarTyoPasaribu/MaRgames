/* Whack-a-Mole — aliens from craters. Fixes: a quick double tap on the same target no longer scores twice;
 * all timers pause with the game. Adds golden UFO bonus, combo multiplier, Classic and Zen modes. */
import { boot } from '../core/shell.js';
import { lerp } from '../core/util.js';

boot({
  id: 'whackamole',
  strings: {
    en: {
      'wm.classicSub': '30 s · avoid the bombs', 'wm.zenSub': '45 s · no bombs, relaxed pace',
      'wm.combo': 'Combo', 'wm.hits': 'Hits', 'wm.missed': 'Bombs hit',
      'wm.h1': 'Tap the aliens before they hide again.', 'wm.h2': 'Golden UFOs are worth +50. Bombs cost 15 points and reset your combo.',
      'wm.h3': 'Consecutive hits build a combo that boosts every hit. Keyboard: 1–9 (numpad layout).',
    },
    id: {
      'wm.classicSub': '30 dtk · hindari bom', 'wm.zenSub': '45 dtk · tanpa bom, tempo santai',
      'wm.combo': 'Kombo', 'wm.hits': 'Kena', 'wm.missed': 'Bom terkena',
      'wm.h1': 'Tap alien sebelum mereka bersembunyi lagi.', 'wm.h2': 'UFO emas bernilai +50. Bom mengurangi 15 poin dan mereset kombo.',
      'wm.h3': 'Pukulan beruntun membangun kombo yang menambah poin. Keyboard: 1–9 (tata letak numpad).',
    },
  },
  modes: [{ id: 'classic', label: 'mode.classic', sub: 'wm.classicSub' }, { id: 'zen', label: 'mode.zen', sub: 'wm.zenSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'time', label: 'hud.time' }, { id: 'combo', label: 'wm.combo' }],
  howTo: ['wm.h1', 'wm.h2', 'wm.h3'],
  create(api) {
    const zen = api.mode === 'zen';
    const DUR = zen ? 45 : 30;
    let score = 0, combo = 0, hits = 0, bombsHit = 0, left = DUR, over = false;
    const board = api.el('div', 'wm-board board-fit');
    const holes = [];
    for (let i = 0; i < 9; i++) {
      const h = api.el('button', 'wm-hole', '<span class="wm-crit"></span><span class="wm-rim"></span>');
      h.type = 'button';
      h.addEventListener('pointerdown', e => { e.preventDefault(); whack(i); });
      board.appendChild(h);
      holes.push({ el: h, crit: h.firstChild, type: null, timer: 0 });
    }
    api.stage.appendChild(board);
    const f = () => Math.min(1, (DUR - left) / DUR);
    function hud() { api.hud('score', score); api.hud('time', Math.ceil(left)); api.hud('combo', combo > 1 ? `×${1 + Math.floor(combo / 5)}` : '—'); }
    function show() {
      if (over) return;
      const free = holes.filter(h => !h.type);
      const active = 9 - free.length;
      if (active < (zen ? 2 : 3) && free.length) {
        const h = free[Math.floor(Math.random() * free.length)];
        const r = Math.random();
        h.type = !zen && r < lerp(0.12, 0.28, f()) ? 'bomb' : r > 0.95 ? 'gold' : 'alien';
        h.crit.textContent = { bomb: '💣', gold: '🛸', alien: '👽' }[h.type];
        h.el.className = 'wm-hole up ' + h.type;
        const stay = (zen ? 1300 : lerp(1050, 560, f())) * (h.type === 'gold' ? 0.75 : 1);
        h.timer = api.after(stay, () => hide(h, true));
      }
      api.after((zen ? 900 : lerp(700, 360, f())) * (0.7 + Math.random() * 0.6), show);
    }
    function hide(h, missed) {
      if (!h.type) return;
      if (missed && h.type !== 'bomb') combo = 0;
      api.cancel(h.timer);
      h.type = null; h.el.className = 'wm-hole';
      hud();
    }
    function popup(h, txt, cls) {
      const p = api.el('span', 'wm-pop ' + cls, txt); h.el.appendChild(p);
      setTimeout(() => p.remove(), 700);
    }
    function whack(i) {
      const h = holes[i];
      if (over || !api.isPlaying() || !h.type || h.el.classList.contains('hit')) return;
      const type = h.type;
      h.el.classList.add('hit');
      if (type === 'bomb') {
        score = Math.max(0, score - 15); combo = 0; bombsHit++;
        popup(h, '−15', 'bad'); api.sfx('explode'); api.haptic(70);
        board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake');
      } else {
        combo++; hits++;
        const gain = (type === 'gold' ? 50 : 10) * (1 + Math.floor(combo / 5));
        score += gain; popup(h, `+${gain}`, type === 'gold' ? 'gold' : 'good');
        api.sfx(type === 'gold' ? 'coin' : 'hit'); api.haptic(12);
      }
      h.type = 'hit'; // blocks double counting until the hide animation ends
      api.cancel(h.timer);
      h.timer = api.after(160, () => { h.type = 'x'; hide(h, false); });
      hud();
    }
    api.loop(dt => {
      if (over) return;
      left -= dt;
      if (Math.ceil(left) !== Math.ceil(left + dt)) { hud(); if (left <= 5 && left > 0) api.sfx('tick'); }
      if (left <= 0) {
        left = 0; over = true; holes.forEach(h => { h.type = null; h.el.className = 'wm-hole'; });
        hud(); api.sfx('over');
        api.end({ score, stats: [['wm.hits', hits], ['wm.missed', bombsHit]] });
      }
    });
    api.onKey(e => { const m = { 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 }; if (e.key in m) whack(m[e.key]); });
    hud();
    api.after(500, show);
    return {};
  },
});
