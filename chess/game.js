/* Cosmic Chess — full chess vs a 3-level AI (in a Web Worker) or a friend. */
import { boot } from '../core/shell.js';
import { parseFEN, toFEN, legalMoves, make, unmake, inCheck, insufficient, san, posKey, colorOf, kingSq, search, START } from './engine.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const LEVEL = { easy: { depth: 1, random: 120, nodeLimit: 4000 }, medium: { depth: 2, random: 30, nodeLimit: 30000 }, hard: { depth: 3, random: 4, nodeLimit: 160000 } };

boot({
  id: 'chess',
  strings: {
    en: {
      'ch.easySub': 'Learning opponent', 'ch.mediumSub': 'Club player', 'ch.hardSub': 'Thinks 3 moves deep', 'ch.pvpSub': 'Pass the device',
      'ch.side': 'Play as', 'ch.white': 'White', 'ch.black': 'Black', 'ch.random': 'Random',
      'ch.check': 'Check!', 'ch.whiteMove': 'White to move', 'ch.blackMove': 'Black to move',
      'ch.mateW': 'Checkmate — White wins', 'ch.mateB': 'Checkmate — Black wins', 'ch.stalemate': 'Stalemate', 'ch.fifty': 'Draw by the 50-move rule',
      'ch.rep': 'Draw by threefold repetition', 'ch.material': 'Draw — insufficient material', 'ch.resign': 'Resign', 'ch.resigned': 'You resigned',
      'ch.promote': 'Promote to', 'ch.moves': 'Moves',
      'ch.h1': 'Tap a piece to see its legal moves, then tap a highlighted square.', 'ch.h2': 'All rules are supported: castling, en passant, promotion and every draw rule.',
      'ch.h3': 'Undo takes back your last move (and the AI reply).',
    },
    id: {
      'ch.easySub': 'Lawan yang masih belajar', 'ch.mediumSub': 'Pemain klub', 'ch.hardSub': 'Berpikir 3 langkah ke depan', 'ch.pvpSub': 'Bergantian di satu perangkat',
      'ch.side': 'Main sebagai', 'ch.white': 'Putih', 'ch.black': 'Hitam', 'ch.random': 'Acak',
      'ch.check': 'Skak!', 'ch.whiteMove': 'Giliran Putih', 'ch.blackMove': 'Giliran Hitam',
      'ch.mateW': 'Skak mat — Putih menang', 'ch.mateB': 'Skak mat — Hitam menang', 'ch.stalemate': 'Remis — stalemate', 'ch.fifty': 'Remis karena aturan 50 langkah',
      'ch.rep': 'Remis karena posisi berulang 3 kali', 'ch.material': 'Remis — materi tidak cukup', 'ch.resign': 'Menyerah', 'ch.resigned': 'Kamu menyerah',
      'ch.promote': 'Promosi menjadi', 'ch.moves': 'Langkah',
      'ch.h1': 'Tap bidak untuk melihat langkah sahnya, lalu tap kotak yang disorot.', 'ch.h2': 'Semua aturan didukung: rokade, en passant, promosi, dan semua aturan remis.',
      'ch.h3': 'Urungkan membatalkan langkah terakhirmu (dan balasan AI).',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'ch.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'ch.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'ch.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'ch.pvpSub' },
  ],
  options: [{ id: 'side', type: 'select', label: 'ch.side', def: 'w', choices: [{ id: 'w', label: 'ch.white' }, { id: 'b', label: 'ch.black' }, { id: 'r', label: 'ch.random' }] }],
  hud: [{ id: 'turn', label: 'hud.turn' }, { id: 'n', label: 'ch.moves' }],
  howTo: ['ch.h1', 'ch.h2', 'ch.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    const me = pvp ? 'w' : api.options.side === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : api.options.side;
    const flip = !pvp && me === 'b';
    const s = parseFEN(START);
    const reps = new Map([[posKey(s), 1]]);
    const sans = [];
    let sel = -1, targets = [], last = null, over = false, thinking = false, worker = null, promoPick = null;
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { worker = null; }

    const wrap = api.el('div', 'ch-wrap');
    const board = api.el('div', 'ch-board');
    const squares = [];
    for (let i = 0; i < 64; i++) {
      const sq = flip ? 63 - i : i;
      const b = api.el('button', 'ch-sq ' + (((sq >> 3) + (sq & 7)) % 2 ? 'dark' : 'light'));
      b.type = 'button'; b.dataset.sq = sq;
      if ((flip ? 63 - i : i) % 8 === (flip ? 7 : 0)) b.dataset.rank = 8 - (sq >> 3);
      if (i >= 56) b.dataset.file = 'abcdefgh'[sq & 7];
      b.addEventListener('click', () => tap(sq));
      board.appendChild(b); squares[sq] = b;
    }
    const promo = api.el('div', 'ch-promo');
    board.appendChild(promo);
    wrap.appendChild(board);
    api.stage.appendChild(wrap);
    const movesEl = api.el('div', 'ch-moves');
    const undoB = api.button('undo', 'btn.undo', undo, 'ctrl-btn--wide'); undoB.innerHTML += `<span class="ctrl-text">${api.t('btn.undo')}</span>`;
    const resignB = api.button('flag', 'ch.resign', resign, 'ctrl-btn--wide'); resignB.innerHTML += `<span class="ctrl-text">${api.t('ch.resign')}</span>`;
    api.controls.classList.add('ch-controls');
    api.controls.append(movesEl, undoB);
    if (!pvp) api.controls.append(resignB);

    function draw() {
      const chk = inCheck(s) ? kingSq(s, s.turn) : -1;
      for (let sq = 0; sq < 64; sq++) {
        const el = squares[sq], p = s.b[sq];
        el.classList.toggle('sel', sq === sel);
        el.classList.toggle('last', !!last && (sq === last.from || sq === last.to));
        el.classList.toggle('chk', sq === chk);
        const t = targets.find(m => m.to === sq);
        el.classList.toggle('tgt', !!t && !p && !t.ep);
        el.classList.toggle('cap', !!t && (!!p || !!t.ep));
        el.innerHTML = p ? `<span class="ch-pc ${colorOf(p)}">${GLYPH[p.toLowerCase()]}︎</span>` : '';
        el.setAttribute('aria-label', `${'abcdefgh'[sq & 7]}${8 - (sq >> 3)} ${p || ''}`);
      }
      api.hud('turn', api.t(s.turn === 'w' ? 'ch.white' : 'ch.black'));
      api.hud('n', Math.ceil(sans.length / 2));
      movesEl.innerHTML = sans.map((m, i) => (i % 2 ? '' : `<b>${i / 2 + 1}.</b>`) + `<span>${m}</span>`).join(' ');
      movesEl.scrollLeft = movesEl.scrollWidth;
      if (!over) {
        let st = inCheck(s) ? api.t('ch.check') + ' ' : '';
        st += thinking ? api.t('turn.ai') : pvp ? api.t(s.turn === 'w' ? 'ch.whiteMove' : 'ch.blackMove') : s.turn === me ? api.t('turn.you') : '';
        api.status(st);
      }
      undoB.disabled = thinking || over || !sans.length;
    }

    function play(m) {
      const legal = legalMoves(s);
      sans.push(san(s, m, legal));
      make(s, m);
      last = m; sel = -1; targets = [];
      const key = posKey(s);
      reps.set(key, (reps.get(key) || 0) + 1);
      api.sfx(m.cap ? 'hit' : m.castle ? 'flip' : 'place');
      if (inCheck(s)) api.sfx('wrong');
      draw();
      if (checkEnd(key)) return;
      if (!pvp && s.turn !== me) aiMove();
    }
    function checkEnd(key) {
      const moves = legalMoves(s);
      let why = null, winner = null;
      if (!moves.length) { if (inCheck(s)) { winner = s.turn === 'w' ? 'b' : 'w'; why = winner === 'w' ? 'ch.mateW' : 'ch.mateB'; } else why = 'ch.stalemate'; }
      else if (s.half >= 100) why = 'ch.fifty';
      else if (reps.get(key) >= 3) why = 'ch.rep';
      else if (insufficient(s)) why = 'ch.material';
      if (!why) return false;
      over = true; api.status(api.t(why)); draw();
      const won = winner ? (pvp ? undefined : winner === me) : undefined;
      api.sfx(winner ? (pvp || won ? 'win' : 'lose') : 'draw');
      api.end({ won, draw: !winner, title: pvp && winner ? api.t(why) : null, message: api.t(why), stats: [['ch.moves', Math.ceil(sans.length / 2)]], delay: 1200 });
      return true;
    }
    function aiMove() {
      thinking = true; draw();
      const lv = LEVEL[api.mode];
      const apply = r => {
        thinking = false;
        if (over || !r) { draw(); return; }
        const m = legalMoves(s).find(x => x.from === r.from && x.to === r.to && (x.promo || null) === (r.promo || null));
        if (m) play(m); else draw();
      };
      const started = performance.now();
      const delay = r => setTimeout(() => apply(r), Math.max(0, 420 - (performance.now() - started)));
      if (worker) { worker.onmessage = e => delay(e.data); worker.postMessage({ fen: toFEN(s), ...lv }); }
      else setTimeout(() => { const m = search(parseFEN(toFEN(s)), lv.depth, lv); delay(m && { from: m.from, to: m.to, promo: m.promo }); }, 30);
    }
    function tap(sq) {
      if (over || thinking || promoPick || !api.isPlaying()) return;
      if (!pvp && s.turn !== me) return;
      const p = s.b[sq];
      const hits = targets.filter(m => m.to === sq);
      if (hits.length) {
        if (hits.length > 1) return pickPromo(hits);
        return play(hits[0]);
      }
      if (p && colorOf(p) === s.turn) { sel = sq; targets = legalMoves(s).filter(m => m.from === sq); api.sfx('tap'); }
      else { sel = -1; targets = []; }
      draw();
    }
    function pickPromo(moves) {
      promoPick = moves;
      promo.innerHTML = `<p>${api.t('ch.promote')}</p>` + moves.map((m, i) => `<button data-i="${i}" class="ch-pc ${s.turn}">${GLYPH[m.promo.toLowerCase()]}︎</button>`).join('');
      promo.classList.add('on');
      promo.querySelectorAll('button').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const m = promoPick[+b.dataset.i]; promoPick = null; promo.classList.remove('on'); play(m); }));
    }
    function undo() {
      if (thinking || over || !sans.length) return;
      const plies = pvp ? 1 : (s.turn === me ? 2 : 1);
      for (let i = 0; i < plies && sans.length; i++) {
        const key = posKey(s); reps.set(key, reps.get(key) - 1);
        unmake(s); sans.pop();
      }
      last = s.hist.length ? s.hist[s.hist.length - 1].m : null;
      sel = -1; targets = []; api.sfx('rotate'); draw();
    }
    function resign() {
      if (over || pvp) return;
      over = true; api.sfx('lose');
      api.end({ won: false, message: api.t('ch.resigned'), stats: [['ch.moves', Math.ceil(sans.length / 2)]], delay: 300 });
    }
    draw();
    if (!pvp && me === 'b') aiMove();
    return { destroy: () => worker && worker.terminate() };
  },
});
