/* Memory Match — space cards. Adds 3 board sizes, a timer, 2-player turns and keyboard play. */
import { boot } from '../core/shell.js';
import { shuffle } from '../core/util.js';

const FACES = ['🪐', '🌍', '🌙', '☄️', '🚀', '🛸', '👽', '🌟', '🌞', '🔭', '🛰️', '🌌', '💫', '🌕', '👾', '🌠', '🧑‍🚀', '🌋'];
const SIZE = { '3x4': [4, 3], '4x4': [4, 4], '6x6': [6, 6], pvp: [4, 4] };

boot({
  id: 'memorymatch',
  strings: {
    en: {
      'mm.small': '4 × 3', 'mm.smallSub': '6 pairs · warm-up', 'mm.mid': '4 × 4', 'mm.midSub': '8 pairs · classic', 'mm.big': '6 × 6', 'mm.bigSub': '18 pairs · memory marathon',
      'mm.pvpSub': 'Take turns — a match lets you go again', 'mm.p1': 'Player 1 wins!', 'mm.p2': 'Player 2 wins!', 'mm.turn': '{p}: your turn',
      'mm.h1': 'Flip two cards. If they match, they stay open.', 'mm.h2': 'Find every pair in as few moves as possible.',
      'mm.h3': 'Keyboard: arrow keys to move, Enter/Space to flip.',
    },
    id: {
      'mm.small': '4 × 3', 'mm.smallSub': '6 pasang · pemanasan', 'mm.mid': '4 × 4', 'mm.midSub': '8 pasang · klasik', 'mm.big': '6 × 6', 'mm.bigSub': '18 pasang · maraton memori',
      'mm.pvpSub': 'Bergantian — pasangan cocok boleh main lagi', 'mm.p1': 'Pemain 1 menang!', 'mm.p2': 'Pemain 2 menang!', 'mm.turn': '{p}: giliranmu',
      'mm.h1': 'Balik dua kartu. Jika cocok, kartu tetap terbuka.', 'mm.h2': 'Temukan semua pasangan dengan langkah sesedikit mungkin.',
      'mm.h3': 'Keyboard: tombol panah untuk pindah, Enter/Spasi untuk membalik.',
    },
  },
  modes: [
    { id: '4x4', label: 'mm.mid', sub: 'mm.midSub' }, { id: '3x4', label: 'mm.small', sub: 'mm.smallSub' },
    { id: '6x6', label: 'mm.big', sub: 'mm.bigSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'mm.pvpSub', kind: 'wins' },
  ],
  hud: [{ id: 'moves', label: 'hud.moves' }, { id: 'pairs', label: 'hud.pairs' }, { id: 'time', label: 'hud.time' }],
  howTo: ['mm.h1', 'mm.h2', 'mm.h3'],
  create(api) {
    const pvp = api.mode === 'pvp';
    const [C, R] = SIZE[api.mode];
    const pairs = (C * R) / 2;
    const deck = shuffle([...shuffle(FACES.slice()).slice(0, pairs).flatMap(f => [f, f])]);
    let open = [], matched = 0, moves = 0, lock = false, turn = 0, done = false;
    const pts = [0, 0];
    if (pvp) { api.hudLabel('moves', 'hud.p1'); api.hudLabel('time', 'hud.p2'); }
    const grid = api.el('div', 'mm-grid');
    grid.style.setProperty('--c', C); grid.style.setProperty('--r', R);
    const cards = deck.map((f, i) => {
      const b = api.el('button', 'mm-card', `<span class="mm-in"><span class="mm-back"></span><span class="mm-face">${f}</span></span>`);
      b.type = 'button'; b.setAttribute('aria-label', String(i + 1));
      b.addEventListener('click', () => flip(i));
      grid.appendChild(b); return b;
    });
    api.stage.appendChild(grid);
    function hud() {
      if (pvp) { api.hud('moves', pts[0]); api.hud('time', pts[1]); api.status(api.t('mm.turn', { p: api.t(turn ? 'turn.p2' : 'turn.p1') })); }
      else api.hud('moves', moves);
      api.hud('pairs', `${matched}/${pairs}`);
    }
    function flip(i) {
      if (lock || done || !api.isPlaying() || cards[i].classList.contains('open')) return;
      cards[i].classList.add('open'); open.push(i); api.sfx('flip');
      if (open.length < 2) return;
      moves++;
      const [a, b] = open;
      if (deck[a] === deck[b]) {
        matched++; open = [];
        if (pvp) pts[turn]++;
        setTimeout(() => { cards[a].classList.add('match'); cards[b].classList.add('match'); }, 250);
        api.sfx('match'); api.haptic(15);
        hud();
        if (matched === pairs) finish();
      } else {
        lock = true; api.sfx('wrong');
        api.after(750, () => { cards[a].classList.remove('open'); cards[b].classList.remove('open'); open = []; lock = false; if (pvp) { turn ^= 1; hud(); } });
        hud();
      }
    }
    function finish() {
      done = true; api.sfx('win');
      if (pvp) {
        const w = pts[0] === pts[1] ? -1 : pts[0] > pts[1] ? 0 : 1;
        api.end({ draw: w < 0, title: w < 0 ? null : api.t(w ? 'mm.p2' : 'mm.p1'), stats: [['hud.p1', pts[0]], ['hud.p2', pts[1]]], delay: 900 });
      } else {
        api.end({ score: moves, won: true, stats: [['hud.time', api.fmtTime(api.elapsed())]], delay: 900 });
      }
    }
    let focus = 0;
    api.onKey(e => {
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -C, ArrowDown: C }[e.key];
      if (mv) { e.preventDefault(); focus = Math.max(0, Math.min(deck.length - 1, focus + mv)); cards[focus].focus(); }
    });
    if (!pvp) api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', pvp ? 0 : '00:00');
    hud();
    return {};
  },
});
