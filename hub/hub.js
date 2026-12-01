/* MaRgames hub (home page). */
import { initLang, t, L, getLang, fmt, fmtScore } from '../core/i18n.js';
import { migrateLegacy, gameData, getProfile, saveProfile, getFavs, toggleFav } from '../core/storage.js';
import { GAMES, CATEGORIES, LATEST_RELEASE, getGame } from '../core/games.js';
import { initPage, startStarfield, langToggle, settingsButton, openDialog, canInstall, promptInstall } from '../core/ui.js';
import { icon, gameIcon, logoMark, avatar, AVATAR_COLORS } from '../core/art.js';
import { ACHIEVEMENTS, dailyChallenge } from '../core/profile.js';
import { sfx } from '../core/audio.js';
import { escapeHtml } from '../core/util.js';

if (new URLSearchParams(location.search).has('random')) {
  location.replace(`/${GAMES[Math.floor(Math.random() * GAMES.length)].id}/`);
}
migrateLegacy();
initLang();
initPage();
startStarfield();

const $ = s => document.querySelector(s);
let cat = 'all', query = '', sort = sessionStorage.getItem('mg-sort') || 'popular';

/* ---------- header ---------- */
const actions = $('.hub-actions');
const installBtn = document.createElement('button');
installBtn.className = 'btn btn--sm btn--ghost hub-install';
installBtn.hidden = true;
actions.append(installBtn, langToggle(), settingsButton());
const profBtn = document.createElement('button');
profBtn.className = 'btn-icon hub-profile';
actions.append(profBtn);
profBtn.addEventListener('click', () => { sfx('click'); openProfile(); });
installBtn.addEventListener('click', () => promptInstall());
window.addEventListener('mg:installable', () => { installBtn.hidden = !canInstall(); });
$('.hub-logo').insertAdjacentHTML('afterbegin', logoMark(38));

/* ---------- helpers ---------- */
function bestText(g) {
  const d = gameData(g.id);
  if (g.kind === 'wins') return d.wins ? `${icon('trophy')}<span>${fmt(d.wins)}</span>` : '';
  let v = g.mode ? d.best[g.mode] : null;
  if (v == null) {
    const vals = Object.values(d.best).filter(x => typeof x === 'number');
    if (vals.length) v = ['time', 'moves', 'ms'].includes(g.kind) ? Math.min(...vals) : Math.max(...vals);
  }
  return v != null ? `${icon('trophy')}<span>${escapeHtml(fmtScore(v, g.kind))}</span>` : '';
}

function card(g, favs, compact = false) {
  const fav = favs.includes(g.id);
  const isNew = g.added === LATEST_RELEASE;
  const best = bestText(g);
  return `<article class="card ${compact ? 'card--compact' : ''}" style="--gc:${g.color}">
    <a class="card__link" href="/${g.id}/">
      <span class="card__icon">${gameIcon(g, compact ? 46 : 58)}</span>
      <span class="card__text"><h3>${escapeHtml(L(g.name))}</h3>${compact ? '' : `<p>${escapeHtml(L(g.desc))}</p>`}</span>
    </a>
    ${compact ? '' : `<div class="card__meta"><span class="chip">${t('cat.' + g.cat)}</span>${best ? `<span class="card__best">${best}</span>` : ''}</div>`}
    ${compact ? '' : `<button class="fav ${fav ? 'on' : ''}" data-fav="${g.id}" aria-pressed="${fav}" aria-label="${t(fav ? 'a11y.favOn' : 'a11y.favOff')}" title="${t(fav ? 'a11y.favOn' : 'a11y.favOff')}">${icon('star')}</button>`}
    ${isNew && !compact ? `<span class="badge-new">${t('hub.new')}</span>` : ''}
  </article>`;
}

/* ---------- render ---------- */
function render() {
  document.title = `MaRgames — ${t('app.tagline')}`;
  const prof = getProfile();
  const favs = getFavs();
  profBtn.innerHTML = avatar(prof.avatar, 30);
  profBtn.setAttribute('aria-label', t('hub.profile'));
  profBtn.title = t('hub.profile');
  installBtn.innerHTML = `${icon('download')}<span>${t('btn.install')}</span>`;
  installBtn.hidden = !canInstall();

  $('.hero__title').innerHTML = `${escapeHtml(t('hub.heroTitle'))}<br><span class="grad">${escapeHtml(t('hub.heroAccent'))}</span>`;
  $('.hero__sub').textContent = t('hub.heroSub', { n: GAMES.length });
  const records = GAMES.reduce((a, g) => a + Object.keys(gameData(g.id).best).length, 0);
  $('.hero__stats').innerHTML = [
    [fmt(GAMES.length), t('hub.statGames')], [fmt(prof.total), t('hub.statPlays')], [fmt(records), t('hub.statRecords')],
  ].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('');
  $('.hero__random').innerHTML = `${icon('shuffle')}<span>${t('btn.random')}</span>`;

  // daily
  const dc = dailyChallenge();
  const done = !!prof.daily[dc.key];
  $('.daily').innerHTML = `
    <div class="daily__icon">${gameIcon(dc.game, 64)}</div>
    <div class="daily__text">
      <span class="daily__label">${icon('calendar')}${t('hub.daily')}</span>
      <strong>${escapeHtml(t('hub.dailyGoal', { target: fmtScore(dc.target, dc.kind), game: L(dc.game.name) }))}</strong>
      <span class="daily__status ${done ? 'done' : ''}">${done ? icon('check') + t('hub.dailyDone') : ''}</span>
    </div>
    <a class="btn btn--primary" href="/${dc.game.id}/">${icon('play')}<span>${t('btn.play')}</span></a>`;

  // continue / favourites
  const recent = prof.recent.map(getGame).filter(Boolean).slice(0, 6);
  $('#continue').hidden = !recent.length;
  $('#continue').innerHTML = recent.length ? `<h2 class="section-label">${t('hub.continue')}</h2><div class="rail">${recent.map(g => card(g, favs, true)).join('')}</div>` : '';
  const favGames = favs.map(getGame).filter(Boolean);
  $('#favs').hidden = !favGames.length;
  $('#favs').innerHTML = favGames.length ? `<h2 class="section-label">${t('hub.favs')}</h2><div class="rail">${favGames.map(g => card(g, favs, true)).join('')}</div>` : '';

  // toolbar
  $('#all-label').textContent = t('hub.allGames');
  const search = $('#search');
  search.placeholder = t('hub.search');
  search.setAttribute('aria-label', t('hub.search'));
  $('#sort').innerHTML = ['popular', 'new', 'az'].map(s => `<option value="${s}" ${s === sort ? 'selected' : ''}>${t(s === 'popular' ? 'hub.sortPopular' : s === 'new' ? 'hub.sortNew' : 'hub.sortAz')}</option>`).join('');
  $('#sort').setAttribute('aria-label', t('hub.sort'));
  $('.chips').innerHTML = ['all', ...CATEGORIES].map(c => {
    const n = c === 'all' ? GAMES.length : GAMES.filter(g => g.cat === c).length;
    return `<button class="chip-btn ${c === cat ? 'on' : ''}" data-cat="${c}" aria-pressed="${c === cat}">${t('cat.' + c)}<small>${n}</small></button>`;
  }).join('');
  renderGrid();

  $('.footer').innerHTML = `
    <nav><a href="/about/">${t('nav.about')}</a><a href="/about/#privacy">${t('nav.privacy')}</a><a href="/about/#changelog">${t('nav.changelog')}</a></nav>
    <p>${escapeHtml(t('hub.footer'))}</p>
    <p class="muted">MaRgames · ${escapeHtml(t('app.by'))}</p>`;
}

function renderGrid() {
  const favs = getFavs();
  const prof = getProfile();
  const q = query.trim().toLowerCase();
  let list = GAMES.filter(g => (cat === 'all' || g.cat === cat) &&
    (!q || [g.name.en, g.name.id, g.desc.en, g.desc.id, g.id].some(s => s.toLowerCase().includes(q))));
  if (sort === 'az') list.sort((a, b) => L(a.name).localeCompare(L(b.name)));
  else if (sort === 'new') list.sort((a, b) => b.added - a.added);
  else list.sort((a, b) => (prof.plays[b.id] || 0) - (prof.plays[a.id] || 0));
  $('.grid').innerHTML = list.length ? list.map(g => card(g, favs)).join('') : `<p class="muted grid-empty">${t('hub.empty')}</p>`;
}

/* ---------- profile dialog ---------- */
function openProfile() {
  const p = getProfile();
  const body = document.createElement('div');
  body.className = 'profile';
  const unlocked = ACHIEVEMENTS.filter(a => p.achievements[a.id]).length;
  body.innerHTML = `
    <div class="profile__top"><div class="profile__avatar">${avatar(p.avatar, 72)}</div>
      <label class="profile__name"><span>${t('hub.nickname')}</span><input type="text" maxlength="20" value="${escapeHtml(p.name)}" placeholder="${t('hub.nicknamePh')}" data-autofocus></label></div>
    <div class="set-row"><span>${t('hub.avatar')}</span><div class="avatars">${AVATAR_COLORS.map((c, i) =>
      `<button class="avatar-pick ${i === p.avatar ? 'on' : ''}" data-av="${i}" style="--c:${c}" aria-label="${i + 1}"></button>`).join('')}</div></div>
    <div class="profile__stats">
      <div><b>${fmt(p.total)}</b><span>${t('hub.statPlays')}</span></div>
      <div><b>${fmt(p.wins)}</b><span>${t('hub.statWins')}</span></div>
      <div><b>${fmt(p.records)}</b><span>${t('hub.statRecords')}</span></div>
    </div>
    <h3 class="set-h">${t('hub.achievements')} · ${t('hub.unlocked', { n: unlocked, total: ACHIEVEMENTS.length })}</h3>
    <ul class="ach-list">${ACHIEVEMENTS.map(a => {
      const on = p.achievements[a.id];
      return `<li class="${on ? 'on' : ''}"><span class="ach-ic">${icon(on ? 'trophy' : 'star')}</span><span><b>${t(`ach.${a.id}.n`)}</b><small>${t(`ach.${a.id}.d`)}</small></span></li>`;
    }).join('')}</ul>`;
  openDialog({ title: t('hub.profile'), body, onClose: render });
  const input = body.querySelector('input');
  input.addEventListener('input', () => { const q = getProfile(); q.name = input.value.trim(); saveProfile(q); });
  body.querySelectorAll('[data-av]').forEach(b => b.addEventListener('click', () => {
    const q = getProfile(); q.avatar = +b.dataset.av; saveProfile(q);
    body.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b));
    body.querySelector('.profile__avatar').innerHTML = avatar(q.avatar, 72);
    sfx('click');
  }));
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const f = e.target.closest('[data-fav]');
  if (f) { e.preventDefault(); toggleFav(f.dataset.fav); sfx('click'); render(); return; }
  const c = e.target.closest('[data-cat]');
  if (c) { cat = c.dataset.cat; sfx('click'); document.querySelectorAll('[data-cat]').forEach(b => { b.classList.toggle('on', b === c); b.setAttribute('aria-pressed', String(b === c)); }); renderGrid(); }
});
$('#search').addEventListener('input', e => { query = e.target.value; renderGrid(); });
$('#sort').addEventListener('change', e => { sort = e.target.value; sessionStorage.setItem('mg-sort', sort); renderGrid(); });
$('.hero__random').addEventListener('click', () => {
  sfx('click');
  const g = GAMES[Math.floor(Math.random() * GAMES.length)];
  location.href = `/${g.id}/`;
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== $('#search') && !document.querySelector('.mg-dialog-wrap')) { e.preventDefault(); $('#search').focus(); }
});
window.addEventListener('mg:lang', render);
window.addEventListener('pageshow', e => { if (e.persisted) render(); });
render();
document.documentElement.lang = getLang();
