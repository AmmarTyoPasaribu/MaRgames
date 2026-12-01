/* Congklak — traditional Indonesian mancala.
 * Pits: 0..6 player (left→right), 7 player store, 8..14 opponent (right→left, top row), 15 opponent store.
 * Rules: sow one seed per pit counter-clockwise, skipping the opponent's store. Last seed in a non-empty pit:
 * pick them all up and keep sowing. Last seed in your own store: play again. Last seed in an empty pit on your
 * side: capture it plus the opposite pit ("tembak"). Game ends when the player to move has no seeds. */
import { boot } from '../core/shell.js';

export const start = () => { const b = Array(16).fill(7); b[7] = 0; b[15] = 0; return b; };
const mine = (side, i) => (side === 0 ? i >= 0 && i <= 6 : i >= 8 && i <= 14);
export const store = side => (side === 0 ? 7 : 15);
export const opposite = i => 14 - i;
export const canMove = (b, side) => [...Array(7).keys()].map(k => (side === 0 ? k : 8 + k)).filter(i => b[i] > 0);

/** Play a move; returns { board, extra, steps } where steps is the list of pits seeds landed in (for animation). */
export function sow(b0, side, pit) {
  const b = b0.slice(), steps = [];
  let hand = b[pit], i = pit; b[pit] = 0;
  let guard = 0;
  for (;;) {
    while (hand > 0) {
      i = (i + 1) % 16;
      if (i === store(1 - side)) continue;
      b[i]++; hand--; steps.push({ i, pick: false });
    }
    if (i === store(side)) return { board: b, extra: true, steps };
    if (b[i] > 1 && ++guard < 200) { hand = b[i]; b[i] = 0; steps.push({ i, pick: true }); continue; }
    if (b[i] === 1 && mine(side, i) && b[opposite(i)] > 0) {
      b[store(side)] += b[i] + b[opposite(i)]; b[i] = 0; b[opposite(i)] = 0;
      steps.push({ i, capture: opposite(i) });
    }
    return { board: b, extra: false, steps };
  }
}
export function finishBoard(b) {
  const n = b.slice();
  for (let k = 0; k < 7; k++) { n[7] += n[k]; n[k] = 0; n[15] += n[8 + k]; n[8 + k] = 0; }
  return n;
}
function bestPit(b, side, depth) {
  const val = (bb) => bb[store(side)] - bb[store(1 - side)];
  function search(bb, s, d) {
    const moves = canMove(bb, s);
    if (!moves.length || d === 0) { const f = moves.length ? bb : finishBoard(bb); return s === side ? val(f) : val(f); }
    let best = s === side ? -Infinity : Infinity;
    for (const m of moves) {
      const r = sow(bb, s, m);
      const v = search(r.board, r.extra ? s : 1 - s, d - 1);
      best = s === side ? Math.max(best, v) : Math.min(best, v);
    }
    return best;
  }
  let pick = -1, bv = -Infinity;
  for (const m of canMove(b, side)) { const r = sow(b, side, m); const v = search(r.board, r.extra ? side : 1 - side, depth - 1) + Math.random() * 0.1; if (v > bv) { bv = v; pick = m; } }
  return pick;
}
export { bestPit };

boot({
  id: 'congklak',
  strings: {
    en: {
      'cg.easySub': 'Plays for the quick gain', 'cg.hardSub': 'Thinks a few turns ahead', 'cg.pvpSub': 'Pass the device',
      'cg.again': 'Landed in the store — play again!', 'cg.capture': 'Tembak! Captured {n} seeds', 'cg.store': 'Store',
      'cg.p1': 'Bottom player wins {a}–{b}!', 'cg.p2': 'Top player wins {a}–{b}!', 'cg.tie': 'Tie {a}–{b}',
      'cg.h1': 'Pick one of your pits (bottom row). Its seeds are sown one per pit, counter-clockwise, into your store but not your opponent’s.',
      'cg.h2': 'If the last seed lands in a pit with seeds, pick them all up and keep going. In your own store: play again.',
      'cg.h3': 'If it lands in an empty pit on your side, capture it and the seeds opposite (tembak). Most seeds in the store wins.',
    },
    id: {
      'cg.easySub': 'Mengejar untung cepat', 'cg.hardSub': 'Berpikir beberapa giliran ke depan', 'cg.pvpSub': 'Bergantian di satu perangkat',
      'cg.again': 'Berhenti di lumbung — jalan lagi!', 'cg.capture': 'Tembak! Mendapat {n} biji', 'cg.store': 'Lumbung',
      'cg.p1': 'Pemain bawah menang {a}–{b}!', 'cg.p2': 'Pemain atas menang {a}–{b}!', 'cg.tie': 'Seri {a}–{b}',
      'cg.h1': 'Pilih salah satu lubangmu (baris bawah). Bijinya disebar satu per lubang berlawanan arah jarum jam, masuk ke lumbungmu tapi tidak ke lumbung lawan.',
      'cg.h2': 'Jika biji terakhir jatuh di lubang berisi, ambil semuanya dan lanjutkan. Di lumbung sendiri: jalan lagi.',
      'cg.h3': 'Jika jatuh di lubang kosong milikmu, tembak: ambil biji itu dan biji di seberangnya. Biji terbanyak di lumbung menang.',
    },
  },
  modes: [{ id: 'easy', label: 'mode.easy', sub: 'cg.easySub' }, { id: 'hard', label: 'mode.hard', sub: 'cg.hardSub' }, { id: 'pvp', label: 'mode.pvp', sub: 'cg.pvpSub' }],
  hud: [{ id: 'me', label: 'hud.you' }, { id: 'op', label: 'hud.ai' }],
  howTo: ['cg.h1', 'cg.h2', 'cg.h3'],
  pausable: false,
  create(api) {
    const pvp = api.mode === 'pvp';
    if (pvp) { api.hudLabel('me', 'hud.p1'); api.hudLabel('op', 'hud.p2'); }
    let b = start(), side = 0, busy = false, over = false;
    const board = api.el('div', 'cg-board');
    const pits = [];
    const mk = (i, cls) => { const e = api.el('button', 'cg-pit ' + cls, '<span class="cg-seeds"></span><b></b>'); e.type = 'button'; e.addEventListener('click', () => human(i)); pits[i] = e; return e; };
    const top = api.el('div', 'cg-row top'), bot = api.el('div', 'cg-row bottom');
    for (let k = 14; k >= 8; k--) top.appendChild(mk(k, 'op'));
    for (let k = 0; k <= 6; k++) bot.appendChild(mk(k, 'me'));
    board.append(mk(15, 'store op-store'), top, bot, mk(7, 'store me-store'));
    api.stage.appendChild(board);
    function seeds(n) {
      const show = Math.min(n, 18);
      let s = '';
      for (let k = 0; k < show; k++) { const a = k * 2.399, r = 8 + Math.sqrt(k) * 9; s += `<i style="left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r * 0.8}%"></i>`; }
      return s;
    }
    function draw(hl = -1) {
      for (let i = 0; i < 16; i++) {
        const e = pits[i];
        e.querySelector('b').textContent = b[i];
        e.querySelector('.cg-seeds').innerHTML = seeds(b[i]);
        e.classList.toggle('hl', i === hl);
        const playable = !over && !busy && b[i] > 0 && ((side === 0 && i <= 6) || (side === 1 && pvp && i >= 8 && i <= 14));
        e.classList.toggle('can', playable);
        e.disabled = !playable;
      }
      api.hud('me', b[7]); api.hud('op', b[15]);
      board.dataset.side = side;
      if (!over && !busy) api.status(pvp ? api.t(side === 0 ? 'turn.p1' : 'turn.p2') : api.t(side === 0 ? 'turn.you' : 'turn.ai'));
    }
    function play(pit) {
      busy = true; draw();
      const r = sow(b, side, pit);
      let cur = b.slice(); cur[pit] = 0; b = cur; draw(pit);
      let k = 0;
      const step = () => {
        if (k >= r.steps.length) {
          b = r.board; busy = false;
          if (r.extra) { api.toast(api.t('cg.again'), { duration: 1000 }); api.sfx('coin'); }
          else side = 1 - side;
          return next();
        }
        const s = r.steps[k++];
        if (s.capture != null) {
          const n = b[s.i] + b[s.capture];
          b[store(side)] += n; b[s.i] = 0; b[s.capture] = 0;
          api.toast(api.t('cg.capture', { n }), { duration: 1300 }); api.sfx('match');
        } else if (s.pick) { b[s.i] = 0; api.sfx('whoosh'); }
        else { b[s.i]++; api.tone(420 + (s.i % 8) * 40, 0.05, 'triangle', 0.06); }
        draw(s.i);
        api.after(s.pick ? 260 : 95, step);
      };
      api.after(140, step);
    }
    function next() {
      if (!canMove(b, side).length) return finish();
      draw();
      if (!pvp && side === 1) api.after(600, () => { if (!over) play(bestPit(b, 1, api.mode === 'hard' ? 4 : 1)); });
    }
    function human(i) {
      if (busy || over || !api.isPlaying() || !b[i]) return;
      if (side === 0 && i <= 6) play(i);
      else if (pvp && side === 1 && i >= 8 && i <= 14) play(i);
    }
    function finish() {
      b = finishBoard(b); over = true; draw();
      const a = b[7], c = b[15];
      const msg = a === c ? api.t('cg.tie', { a, b: c }) : api.t(a > c ? 'cg.p1' : 'cg.p2', { a: Math.max(a, c), b: Math.min(a, c) });
      api.status(msg); api.sfx(a === c ? 'draw' : (pvp || a > c) ? 'win' : 'lose');
      api.end({ won: pvp || a === c ? undefined : a > c, draw: a === c, title: pvp ? msg : null, message: msg, delay: 900 });
    }
    draw();
    return {};
  },
});
