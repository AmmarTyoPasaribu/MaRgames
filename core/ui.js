/* MaRgames core — shared UI: theme, starfield, toast, dialogs, settings, header controls, PWA install/update. */
import { settings, store } from './storage.js';
import { t, getLang, setLang, applyI18n } from './i18n.js';
import { icon, iconSprite } from './art.js';
import { sfx } from './audio.js';
import { recordPolyglot } from './profile.js';

/* ---------- theme & motion ---------- */
export function applyTheme(s = settings.get()) {
  const root = document.documentElement;
  root.dataset.theme = s.theme === 'light' ? 'light' : 'dark';
  const sysReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.toggle('reduce-motion', !!s.reduceMotion || sysReduce);
  root.classList.toggle('colorblind', !!s.colorblind);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = s.theme === 'light' ? '#e9ecf5' : '#05060f';
}
export const reducedMotion = () => document.documentElement.classList.contains('reduce-motion');

export function injectSprite() {
  if (document.getElementById('mg-sprite')) return;
  const d = document.createElement('div');
  d.id = 'mg-sprite';
  d.innerHTML = iconSprite();
  document.body.prepend(d);
}

/* ---------- starfield ---------- */
let star = null;
export function startStarfield() {
  if (star) return star;
  const c = document.createElement('canvas');
  c.className = 'mg-stars';
  c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  const ctx = c.getContext('2d');
  let w = 0, h = 0, dpr = 1, stars = [], shoot = null, raf = 0, running = true, last = 0;
  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth; h = window.innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(150, Math.round((w * h) / 9000));
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h, z: Math.random() * 3 | 0,
      r: Math.random() * 1.2 + 0.3, tw: Math.random() * Math.PI * 2,
    }));
    draw(0);
  };
  const draw = (dt) => {
    const light = document.documentElement.dataset.theme === 'light';
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      s.y += (s.z + 1) * 4 * dt;
      if (s.y > h) { s.y = 0; s.x = Math.random() * w; }
      s.tw += dt * (1 + s.z);
      const a = (0.35 + 0.25 * s.z) * (0.75 + 0.25 * Math.sin(s.tw));
      ctx.fillStyle = light ? `rgba(60,64,110,${a * 0.55})` : `rgba(232,235,255,${a})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (1 + s.z * 0.35), 0, 6.283); ctx.fill();
    }
    if (!light) {
      if (!shoot && Math.random() < dt * 0.06) shoot = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.3, life: 1 };
      if (shoot) {
        shoot.x += 520 * dt; shoot.y += 220 * dt; shoot.life -= dt * 1.3;
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - 90, shoot.y - 38);
        g.addColorStop(0, `rgba(255,255,255,${Math.max(0, shoot.life)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - 90, shoot.y - 38); ctx.stroke();
        if (shoot.life <= 0) shoot = null;
      }
    }
  };
  const loop = (ts) => {
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
    if (running && !document.hidden && !reducedMotion()) draw(dt);
    raf = requestAnimationFrame(loop);
  };
  window.addEventListener('resize', resize);
  resize();
  raf = requestAnimationFrame(loop);
  star = {
    pause() { running = false; },
    resume() { running = true; last = 0; },
    redraw() { draw(0); },
  };
  return star;
}

/* ---------- toast ---------- */
let toastBox = null;
export function toast(msg, { action, onAction, duration = 3200, kind = '' } = {}) {
  if (!toastBox) {
    toastBox = document.createElement('div');
    toastBox.className = 'mg-toasts';
    toastBox.setAttribute('role', 'status');
    toastBox.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastBox);
  }
  const el = document.createElement('div');
  el.className = 'mg-toast ' + kind;
  el.innerHTML = `<span></span>`;
  el.firstChild.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn btn--sm btn--primary';
    b.textContent = action;
    b.addEventListener('click', () => { onAction && onAction(); el.remove(); });
    el.appendChild(b);
  }
  toastBox.appendChild(el);
  if (duration) setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, duration);
  return el;
}

/* ---------- dialogs ---------- */
export function openDialog({ title, body, className = '', onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'mg-dialog-wrap';
  wrap.innerHTML = `<div class="mg-dialog panel ${className}" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
    <div class="mg-dialog__head"><h2 id="dlg-title"></h2>
    <button class="btn-icon" data-close aria-label="${t('a11y.close')}" title="${t('a11y.close')}">${icon('x')}</button></div>
    <div class="mg-dialog__body"></div></div>`;
  wrap.querySelector('h2').textContent = title || '';
  const bodyEl = wrap.querySelector('.mg-dialog__body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
  const prevFocus = document.activeElement;
  const close = () => {
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    if (prevFocus && prevFocus.focus) prevFocus.focus();
    onClose && onClose();
  };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(wrap);
  const f = wrap.querySelector('[data-autofocus]') || wrap.querySelector('button, input, select');
  if (f) f.focus();
  return { el: wrap, body: bodyEl, close };
}

export function confirmDialog(message) {
  return new Promise(resolve => {
    const body = document.createElement('div');
    body.innerHTML = `<p class="mg-confirm"></p><div class="row-end"><button class="btn" data-no>${t('btn.cancel')}</button><button class="btn btn--danger" data-yes data-autofocus>${t('btn.confirm')}</button></div>`;
    body.querySelector('p').textContent = message;
    let done = false;
    const d = openDialog({ title: t('btn.confirm'), body, onClose: () => { if (!done) resolve(false); } });
    body.querySelector('[data-no]').onclick = () => { done = true; d.close(); resolve(false); };
    body.querySelector('[data-yes]').onclick = () => { done = true; d.close(); resolve(true); };
  });
}

/* ---------- settings dialog ---------- */
export function openSettings() {
  const s = settings.get();
  const body = document.createElement('div');
  body.className = 'settings';
  const row = (label, control) => `<label class="set-row"><span>${label}</span>${control}</label>`;
  const sw = (key, on) => `<input type="checkbox" class="switch" data-set="${key}" ${on ? 'checked' : ''}>`;
  body.innerHTML = `
    <div class="set-row"><span>${t('settings.language')}</span>
      <div class="seg" role="group"><button data-lang="en" class="${s.lang === 'en' ? 'on' : ''}">English</button><button data-lang="id" class="${s.lang === 'id' ? 'on' : ''}">Indonesia</button></div></div>
    <div class="set-row"><span>${t('settings.theme')}</span>
      <div class="seg" role="group"><button data-theme="dark" class="${s.theme !== 'light' ? 'on' : ''}">${t('settings.themeDark')}</button><button data-theme="light" class="${s.theme === 'light' ? 'on' : ''}">${t('settings.themeLight')}</button></div></div>
    ${row(t('settings.sound'), sw('sound', s.sound))}
    ${row(t('settings.music'), sw('music', s.music))}
    ${row(t('settings.volume'), `<input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-set="volume" aria-label="${t('settings.volume')}">`)}
    ${row(t('settings.vibrate'), sw('vibrate', s.vibrate))}
    ${row(t('settings.motion'), sw('reduceMotion', s.reduceMotion))}
    ${row(t('settings.colorblind'), sw('colorblind', s.colorblind))}
    <h3 class="set-h">${t('settings.data')}</h3>
    <div class="set-actions">
      <button class="btn btn--sm" data-act="export">${icon('download')}<span>${t('settings.export')}</span></button>
      <button class="btn btn--sm" data-act="import">${icon('upload')}<span>${t('settings.import')}</span></button>
      <button class="btn btn--sm btn--danger" data-act="reset">${icon('trash')}<span>${t('settings.reset')}</span></button>
      <input type="file" accept="application/json,.json" hidden data-file>
    </div>`;
  const d = openDialog({ title: t('settings.title'), body, className: 'mg-dialog--settings' });
  body.querySelectorAll('[data-set]').forEach(el => {
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      const v = el.type === 'checkbox' ? el.checked : parseFloat(el.value);
      settings.set({ [el.dataset.set]: v });
      applyTheme();
      if (el.type === 'checkbox') sfx('click');
    });
  });
  body.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    changeLang(b.dataset.lang); d.close(); openSettings();
  }));
  body.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    settings.set({ theme: b.dataset.theme }); applyTheme();
    body.querySelectorAll('[data-theme]').forEach(x => x.classList.toggle('on', x === b));
  }));
  const file = body.querySelector('[data-file]');
  body.querySelector('[data-act="export"]').onclick = () => {
    const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `margames-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  body.querySelector('[data-act="import"]').onclick = () => file.click();
  file.onchange = async () => {
    try {
      store.importAll(JSON.parse(await file.files[0].text()));
      toast(t('settings.imported'));
      setTimeout(() => location.reload(), 800);
    } catch { toast(t('settings.importFailed'), { kind: 'bad' }); }
  };
  body.querySelector('[data-act="reset"]').onclick = async () => {
    if (await confirmDialog(t('settings.resetConfirm'))) {
      store.clearAll(); toast(t('settings.resetDone'));
      setTimeout(() => location.reload(), 800);
    }
  };
  return d;
}

export function changeLang(l) {
  if (l === getLang()) return;
  setLang(l);
  recordPolyglot();
  document.querySelectorAll('[data-lang-toggle]').forEach(updateLangToggle);
}

/* ---------- header controls ---------- */
function updateLangToggle(btn) {
  const l = getLang();
  btn.innerHTML = `<span class="${l === 'en' ? 'on' : ''}">EN</span><span class="${l === 'id' ? 'on' : ''}">ID</span>`;
  btn.setAttribute('aria-label', `${t('btn.lang')}: ${l === 'en' ? 'English' : 'Indonesia'}`);
}
export function langToggle() {
  const b = document.createElement('button');
  b.className = 'lang-toggle';
  b.dataset.langToggle = '';
  updateLangToggle(b);
  b.addEventListener('click', () => { sfx('click'); changeLang(getLang() === 'en' ? 'id' : 'en'); });
  return b;
}
export function soundToggle() {
  const b = document.createElement('button');
  b.className = 'btn-icon tb-sound';
  const upd = () => {
    const on = settings.get().sound;
    b.innerHTML = icon(on ? 'volume' : 'mute');
    b.setAttribute('aria-label', t('btn.sound'));
    b.title = t('btn.sound');
    b.setAttribute('aria-pressed', String(on));
  };
  upd();
  b.addEventListener('click', () => { settings.set({ sound: !settings.get().sound }); upd(); sfx('click'); });
  window.addEventListener('mg:lang', upd);
  return b;
}
export function settingsButton() {
  const b = document.createElement('button');
  b.className = 'btn-icon';
  b.dataset.i18nAria = 'btn.settings';
  b.setAttribute('aria-label', t('btn.settings'));
  b.title = t('btn.settings');
  b.innerHTML = icon('settings');
  b.addEventListener('click', () => { sfx('click'); openSettings(); });
  return b;
}

/* ---------- PWA: service worker updates & install ---------- */
let deferredInstall = null;
export function canInstall() { return !!deferredInstall; }
export async function promptInstall() {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice.catch(() => {});
  deferredInstall = null;
  window.dispatchEvent(new Event('mg:installable'));
}

export function initPWA() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstall = e;
    window.dispatchEvent(new Event('mg:installable'));
  });
  window.addEventListener('offline', () => toast(t('toast.offline')));
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !window.__mgUpdateRequested) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      const offer = w => {
        toast(t('toast.update'), {
          action: t('btn.reload'), duration: 0,
          onAction: () => { window.__mgUpdateRequested = true; w.postMessage('skipWaiting'); },
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
        });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
  });
}

/* ---------- common page bootstrap ---------- */
export function initPage() {
  applyTheme();
  injectSprite();
  applyI18n(document);
  window.addEventListener('mg:settings', () => applyTheme());
  initPWA();
}
