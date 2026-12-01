/* About / Privacy / Changelog page (bilingual). */
import { initLang, addStrings, t, getLang } from '../core/i18n.js';
import { migrateLegacy } from '../core/storage.js';
import { initPage, startStarfield, langToggle, settingsButton } from '../core/ui.js';
import { logoMark, icon } from '../core/art.js';
import { GAMES } from '../core/games.js';

addStrings({
  en: {
    'ab.title': 'About MaRgames',
    'ab.lead': 'MaRgames is a free collection of {n} browser games with a space theme, made by MaRnevorget. Every game runs entirely in your browser — on phones, tablets and computers — and keeps working offline once you have visited it.',
    'ab.howTitle': 'How it works',
    'ab.how1': 'Pick a game on the hub, choose a mode, and play. Press P or Esc to pause, R to restart.',
    'ab.how2': 'Install MaRgames as an app from your browser menu (or the Install button on the hub) to play full-screen and offline.',
    'ab.how3': 'Switch between English and Indonesian at any time with the EN | ID button.',
    'ab.privTitle': 'Privacy',
    'ab.priv1': 'MaRgames has no accounts, no ads, no analytics and no third-party trackers.',
    'ab.priv2': 'Your scores, statistics, achievements and settings are stored only on your device (localStorage). Nothing is sent to a server.',
    'ab.priv3': 'You can export, import or delete all of your data in Settings at any time.',
    'ab.priv4': 'Fonts are served from this site, so no requests go to font providers.',
    'ab.changeTitle': "What's new",
    'ab.v2': 'Version 2.0 — Space edition',
    'ab.v2a': 'Brand-new space theme, logo, icons and a single shared design for every game.',
    'ab.v2b': 'Full English and Indonesian translation (English by default).',
    'ab.v2c': '23 new games, from Cosmic Chess and Star Solitaire to Congklak and Orbit Defense.',
    'ab.v2d': 'All 17 original games rebuilt: bug fixes, new modes, touch controls, crisp graphics and the same speed on every screen.',
    'ab.v2e': 'Hub with search, categories, favourites, continue playing, daily challenge, profile and achievements.',
    'ab.v2f': 'Automatic updates, export/import of your data, and your old records carried over.',
    'ab.v1': 'Version 1 — 17 classic games',
    'ab.creditsTitle': 'Credits',
    'ab.credits1': 'Fonts: Inter, Space Grotesk and JetBrains Mono (SIL Open Font License).',
    'ab.credits2': 'English word validation: ENABLE word list (public domain). Indonesian word validation: KBBI-based word list.',
    'ab.back': 'Back to the hub',
  },
  id: {
    'ab.title': 'Tentang MaRgames',
    'ab.lead': 'MaRgames adalah koleksi gratis {n} game browser bertema antariksa buatan MaRnevorget. Semua game berjalan langsung di browser — di HP, tablet, dan komputer — dan tetap bisa dimainkan offline setelah pernah dibuka.',
    'ab.howTitle': 'Cara kerjanya',
    'ab.how1': 'Pilih game di hub, pilih mode, lalu main. Tekan P atau Esc untuk jeda, R untuk ulang.',
    'ab.how2': 'Pasang MaRgames sebagai aplikasi dari menu browser (atau tombol Pasang di hub) untuk main layar penuh dan offline.',
    'ab.how3': 'Ganti bahasa Inggris dan Indonesia kapan saja lewat tombol EN | ID.',
    'ab.privTitle': 'Privasi',
    'ab.priv1': 'MaRgames tidak punya akun, iklan, analitik, maupun pelacak pihak ketiga.',
    'ab.priv2': 'Skor, statistik, pencapaian, dan pengaturanmu hanya disimpan di perangkatmu (localStorage). Tidak ada yang dikirim ke server.',
    'ab.priv3': 'Kamu bisa mengekspor, mengimpor, atau menghapus semua datamu di Pengaturan kapan saja.',
    'ab.priv4': 'Font disajikan dari situs ini, jadi tidak ada permintaan ke penyedia font.',
    'ab.changeTitle': 'Apa yang baru',
    'ab.v2': 'Versi 2.0 — Edisi antariksa',
    'ab.v2a': 'Tema antariksa baru, logo, ikon, dan satu desain bersama untuk semua game.',
    'ab.v2b': 'Terjemahan lengkap bahasa Inggris dan Indonesia (default bahasa Inggris).',
    'ab.v2c': '23 game baru, dari Catur Kosmik dan Star Solitaire sampai Congklak dan Pertahanan Orbit.',
    'ab.v2d': 'Ke-17 game lama dibangun ulang: bug diperbaiki, mode baru, kontrol sentuh, grafik tajam, dan kecepatan sama di semua layar.',
    'ab.v2e': 'Hub dengan pencarian, kategori, favorit, lanjutkan main, tantangan harian, profil, dan pencapaian.',
    'ab.v2f': 'Update otomatis, ekspor/impor data, dan rekor lamamu tetap terbawa.',
    'ab.v1': 'Versi 1 — 17 game klasik',
    'ab.creditsTitle': 'Kredit',
    'ab.credits1': 'Font: Inter, Space Grotesk, dan JetBrains Mono (SIL Open Font License).',
    'ab.credits2': 'Validasi kata bahasa Inggris: daftar kata ENABLE (domain publik). Validasi kata bahasa Indonesia: daftar kata berbasis KBBI.',
    'ab.back': 'Kembali ke hub',
  },
});

migrateLegacy();
initLang();
initPage();
startStarfield();
document.querySelector('.hub-actions').append(langToggle(), settingsButton());
document.querySelector('.hub-logo').insertAdjacentHTML('afterbegin', logoMark(38));

function render() {
  document.title = `${t('ab.title')} — MaRgames`;
  const li = keys => `<ul>${keys.map(k => `<li>${t(k)}</li>`).join('')}</ul>`;
  document.querySelector('.about').innerHTML = `
    <h1>${t('ab.title')}</h1>
    <p class="lead">${t('ab.lead', { n: GAMES.length })}</p>
    <section class="panel"><h2>${icon('info')}${t('ab.howTitle')}</h2>${li(['ab.how1', 'ab.how2', 'ab.how3'])}</section>
    <section class="panel" id="privacy"><h2>${icon('eye')}${t('ab.privTitle')}</h2>${li(['ab.priv1', 'ab.priv2', 'ab.priv3', 'ab.priv4'])}</section>
    <section class="panel" id="changelog"><h2>${icon('sparkle')}${t('ab.changeTitle')}</h2>
      <h3>${t('ab.v2')}</h3>${li(['ab.v2a', 'ab.v2b', 'ab.v2c', 'ab.v2d', 'ab.v2e', 'ab.v2f'])}
      <h3>${t('ab.v1')}</h3></section>
    <section class="panel"><h2>${icon('heart')}${t('ab.creditsTitle')}</h2>${li(['ab.credits1', 'ab.credits2'])}</section>
    <a class="btn btn--primary" href="/">${icon('home')}<span>${t('ab.back')}</span></a>`;
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
}
window.addEventListener('mg:lang', render);
render();
document.documentElement.lang = getLang();
