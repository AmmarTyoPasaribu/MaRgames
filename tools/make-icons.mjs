#!/usr/bin/env node
/* Renders the MaRgames planet logo to PNG (no dependencies): PWA icons, maskable icon and the OG image.
 * Usage: node tools/make-icons.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../assets/', import.meta.url));
mkdirSync(OUT + 'icons', { recursive: true });

/* ---------- tiny PNG encoder ---------- */
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- drawing helpers (colours as [r,g,b,a] 0..1) ---------- */
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, 1];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const over = (dst, src) => { const a = src[3] + dst[3] * (1 - src[3]); if (!a) return [0, 0, 0, 0]; return [0, 1, 2].map(i => (src[i] * src[3] + dst[i] * dst[3] * (1 - src[3])) / a).concat(a); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }

const CYAN = hex('#22d3ee'), PURPLE = hex('#7c5cff'), PINK = hex('#f472b6'), DEEP = hex('#05060f'), NAVY = hex('#151a33'), WHITE = [1, 1, 1, 1], GOLD = hex('#fbbf24');

/** Colour of the logo art at unit coordinates (u,v) in [-1,1], or null. */
function logo(u, v) {
  let col = null;
  const ang = -20 * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
  const ru = u * ca - v * sa, rv = u * sa + v * ca;          // rotated frame for the ring
  const ringD = Math.hypot(ru / 0.92, rv / 0.26);
  const onRing = Math.abs(ringD - 1) < 0.055;
  const pr = 0.6, pd = Math.hypot(u, v);
  if (onRing && rv < 0 && pd > pr) col = [...CYAN.slice(0, 3), 0.55];      // back half of ring
  if (pd < pr) {                                                             // planet
    const t = clamp((u + v) / (2 * pr) * 0.5 + 0.5, 0, 1);
    let c = t < 0.55 ? mix(CYAN, PURPLE, t / 0.55) : mix(PURPLE, PINK, (t - 0.55) / 0.45);
    const shade = clamp((u * 0.6 + v * 0.8) / pr, -1, 1);
    c = mix(c, DEEP, clamp(shade * 0.35, 0, 0.35));
    const edge = clamp((pr - pd) / 0.02, 0, 1);
    col = over(col || [0, 0, 0, 0], [...c.slice(0, 3), edge]);
    // R glyph
    const s = pr;
    const x = u / s, y = v / s;
    const th = 0.13;
    let d = segDist(x, y, -0.35, -0.5, -0.35, 0.52);
    d = Math.min(d, segDist(x, y, -0.35, -0.5, 0.05, -0.5), segDist(x, y, -0.35, 0.1, 0.05, 0.1), segDist(x, y, 0.02, 0.1, 0.42, 0.52));
    const bowl = Math.abs(Math.hypot(x - 0.05, y + 0.2) - 0.3);
    if (x >= 0.05) d = Math.min(d, bowl);
    if (d < th) col = over(col, [...WHITE.slice(0, 3), clamp((th - d) / 0.03, 0, 1)]);
  }
  if (onRing && (rv >= 0 || pd >= pr)) {
    const a = clamp((0.055 - Math.abs(ringD - 1)) / 0.02, 0, 1);
    col = over(col || [0, 0, 0, 0], [...CYAN.slice(0, 3), a]);
  }
  if (Math.hypot(u - 0.66, v + 0.72) < 0.06) col = over(col || [0, 0, 0, 0], GOLD);
  return col;
}

function render(w, h, { bg = 'square', art = { cx: 0.5, cy: 0.5, size: 0.42 }, stars = 0, ss = 3 } = {}) {
  const buf = Buffer.alloc(w * h * 4);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const starList = Array.from({ length: stars }, () => [rnd() * w, rnd() * h, 0.4 + rnd() * 1.4, 0.3 + rnd() * 0.6]);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const x = px + (sx + 0.5) / ss, y = py + (sy + 0.5) / ss;
      let c = [0, 0, 0, 0];
      if (bg) {
        const r = Math.hypot(x / w - 0.5, y / h - 0.35) * 1.4;
        let b = mix(NAVY, DEEP, clamp(r, 0, 1));
        const glow = clamp(1 - Math.hypot(x / w - 0.75, y / h - 0.2) * 2.2, 0, 1);
        b = mix(b, PURPLE, glow * 0.25);
        if (bg === 'rounded') {
          const rad = w * 0.22, qx = Math.max(Math.abs(x - w / 2) - (w / 2 - rad), 0), qy = Math.max(Math.abs(y - h / 2) - (h / 2 - rad), 0);
          b[3] = clamp((rad - Math.hypot(qx, qy)) * 1.2, 0, 1);
        }
        c = b;
        for (const [sx2, sy2, sr, sa] of starList) { const d = Math.hypot(x - sx2, y - sy2); if (d < sr) c = over(c, [1, 1, 1, sa * (1 - d / sr)]); }
      }
      const S = Math.min(w, h) * art.size;
      const l = logo((x - w * art.cx) / S, (y - h * art.cy) / S);
      if (l) c = over(c, l);
      acc = acc.map((v, i) => v + (i < 3 ? c[i] * c[3] : c[3]));
    }
    const n = ss * ss, a = acc[3] / n, o = (py * w + px) * 4;
    buf[o + 3] = Math.round(a * 255);
    for (let i = 0; i < 3; i++) buf[o + i] = a ? Math.round(clamp(acc[i] / n / a, 0, 1) * 255) : 0;
  }
  return png(w, h, buf);
}

writeFileSync(OUT + 'icons/icon-192.png', render(192, 192, { bg: 'rounded', stars: 10 }));
writeFileSync(OUT + 'icons/icon-512.png', render(512, 512, { bg: 'rounded', stars: 24 }));
writeFileSync(OUT + 'icons/icon-maskable-512.png', render(512, 512, { bg: 'square', stars: 24, art: { cx: 0.5, cy: 0.5, size: 0.33 } }));
writeFileSync(OUT + 'og.png', render(1200, 630, { bg: 'square', stars: 140, art: { cx: 0.72, cy: 0.5, size: 0.62 }, ss: 2 }));
console.log('icons written');
