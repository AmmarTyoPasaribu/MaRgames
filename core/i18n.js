/* MaRgames core — EN/ID dictionary lookup. EN is the default and the fallback. */
import { settings } from './storage.js';
import { CORE_STRINGS } from './strings.js';

const dicts = { en: { ...CORE_STRINGS.en }, id: { ...CORE_STRINGS.id } };
let lang = 'en';

export const LANGS = ['en', 'id'];

export function addStrings(s) {
  for (const l of LANGS) Object.assign(dicts[l], (s && s[l]) || {});
}
export function getLang() { return lang; }

export function initLang() {
  lang = settings.get().lang === 'id' ? 'id' : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l;
  settings.set({ lang: l });
  document.documentElement.lang = l;
  applyI18n(document);
  window.dispatchEvent(new CustomEvent('mg:lang', { detail: l }));
}

/** Translate a key; {name} placeholders are filled from vars. */
export function t(key, vars) {
  let s = dicts[lang][key];
  if (s == null) s = dicts.en[key];
  if (s == null) s = key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}

/** Pick the current language from an {en, id} object. */
export function L(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return t(obj);
  return obj[lang] ?? obj.en ?? '';
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const v = t(el.dataset.i18nAria);
    el.setAttribute('aria-label', v);
    el.title = v;
  });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
}

export function fmt(n, opts) {
  return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US', opts).format(n);
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(x).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Format a score according to its kind. */
export function fmtScore(value, kind) {
  if (value == null) return '—';
  switch (kind) {
    case 'time': return fmtTime(value);
    case 'ms': return `${fmt(Math.round(value))} ms`;
    case 'wpm': return `${fmt(value)} WPM`;
    case 'moves': return t('fmt.moves', { n: fmt(value) });
    default: return fmt(value);
  }
}

/** Debug/test helper: compare key sets. */
export function missingKeys(strings) {
  const en = Object.keys(strings.en || {}), id = Object.keys(strings.id || {});
  return { missingInId: en.filter(k => !id.includes(k)), missingInEn: id.filter(k => !en.includes(k)) };
}
