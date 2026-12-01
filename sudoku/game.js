/* Sudoku — fixes: puzzles now always have exactly one solution (correct alternative answers can no longer be
 * marked wrong), the timer pauses with the game. Adds pencil notes, hints, undo, same-number highlight,
 * remaining-digit counts, optional 3-mistake limit and four difficulty levels graded by a solver. */
import { boot } from '../core/shell.js';
import { shuffle } from '../core/util.js';

/* ---------- solver / generator ---------- */
const BOX = i => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
const PEERS = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9), c = i % 9, s = new Set();
  for (let k = 0; k < 9; k++) { s.add(r * 9 + k); s.add(k * 9 + c); }
  const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) s.add((br + y) * 9 + bc + x);
  s.delete(i); return [...s];
});
const bits = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };

/** Count solutions (stops at `limit`). grid: Array(81) of 0..9. */
export function countSolutions(grid, limit = 2) {
  const g = grid.slice(), rows = Array(9).fill(0), cols = Array(9).fill(0), boxes = Array(9).fill(0);
  for (let i = 0; i < 81; i++) if (g[i]) { const b = 1 << g[i]; rows[(i / 9) | 0] |= b; cols[i % 9] |= b; boxes[BOX(i)] |= b; }
  let count = 0;
  (function rec() {
    if (count >= limit) return;
    let best = -1, bestMask = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = ~(rows[(i / 9) | 0] | cols[i % 9] | boxes[BOX(i)]) & 0x3fe, n = bits(m);
      if (n < bestN) { best = i; bestMask = m; bestN = n; if (n <= 1) break; }
    }
    if (best < 0) { count++; return; }
    if (!bestN) return;
    const r = (best / 9) | 0, c = best % 9, bx = BOX(best);
    for (let d = 1; d <= 9; d++) {
      if (!(bestMask & (1 << d))) continue;
      const b = 1 << d;
      g[best] = d; rows[r] |= b; cols[c] |= b; boxes[bx] |= b;
      rec();
      g[best] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[bx] &= ~b;
      if (count >= limit) return;
    }
  })();
  return count;
}

/** True if the puzzle can be finished with naked + hidden singles only. */
function singlesSolvable(grid) {
  const g = grid.slice();
  for (let changed = true; changed;) {
    changed = false;
    const cand = g.map((v, i) => v ? 0 : PEERS[i].reduce((m, p) => m & ~(1 << g[p]), 0x3fe));
    for (let i = 0; i < 81; i++) if (!g[i] && bits(cand[i]) === 1) { g[i] = Math.log2(cand[i]); changed = true; }
    if (changed) continue;
    const units = [];
    for (let k = 0; k < 9; k++) {
      units.push(Array.from({ length: 9 }, (_, j) => k * 9 + j), Array.from({ length: 9 }, (_, j) => j * 9 + k));
      const br = Math.floor(k / 3) * 3, bc = (k % 3) * 3;
      units.push(Array.from({ length: 9 }, (_, j) => (br + Math.floor(j / 3)) * 9 + bc + (j % 3)));
    }
    for (const u of units) for (let d = 1; d <= 9; d++) {
      if (u.some(i => g[i] === d)) continue;
      const spots = u.filter(i => !g[i] && (cand[i] & (1 << d)));
      if (spots.length === 1) { g[spots[0]] = d; changed = true; }
    }
  }
  return g.every(Boolean);
}

export function generate(level) {
  const g = Array(81).fill(0);
  (function fill(i) {
    if (i === 81) return true;
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
      if (PEERS[i].some(p => g[p] === d)) continue;
      g[i] = d; if (fill(i + 1)) return true;
    }
    g[i] = 0; return false;
  })(0);
  const solution = g.slice();
  const target = { easy: 40, medium: 32, hard: 27, expert: 23 }[level];
  const needSingles = level === 'easy' || level === 'medium';
  const puzzle = solution.slice();
  let clues = 81;
  for (const i of shuffle([...Array(81).keys()])) {
    if (clues <= target) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle, 2) !== 1 || (needSingles && !singlesSolvable(puzzle))) puzzle[i] = keep;
    else clues--;
  }
  return { puzzle, solution };
}

/* ---------- game ---------- */
boot({
  id: 'sudoku',
  strings: {
    en: {
      'su.easySub': '40 clues · singles only', 'su.mediumSub': '32 clues', 'su.hardSub': '27 clues · needs deeper logic', 'su.expertSub': '~23 clues · for experts',
      'su.limit': 'Lose after 3 mistakes', 'su.notes': 'Notes', 'su.erase': 'Erase', 'su.hints': 'Hints used', 'su.mistakes': 'Mistakes',
      'su.lost': 'Three mistakes — the puzzle wins this time.',
      'su.h1': 'Fill every row, column and 3×3 box with the digits 1–9.',
      'su.h2': 'Select a cell, then tap a number or type 1–9. Arrow keys move the selection.',
      'su.h3': 'Notes (N) lets you pencil in candidates. Undo: U or Ctrl+Z. Hint: H (+20 s).',
      'su.h4': 'Every puzzle has exactly one solution.',
    },
    id: {
      'su.easySub': '40 petunjuk · cukup logika dasar', 'su.mediumSub': '32 petunjuk', 'su.hardSub': '27 petunjuk · butuh logika lebih', 'su.expertSub': '~23 petunjuk · untuk ahli',
      'su.limit': 'Kalah setelah 3 kesalahan', 'su.notes': 'Catatan', 'su.erase': 'Hapus', 'su.hints': 'Petunjuk dipakai', 'su.mistakes': 'Kesalahan',
      'su.lost': 'Tiga kesalahan — kali ini puzzle yang menang.',
      'su.h1': 'Isi setiap baris, kolom, dan kotak 3×3 dengan angka 1–9.',
      'su.h2': 'Pilih sel, lalu tap angka atau ketik 1–9. Tombol panah memindahkan pilihan.',
      'su.h3': 'Catatan (N) untuk menulis kandidat. Urungkan: U atau Ctrl+Z. Petunjuk: H (+20 dtk).',
      'su.h4': 'Setiap puzzle punya tepat satu solusi.',
    },
  },
  modes: [
    { id: 'easy', label: 'mode.easy', sub: 'su.easySub' }, { id: 'medium', label: 'mode.medium', sub: 'su.mediumSub' },
    { id: 'hard', label: 'mode.hard', sub: 'su.hardSub' }, { id: 'expert', label: 'mode.expert', sub: 'su.expertSub' },
  ],
  options: [{ id: 'limit', type: 'toggle', label: 'su.limit', def: false }],
  hud: [{ id: 'time', label: 'hud.time' }, { id: 'err', label: 'hud.errors' }],
  howTo: ['su.h1', 'su.h2', 'su.h3', 'su.h4'],
  create(api) {
    const { puzzle, solution } = generate(api.mode);
    const val = puzzle.slice(), notes = Array.from({ length: 81 }, () => new Set());
    const given = puzzle.map(Boolean);
    let sel = val.findIndex(v => !v), notesMode = false, mistakes = 0, hints = 0, done = false;
    const history = [];
    const limit = !!api.options.limit;

    const board = api.el('div', 'su-board board-fit');
    const cells = [];
    for (let i = 0; i < 81; i++) {
      const b = api.el('button', 'su-cell');
      b.type = 'button';
      const r = Math.floor(i / 9), c = i % 9;
      if (c % 3 === 2 && c < 8) b.classList.add('br');
      if (r % 3 === 2 && r < 8) b.classList.add('bb');
      b.addEventListener('click', () => { sel = i; api.sfx('tap'); draw(); });
      board.appendChild(b); cells.push(b);
    }
    api.stage.appendChild(board);

    const pad = api.el('div', 'su-pad');
    const digitBtns = [];
    for (let d = 1; d <= 9; d++) {
      const b = api.el('button', 'su-num', `<b>${d}</b><small></small>`);
      b.type = 'button';
      b.addEventListener('click', () => input(d));
      pad.appendChild(b); digitBtns.push(b);
    }
    const tools = api.el('div', 'su-tools');
    const mk = (ic, key, fn) => { const b = api.el('button', 'su-tool', `${api.icon(ic)}<span>${api.t(key)}</span>`); b.type = 'button'; b.addEventListener('click', fn); tools.appendChild(b); return b; };
    mk('undo', 'btn.undo', undo);
    mk('x', 'su.erase', () => input(0));
    const notesBtn = mk('pencil', 'su.notes', () => { notesMode = !notesMode; api.sfx('click'); draw(); });
    mk('bulb', 'btn.hint', hint);
    api.controls.classList.add('su-controls');
    api.controls.append(tools, pad);

    function push() { history.push({ val: val.slice(), notes: notes.map(s => new Set(s)) }); if (history.length > 200) history.shift(); }
    function undo() {
      if (done || !history.length) return;
      const h = history.pop();
      h.val.forEach((v, i) => { val[i] = v; }); h.notes.forEach((s, i) => { notes[i] = s; });
      api.sfx('rotate'); draw();
    }

    function input(d) {
      if (done || sel < 0 || given[sel]) return;
      if (d === 0) {
        if (!val[sel] && !notes[sel].size) return;
        push(); val[sel] = 0; notes[sel].clear(); api.sfx('move'); draw(); return;
      }
      if (notesMode && !val[sel]) {
        push();
        notes[sel].has(d) ? notes[sel].delete(d) : notes[sel].add(d);
        api.sfx('tap'); draw(); return;
      }
      if (val[sel] === d) return;
      push();
      val[sel] = d; notes[sel].clear();
      if (d !== solution[sel]) {
        mistakes++; api.sfx('wrong'); api.haptic(40);
        cells[sel].classList.remove('shake'); void cells[sel].offsetWidth; cells[sel].classList.add('shake');
        if (limit && mistakes >= 3) { done = true; draw(); api.sfx('lose'); api.end({ won: false, message: 'su.lost', record: true, score: undefined }); return; }
      } else {
        for (const p of PEERS[sel]) notes[p].delete(d);
        api.sfx('place');
      }
      draw(); check();
    }

    function hint() {
      if (done) return;
      let i = sel >= 0 && val[sel] !== solution[sel] && !given[sel] ? sel : val.findIndex((v, k) => v !== solution[k]);
      if (i < 0) return;
      push(); val[i] = solution[i]; notes[i].clear(); given[i] = true; hints++;
      for (const p of PEERS[i]) notes[p].delete(solution[i]);
      sel = i; cells[i].classList.add('hinted'); api.sfx('coin'); draw(); check();
    }

    function check() {
      if (val.every((v, i) => v === solution[i])) {
        done = true; draw();
        const time = Math.round(api.elapsed()) + hints * 20;
        api.sfx('win'); api.haptic(50);
        api.end({ score: time, won: true, stats: [['su.mistakes', mistakes], ['su.hints', hints]] });
      }
    }

    function draw() {
      const sv = sel >= 0 ? val[sel] : 0;
      const sr = Math.floor(sel / 9), sc = sel % 9, sb = BOX(sel);
      const counts = Array(10).fill(0);
      val.forEach((v, i) => { if (v && v === solution[i]) counts[v]++; });
      for (let i = 0; i < 81; i++) {
        const b = cells[i], v = val[i];
        const r = Math.floor(i / 9), c = i % 9;
        b.classList.toggle('given', given[i]);
        b.classList.toggle('sel', i === sel);
        b.classList.toggle('peer', sel >= 0 && i !== sel && (r === sr || c === sc || BOX(i) === sb));
        b.classList.toggle('same', !!sv && v === sv && i !== sel);
        b.classList.toggle('err', !!v && v !== solution[i]);
        if (v) b.innerHTML = `<span class="v">${v}</span>`;
        else if (notes[i].size) b.innerHTML = `<span class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<i>${notes[i].has(d) ? d : ''}</i>`).join('')}</span>`;
        else b.innerHTML = '';
        b.setAttribute('aria-label', `R${r + 1}C${c + 1} ${v || ''}`);
      }
      digitBtns.forEach((b, k) => {
        const left = 9 - counts[k + 1];
        b.querySelector('small').textContent = left || '';
        b.classList.toggle('done', left === 0);
        b.classList.toggle('hl', sv === k + 1);
      });
      notesBtn.classList.toggle('on', notesMode);
      api.hud('err', limit ? `${mistakes}/3` : mistakes);
    }

    api.every(250, () => api.hud('time', api.fmtTime(api.elapsed())));
    api.hud('time', '00:00');
    api.onKey(e => {
      const k = e.key;
      if (k >= '1' && k <= '9') { input(+k); return; }
      if (k === 'Backspace' || k === 'Delete' || k === '0') { e.preventDefault(); input(0); return; }
      if (k === 'n' || k === 'N') { notesMode = !notesMode; draw(); return; }
      if (k === 'h' || k === 'H') { hint(); return; }
      if (k === 'u' || k === 'U' || ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z'))) { e.preventDefault(); undo(); return; }
      const mv = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[k];
      if (mv) {
        e.preventDefault();
        if (sel < 0) sel = 0;
        const r = Math.floor(sel / 9), c = sel % 9;
        if ((mv === -1 && c === 0) || (mv === 1 && c === 8) || (mv === -9 && r === 0) || (mv === 9 && r === 8)) return;
        sel += mv; draw();
      }
    });
    draw();
    return {};
  },
});
