#!/usr/bin/env node
/* Scaffold a new game: node tools/new-game.mjs <id> [category]
 * Creates <id>/game.js + <id>/game.css from a template, adds a registry entry to core/games.js,
 * then run `node tools/build.mjs` to generate the page. */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const [id, cat = 'casual'] = process.argv.slice(2);
if (!id || !/^[a-z0-9]+$/.test(id)) { console.error('usage: node tools/new-game.mjs <id: lowercase letters/digits> [category]'); process.exit(1); }
const dir = `${ROOT}${id}`;
if (existsSync(`${dir}/game.js`)) { console.error(`${id}/game.js already exists`); process.exit(1); }
mkdirSync(dir, { recursive: true });

writeFileSync(`${dir}/game.js`, `/* ${id} — describe the game here. */
import { boot } from '../core/shell.js';

boot({
  id: '${id}',
  strings: {
    en: { '${id}.h1': 'How to play, step 1.' },
    id: { '${id}.h1': 'Cara main, langkah 1.' },
  },
  modes: [{ id: 'normal', label: 'mode.normal' }],
  hud: [{ id: 'score', label: 'hud.score' }],
  howTo: ['${id}.h1'],
  create(api) {
    const W = 400, H = 400;
    const view = api.canvas(W, H);
    const ctx = view.ctx;
    let score = 0;
    api.loop(dt => {
      // update game state here (dt in seconds, pauses automatically)
    }, () => {
      ctx.fillStyle = '#070918'; ctx.fillRect(0, 0, W, H);
    });
    view.canvas.addEventListener('pointerdown', () => { if (!api.isPlaying()) return; score++; api.hud('score', score); api.sfx('tap'); });
    // call api.end({ score, won }) when the round is over
    return {};
  },
});
`);
writeFileSync(`${dir}/game.css`, `/* styles for ${id} */\n`);

const reg = `${ROOT}core/games.js`;
const src = readFileSync(reg, 'utf8');
const entry = `  { id: '${id}', cat: '${cat}', color: '#7c5cff', kind: 'score', added: 3,
    name: { en: 'TODO ${id}', id: 'TODO ${id}' },
    desc: { en: 'TODO description', id: 'TODO deskripsi' } },
];`;
writeFileSync(reg, src.replace(/\n\];/, `\n${entry}`));
console.log(`Created ${id}/game.js and ${id}/game.css, registered in core/games.js.
Next: fill in the name/description/colour in core/games.js, add an icon glyph in core/art.js (GLYPHS),
then run: node tools/build.mjs && node --test "tests/*.test.mjs"`);
