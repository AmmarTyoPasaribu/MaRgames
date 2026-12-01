/* Star Solitaire — Klondike patience: drag & drop or tap to auto-move, draw 1 / draw 3, undo, auto-complete. */
import { boot } from '../core/shell.js';
import { shuffle } from '../core/util.js';

const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const red = s => s === 1 || s === 2;

export function deal() {
  const deck = shuffle(Array.from({ length: 52 }, (_, i) => ({ id: i, s: Math.floor(i / 13), r: (i % 13) + 1, up: false })));
  const tab = Array.from({ length: 7 }, () => []);
  for (let c = 0; c < 7; c++) for (let k = 0; k <= c; k++) { const card = deck.pop(); card.up = k === c; tab[c].push(card); }
  return { stock: deck, waste: [], found: [[], [], [], []], tab };
}
export const canTab = (card, pile) => pile.length ? (pile[pile.length - 1].up && red(pile[pile.length - 1].s) !== red(card.s) && pile[pile.length - 1].r === card.r + 1) : card.r === 13;
export const canFound = (card, pile) => pile.length ? pile[pile.length - 1].s === card.s && pile[pile.length - 1].r === card.r - 1 : card.r === 1;

boot({
  id: 'solitaire',
  strings: {
    en: {
      'so.d1': 'Draw 1', 'so.d1Sub': 'Turn one card at a time', 'so.d3': 'Draw 3', 'so.d3Sub': 'Classic difficulty',
      'so.auto': 'Auto-finish', 'so.moves': 'Moves', 'so.won': 'All cards home!',
      'so.h1': 'Build the four foundations up by suit from Ace to King.', 'so.h2': 'In the tableau, stack cards down in alternating colours. Only Kings go into empty columns.',
      'so.h3': 'Drag cards, or tap a card to send it to the best spot. Tap the deck to draw. Undo: U or Ctrl+Z.',
    },
    id: {
      'so.d1': 'Ambil 1', 'so.d1Sub': 'Buka satu kartu tiap kali', 'so.d3': 'Ambil 3', 'so.d3Sub': 'Tingkat klasik',
      'so.auto': 'Selesaikan otomatis', 'so.moves': 'Langkah', 'so.won': 'Semua kartu tersusun!',
      'so.h1': 'Susun empat fondasi per jenis dari As sampai King.', 'so.h2': 'Di meja, susun kartu menurun dengan warna berselang. Hanya King yang boleh ke kolom kosong.',
      'so.h3': 'Seret kartu, atau tap kartu untuk mengirimnya ke tempat terbaik. Tap tumpukan untuk mengambil. Urungkan: U atau Ctrl+Z.',
    },
  },
  modes: [{ id: 'draw1', label: 'so.d1', sub: 'so.d1Sub' }, { id: 'draw3', label: 'so.d3', sub: 'so.d3Sub' }],
  hud: [{ id: 'time', label: 'hud.time' }, { id: 'moves', label: 'so.moves' }],
  howTo: ['so.h1', 'so.h2', 'so.h3'],
  create(api) {
    const DRAW = api.mode === 'draw3' ? 3 : 1;
    let st = deal(), moves = 0, history = [], done = false, autoRunning = false;
    const board = api.el('div', 'so-board');
    api.stage.appendChild(board);
    const slots = {};
    const mkSlot = (key, cls) => { const s = api.el('div', 'so-slot ' + cls); board.appendChild(s); slots[key] = s; return s; };
    mkSlot('stock', 'stock'); mkSlot('waste', 'waste');
    for (let i = 0; i < 4; i++) mkSlot('f' + i, 'found').dataset.suit = SUITS[i];
    for (let i = 0; i < 7; i++) mkSlot('t' + i, 'tab');
    const els = new Map();
    const all = () => [...st.stock, ...st.waste, ...st.found.flat(), ...st.tab.flat()];
    for (const c of all()) {
      const e = api.el('div', `so-card ${red(c.s) ? 'red' : 'black'}`, `<span class="so-c1">${RANKS[c.r]}<i>${SUITS[c.s]}</i></span><span class="so-big">${SUITS[c.s]}</span><span class="so-c2">${RANKS[c.r]}<i>${SUITS[c.s]}</i></span>`);
      e.dataset.id = c.id; board.appendChild(e); els.set(c.id, e);
    }
    const autoBtn = api.button('sparkle', 'so.auto', () => autoFinish(), 'ctrl-btn--wide');
    autoBtn.innerHTML += `<span class="ctrl-text">${api.t('so.auto')}</span>`;
    autoBtn.hidden = true;
    const undoBtn = api.button('undo', 'btn.undo', undo, 'ctrl-btn--wide');
    undoBtn.innerHTML += `<span class="ctrl-text">${api.t('btn.undo')}</span>`;
    api.controls.append(undoBtn, autoBtn);

    let L = { cw: 60, ch: 84, gap: 8, top: 0, tabY: 100 };
    function layout() {
      const r = api.stage.getBoundingClientRect();
      const gap = Math.max(4, Math.min(12, r.width * 0.015));
      const cw = Math.min(96, (r.width - gap * 8) / 7);
      L = { cw, ch: cw * 1.4, gap, tabY: cw * 1.4 + gap * 2.2, h: r.height };
      board.style.width = (cw * 7 + gap * 8) + 'px';
      board.style.setProperty('--cw', cw + 'px');
      draw();
    }
    const ro = new ResizeObserver(layout); ro.observe(api.stage);
    const colX = i => L.gap + i * (L.cw + L.gap);
    function place(e, x, y, z) { e.style.transform = `translate(${x}px,${y}px)`; e.style.zIndex = z; }
    function draw() {
      const { cw, ch } = L;
      for (const [k, s] of Object.entries(slots)) {
        let x, y = L.gap;
        if (k === 'stock') x = colX(0); else if (k === 'waste') x = colX(1);
        else if (k[0] === 'f') x = colX(3 + +k[1]);
        else { x = colX(+k[1]); y = L.tabY; }
        s.style.cssText = `width:${cw}px;height:${ch}px;transform:translate(${x}px,${y}px)`;
      }
      st.stock.forEach((c, i) => { const e = els.get(c.id); e.classList.remove('up'); place(e, colX(0), L.gap, 10 + i); });
      const wv = st.waste.length;
      st.waste.forEach((c, i) => {
        const e = els.get(c.id); e.classList.add('up');
        const fan = DRAW === 3 ? Math.max(0, i - (wv - 3)) * cw * 0.22 : 0;
        place(e, colX(1) + fan, L.gap, 100 + i);
      });
      st.found.forEach((p, f) => p.forEach((c, i) => { const e = els.get(c.id); e.classList.add('up'); place(e, colX(3 + f), L.gap, 200 + i); }));
      const maxH = Math.max(L.h - L.tabY - 6, ch * 2);
      st.tab.forEach((p, ti) => {
        const downs = p.filter(c => !c.up).length, ups = p.length - downs;
        let dOff = ch * 0.16, uOff = ch * 0.27;
        const need = downs * dOff + Math.max(0, ups - 1) * uOff + ch;
        if (need > maxH) { const k = (maxH - ch) / (need - ch); dOff *= k; uOff *= k; }
        let y = L.tabY;
        p.forEach((c, i) => {
          const e = els.get(c.id); e.classList.toggle('up', c.up);
          place(e, colX(ti), y, 300 + i);
          y += c.up ? uOff : dOff;
        });
      });
      api.hud('moves', moves);
      const canAuto = !st.stock.length && !st.waste.length && st.tab.every(p => p.every(c => c.up));
      autoBtn.hidden = !canAuto || done;
    }

    const snap = () => JSON.stringify(st);
    function commit(prev) { history.push(prev); if (history.length > 300) history.shift(); moves++; }
    function undo() {
      if (!history.length || done || autoRunning) return;
      st = JSON.parse(history.pop()); moves++; api.sfx('rotate'); draw();
    }
    function locate(id) {
      if (st.waste.length && st.waste[st.waste.length - 1].id === id) return { pile: st.waste, idx: st.waste.length - 1, from: 'waste' };
      for (let f = 0; f < 4; f++) { const p = st.found[f]; if (p.length && p[p.length - 1].id === id) return { pile: p, idx: p.length - 1, from: 'f' + f }; }
      for (let t = 0; t < 7; t++) { const p = st.tab[t]; const i = p.findIndex(c => c.id === id); if (i >= 0 && p[i].up) return { pile: p, idx: i, from: 't' + t }; }
      return null;
    }
    function flipTop(p) { if (p.length && !p[p.length - 1].up) { p[p.length - 1].up = true; api.sfx('flip'); } }
    function moveTo(loc, target) {
      const cards = loc.pile.slice(loc.idx);
      let dest;
      if (target[0] === 'f') { if (cards.length !== 1 || !canFound(cards[0], st.found[+target[1]])) return false; dest = st.found[+target[1]]; }
      else if (target[0] === 't') { if (target === loc.from || !canTab(cards[0], st.tab[+target[1]])) return false; dest = st.tab[+target[1]]; }
      else return false;
      const prev = snap();
      loc.pile.splice(loc.idx);
      dest.push(...cards);
      if (loc.from[0] === 't') flipTop(loc.pile);
      commit(prev);
      api.sfx(target[0] === 'f' ? 'coin' : 'place');
      draw(); check();
      return true;
    }
    function bestTarget(loc) {
      const card = loc.pile[loc.idx];
      if (loc.idx === loc.pile.length - 1) for (let f = 0; f < 4; f++) if (loc.from !== 'f' + f && canFound(card, st.found[f])) return 'f' + f;
      const order = [...Array(7).keys()].sort((a, b) => (st.tab[b].length > 0) - (st.tab[a].length > 0));
      for (const t of order) if ('t' + t !== loc.from && canTab(card, st.tab[t])) {
        if (card.r === 13 && loc.idx === 0 && loc.from[0] === 't') continue; // pointless king shuffle
        return 't' + t;
      }
      return null;
    }
    function drawStock() {
      if (done) return;
      const prev = snap();
      if (!st.stock.length) {
        if (!st.waste.length) return;
        st.stock = st.waste.reverse().map(c => ({ ...c, up: false })); st.waste = [];
        api.sfx('whoosh');
      } else {
        for (let k = 0; k < DRAW && st.stock.length; k++) { const c = st.stock.pop(); c.up = true; st.waste.push(c); }
        api.sfx('flip');
      }
      commit(prev); draw();
    }
    function check() {
      if (st.found.every(p => p.length === 13) && !done) {
        done = true; draw(); api.sfx('win');
        api.end({ score: Math.max(1, Math.round(api.elapsed())), won: true, message: 'so.won', stats: [['so.moves', moves]], delay: 900 });
      }
    }
    function autoFinish() {
      if (autoRunning) return;
      autoRunning = true;
      const step = () => {
        if (done) return;
        for (let t = 0; t < 7; t++) {
          const p = st.tab[t]; if (!p.length) continue;
          const c = p[p.length - 1];
          for (let f = 0; f < 4; f++) if (canFound(c, st.found[f])) { moveTo({ pile: p, idx: p.length - 1, from: 't' + t }, 'f' + f); api.after(90, step); return; }
        }
        autoRunning = false;
      };
      step();
    }

    // pointer: drag or tap
    let drag = null;
    board.addEventListener('pointerdown', e => {
      if (done || autoRunning || !api.isPlaying()) return;
      const ce = e.target.closest('.so-card'), se = e.target.closest('.so-slot.stock');
      if (ce && st.stock.some(c => c.id === +ce.dataset.id) || se) { drawStock(); return; }
      if (!ce) return;
      const loc = locate(+ce.dataset.id);
      if (!loc) return;
      const cards = loc.pile.slice(loc.idx).map(c => els.get(c.id));
      drag = { loc, cards, sx: e.clientX, sy: e.clientY, moved: false, base: cards.map(el => el.style.transform) };
      board.setPointerCapture(e.pointerId);
    });
    board.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      drag.cards.forEach((el, i) => { el.classList.add('drag'); el.style.zIndex = 1000 + i; el.style.transform = `${drag.base[i]} translate(${dx}px,${dy}px)`; });
    });
    board.addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag; drag = null;
      d.cards.forEach(el => el.classList.remove('drag'));
      if (!d.moved) {
        const tgt = bestTarget(d.loc);
        if (tgt) moveTo(d.loc, tgt); else { d.cards[0].classList.remove('nope'); void d.cards[0].offsetWidth; d.cards[0].classList.add('nope'); api.sfx('wrong'); }
        return;
      }
      const br = board.getBoundingClientRect();
      const x = e.clientX - br.left, y = e.clientY - br.top;
      let target = null;
      if (y < L.tabY - L.gap) { for (let f = 0; f < 4; f++) if (x >= colX(3 + f) - L.gap / 2 && x <= colX(3 + f) + L.cw + L.gap / 2) target = 'f' + f; }
      else for (let t = 0; t < 7; t++) if (x >= colX(t) - L.gap / 2 && x <= colX(t) + L.cw + L.gap / 2) target = 't' + t;
      if (!target || !moveTo(d.loc, target)) { draw(); }
    });
    board.addEventListener('pointercancel', () => { drag = null; draw(); });
    api.onKey(e => {
      if (e.key === 'u' || e.key === 'U' || ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z'))) { e.preventDefault(); undo(); }
      if (e.key === 'd' || e.key === 'D' || e.key === ' ') { e.preventDefault(); drawStock(); }
    });
    api.every(500, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00');
    layout();
    return { destroy: () => ro.disconnect() };
  },
});
