/* MaRgames core — synthesized SFX + ambient music on one AudioContext, driven by global settings. */
import { settings } from './storage.js';

let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let music = null;

function cfg() { return settings.get(); }

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = cfg().volume;
  master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.35; musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Must be called from a user gesture at least once (iOS / autoplay policies). */
export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
  if (cfg().music) startMusic();
}

if (typeof window !== 'undefined') {
  const once = () => { unlockAudio(); window.removeEventListener('pointerdown', once, true); window.removeEventListener('keydown', once, true); };
  window.addEventListener('pointerdown', once, true);
  window.addEventListener('keydown', once, true);
  window.addEventListener('mg:settings', e => {
    if (master) master.gain.value = e.detail.volume;
    if (e.detail.music) { if (ctx) startMusic(); } else stopMusic();
  });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });
}

/** Play a tone. slide = end frequency. */
export function tone(freq, dur = 0.1, type = 'sine', vol = 0.15, slide = null, delay = 0) {
  if (!cfg().sound) return;
  const c = ensure(); if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(sfxBus);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export function noise(dur = 0.3, vol = 0.25, filter = 1200, delay = 0) {
  if (!cfg().sound) return;
  const c = ensure(); if (!c) return;
  const t0 = c.currentTime + delay;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(filter, t0);
  f.frequency.exponentialRampToValueAtTime(80, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus);
  s.start(t0); s.stop(t0 + dur);
}

const arp = (notes, step = 0.09, type = 'triangle', vol = 0.12, dur = 0.22) =>
  notes.forEach((n, i) => tone(n, dur, type, vol, null, i * step));

export const SFX = {
  click() { tone(660, 0.05, 'triangle', 0.07); },
  tap() { tone(520, 0.05, 'sine', 0.08); },
  move() { tone(300, 0.04, 'triangle', 0.05); },
  rotate() { tone(480, 0.06, 'sine', 0.07, 620); },
  drop() { tone(220, 0.12, 'square', 0.07, 110); },
  lock() { tone(180, 0.07, 'triangle', 0.07); },
  place() { tone(440, 0.08, 'triangle', 0.1); },
  place2() { tone(554, 0.08, 'triangle', 0.1); },
  score() { tone(880, 0.08, 'sine', 0.1); tone(1320, 0.1, 'sine', 0.08, null, 0.06); },
  coin() { tone(988, 0.06, 'square', 0.06); tone(1319, 0.14, 'square', 0.06, null, 0.06); },
  correct() { tone(784, 0.08, 'sine', 0.1); tone(1047, 0.12, 'sine', 0.09, null, 0.07); },
  wrong() { tone(196, 0.18, 'sawtooth', 0.06, 150); },
  hit() { tone(420, 0.06, 'square', 0.07, 280); },
  bounce() { tone(360, 0.04, 'triangle', 0.06); },
  hurt() { tone(300, 0.25, 'sawtooth', 0.08, 90); },
  explode() { noise(0.45, 0.3, 1600); tone(90, 0.35, 'sine', 0.15, 40); },
  shoot() { tone(1200, 0.08, 'square', 0.045, 500); },
  laser() { tone(1600, 0.12, 'sawtooth', 0.04, 300); },
  pop() { tone(700, 0.06, 'sine', 0.1, 1100); },
  slice() { noise(0.08, 0.12, 6000); tone(1400, 0.06, 'triangle', 0.04, 900); },
  whoosh() { noise(0.18, 0.08, 3000); },
  flip() { tone(760, 0.05, 'triangle', 0.06, 980); },
  match() { arp([659, 880, 1175], 0.06, 'sine', 0.09, 0.14); },
  tick() { tone(1000, 0.025, 'sine', 0.05); },
  thrust() { noise(0.12, 0.05, 700); },
  levelup() { arp([523, 659, 784, 1047, 1319], 0.07, 'triangle', 0.1, 0.2); },
  win() { arp([523, 659, 784, 1047], 0.11, 'triangle', 0.12, 0.35); },
  lose() { arp([392, 330, 262, 196], 0.13, 'sine', 0.1, 0.3); },
  over() { arp([440, 370, 311, 233], 0.12, 'triangle', 0.1, 0.3); },
  draw() { arp([440, 440], 0.18, 'triangle', 0.09, 0.25); },
  achievement() { arp([784, 988, 1175, 1568], 0.08, 'sine', 0.09, 0.3); },
};

export function sfx(name) { const f = SFX[name]; if (f) f(); }

/* ---------- ambient music: slow evolving pad ---------- */
const CHORDS = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]];

function startMusic() {
  const c = ensure(); if (!c || music) return;
  const out = c.createGain(); out.gain.value = 0.0001; out.connect(musicBus);
  out.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 3);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(out);
  const lfo = c.createOscillator(), lfoG = c.createGain();
  lfo.frequency.value = 0.07; lfoG.gain.value = 400; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
  const voices = [0, 1, 2].map(() => {
    const o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o1.type = 'sawtooth'; o2.type = 'triangle'; o2.detune.value = 7; g.gain.value = 0.05;
    o1.connect(g); o2.connect(g); g.connect(lp); o1.start(); o2.start();
    return [o1, o2];
  });
  let i = 0;
  const step = () => {
    const ch = CHORDS[i++ % CHORDS.length];
    voices.forEach(([a, b], k) => {
      a.frequency.setTargetAtTime(ch[k] / 2, c.currentTime, 1.5);
      b.frequency.setTargetAtTime(ch[k], c.currentTime, 1.5);
    });
  };
  step();
  const timer = setInterval(step, 8000);
  music = { out, voices, lfo, timer };
}

function stopMusic() {
  if (!music || !ctx) return;
  const m = music; music = null;
  clearInterval(m.timer);
  m.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
  setTimeout(() => { m.voices.flat().forEach(o => o.stop()); m.lfo.stop(); m.out.disconnect(); }, 1500);
}

export function haptic(ms = 15) {
  if (cfg().vibrate && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* ignore */ } }
}
