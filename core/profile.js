/* MaRgames core — local profile, cross-game achievements and the daily challenge. */
import { getProfile, saveProfile } from './storage.js';
import { GAMES, getGame, lowerIsBetter } from './games.js';
import { rng, hashString, dateKey } from './util.js';

export const ACHIEVEMENTS = [
  { id: 'first', test: p => p.total >= 1 },
  { id: 'explore5', test: p => Object.keys(p.plays).length >= 5 },
  { id: 'explore15', test: p => Object.keys(p.plays).length >= 15 },
  { id: 'exploreAll', test: p => GAMES.every(g => p.plays[g.id]) },
  { id: 'plays50', test: p => p.total >= 50 },
  { id: 'plays200', test: p => p.total >= 200 },
  { id: 'wins10', test: p => p.wins >= 10 },
  { id: 'records10', test: p => p.records >= 10 },
  { id: 'daily1', test: p => Object.keys(p.daily).length >= 1 },
  { id: 'daily7', test: p => Object.keys(p.daily).length >= 7 },
  { id: 'night', test: p => !!p.night },
  { id: 'polyglot', test: p => !!p.polyglot },
];

function unlock(p) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!p.achievements[a.id] && a.test(p)) { p.achievements[a.id] = Date.now(); fresh.push(a.id); }
  }
  return fresh;
}

/** The day's challenge: one eligible game + target, same for everyone on that date. */
export function dailyChallenge(d = new Date()) {
  const key = dateKey(d);
  const pool = GAMES.filter(g => g.daily);
  const r = rng(hashString('margames-' + key));
  const g = pool[Math.floor(r() * pool.length)];
  return { key, game: g, mode: g.daily.mode, target: g.daily.target, kind: g.kind };
}

/** Update profile after a finished round. Returns { achievements: [ids], dailyDone: bool }. */
export function onGameEnd(gameId, { mode, score, won, isBest }) {
  const p = getProfile();
  p.total++;
  p.plays[gameId] = (p.plays[gameId] || 0) + 1;
  if (won === true) p.wins++;
  if (isBest) p.records++;
  p.recent = [gameId, ...p.recent.filter(x => x !== gameId)].slice(0, 8);
  const h = new Date().getHours();
  if (h < 4) p.night = true;
  let dailyDone = false;
  const dc = dailyChallenge();
  if (dc.game.id === gameId && dc.mode === mode && !p.daily[dc.key] && typeof score === 'number') {
    const g = getGame(gameId);
    const ok = lowerIsBetter(g.kind) ? (won !== false && score <= dc.target) : score >= dc.target;
    if (ok) { p.daily[dc.key] = true; dailyDone = true; }
  }
  const achievements = unlock(p);
  saveProfile(p);
  return { achievements, dailyDone };
}

export function markPlayed(gameId) {
  const p = getProfile();
  p.recent = [gameId, ...p.recent.filter(x => x !== gameId)].slice(0, 8);
  saveProfile(p);
}

export function recordPolyglot() {
  const p = getProfile();
  if (p.polyglot) return [];
  p.polyglot = true;
  const fresh = unlock(p);
  saveProfile(p);
  return fresh;
}
