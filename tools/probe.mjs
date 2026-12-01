#!/usr/bin/env node
/* Debug helper: open a page in headless Chrome, optionally click a selector, evaluate an expression, save a screenshot.
 * Usage: node tools/probe.mjs <path> "<js expression>" [--click sel] [--wait ms] [--mobile] [--shot file.png] */
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const a = process.argv.slice(2);
const flag = (n, d) => { const i = a.indexOf(n); if (i < 0) return d; const v = a[i + 1]; a.splice(i, 2); return v; };
const bool = n => { const i = a.indexOf(n); if (i < 0) return false; a.splice(i, 1); return true; };
const click = flag('--click', ''), wait = +flag('--wait', '900'), shot = flag('--shot', ''), mobile = bool('--mobile');
const [path, expr = '1'] = a;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9334', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'mgp-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tab;
for (let i = 0; i < 50 && !tab; i++) { try { tab = await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json(); } catch { await sleep(200); } }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m.result || m.error); } else if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + m.params.exceptionDetails.exception?.description); else if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.type + ' ' + m.params.args.map(x => x.value ?? x.description).join(' ')); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', mobile ? { width: 360, height: 640, deviceScaleFactor: 2, mobile: true } : { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: 'http://localhost:5173/' + path.replace(/^\/+/, '') });
await sleep(1200);
if (click) { for (const sel of click.split('|')) { await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(sel)})?.click()` }); await sleep(300); } }
await sleep(wait);
const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
console.log(JSON.stringify(r.result?.value ?? r.result ?? r, null, 1));
if (logs.length) console.log(logs.join('\n'));
if (shot) { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(shot, Buffer.from(s.data, 'base64')); }
ws.close(); chrome.kill(); process.exit(0);
