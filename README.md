# MaRgames 2.0 — Arkademu di orbit

Koleksi **40 game browser** bertema antariksa. Dwibahasa (English default, Bahasa Indonesia), mobile-first, bisa offline (PWA), tanpa akun, iklan, maupun pelacakan. Situs statis murni: HTML, CSS, dan JavaScript modul tanpa dependensi.

## Game

| Kategori | Game |
|---|---|
| Arkade | Snake, Tetris, Flappy Bird, Breakout, Pong, Space Invaders, Fruit Ninja, Asteroid Drift, Moon Landing, Star Runner |
| Puzzle | Minesweeper, 2048, Sudoku, Memory Match, Nebula Pop, Gem Galaxy, Pixel Nebula (nonogram), Slide 15, Star Switch, Cargo Bay, Power Grid |
| Strategi | Tic Tac Toe, Connect Four, Cosmic Chess, Orbit Checkers, Eclipse (reversi), Fleet Battle, Dot Colony, Congklak, Orbit Defense |
| Kata | Wordle (EN/ID), Rescue the Astronaut, Word Search Cosmos |
| Otak | Math Quiz, Typing Speed, Signal Echo, Reflex Lab |
| Kasual | Whack-a-Mole, Station Stacker |
| Kartu | Star Solitaire (Klondike) |

## Fitur

- **Shell game seragam**: alur intro → main → jeda → hasil, jeda otomatis saat tab disembunyikan, pintasan P/Esc (jeda), R (ulang), Enter (main lagi).
- **Dua bahasa**: semua teks lewat kamus i18n dan bisa diganti tanpa reload lewat tombol EN | ID. Kesetaraan kunci EN/ID dicek otomatis oleh tes.
- **Hub**: pencarian, filter kategori, urutan, favorit, lanjutkan main, game acak, tantangan harian, profil, dan 12 pencapaian.
- **Penyimpanan**: rekor per mode, statistik, top 10. Rekor dari MaRgames 1.x dimigrasi otomatis. Data bisa diekspor, diimpor, atau dihapus di Pengaturan.
- **Pengaturan global**: bahasa, tema (Deep Space / Lunar), efek suara, musik latar, volume, getaran, kurangi animasi, mode ramah buta warna.
- **Teknis**: canvas tajam di layar retina (DPR), fisika berbasis waktu (sama cepat di 60/120 Hz), kontrol sentuh untuk semua game, service worker dengan update otomatis, header keamanan (CSP).

## Menjalankan secara lokal

Butuh Node.js 20+. Tidak perlu `npm install`.

```bash
npm run serve          # http://localhost:5173
npm test               # unit test (node:test)
npm run smoke          # buka semua halaman di Chrome headless (server harus jalan)
npm run generate       # buat ulang <game>/index.html dan sw.js
```

Jalankan `npm run generate` setiap kali ada file yang berubah. Versi service worker diambil dari hash isi file, jadi pengguna otomatis mendapat versi baru. Untuk membuat `sitemap.xml`: `SITE_URL=https://domainmu npm run generate`.

## Struktur

```
core/        shell.js (kerangka game), i18n.js + strings.js, storage.js, audio.js, ui.js,
             profile.js (pencapaian, tantangan harian), canvas.js, art.js (ikon SVG), games.js (registry), core.css
hub/         beranda
about/       Tentang, Privasi, Apa yang baru
<game>/      game.js (+ game.css); index.html dibuat otomatis oleh tools/build.mjs
assets/      font (self-hosted), ikon PWA, gambar OG
tools/       build.mjs, serve.mjs, smoke.mjs, probe.mjs, make-icons.mjs, new-game.mjs, sw.template.js
tests/       unit test logika game (perft catur, generator Sudoku, solver, i18n, dll.)
```

## Menambah game baru

```bash
npm run new-game -- namagame puzzle
```

Perintah ini membuat `namagame/game.js` dan `game.css` dari template serta mendaftarkannya di `core/games.js`. Lengkapi nama, deskripsi, dan warna di registry, tambahkan glyph ikon di `core/art.js`, lalu jalankan `npm run generate` dan `npm test`.

Setiap game memanggil `boot({ id, strings, modes, hud, howTo, create(api) })`. Fungsi `create` menerima `api` dari shell, antara lain `canvas`, `loop`, `after`/`every` (timer yang ikut berhenti saat jeda), `onKey`, `hud`, `status`, `sfx`, `end({ score, won })`.

## Deploy (Vercel)

Situs ini statis dan file hasil generate ikut di-commit, jadi tidak perlu build command. `vercel.json` mengatur `cleanUrls`, `trailingSlash`, header keamanan, dan cache font.

## Kredit

- Font: Inter, Space Grotesk, JetBrains Mono (SIL Open Font License).
- Validasi kata bahasa Inggris: daftar kata ENABLE (domain publik). Validasi kata bahasa Indonesia: daftar kata berbasis KBBI.

## Pembuat

**MaRnevorget**
