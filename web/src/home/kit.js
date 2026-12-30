// Small tools shared by the backgrounds: repeatable randomness, noise, colour steps, off-screen sheets.
import { clamp, lerp } from '../lib/motion.js';
export { clamp, lerp };
export const { sin, cos, PI, max, min, abs, exp, floor, ceil, hypot, sqrt, atan2, round, sign } = Math, TAU = PI * 2;
export const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7) * 43758.5453; return s - floor(s); };
export const n1 = x => { const i = floor(x), f = smooth(x - i); return lerp(hash(i), hash(i + 1), f) * 2 - 1; };   // about -1..1
export const turn = (from, to) => atan2(sin(to - from), cos(to - from));   // the short way round
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, v) => { const A = rgb(a), B = rgb(b); return '#' + A.map((x, i) => round(lerp(x, B[i], v)).toString(16).padStart(2, '0')).join(''); };
export const BG = '#F2F2F0', OR = '#FF4A0D', INK = '#2B2A28';
// ready-made colour steps, so no strings are built while drawing
export const ramp = (from, to, n = 32) => { const R = Array.from({ length: n + 1 }, (_, i) => mix(from, to, i / n)); return v => R[clamp(round(v * n), 0, n)]; };
export const sheet = (w, h) => { const v = document.createElement('canvas'); v.width = ceil(w); v.height = ceil(h); return [v, v.getContext('2d')]; };
// how much of the middle the content needs, as an ellipse: below 1 is inside it
export const middle = (x, y, w, h) => hypot((x - w / 2) / min(w * .46, 500), (y - h / 2) / min(h * .4, 300));
