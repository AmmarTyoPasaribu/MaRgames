/* Signal Echo — watch the growing sequence of signals and repeat it. */
import { boot } from '../core/shell.js';

const PADS = [{ c: '#22d3ee', f: 330 }, { c: '#f472b6', f: 392 }, { c: '#fbbf24', f: 262 }, { c: '#34d399', f: 523 }];

boot({
  id: 'signalecho',
  strings: {
    en: {
      'se.normalSub': '3 lives · a mistake replays the sequence', 'se.strict': 'Strict', 'se.strictSub': 'One mistake ends it · faster',
      'se.watch': 'Watch…', 'se.go': 'Your turn — repeat {n} signals', 'se.oops': 'Wrong signal! Watch again.', 'se.round': 'Round',
      'se.h1': 'Watch the pads light up, then tap them in the same order.', 'se.h2': 'Each round adds one more signal and plays a little faster.',
      'se.h3': 'Keyboard: 1 2 3 4 (or Q W A S).',
    },
    id: {
      'se.normalSub': '3 nyawa · salah akan mengulang urutan', 'se.strict': 'Ketat', 'se.strictSub': 'Sekali salah selesai · lebih cepat',
      'se.watch': 'Perhatikan…', 'se.go': 'Giliranmu — ulangi {n} sinyal', 'se.oops': 'Sinyal salah! Perhatikan lagi.', 'se.round': 'Ronde',
      'se.h1': 'Perhatikan panel yang menyala, lalu tap dengan urutan yang sama.', 'se.h2': 'Setiap ronde menambah satu sinyal dan sedikit lebih cepat.',
      'se.h3': 'Keyboard: 1 2 3 4 (atau Q W A S).',
    },
  },
  modes: [{ id: 'normal', label: 'mode.normal', sub: 'se.normalSub' }, { id: 'strict', label: 'se.strict', sub: 'se.strictSub' }],
  hud: [{ id: 'score', label: 'hud.score' }, { id: 'lives', label: 'hud.lives' }],
  howTo: ['se.h1', 'se.h2', 'se.h3'],
  create(api) {
    const strict = api.mode === 'strict';
    let seq = [], pos = 0, input = false, lives = strict ? 1 : 3, best = 0, over = false;
    const ring = api.el('div', 'se-ring board-fit');
    const pads = PADS.map((p, i) => {
      const b = api.el('button', `se-pad p${i}`); b.type = 'button'; b.style.setProperty('--pc', p.c);
      b.setAttribute('aria-label', String(i + 1));
      b.addEventListener('pointerdown', e => { e.preventDefault(); press(i); });
      ring.appendChild(b); return b;
    });
    const core = api.el('div', 'se-core', '<b>0</b>');
    ring.appendChild(core);
    api.stage.appendChild(ring);
    const hud = () => { api.hud('score', best); api.hud('lives', lives); core.firstChild.textContent = seq.length; };
    function flash(i, ms) {
      pads[i].classList.add('on');
      api.tone(PADS[i].f, ms / 1000 * 0.9, 'triangle', 0.14);
      api.after(ms, () => pads[i].classList.remove('on'));
    }
    function playback() {
      input = false; ring.classList.remove('live'); api.status(api.t('se.watch'));
      const step = Math.max(strict ? 260 : 320, (strict ? 560 : 680) - seq.length * 22);
      seq.forEach((p, k) => api.after(600 + k * step, () => flash(p, step * 0.7)));
      api.after(600 + seq.length * step, () => { input = true; pos = 0; ring.classList.add('live'); api.status(api.t('se.go', { n: seq.length })); });
    }
    function nextRound() { seq.push(Math.floor(Math.random() * 4)); hud(); playback(); }
    function press(i) {
      if (!input || over || !api.isPlaying()) return;
      flash(i, 220);
      if (i !== seq[pos]) {
        lives--; hud(); api.sfx('wrong'); api.haptic(60);
        ring.classList.remove('shake'); void ring.offsetWidth; ring.classList.add('shake');
        if (lives <= 0) { over = true; input = false; api.status(''); api.sfx('over'); api.end({ score: best, stats: [['se.round', seq.length]], delay: 700 }); return; }
        api.status(api.t('se.oops')); input = false; api.after(800, playback); return;
      }
      pos++;
      if (pos === seq.length) { best = seq.length; input = false; hud(); api.sfx('correct'); api.after(500, nextRound); }
    }
    api.onKey(e => { const k = { 1: 0, 2: 1, 3: 2, 4: 3, q: 0, w: 1, a: 2, s: 3 }[e.key.toLowerCase()]; if (k !== undefined) press(k); });
    hud();
    api.after(400, nextRound);
    return {};
  },
});
