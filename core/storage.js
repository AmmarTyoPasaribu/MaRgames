/* MaRgames core — versioned local storage, settings, per-game data, legacy migration. */

const NS = 'mg2:';

function read(key, def) {
  try {
    const v = localStorage.getItem(NS + key);
    return v == null ? def : JSON.parse(v);
  } catch { return def; }
}
function write(key, val) {
  try { localStorage.setItem(NS + key, JSON.stringify(val)); } catch { /* quota / private mode */ }
}
function remove(key) { try { localStorage.removeItem(NS + key); } catch { /* ignore */ } }

function nsKeys() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(NS)) out.push(k.slice(NS.length));
    }
  } catch { /* ignore */ }
  return out;
}

export const store = {
  read, write, remove,
  exportAll() {
    const data = {};
    for (const k of nsKeys()) data[k] = read(k, null);
    return { app: 'margames', version: 2, exported: new Date().toISOString(), data };
  },
  importAll(obj) {
    if (!obj || obj.app !== 'margames' || typeof obj.data !== 'object') throw new Error('invalid');
    for (const [k, v] of Object.entries(obj.data)) write(k, v);
  },
  clearAll() { for (const k of nsKeys()) remove(k); write('migrated', true); },
};

/* ---------- settings ---------- */
export const DEFAULT_SETTINGS = {
  lang: 'en', sound: true, music: false, volume: 0.7, vibrate: true,
  theme: 'dark', reduceMotion: false, colorblind: false,
};

export const settings = {
  get() { return { ...DEFAULT_SETTINGS, ...read('settings', {}) }; },
  set(patch) {
    const s = { ...settings.get(), ...patch };
    write('settings', s);
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('mg:settings', { detail: s }));
    return s;
  },
};

/* ---------- per-game data ---------- */
export function gameData(id) {
  return { best: {}, played: 0, wins: 0, losses: 0, draws: 0, top: {}, extra: {}, ...read('g:' + id, {}) };
}
export function saveGameData(id, d) { write('g:' + id, d); }

/**
 * Record a finished round. Returns { isBest, best, prev, data }.
 * lowerIsBetter scores (times, moves) only count as records when the round was won.
 */
export function recordResult(id, { mode = 'default', score, won, draw, lowerIsBetter = false }) {
  const d = gameData(id);
  d.played++;
  if (won === true) d.wins++;
  else if (draw) d.draws++;
  else if (won === false) d.losses++;
  const prev = d.best[mode];
  let isBest = false;
  const valid = typeof score === 'number' && Number.isFinite(score) && (!lowerIsBetter || won !== false);
  if (valid) {
    if (prev == null) isBest = lowerIsBetter ? true : score > 0;
    else isBest = lowerIsBetter ? score < prev : score > prev;
    if (isBest) d.best[mode] = score;
    const list = (d.top[mode] || []).concat({ s: score, t: Date.now() });
    list.sort((a, b) => lowerIsBetter ? a.s - b.s : b.s - a.s);
    d.top[mode] = list.slice(0, 10);
  }
  saveGameData(id, d);
  return { isBest, best: d.best[mode], prev, data: d };
}

/* ---------- profile / favourites ---------- */
export function getProfile() {
  return { name: '', avatar: 0, plays: {}, total: 0, wins: 0, records: 0, recent: [], achievements: {}, daily: {}, ...read('profile', {}) };
}
export function saveProfile(p) { write('profile', p); }
export function getFavs() { return read('favs', []); }
export function toggleFav(id) {
  const f = getFavs();
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.unshift(id);
  write('favs', f);
  return i < 0;
}

/* ---------- migration from MaRgames 1.x keys ---------- */
function legacy(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function legacyJSON(key) {
  try { const v = legacy(key); return v ? JSON.parse(v) : null; } catch { return null; }
}

export function migrateLegacy() {
  if (read('migrated', false)) return;
  const setBest = (id, mode, value, extra = {}) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return;
    const d = gameData(id);
    d.best[mode] = n;
    Object.assign(d, extra);
    saveGameData(id, d);
  };
  const simple = {
    snake_best: ['snake', 'classic'], tetris_best: ['tetris', 'marathon'], flappy_best: ['flappybird', 'normal'],
    '2048_best': ['2048', '4'], breakout_best: ['breakout', 'classic'], mathquiz_best: ['mathquiz', 'medium'],
    typing_best: ['typingspeed', '30'], memory_best: ['memorymatch', '4x4'], invaders_best: ['spaceinvaders', 'classic'],
    fruitninja_best: ['fruitninja', 'classic'], whackamole_best: ['whackamole', 'classic'],
  };
  for (const [k, [id, mode]] of Object.entries(simple)) { const v = legacy(k); if (v) setBest(id, mode, v); }

  const ms = legacyJSON('minesweeper_marnevorget');
  if (ms && ms.bestTimes) {
    const d = gameData('minesweeper');
    for (const m of ['easy', 'medium', 'hard']) if (ms.bestTimes[m] != null) d.best[m] = ms.bestTimes[m];
    const sum = o => o ? Object.values(o).reduce((a, b) => a + (Number(b) || 0), 0) : 0;
    d.played = sum(ms.gamesPlayed); d.wins = sum(ms.gamesWon); d.losses = Math.max(0, d.played - d.wins);
    saveGameData('minesweeper', d);
  }
  for (const m of ['easy', 'medium', 'hard']) {
    const v = legacy('sudoku_best_' + m);
    if (v) { const d = gameData('sudoku'); d.best[m] = Number(v); saveGameData('sudoku', d); }
  }
  const ttt = legacyJSON('ttt_stats');
  if (ttt) { const d = gameData('tictactoe'); d.wins = ttt.x || 0; d.losses = ttt.o || 0; d.draws = ttt.d || 0; d.played = d.wins + d.losses + d.draws; saveGameData('tictactoe', d); }
  const c4 = legacyJSON('c4_stats');
  if (c4) { const d = gameData('connectfour'); d.wins = c4.p1 || 0; d.losses = c4.p2 || 0; d.draws = c4.d || 0; d.played = d.wins + d.losses + d.draws; saveGameData('connectfour', d); }
  const wd = legacyJSON('wordle_stats');
  if (wd) { const d = gameData('wordle'); d.extra = { ...d.extra, streak: wd.streak || 0, maxStreak: wd.best || 0 }; saveGameData('wordle', d); }

  const patch = {};
  const theme = legacy('margames_theme');
  if (theme === 'light' || theme === 'dark') patch.theme = theme;
  const soundKeys = ['minesweeper_sound', 'ttt_sound', 'snake_sound', 'tetris_sound', 'flappy_sound', '2048_sound', 'sudoku_sound', 'wordle_sound',
    'breakout_sound', 'mathquiz_sound', 'typing_sound', 'pong_sound', 'memory_sound', 'invaders_sound', 'fruitninja_sound', 'c4_sound', 'whackamole_sound'];
  const vals = soundKeys.map(legacy).filter(Boolean);
  if (vals.length && vals.filter(v => v === 'off').length > vals.length / 2) patch.sound = false;
  if (Object.keys(patch).length) write('settings', { ...settings.get(), ...patch });
  write('migrated', true);
}
