/* MaRgames core — SVG art: UI icon sprite, per-game planet icons, logo mark. */

const UI_ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  play: '<path d="M7 4.5v15l12.5-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  restart: '<path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3"/><path d="M3 4v5h5"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  settings: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  shuffle: '<path d="M3 7h3c4 0 6 10 10 10h5M18 14l3 3-3 3M3 17h3c1.5 0 2.7-1.3 3.7-3M14.3 10c1-1.7 2.2-3 3.7-3h3M18 4l3 3-3 3"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.5-6.5 8-6.5s7 2 8 6.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6"/>',
  calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  rocket: '<path d="M12 15l-3-3c1-5 4-8 10-9-1 6-4 9-9 10z"/><path d="M9 12l-4 1-2 3 4 1M12 15l-1 4 3 2 1-4"/><circle cx="15" cy="9" r="1.2"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3.5a1.5 1.5 0 0 1 2.6-1.5L8 15"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
};

export function iconSprite() {
  return '<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' +
    Object.entries(UI_ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('') + '</svg>';
}

/** Inline icon referencing the sprite. */
export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
}

const W = '#fff';
const GLYPHS = {
  minesweeper: `<circle cx="32" cy="33" r="7" fill="${W}"/><path d="M32 21v5M32 40v5M20 33h5M39 33h5M23.5 24.5l3.5 3.5M37 38l3.5 3.5M40.5 24.5L37 28M27 38l-3.5 3.5"/>`,
  tictactoe: '<path d="M19 19l11 11M30 19L19 30"/><circle cx="39" cy="39" r="6.5"/>',
  snake: `<path d="M18 42c5-9 11-1 16-8s7-12 12-8"/><circle cx="46" cy="26" r="2.6" fill="${W}"/>`,
  tetris: `<g fill="${W}" stroke="none"><rect x="20" y="24" width="7.5" height="7.5" rx="1.5"/><rect x="28.5" y="24" width="7.5" height="7.5" rx="1.5"/><rect x="37" y="24" width="7.5" height="7.5" rx="1.5"/><rect x="28.5" y="32.5" width="7.5" height="7.5" rx="1.5"/></g>`,
  flappybird: `<path d="M42 18v11M42 38v9"/><circle cx="25" cy="33" r="5.5" fill="${W}"/><path d="M31 33h4"/>`,
  '2048': `<text x="32" y="38" text-anchor="middle" font-family="Space Grotesk,system-ui,sans-serif" font-weight="700" font-size="14" fill="${W}" stroke="none">2048</text>`,
  sudoku: '<rect x="19" y="19" width="26" height="26" rx="2"/><path d="M27.7 19v26M36.3 19v26M19 27.7h26M19 36.3h26" stroke-width="1.4"/>',
  wordle: `<rect x="17" y="26" width="9" height="11" rx="1.5" fill="${W}"/><rect x="27.5" y="26" width="9" height="11" rx="1.5"/><rect x="38" y="26" width="9" height="11" rx="1.5"/>`,
  breakout: `<path d="M18 21h8M28 21h8M38 21h8M23 27h8M33 27h8M24 44h16"/><circle cx="34" cy="37" r="2.6" fill="${W}"/>`,
  mathquiz: '<path d="M18 26h10M23 21v10M36 26h10M18 40h10M36 37h10M36 43h10"/>',
  typingspeed: '<rect x="16" y="23" width="32" height="19" rx="3"/><path d="M21 29h0M27 29h0M33 29h0M39 29h0M43 29h0M22 36h20" stroke-width="2.8"/>',
  pong: `<path d="M19 24v16M45 24v16M32 18v4M32 26v4M32 34v4M32 42v4" /><circle cx="27" cy="30" r="2.6" fill="${W}"/>`,
  memorymatch: '<rect x="17" y="21" width="15" height="21" rx="2.5" transform="rotate(-8 24 31)"/><rect x="31" y="22" width="15" height="21" rx="2.5" transform="rotate(8 38 32)"/>',
  spaceinvaders: `<path d="M24 24l3 3h10l3-3M22 30h20v6H22zM25 36l-3 5M39 36l3 5" /><circle cx="28" cy="32" r="1" fill="${W}"/><circle cx="36" cy="32" r="1" fill="${W}"/>`,
  fruitninja: '<path d="M22 36a10 10 0 0 0 18-6"/><path d="M24 30a10 10 0 0 1 18 4"/><path d="M16 46L48 18" stroke-width="2"/>',
  connectfour: `<circle cx="25" cy="26" r="5" fill="${W}"/><circle cx="39" cy="26" r="5"/><circle cx="25" cy="40" r="5"/><circle cx="39" cy="40" r="5" fill="${W}"/>`,
  whackamole: '<ellipse cx="32" cy="43" rx="13" ry="3.5"/><path d="M24 42v-8a8 8 0 0 1 16 0v8"/><path d="M28 26l-3-6M36 26l3-6"/><circle cx="29" cy="35" r="1" fill="#fff"/><circle cx="35" cy="35" r="1" fill="#fff"/>',
  asteroids: '<path d="M20 26l7-7 9 2 6 7-2 9-8 5-9-3-4-7z"/><path d="M44 44l4-9 2 9-3-1.5z" fill="#fff"/>',
  moonlanding: '<path d="M26 22h12v10H26zM27 32l-5 8M37 32l5 8M19 40h6M39 40h6"/><path d="M30 35l2 6 2-6" stroke-width="1.8"/>',
  solitaire: '<rect x="20" y="17" width="22" height="30" rx="3"/><path d="M31 25l2.2 4.5 5 .7-3.6 3.5.9 5L31 36.4l-4.5 2.3.9-5-3.6-3.5 5-.7z" fill="#fff" stroke-width="1"/>',
  chess: '<path d="M22 44h20M24 40h16l-2-12 4-6-5 2-5-6-5 6-5-2 4 6z"/>',
  checkers: `<ellipse cx="32" cy="38" rx="12" ry="4.5"/><path d="M20 38v-4M44 38v-4"/><ellipse cx="32" cy="30" rx="12" ry="4.5" fill="${W}"/>`,
  reversi: `<circle cx="32" cy="32" r="12"/><path d="M32 20a12 12 0 0 1 0 24z" fill="${W}"/>`,
  signalecho: '<path d="M30 20a12 12 0 0 0-10 10h10zM34 20a12 12 0 0 1 10 10H34zM30 44a12 12 0 0 1-10-10h10zM34 44a12 12 0 0 0 10-10H34z"/>',
  hangman: '<circle cx="32" cy="30" r="11"/><path d="M25 29a7 5 0 0 1 14 0v2H25z" fill="#fff"/><path d="M25 41l-3 6M39 41l3 6"/>',
  runner: '<path d="M18 44h28M24 22l8 8-8 8M34 22l8 8-8 8"/>',
  stacker: `<rect x="20" y="38" width="24" height="7" rx="1.5"/><rect x="23" y="29" width="20" height="7" rx="1.5"/><rect x="26" y="20" width="16" height="7" rx="1.5" fill="${W}"/>`,
  bubbleshooter: `<circle cx="25" cy="24" r="5.5"/><circle cx="37" cy="24" r="5.5" fill="${W}"/><circle cx="31" cy="34" r="5.5"/><path d="M31 48v-5"/>`,
  match3: '<path d="M18 30l5-6 5 6-5 6zM27 30l5-6 5 6-5 6zM36 30l5-6 5 6-5 6z"/>',
  nonogram: `<rect x="20" y="20" width="24" height="24" rx="2"/><g fill="${W}" stroke="none"><rect x="20" y="20" width="8" height="8"/><rect x="28" y="28" width="8" height="8"/><rect x="36" y="20" width="8" height="8"/><rect x="36" y="36" width="8" height="8"/></g>`,
  slide15: `<rect x="19" y="19" width="12" height="12" rx="2" fill="${W}"/><rect x="33" y="19" width="12" height="12" rx="2"/><rect x="19" y="33" width="12" height="12" rx="2"/><path d="M35 39h8M40 36l3 3-3 3"/>`,
  lightsout: `<path d="M32 21l3 6.5 7 .8-5.2 4.8 1.4 6.9L32 36.6 25.8 40l1.4-6.9L22 28.3l7-.8z" fill="${W}"/><path d="M32 14v3M48 30h-3M16 30h3"/>`,
  wordsearch: '<circle cx="29" cy="29" r="9"/><path d="M36 36l9 9M25 29h8"/>',
  battleship: '<path d="M16 38h32l-5 7H21zM24 38v-6h12v6M30 32v-7"/><path d="M42 20v4M40 22h4"/>',
  dotsboxes: `<g fill="${W}" stroke="none"><circle cx="21" cy="21" r="2.2"/><circle cx="32" cy="21" r="2.2"/><circle cx="43" cy="21" r="2.2"/><circle cx="21" cy="32" r="2.2"/><circle cx="32" cy="32" r="2.2"/><circle cx="43" cy="32" r="2.2"/><circle cx="21" cy="43" r="2.2"/><circle cx="32" cy="43" r="2.2"/><circle cx="43" cy="43" r="2.2"/></g><path d="M21 21h11v11H21zM32 32h11"/>`,
  congklak: '<rect x="14" y="24" width="36" height="16" rx="8"/><circle cx="24" cy="29" r="1.8" fill="#fff"/><circle cx="32" cy="29" r="1.8" fill="#fff"/><circle cx="40" cy="29" r="1.8" fill="#fff"/><circle cx="24" cy="35" r="1.8"/><circle cx="32" cy="35" r="1.8"/><circle cx="40" cy="35" r="1.8"/>',
  cargobay: '<rect x="21" y="21" width="22" height="22" rx="2"/><path d="M21 21l22 22M43 21L21 43"/>',
  orbitdefense: '<rect x="27" y="27" width="10" height="10" rx="1.5"/><path d="M17 26h8v12h-8zM39 26h8v12h-8zM32 27v-7"/><circle cx="32" cy="18" r="2"/>',
  reflexlab: `<path d="M34 17L22 34h9l-2 13 13-18h-9z" fill="${W}"/>`,
  powergrid: `<path d="M20 22h10v20h14M30 32h8"/><circle cx="20" cy="22" r="3" fill="${W}"/><circle cx="44" cy="42" r="3"/><circle cx="38" cy="32" r="3"/>`,
};

/** Planet-style icon for a game. */
let iconSeq = 0;
export function gameIcon(game, size = 64) {
  const id = game.id, c = game.color || '#7c5cff';
  const gid = 'pg-' + id + '-' + (++iconSeq);
  return `<svg class="game-icon" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">` +
    `<defs><radialGradient id="${gid}" cx="34%" cy="28%" r="78%"><stop offset="0" stop-color="${c}"/><stop offset=".6" stop-color="${c}" stop-opacity=".38"/><stop offset="1" stop-color="${c}" stop-opacity=".08"/></radialGradient></defs>` +
    `<circle cx="32" cy="32" r="27" fill="url(#${gid})"/>` +
    `<ellipse cx="32" cy="32" rx="31" ry="8.5" fill="none" stroke="${c}" stroke-opacity=".55" stroke-width="1.5" transform="rotate(-20 32 32)"/>` +
    `<g fill="none" stroke="${W}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${GLYPHS[id] || ''}</g></svg>`;
}

/** MaRgames logo mark: ringed planet with an R-orbit. */
export function logoMark(size = 36) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">` +
    '<defs><linearGradient id="lg-planet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset=".55" stop-color="#7c5cff"/><stop offset="1" stop-color="#f472b6"/></linearGradient></defs>' +
    '<path d="M6 40a29 9 -20 0 0 52 -16" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" opacity=".55"/>' +
    '<circle cx="32" cy="32" r="20" fill="url(#lg-planet)"/>' +
    '<path d="M25 42V22h8a6 6 0 0 1 0 12h-8M32 34l7 8" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M58 24a29 9 -20 0 1 -45 23" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="53" cy="12" r="2" fill="#fbbf24"/></svg>';
}

/** Astronaut avatar (helmet) in a colour. */
export const AVATAR_COLORS = ['#7c5cff', '#22d3ee', '#f472b6', '#fbbf24', '#34d399', '#f87171', '#60a5fa', '#e2e8f0'];
export function avatar(i = 0, size = 40) {
  const c = AVATAR_COLORS[i % AVATAR_COLORS.length];
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${c}" opacity=".22"/>` +
    `<circle cx="20" cy="18" r="11" fill="#e8ebff"/><rect x="12" y="13" width="16" height="10" rx="5" fill="${c}"/>` +
    `<path d="M15 16.5a4 2.5 0 0 1 5-1.5" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M9 38c1-6 5-9 11-9s10 3 11 9" fill="#e8ebff"/></svg>`;
}
