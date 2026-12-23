// How the empty page gives way to the map: the old front page's "Architectural Grid Tiles", with its own grid, order, easings and timing.
// A hole opens in the middle of every tile and grows until the tile is gone, while a faint frame grows with it and fades. The one change:
// the grid and the order are counted from the point the marker stands on (its tip). The curtain is our page colour.
import { max, hypot, clamp } from './kit.js';
import { cubic, play } from '../lib/motion.js';

const COLS = 8, ROWS = 6, SPREAD = 600, HOLE = 430, FRAME = 410, grow = cubic(.22, 1.15, .36, 1), fade = cubic(0, 0, .58, 1);
export const MS = 1080;                                  // the page is gone
// The grid is laid so that one tile has its middle exactly on the point. That tile opens first, so the map comes out of the point itself.
const order = (w, h, x, y) => {
  const a = w / COLS, b = h / ROWS, L = [], from = (v, d) => { const f = ((v - d / 2) % d + d) % d; return f ? f - d : 0; };
  for (let t = from(y, b); t < h; t += b) for (let l = from(x, a); l < w; l += a) {
    const far = hypot(l + a / 2 - x, t + b / 2 - y); L.push({ l, t, score: far < 1 ? 0 : far + Math.random() * 40 - 20 });
  }
  const top = max(...L.map(p => p.score)) || 1; L.forEach(p => { p.late = p.score / top * SPREAD; }); return { a, b, L };
};

/** Cuts the holes out of what is already on the canvas, `t` ms after the tiles set off. `open` keeps the order of one run. */
export function tiles(c, w, h, open) {
  const { x, y, t } = open, { a, b, L } = open.grid ??= order(w, h, x, y);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  for (const { l, t: top, late } of L) { const u = (t - late) / HOLE; if (u <= 0) continue; const s = u >= 1 ? 1.03 : 1.03 * grow(u), W = (a + 1) * s, H = (b + 1) * s; c.fillRect(l + a / 2 - W / 2, top + b / 2 - H / 2, W, H); }
  c.globalCompositeOperation = 'source-over'; c.lineWidth = 1; c.strokeStyle = '#1E1E19';
  for (const { l, t: top, late } of L) { const u = (t - late) / FRAME; if (u <= 0 || u >= 1) continue; const e = fade(clamp(u, 0, 1)), s = .5 + .5 * e; c.globalAlpha = .14 * .72 * (1 - e); c.strokeRect(l + a * (1 - s) / 2, top + b * (1 - s) / 2, a * s, b * s); }
  c.globalAlpha = 1;
}

/** The map settles while it is uncovered. */
export const settle = (el, x, y, pace) => { if (!el) return; el.style.transformOrigin = `${x}px ${y}px`; play(el, [{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 1150 / pace, easing: 'cubic-bezier(.22,1,.36,1)' }); };
