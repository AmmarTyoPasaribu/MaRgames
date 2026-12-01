/* MaRgames core — crisp responsive canvas, swipe detection, hold-to-repeat buttons. */

/**
 * Create a canvas inside `container` with a fixed logical size (W×H) that is scaled to fit the
 * container while keeping its aspect ratio, rendered at devicePixelRatio for sharp output.
 * Draw in logical units; call view.toLocal(event) to map pointer coordinates.
 */
export function setupCanvas(container, W, H, { onResize, maxScale = 4, className = '' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'mg-canvas ' + className;
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const view = { canvas, ctx, W, H, scale: 1, dpr: 1 };

  function fit() {
    const r = container.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const scale = Math.min(r.width / view.W, r.height / view.H, maxScale);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    view.scale = scale; view.dpr = dpr;
    canvas.style.width = Math.floor(view.W * scale) + 'px';
    canvas.style.height = Math.floor(view.H * scale) + 'px';
    canvas.width = Math.round(view.W * scale * dpr);
    canvas.height = Math.round(view.H * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    onResize && onResize(view);
  }
  const ro = new ResizeObserver(fit);
  ro.observe(container);
  fit();

  view.resize = (w, h) => { view.W = w; view.H = h; fit(); };
  view.fit = fit;
  view.toLocal = (e) => {
    const p = e.touches ? e.touches[0] || e.changedTouches[0] : e;
    const r = canvas.getBoundingClientRect();
    return { x: (p.clientX - r.left) / r.width * view.W, y: (p.clientY - r.top) / r.height * view.H };
  };
  view.destroy = () => { ro.disconnect(); canvas.remove(); };
  return view;
}

/**
 * Swipe / tap detection with pointer events. cb(dir) where dir is 'up'|'down'|'left'|'right'.
 * Returns an unbind function.
 */
export function swipe(el, cb, { threshold = 24, onTap, onMove } = {}) {
  let sx = 0, sy = 0, id = null, fired = false, lastX = 0, lastY = 0;
  const down = e => {
    if (id !== null) return;
    id = e.pointerId; sx = lastX = e.clientX; sy = lastY = e.clientY; fired = false;
  };
  const move = e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (onMove) { onMove(e.clientX - lastX, e.clientY - lastY, e); lastX = e.clientX; lastY = e.clientY; }
    if (!fired && Math.max(Math.abs(dx), Math.abs(dy)) >= threshold && !onMove) {
      fired = true;
      cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), e);
    }
  };
  const up = e => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!fired) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) >= threshold) cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), e);
      else onTap && onTap(e);
    }
    id = null;
  };
  const cancel = e => { if (e.pointerId === id) id = null; };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  return () => {
    el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel);
  };
}

/** Fire fn immediately on press, then repeat while held (delay, then every `rate` ms). */
export function holdRepeat(btn, fn, { delay = 170, rate = 50 } = {}) {
  let t1 = 0, t2 = 0;
  const stop = () => { clearTimeout(t1); clearInterval(t2); };
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    btn.setPointerCapture && btn.setPointerCapture(e.pointerId);
    fn();
    stop();
    t1 = setTimeout(() => { t2 = setInterval(fn, rate); }, delay);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, stop));
  return stop;
}

/** Hold state for a button (e.g. thrust): onChange(true/false). */
export function holdState(btn, onChange) {
  const on = e => { e.preventDefault(); btn.setPointerCapture && btn.setPointerCapture(e.pointerId); btn.classList.add('held'); onChange(true); };
  const off = () => { btn.classList.remove('held'); onChange(false); };
  btn.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, off));
}

/** Rounded rect path helper (works where ctx.roundRect is missing). */
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Shared space palette for canvas games (resolved from CSS custom properties). */
export function palette() {
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  return {
    bg: v('--canvas-bg') || '#070918', grid: v('--canvas-grid') || 'rgba(255,255,255,.05)',
    text: v('--star-100') || '#e8ebff', dim: v('--star-400') || '#8d93b8',
    nebula: '#7c5cff', plasma: '#22d3ee', aurora: '#f472b6', solar: '#fbbf24', ok: '#34d399', bad: '#f87171',
  };
}

/** Draw a static starry background into a canvas context. */
export function starBackdrop(ctx, W, H, seed = 1, count = 60) {
  let a = seed;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = `rgba(232,235,255,${0.15 + r() * 0.45})`;
    ctx.fillRect(r() * W, r() * H, 1 + r() * 1.2, 1 + r() * 1.2);
  }
}
