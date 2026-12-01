/* Fleet Battle — find and sink the enemy fleet. AI: random (easy) or probability-density hunter (hard). */
import { boot } from '../core/shell.js';

const N = 10, SHIPS = [5, 4, 3, 3, 2];

export function placeFleet() {
  const g = Array(N * N).fill(-1), ships = [];
  SHIPS.forEach((len, id) => {
    for (;;) {
      const h = Math.random() < 0.5, r = Math.floor(Math.random() * (h ? N : N - len + 1)), c = Math.floor(Math.random() * (h ? N - len + 1 : N));
      const cells = Array.from({ length: len }, (_, k) => (h ? r * N + c + k : (r + k) * N + c));
      if (cells.every(i => g[i] < 0)) { cells.forEach(i => { g[i] = id; }); ships.push({ id, len, cells, hits: 0 }); break; }
    }
  });
  return { g, ships };
}
/** Hard AI: probability density over remaining ship lengths, weighted heavily around unsunk hits. */
export function aiShot(shots, remaining) {
  // shots: Array(N*N) of 0 unknown, 1 miss, 2 hit (unsunk), 3 sunk
  const score = Array(N * N).fill(0);
  const hits = shots.map((v, i) => (v === 2 ? i : -1)).filter(i => i >= 0);
  for (const len of remaining) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const h of [true, false]) {
    const cells = [];
    for (let k = 0; k < len; k++) { const rr = h ? r : r + k, cc = h ? c + k : c; if (rr >= N || cc >= N) { cells.length = 0; break; } cells.push(rr * N + cc); }
    if (cells.length !== len || cells.some(i => shots[i] === 1 || shots[i] === 3)) continue;
    const covers = cells.filter(i => shots[i] === 2).length;
    if (hits.length && !covers) continue;
    for (const i of cells) if (!shots[i]) score[i] += 1 + covers * 20;
  }
  let best = -1, bv = -1;
  for (let i = 0; i < N * N; i++) if (!shots[i] && score[i] + Math.random() * 0.5 > bv) { bv = score[i] + Math.random() * 0.5; best = i; }
  if (best < 0) best = shots.findIndex(v => !v);
  return best;
}

boot({
  id: 'battleship',
  strings: {
    en: {
      'bt.easySub': 'The enemy fires at random', 'bt.hardSub': 'The enemy hunts with probability maps',
      'bt.setup': 'Your fleet is ready. Shuffle until you like it, then start.', 'bt.shuffle': 'Shuffle', 'bt.start': 'Start battle',
      'bt.yourTurn': 'Fire at the enemy grid', 'bt.hit': 'Hit!', 'bt.miss': 'Miss', 'bt.sunk': 'Sunk a {n}-cell ship!', 'bt.lost': 'They sank your {n}-cell ship', 'bt.enemy': 'Enemy waters', 'bt.yours': 'Your fleet',
      'bt.shots': 'Shots', 'bt.acc': 'Accuracy',
      'bt.h1': 'Both sides hide 5 ships (5, 4, 3, 3 and 2 cells) on a 10 × 10 grid.', 'bt.h2': 'Tap a cell on the enemy grid to fire. A hit lets the enemy fire next anyway — turns alternate.',
      'bt.h3': 'Sink all enemy ships before they sink yours.',
    },
    id: {
      'bt.easySub': 'Musuh menembak acak', 'bt.hardSub': 'Musuh berburu dengan peta peluang',
      'bt.setup': 'Armadamu siap. Acak ulang sampai cocok, lalu mulai.', 'bt.shuffle': 'Acak ulang', 'bt.start': 'Mulai perang',
      'bt.yourTurn': 'Tembak grid musuh', 'bt.hit': 'Kena!', 'bt.miss': 'Meleset', 'bt.sunk': 'Kapal {n} sel tenggelam!', 'bt.lost': 'Kapal {n} selmu tenggelam', 'bt.enemy': 'Perairan musuh', 'bt.yours': 'Armadamu',
      'bt.shots': 'Tembakan', 'bt.acc': 'Akurasi',
      'bt.h1': 'Kedua pihak menyembunyikan 5 kapal (5, 4, 3, 3, dan 2 sel) di grid 10 × 10.', 'bt.h2': 'Tap sel di grid musuh untuk menembak. Giliran bergantian.',
      'bt.h3': 'Tenggelamkan semua kapal musuh sebelum mereka menenggelamkan kapalmu.',
    },
  },
  modes: [{ id: 'easy', label: 'mode.easy', sub: 'bt.easySub' }, { id: 'hard', label: 'mode.hard', sub: 'bt.hardSub' }],
  hud: [{ id: 'me', label: 'hud.you' }, { id: 'op', label: 'hud.ai' }],
  howTo: ['bt.h1', 'bt.h2', 'bt.h3'],
  pausable: false,
  create(api) {
    let mine = placeFleet();
    const enemy = placeFleet();
    const myShots = Array(N * N).fill(0), aiShots = Array(N * N).fill(0);
    let phase = 'setup', turn = 'me', shots = 0, hits = 0, over = false;
    const wrap = api.el('div', 'bt-wrap');
    const mk = (cls, label) => { const b = api.el('div', 'bt-grid ' + cls); const cells = []; for (let i = 0; i < N * N; i++) { const e = api.el('button', 'bt-cell'); e.type = 'button'; e.dataset.i = i; b.appendChild(e); cells.push(e); } const w = api.el('div', 'bt-side', `<h3>${api.t(label)}</h3>`); w.appendChild(b); return { w, b, cells }; };
    const E = mk('enemy', 'bt.enemy'), M = mk('mine', 'bt.yours');
    wrap.append(E.w, M.w);
    api.stage.appendChild(wrap);
    E.b.addEventListener('click', e => { const t = e.target.closest('.bt-cell'); if (t) fire(+t.dataset.i); });
    const shuffleB = api.button('shuffle', 'bt.shuffle', () => { mine = placeFleet(); api.sfx('flip'); draw(); }, 'ctrl-btn--wide');
    shuffleB.innerHTML += `<span class="ctrl-text">${api.t('bt.shuffle')}</span>`;
    const startB = api.button('play', 'bt.start', () => { phase = 'battle'; shuffleB.remove(); startB.remove(); wrap.classList.add('battle'); api.sfx('levelup'); api.status(api.t('bt.yourTurn')); draw(); }, 'ctrl-btn--wide');
    startB.innerHTML += `<span class="ctrl-text">${api.t('bt.start')}</span>`;
    api.controls.append(shuffleB, startB);
    api.status(api.t('bt.setup'));
    const alive = f => f.ships.filter(s => s.hits < s.len).length;
    function draw() {
      E.cells.forEach((e, i) => { const v = myShots[i]; e.className = 'bt-cell' + (v === 1 ? ' miss' : v === 2 ? ' hit' : v === 3 ? ' sunk' : ''); e.disabled = phase !== 'battle' || !!v || over; });
      M.cells.forEach((e, i) => { const v = aiShots[i]; e.className = 'bt-cell' + (mine.g[i] >= 0 ? ' ship' : '') + (v === 1 ? ' miss' : v === 2 ? ' hit' : v === 3 ? ' sunk' : ''); e.disabled = true; });
      if (over) enemy.ships.forEach(s => s.cells.forEach(i => { if (!myShots[i]) E.cells[i].classList.add('reveal'); }));
      api.hud('me', alive(mine)); api.hud('op', alive(enemy));
    }
    function shoot(fleet, board, i) {
      const id = fleet.g[i];
      if (id < 0) { board[i] = 1; return { hit: false }; }
      board[i] = 2;
      const ship = fleet.ships[id]; ship.hits++;
      if (ship.hits === ship.len) { ship.cells.forEach(k => { board[k] = 3; }); return { hit: true, sunk: ship.len }; }
      return { hit: true };
    }
    function fire(i) {
      if (phase !== 'battle' || turn !== 'me' || over || myShots[i] || !api.isPlaying()) return;
      shots++;
      const r = shoot(enemy, myShots, i);
      if (r.hit) hits++;
      api.sfx(r.sunk ? 'explode' : r.hit ? 'hit' : 'bounce');
      api.status(r.sunk ? api.t('bt.sunk', { n: r.sunk }) : api.t(r.hit ? 'bt.hit' : 'bt.miss'));
      draw();
      if (!alive(enemy)) return finish(true);
      turn = 'ai';
      api.after(650, aiTurn);
    }
    function aiTurn() {
      if (over) return;
      let i;
      if (api.mode === 'easy') { const free = aiShots.map((v, k) => (v ? -1 : k)).filter(k => k >= 0); i = free[Math.floor(Math.random() * free.length)]; }
      else i = aiShot(aiShots, mine.ships.filter(s => s.hits < s.len).map(s => s.len));
      const r = shoot(mine, aiShots, i);
      M.cells[i].classList.add('flash');
      api.sfx(r.sunk ? 'hurt' : r.hit ? 'hit' : 'bounce'); if (r.hit) api.haptic(30);
      if (r.sunk) api.toast(api.t('bt.lost', { n: r.sunk }), { duration: 1500 });
      draw();
      if (!alive(mine)) return finish(false);
      turn = 'me'; api.status(api.t('bt.yourTurn'));
    }
    function finish(won) {
      over = true; draw();
      api.sfx(won ? 'win' : 'lose');
      api.end({ won, stats: [['bt.shots', shots], ['bt.acc', Math.round(hits / Math.max(1, shots) * 100) + '%']], delay: 1100 });
    }
    draw();
    return {};
  },
});
