#!/usr/bin/env node
/* Smoke test every page in headless Chrome via the DevTools protocol (no dependencies).
 * For each page and viewport: load, start the first mode, send some input, collect JS errors, save a screenshot.
 * Usage: node tools/smoke.mjs [ids...|all] [--shots DIR] [--port 5173]
 * Requires the local server: node tools/serve.mjs 5173
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const SHOTS = opt('--shots', join(tmpdir(), 'mg-shots'));
const PORT = opt('--port', '5173');
const ONLY_VP = opt('--vp', '');
mkdirSync(SHOTS, { recursive: true });
const BASE = `http://localhost:${PORT}`;
const { GAMES } = await import(new URL('../core/games.js', import.meta.url));
let targets = args.length && args[0] !== 'all' ? args : ['hub', 'about', ...GAMES.map(g => g.id)];
targets = targets.filter(id => id === 'hub' || id === 'about' || existsSync(new URL(`../${id}/game.js`, import.meta.url)));

const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'mg-chrome-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getJSON(url, method = 'GET') {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(url, { method }); return await r.json(); } catch { await sleep(200); }
  }
  throw new Error('chrome not reachable');
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map(), listeners = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else listeners.forEach(l => l(m));
  };
  return new Promise(res => ws.onopen = () => res({
    send: (method, params = {}) => new Promise((res2, rej) => { const i = ++id; pending.set(i, { res: res2, rej }); ws.send(JSON.stringify({ id: i, method, params })); }),
    on: fn => listeners.push(fn),
    close: () => ws.close(),
  }));
}

const VIEWPORTS = [
  { name: 'mobile', width: 360, height: 640, dpr: 2, mobile: true },
  { name: 'desktop', width: 1366, height: 768, dpr: 1, mobile: false },
].filter(v => !ONLY_VP || v.name === ONLY_VP);

const results = [];
await getJSON('http://127.0.0.1:9333/json/version');
for (const id of targets) {
  for (const vp of VIEWPORTS) {
    const tab = await getJSON('http://127.0.0.1:9333/json/new?about:blank', 'PUT');
    const c = await connect(tab.webSocketDebuggerUrl);
    const errors = [];
    c.on(m => {
      if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 3).join(' | '));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE ' + m.params.args.map(a => a.value ?? a.description).join(' '));
      if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('LOG ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
    });
    await c.send('Runtime.enable'); await c.send('Log.enable'); await c.send('Page.enable');
    await c.send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr, mobile: vp.mobile });
    if (vp.mobile) await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const path = id === 'hub' ? '/' : `/${id}/`;
    await c.send('Page.navigate', { url: BASE + path });
    await sleep(1400);
    const evalJs = async expr => (await c.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
    if (id !== 'hub' && id !== 'about') {
      await c.send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(join(SHOTS, `${id}-${vp.name}-intro.png`), Buffer.from(s.data, 'base64')));
      await evalJs(`(document.querySelector('.mode-btn')||{click(){}}).click()`);
      await sleep(900);
      const box = await evalJs(`(()=>{const r=document.querySelector('.stage').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}})()`);
      for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', ' ', 'ArrowDown']) {
        await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ' ': 32 }[key] });
        await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key === ' ' ? 'Space' : key });
        await sleep(120);
      }
      if (box) {
        for (const [dx, dy] of [[0, 0], [-0.25, -0.25], [0.25, 0.2], [0.1, -0.3]]) {
          const x = box.x + dx * box.w, y = box.y + dy * box.h;
          await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
          await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
          await sleep(250);
        }
      }
      await sleep(800);
    }
    const layout = await evalJs(`(()=>{const de=document.documentElement;return {overflowX: de.scrollWidth>innerWidth+1, sw: de.scrollWidth}})()`);
    if (layout && layout.overflowX) errors.push(`LAYOUT horizontal overflow (${layout.sw}px > ${vp.width}px)`);
    const shot = await c.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(SHOTS, `${id}-${vp.name}.png`), Buffer.from(shot.data, 'base64'));
    results.push({ id, vp: vp.name, errors });
    c.close();
    await fetch(`http://127.0.0.1:9333/json/close/${tab.id}`).catch(() => {});
  }
}
chrome.kill();
let bad = 0;
for (const r of results) {
  if (r.errors.length) { bad++; console.log(`✗ ${r.id} [${r.vp}]`); r.errors.slice(0, 6).forEach(e => console.log('    ' + e.slice(0, 300))); }
  else console.log(`✓ ${r.id} [${r.vp}]`);
}
console.log(`\n${results.length - bad}/${results.length} clean · screenshots in ${SHOTS}`);
process.exit(bad ? 1 : 0);
