#!/usr/bin/env node
/* MaRgames build helper (no dependencies):
 *  1. generates <game>/index.html for every game in core/games.js
 *  2. writes sitemap.xml
 *  3. writes sw.js with a precache list and a content-hash version, so every deploy updates clients.
 * Usage: node tools/build.mjs
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { GAMES } = await import(new URL('../core/games.js', import.meta.url));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function page(g) {
  const css = existsSync(join(ROOT, g.id, 'game.css')) ? `\n  <link rel="stylesheet" href="/${g.id}/game.css">` : '';
  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(g.name.en)} — MaRgames</title>
  <meta name="description" content="${esc(g.desc.en)}. Free to play in your browser on MaRgames — no downloads, works offline.">
  <meta name="theme-color" content="#05060f">
  <link rel="icon" href="/assets/icons/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/assets/icons/icon-192.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${esc(g.name.en)} — MaRgames">
  <meta property="og:description" content="${esc(g.desc.en)}">
  <meta property="og:image" content="/assets/og.png">
  <link rel="preload" href="/assets/fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  <script src="/core/theme-init.js"></script>
  <link rel="stylesheet" href="/core/core.css">${css}
  <script type="module" src="/${g.id}/game.js"></script>
</head>
<body>
  <noscript><p style="text-align:center;padding:24px">${esc(g.name.en)} needs JavaScript. <a href="/">MaRgames</a></p></noscript>
</body>
</html>
`;
}

let pages = 0;
for (const g of GAMES) {
  const dir = join(ROOT, g.id);
  if (!existsSync(join(dir, 'game.js'))) { console.warn(`! ${g.id}: no game.js yet, page skipped`); continue; }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page(g));
  pages++;
}

/* sitemap.xml needs absolute URLs, so it is only written when SITE_URL is set:
   SITE_URL=https://your-domain node tools/build.mjs */
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
const urls = ['/', '/about/', ...GAMES.filter(g => existsSync(join(ROOT, g.id, 'game.js'))).map(g => `/${g.id}/`)];
if (SITE) writeFileSync(join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n') + '\n</urlset>\n');

/* service worker precache list */
const SKIP_DIRS = new Set(['.git', 'node_modules', 'tools', 'tests', '.vercel', '.claude', '.github']);
const EXT = /\.(html|css|js|mjs|json|webmanifest|svg|png|woff2|txt)$/;
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.well-known') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p); continue; }
    if (!EXT.test(name) || name === 'sw.js' || name === 'package.json' || name === 'vercel.json' || name === 'sitemap.xml') continue;
    if (name === 'og.png') continue;
    files.push('/' + relative(ROOT, p).split(sep).join('/'));
  }
})(ROOT);
files.sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(ROOT, f)));
const version = hash.digest('hex').slice(0, 10);
const precache = files.map(f => f.endsWith('/index.html') ? f.slice(0, -'index.html'.length) : f);

const swTemplate = readFileSync(join(ROOT, 'tools', 'sw.template.js'), 'utf8');
writeFileSync(join(ROOT, 'sw.js'), swTemplate
  .replace('__VERSION__', version)
  .replace('__PRECACHE__', JSON.stringify(precache, null, 0)));

console.log(`pages: ${pages}, precache: ${precache.length} files, sw version: ${version}`);
