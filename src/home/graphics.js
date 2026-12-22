// The pictures shown while searching. All share the little house's look: one solid white shape with soft corners,
// and four orange pieces that arrive one at a time. Drawn around (0,0) with the feet at y = 31.
import { cubic } from '../lib/motion.js';

export const NS = 'http://www.w3.org/2000/svg', OR = '#FF4A0D', SLOT = '#E3E3DF', FOLD = '#F1F1EE';
const { sin, PI, max } = Math, SLIDE = cubic(.6, -.12, .25, 1.18);   // leans back, whips across, overshoots
export const svgEl = (tag, parent, at = {}) => { const e = document.createElementNS(NS, tag); for (const a in at) e.setAttribute(a, at[a]); parent.appendChild(e); return e; };
export const set = (e, a) => { for (const n in a) e.setAttribute(n, a[n]); };
const put = (e, x, y, sx, sy = sx, r = 0) => set(e, { transform: `translate(${x} ${y}) rotate(${r}) scale(${sx} ${sy})` });
const HOME = 'M-7 7V-1.5L0 -8L7 -1.5V7Z';
const home = g => svgEl('path', g, { d: HOME, fill: OR, stroke: OR, 'stroke-width': 4, 'stroke-linejoin': 'round' });
const pulse = v => v > 0 && v < 1 ? sin(PI * v) : 0;

// `build(g)` returns draw({ show, lit, v, ms }): show(n) 0..1 presence of piece n, lit(n) whether it has turned orange,
// v(n) 0..1 progress of its little jump, ms time since this picture's turn started.
// `take` is how long one jump lasts and `land` when in it the piece touches down.
export const GRAPHICS = {
  // only the marker's icon now
  house: { d: 'M-40 31V-29L-47 -29L0 -69L47 -29L40 -29V31Z' },
  map: {
    name: 'Map', take: 340, land: .4, d: 'M-63 -45L-21 -57L21 -45L63 -57V19L21 31L-21 19L-63 31Z', at: [[-42, -22], [41, 0], [2, -30], [-8, 4]],
    build: g => {
      const folds = ['M-21 -63L21 -51V37L-21 25Z'].map(d => svgEl('path', g, { d, fill: FOLD })), P = GRAPHICS.map.at, h = P.map(() => home(g));
      return ({ show, lit, v, ms }) => {
        folds.forEach(f => { f.style.opacity = show(0); });
        // each one drops onto the paper: tall in the air, flat on contact
        P.forEach(([x, y], n) => { const p = v(n), a = p < 0 ? 0 : p < .4 ? p / .4 : 1, q = p > .4 && p < 1 ? sin(PI * (p - .4) / .6) : 0, s = lit(n) ? show(n) : 0; put(h[n], x, y + 7 - (1 - a) * (1 - a) * 26, s * (.8 + .2 * a) * (1 + q * .3), s * (1.3 - .3 * a) * (1 - q * .26)); });
      };
    }
  },
  lens: {
    name: 'Lens', take: 380, land: .55, d: 'M-8 -65A37 37 0 0 1 24 -9.5L48 14.5A9 9 0 0 1 35 27.5L11 3.5A37 37 0 1 1 -8 -65Z', at: [[-8, -28], [-8, -28], [-8, -28], [-8, -28]],
    build: g => {
      const id = 'lens' + Math.random().toString(36).slice(2), cp = svgEl('clipPath', g, { id }); svgEl('circle', cp, { r: 29 });
      const w = svgEl('g', g), glass = svgEl('circle', w, { r: 29, fill: SLOT }), c = svgEl('g', w, { 'clip-path': `url(#${id})` }), h = [0, 1, 2, 3].map(() => home(c));
      return ({ show, v, lit }) => {
        put(w, -8, -28, show(0)); let x = 0; for (let n = 1; n < 4; n++) { x += SLIDE(v(n)); }
        h.forEach((e, n) => { const near = max(0, 1 - Math.abs(n - x)); put(e, (n - x) * 56, 1, n || lit(0) ? 1.1 + near * .75 : 0, undefined, (x - n) * 9); });
      };
    }
  },
  list: {
    name: 'Checklist', take: 260, land: 0, d: 'M-38 -69H38V31H-38Z', at: [[-23, -54], [-23, -31], [-23, -8], [-23, 15]],
    build: g => {
      const W = [38, 28, 34, 24], bar = W.map(w => svgEl('rect', g, { x: 0, y: -3.5, width: w, height: 7, rx: 3.5, fill: SLOT })), dot = W.map(() => svgEl('circle', g, { r: 8.5, fill: SLOT })), tick = W.map(() => svgEl('path', g, { d: 'M-3.6 .2L-1 2.8L3.8 -2.6', fill: 'none', stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      return ({ show, lit, v }) => W.forEach((_, n) => { const y = -54 + n * 23, s = show(n), p = pulse(v(n)); put(bar[n], -7 + p * 4, y, s, s); put(dot[n], -23, y, s * (1 + p * .3)); set(dot[n], { fill: lit(n) ? OR : SLOT }); put(tick[n], -23, y, lit(n) ? s * Math.min(1, max(0, v(n)) * 2) * (1 + p * .4) : 0); });
    }
  }
};
export const PICTURES = ['list', 'lens', 'map'];
