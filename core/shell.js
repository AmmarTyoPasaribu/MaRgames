/* MaRgames core — Game Shell. Every game page calls boot(cfg); the shell owns the page layout, the
 * intro → play → pause → result flow, a pause-aware clock/scheduler, keyboard routing, HUD and records.
 *
 * cfg = {
 *   id, strings: {en, id}, modes: [{ id, label, sub?, kind? }], options: [{ id, type: 'toggle'|'select', label, def, choices? }],
 *   hud: [{ id, label }], howTo: [key], pausable = true, showBest = true, stageClass,
 *   create(api) -> { pause?(), resume?(), destroy?(), onLang?() }
 * }
 */
import { initLang, addStrings, t, L, getLang, fmtScore, fmt, fmtTime } from './i18n.js';
import { migrateLegacy, gameData, saveGameData, recordResult, store } from './storage.js';
import { getGame, lowerIsBetter } from './games.js';
import { initPage, startStarfield, langToggle, soundToggle, settingsButton, toast, confirmDialog, reducedMotion } from './ui.js';
import { sfx, tone, haptic } from './audio.js';
import { icon, gameIcon } from './art.js';
import { onGameEnd, markPlayed } from './profile.js';
import { setupCanvas } from './canvas.js';
import { escapeHtml } from './util.js';

export function boot(cfg) {
  if (typeof document === 'undefined') { if (globalThis.__mgBoot) globalThis.__mgBoot(cfg); return; }
  migrateLegacy();
  initLang();
  addStrings(cfg.strings || {});
  const game = getGame(cfg.id) || { id: cfg.id, name: { en: cfg.id }, desc: {}, kind: 'score', color: '#7c5cff' };
  initPage();
  const stars = startStarfield();
  document.body.classList.add('game-page');
  document.body.style.setProperty('--game-color', game.color);

  const modes = cfg.modes && cfg.modes.length ? cfg.modes : [{ id: 'default', label: 'btn.play' }];
  const pausable = cfg.pausable !== false;
  const optKey = 'opt:' + cfg.id;
  const options = {};
  for (const o of cfg.options || []) options[o.id] = o.def;
  Object.assign(options, store.read(optKey, {}));

  /* ---------- layout ---------- */
  const app = document.createElement('div');
  app.className = 'app';
  app.innerHTML = `
    <header class="topbar">
      <a class="btn-icon tb-home" href="/" data-i18n-aria="nav.hub">${icon('home')}</a>
      <button class="btn-icon tb-back" hidden data-i18n-aria="btn.modes">${icon('back')}</button>
      <div class="tb-title">${gameIcon(game, 30)}<span class="tb-name"></span></div>
      <div class="tb-actions">
        <button class="btn-icon tb-pause" hidden data-i18n-aria="btn.pause">${icon('pause')}</button>
        <button class="btn-icon tb-restart" hidden data-i18n-aria="btn.restart">${icon('restart')}</button>
      </div>
    </header>
    <main class="screen screen--intro" id="main"></main>
    <main class="screen screen--play" hidden>
      <div class="hud" role="group"></div>
      <div class="status" aria-live="polite"></div>
      <div class="stage ${cfg.stageClass || ''}"></div>
      <div class="controls"></div>
    </main>
    <div class="overlay" hidden><div class="overlay__box panel" role="dialog" aria-modal="true"></div></div>
    <div class="sr-only" aria-live="assertive" data-announce></div>`;
  document.body.appendChild(app);
  const $ = s => app.querySelector(s);
  const tbActions = $('.tb-actions');
  tbActions.append(soundToggle(), langToggle(), settingsButton());
  const introEl = $('.screen--intro'), playEl = $('.screen--play');
  const hudEl = $('.hud'), statusEl = $('.status'), stage = $('.stage'), controls = $('.controls');
  const overlay = $('.overlay'), overlayBox = $('.overlay__box');
  const btnBack = $('.tb-back'), btnPause = $('.tb-pause'), btnRestart = $('.tb-restart');
  // Expose the stage size to CSS (--sw / --sh) for DOM boards; cq height units are unreliable in flex layouts.
  new ResizeObserver(([e]) => {
    const r = e.contentRect;
    stage.style.setProperty('--sw', r.width + 'px');
    stage.style.setProperty('--sh', r.height + 'px');
  }).observe(stage);

  /* ---------- state ---------- */
  let state = 'intro';      // intro | playing | paused | over
  let mode = null, modeCfg = null, inst = null;
  let clockMs = 0, timers = [], timerSeq = 0, frames = [], keyHandlers = [], views = [], renderers = [];
  let lastResult = null;

  const kindOf = m => (m && m.kind) || game.kind;
  const bestOf = mid => gameData(cfg.id).best[mid];

  /* ---------- intro ---------- */
  function renderIntro() {
    const d = gameData(cfg.id);
    $('.tb-name').textContent = L(game.name);
    document.title = `${L(game.name)} — MaRgames`;
    const modeBtns = modes.map(m => {
      const b = d.best[m.id];
      const k = kindOf(m);
      const best = k === 'wins' ? '' : `<span class="mode-best">${b != null ? t('intro.best', { v: fmtScore(b, k) }) : t('intro.noBest')}</span>`;
      return `<button class="mode-btn" data-mode="${m.id}"><span class="mode-name">${escapeHtml(L(m.label))}</span>` +
        (m.sub ? `<span class="mode-sub">${escapeHtml(L(m.sub))}</span>` : '') + best + `<span class="mode-go">${icon('play')}</span></button>`;
    }).join('');
    const opts = (cfg.options || []).map(o => {
      if (o.type === 'toggle') {
        return `<label class="opt"><input type="checkbox" class="switch" data-opt="${o.id}" ${options[o.id] ? 'checked' : ''}><span>${escapeHtml(L(o.label))}</span></label>`;
      }
      return `<label class="opt opt--select"><span>${escapeHtml(L(o.label))}</span><select data-opt="${o.id}">` +
        o.choices.map(c => `<option value="${c.id}" ${String(options[o.id]) === String(c.id) ? 'selected' : ''}>${escapeHtml(L(c.label))}</option>`).join('') + '</select></label>';
    }).join('');
    const how = (cfg.howTo || []).map(k => `<li>${escapeHtml(t(k))}</li>`).join('');
    introEl.innerHTML = `
      <section class="intro">
        <div class="intro__hero">
          <div class="intro__icon">${gameIcon(game, 104)}</div>
          <div>
            <h1 class="intro__title"></h1>
            <p class="intro__desc"></p>
            <p class="intro__stats">${t('intro.stats', { p: fmt(d.played), w: fmt(d.wins) })}</p>
          </div>
        </div>
        <h2 class="section-label">${modes.length > 1 ? t('intro.modes') : ''}</h2>
        <div class="mode-grid ${modes.length === 1 ? 'mode-grid--single' : ''}">${modeBtns}</div>
        ${opts ? `<h2 class="section-label">${t('intro.options')}</h2><div class="opts">${opts}</div>` : ''}
        ${how ? `<details class="howto" open><summary>${t('intro.howTo')}</summary><ul>${how}</ul></details>` : ''}
        <a class="btn btn--ghost intro__hub" href="/">${icon('home')}<span>${t('nav.hub')}</span></a>
      </section>`;
    introEl.querySelector('.intro__title').textContent = L(game.name);
    introEl.querySelector('.intro__desc').textContent = L(game.desc);
    introEl.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { sfx('click'); start(b.dataset.mode); }));
    introEl.querySelectorAll('[data-opt]').forEach(el => el.addEventListener('change', () => {
      options[el.dataset.opt] = el.type === 'checkbox' ? el.checked : el.value;
      store.write(optKey, options);
      sfx('click');
    }));
  }

  function showIntro() {
    cleanup();
    state = 'intro';
    introEl.hidden = false; playEl.hidden = true; overlay.hidden = true;
    btnBack.hidden = true; btnPause.hidden = true; btnRestart.hidden = true;
    $('.tb-home').hidden = false;
    stars.resume();
    document.body.classList.remove('in-play');
    renderIntro();
    const first = introEl.querySelector('[data-mode]');
    if (first && matchMedia('(pointer:fine)').matches) first.focus({ preventScroll: true });
  }

  /* ---------- HUD ---------- */
  function buildHud() {
    const items = (cfg.hud || []).slice();
    const k = kindOf(modeCfg);
    if (cfg.showBest !== false && k !== 'wins') items.push({ id: '__best', label: 'hud.best' });
    hudEl.innerHTML = items.map(h => `<div class="hud-chip" data-hud="${h.id}"><span class="hud-label">${escapeHtml(L(h.label))}</span><b class="hud-val">${h.value ?? '0'}</b></div>`).join('');
    if (items.some(h => h.id === '__best')) setHud('__best', fmtScore(bestOf(mode), k));
  }
  function setHud(id, v) {
    const el = hudEl.querySelector(`[data-hud="${id}"] .hud-val`);
    if (el) el.textContent = v;
  }
  function setHudLabel(id, label) {
    const el = hudEl.querySelector(`[data-hud="${id}"] .hud-label`);
    if (el) el.textContent = L(label);
  }

  /* ---------- clock / scheduler (pauses with the game) ---------- */
  let lastTs = 0;
  function frame(ts) {
    const dt = Math.min(50, ts - (lastTs || ts));
    lastTs = ts;
    if (state === 'playing') {
      clockMs += dt;
      for (const tm of timers.slice()) {
        if (tm.at <= clockMs && timers.includes(tm)) {
          if (tm.every) tm.at += tm.every; else timers.splice(timers.indexOf(tm), 1);
          tm.fn();
        }
      }
    }
    for (const f of frames.slice()) if (state === 'playing' || (state === 'over' && f.always)) f.fn(dt / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function renderAll() { renderers.forEach(r => r()); }

  /* ---------- API given to games ---------- */
  function makeApi() {
    const api = {
      id: cfg.id, game, mode, modeCfg, options: { ...options },
      t, L, fmt, fmtTime, lang: getLang, sfx, tone, haptic, toast,
      stage, controls,
      el(tag, cls = '', html = '') { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; },
      icon,
      hud: setHud, hudLabel: setHudLabel,
      status(text) { statusEl.textContent = text || ''; },
      announce(text) { const a = app.querySelector('[data-announce]'); a.textContent = ''; setTimeout(() => { a.textContent = text; }, 30); },
      data: () => gameData(cfg.id),
      saveExtra(patch) { const d = gameData(cfg.id); d.extra = { ...d.extra, ...patch }; saveGameData(cfg.id, d); },
      best: () => bestOf(mode),
      isPlaying: () => state === 'playing',
      state: () => state,
      elapsed: () => clockMs / 1000,
      after(ms, fn) { const id = ++timerSeq; timers.push({ id, at: clockMs + ms, fn }); return id; },
      every(ms, fn) { const id = ++timerSeq; timers.push({ id, at: clockMs + ms, every: ms, fn }); return id; },
      cancel(id) { const i = timers.findIndex(x => x.id === id); if (i >= 0) timers.splice(i, 1); },
      onFrame(fn, { always = false } = {}) { const f = { fn, always }; frames.push(f); return () => { const i = frames.indexOf(f); if (i >= 0) frames.splice(i, 1); }; },
      /** Fixed-timestep loop: update(dt) at `step` seconds, render() every frame. */
      loop(update, render, { step = 1 / 120, always = false } = {}) {
        let acc = 0;
        if (render) renderers.push(render);
        return api.onFrame(dt => {
          if (state === 'playing') {
            acc += dt;
            let n = 0;
            while (acc >= step && n++ < 12) { update(step); acc -= step; if (state !== 'playing') break; }
            if (n >= 12) acc = 0;
          }
          render && render();
        }, { always });
      },
      canvas(W, H, opts = {}) {
        const v = setupCanvas(stage, W, H, { ...opts, onResize: vv => { opts.onResize && opts.onResize(vv); renderAll(); } });
        views.push(v);
        return v;
      },
      onRender(fn) { renderers.push(fn); },
      onKey(fn, type = 'keydown') { keyHandlers.push({ fn, type }); },
      button(iconName, label, onPress, cls = '') {
        const b = document.createElement('button');
        b.className = 'ctrl-btn ' + cls;
        b.type = 'button';
        b.innerHTML = iconName ? icon(iconName) : '';
        if (label) { b.setAttribute('aria-label', L(label)); b.title = L(label); }
        if (onPress) b.addEventListener('click', onPress);
        return b;
      },
      setPausable(v) { btnPause.hidden = !v; },
      end, restart, pause, resume,
    };
    return api;
  }

  /* ---------- flow ---------- */
  function cleanup() {
    // Long games (2048, puzzles) can report a partial score when abandoned so records are not lost.
    if (inst && inst.partial && (state === 'playing' || state === 'paused')) {
      try {
        const p = inst.partial();
        if (p && typeof p.score === 'number' && p.score > 0) recordResult(cfg.id, { mode, score: p.score, lowerIsBetter: false });
      } catch (e) { console.error(e); }
    }
    if (inst && inst.destroy) { try { inst.destroy(); } catch (e) { console.error(e); } }
    inst = null;
    timers = []; frames = []; keyHandlers = []; renderers = [];
    views.forEach(v => v.destroy()); views = [];
    stage.innerHTML = ''; controls.innerHTML = ''; statusEl.textContent = '';
    stage.className = 'stage ' + (cfg.stageClass || '');
    controls.className = 'controls';
    clockMs = 0;
  }

  function start(modeId) {
    cleanup();
    mode = modeId;
    modeCfg = modes.find(m => m.id === modeId) || modes[0];
    introEl.hidden = true; playEl.hidden = false; overlay.hidden = true;
    btnBack.hidden = false; btnPause.hidden = !pausable; btnRestart.hidden = false;
    $('.tb-home').hidden = true;
    stars.pause();
    document.body.classList.add('in-play');
    state = 'playing';
    buildHud();
    markPlayed(cfg.id);
    try { inst = cfg.create(makeApi()) || {}; } catch (e) { console.error(e); inst = {}; }
    window.scrollTo(0, 0);
  }

  function restart() { if (mode) start(mode); }

  function pause() {
    if (state !== 'playing' || !pausable) return;
    state = 'paused';
    inst && inst.pause && inst.pause();
    btnPause.innerHTML = icon('play');
    overlayBox.innerHTML = `<div class="ov-pause"><div class="ov-icon">${icon('pause')}</div><h2>${t('pause.title')}</h2><p class="muted">${t('pause.hint')}</p>
      <div class="ov-actions"><button class="btn btn--primary" data-act="resume">${icon('play')}<span>${t('btn.resume')}</span></button>
      <button class="btn" data-act="restart">${icon('restart')}<span>${t('btn.restart')}</span></button>
      <button class="btn btn--ghost" data-act="modes">${icon('back')}<span>${t('btn.modes')}</span></button></div></div>`;
    overlay.hidden = false;
    bindOverlay();
    overlayBox.querySelector('[data-act="resume"]').focus();
  }

  function resume() {
    if (state !== 'paused') return;
    overlay.hidden = true;
    btnPause.innerHTML = icon('pause');
    state = 'playing';
    lastTs = 0;
    inst && inst.resume && inst.resume();
  }

  function bindOverlay() {
    overlayBox.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      sfx('click');
      const a = b.dataset.act;
      if (a === 'resume') resume();
      else if (a === 'restart' || a === 'again') restart();
      else if (a === 'modes') showIntro();
      else if (a === 'hub') location.href = '/';
      else if (a === 'share') share();
    }));
  }

  /**
   * result = { score, won, draw, title, message, stats: [[label, value]], kind, delay }
   */
  function end(result = {}) {
    if (state === 'over' || state === 'intro') return;
    state = 'over';
    btnPause.hidden = true;
    const k = result.kind || kindOf(modeCfg);
    const lower = lowerIsBetter(k);
    let rec = { isBest: false, best: bestOf(mode) };
    if (result.record !== false) {
      rec = recordResult(cfg.id, { mode, score: result.score, won: result.won, draw: result.draw, lowerIsBetter: lower });
    }
    const prof = onGameEnd(cfg.id, { mode, score: result.score, won: result.won, isBest: rec.isBest });
    lastResult = { ...result, kind: k, rec };
    setTimeout(() => {
      if (state !== 'over') return;
      showResult();
      prof.achievements.forEach((a, i) => setTimeout(() => { sfx('achievement'); toast(t('toast.achievement', { name: t(`ach.${a}.n`) }), { kind: 'good' }); }, 600 + i * 900));
      if (prof.dailyDone) setTimeout(() => toast(t('toast.daily'), { kind: 'good' }), 300);
    }, result.delay ?? 650);
  }

  function showResult() {
    const r = lastResult;
    if (!r) return;
    const title = r.title ? L(r.title) : t(r.won === true ? 'result.win' : r.draw ? 'result.draw' : r.won === false ? 'result.lose' : 'result.done');
    const ic = r.won === true || r.rec.isBest ? 'trophy' : r.draw ? 'layers' : r.won === false ? 'x' : 'sparkle';
    const showScore = typeof r.score === 'number';
    const stats = (r.stats || []).map(([l, v]) => `<div><dt>${escapeHtml(L(l))}</dt><dd>${escapeHtml(String(v))}</dd></div>`).join('');
    overlayBox.innerHTML = `<div class="result ${r.won === true ? 'is-win' : r.won === false ? 'is-lose' : ''}">
      <div class="ov-icon">${icon(ic)}</div>
      <h2>${escapeHtml(title)}</h2>
      ${r.message ? `<p class="muted">${escapeHtml(L(r.message))}</p>` : ''}${r.art ? `<pre class="result__art">${escapeHtml(r.art)}</pre>` : ''}
      ${showScore ? `<div class="result__score"><span>${escapeHtml(L(r.scoreLabel || 'result.score'))}</span><b>${escapeHtml(fmtScore(r.score, r.kind))}</b></div>` : ''}
      ${r.rec.isBest ? `<div class="badge badge--record">${icon('sparkle')}${t('result.newBest')}</div>` :
        (r.rec.best != null && r.kind !== 'wins' ? `<p class="muted">${t('result.best')}: ${escapeHtml(fmtScore(r.rec.best, r.kind))}</p>` : '')}
      ${stats ? `<dl class="result__stats">${stats}</dl>` : ''}
      <div class="ov-actions">
        <button class="btn btn--primary" data-act="again">${icon('restart')}<span>${t('btn.playAgain')}</span></button>
        <button class="btn" data-act="modes">${icon('back')}<span>${t('btn.modes')}</span></button>
        ${showScore || r.shareText ? `<button class="btn btn--ghost" data-act="share">${icon('share')}<span>${t('btn.share')}</span></button>` : ''}
        <button class="btn btn--ghost" data-act="hub">${icon('home')}<span>${t('nav.hub')}</span></button>
      </div></div>`;
    overlay.hidden = false;
    bindOverlay();
    if ((r.won === true || r.rec.isBest) && !reducedMotion()) confetti(overlayBox);
    overlayBox.querySelector('[data-act="again"]').focus({ preventScroll: true });
  }

  async function share() {
    const r = lastResult;
    const text = r.shareText || t('result.shareText', { score: fmtScore(r.score, r.kind), game: L(game.name) });
    const url = location.origin + '/' + cfg.id + '/';
    try {
      if (navigator.share) { await navigator.share({ title: 'MaRgames', text, url }); return; }
    } catch { return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); toast(t('result.copied')); } catch { /* ignore */ }
  }

  function confetti(host) {
    const box = document.createElement('div');
    box.className = 'confetti';
    const colors = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399'];
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(() => box.remove(), 3500);
  }

  /* ---------- events ---------- */
  btnPause.addEventListener('click', () => { sfx('click'); state === 'paused' ? resume() : pause(); });
  btnRestart.addEventListener('click', () => { sfx('click'); restart(); });
  btnBack.addEventListener('click', async () => {
    sfx('click');
    if (state === 'playing' && clockMs > 8000) {
      const wasPlaying = true;
      pause();
      if (!(await confirmDialog(t('confirm.leave')))) { if (wasPlaying) resume(); return; }
    }
    showIntro();
  });

  document.addEventListener('keydown', e => {
    if (document.querySelector('.mg-dialog-wrap')) return;
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    const k = e.key;
    if (k === 'Escape' || ((k === 'p' || k === 'P') && !typing && !cfg.captureLetters)) {
      if (state === 'playing') { e.preventDefault(); pause(); return; }
      if (state === 'paused') { e.preventDefault(); resume(); return; }
    }
    if ((k === 'r' || k === 'R') && !typing && !cfg.captureLetters && !e.ctrlKey && !e.metaKey && (state === 'playing' || state === 'over')) { e.preventDefault(); restart(); return; }
    if (k === 'Enter' && state === 'over' && !overlay.hidden && !typing) { e.preventDefault(); restart(); return; }
    if (state === 'playing') {
      keyHandlers.filter(h => h.type === 'keydown').forEach(h => h.fn(e));
      if (!typing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'PageUp', 'PageDown'].includes(k)) e.preventDefault();
    }
  });
  document.addEventListener('keyup', e => {
    if (state === 'playing') keyHandlers.filter(h => h.type === 'keyup').forEach(h => h.fn(e));
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'playing') pause(); });
  window.addEventListener('mg:lang', () => {
    $('.tb-name').textContent = L(game.name);
    document.title = `${L(game.name)} — MaRgames`;
    if (state === 'intro') renderIntro();
    else {
      const items = (cfg.hud || []);
      items.forEach(h => setHudLabel(h.id, h.label));
      setHudLabel('__best', 'hud.best');
      if (state === 'paused') { state = 'playing'; pause(); }
      if (state === 'over' && !overlay.hidden) showResult();
      inst && inst.onLang && inst.onLang();
    }
  });

  showIntro();
  return { start, showIntro };
}
