import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { CORE_STRINGS } from '../core/strings.js';
import { GAMES } from '../core/games.js';

const configs = {};
globalThis.__mgBoot = cfg => { configs[cfg.id] = cfg; };

test('core dictionary has the same keys in EN and ID', () => {
  const en = Object.keys(CORE_STRINGS.en), id = Object.keys(CORE_STRINGS.id);
  assert.deepEqual(en.filter(k => !id.includes(k)), [], 'missing in ID');
  assert.deepEqual(id.filter(k => !en.includes(k)), [], 'missing in EN');
});

test('registry: 40 games, each with a page folder and EN/ID name + description', () => {
  assert.equal(GAMES.length, 40);
  assert.equal(new Set(GAMES.map(g => g.id)).size, 40);
  for (const g of GAMES) {
    assert.ok(existsSync(new URL(`../${g.id}/game.js`, import.meta.url)), `${g.id}/game.js`);
    for (const f of ['name', 'desc']) for (const l of ['en', 'id']) assert.ok(g[f][l], `${g.id}.${f}.${l}`);
  }
});

for (const g of GAMES) {
  test(`${g.id}: EN/ID keys match and every referenced key exists`, async () => {
    await import(`../${g.id}/game.js`);
    const cfg = configs[g.id];
    assert.ok(cfg, 'boot() was called');
    const s = cfg.strings || { en: {}, id: {} };
    const en = Object.keys(s.en || {}), id = Object.keys(s.id || {});
    assert.deepEqual(en.filter(k => !id.includes(k)), [], 'missing in ID');
    assert.deepEqual(id.filter(k => !en.includes(k)), [], 'missing in EN');
    const known = k => k in (s.en || {}) || k in CORE_STRINGS.en;
    const refs = [];
    const lab = l => { if (typeof l === 'string') refs.push(l); };
    (cfg.modes || []).forEach(m => { lab(m.label); lab(m.sub); });
    (cfg.hud || []).forEach(h => lab(h.label));
    (cfg.options || []).forEach(o => { lab(o.label); (o.choices || []).forEach(c => lab(c.label)); });
    (cfg.howTo || []).forEach(lab);
    assert.deepEqual(refs.filter(k => !known(k)), [], 'unknown keys');
  });
}
