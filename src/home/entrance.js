// How the plants come in when the page opens. Each way only changes how far a plant has come: how long its stem is, how it is bent at the
// root and towards the tip, and how open its leaves are. The plant itself is drawn as always, so an entrance costs no more than the wind does.
import { sin, cos, PI, abs, exp, max, min, hypot, clamp, lerp, smooth, hash, turn, sign } from './kit.js';

export const ENTRANCES = ['Slide (now)', 'Grow', 'Gust', 'Unroll', 'Spring', 'Blown in'], LAST = 3.4;   // by then every plant stands
const out = u => 1 - (1 - clamp(u, 0, 1)) ** 3, pop = u => { u = clamp(u, 0, 1) - 1; return max(0, 1 + 2.4 * u ** 3 + 1.4 * u * u); };
const swing = (t, slow, fast) => exp(-slow * t) * cos(fast * t);

/** Where plant p stands t seconds after the page opened; x and y are its place on the page from 0 to 1. false is not there yet, null is done.
 *  len, front: the length of the stem and the part of it that is out. root, whip, curl: turns at the root, more and more towards the tip, and as a
 *  spiral. open(u): the size of a leaf at u along the stem, blade: of those at the root, wide: how flat a big leaf lies open. fly: leaves still in the air. */
export function enter(way, p, t, x, y) {
  const h = hash(p.n, 61), m = p.k > .5 ? 1 : -1, still = { len: 1, front: 1, root: 0, whip: 0, curl: 0, open: () => 1, blade: 1, wide: 1, fly: null };
  if (way === 1) {   // the stem runs out from the root and the leaves pop open behind its tip
    t -= .05 + .6 * h; if (t <= 0) return false; if (t > 1.9) return null; const e = out(t / 1.25), front = e * 1.32;
    return { ...still, len: .72 + .28 * e, front: min(1, front), whip: m * .7 * swing(t, 2.6, 5) * smooth(t * 5), open: u => pop((front - u) / .32), blade: e, wide: .25 + .75 * smooth((t - .15) / .9) };
  }
  if (way === 2) {   // they lie flat against the edge until one gust runs across the page and lifts them, past upright and back
    t -= .12 + .85 * x + .14 * h; if (t <= 0) return false; if (t > 2.3) return null;
    const down = abs(cos(p.a)) > .7 ? PI / 2 : PI, lay = clamp(turn(p.a, down), -1.35, 1.35);
    return { ...still, len: lerp(.12, 1, out(t / .55)), root: lay * swing(t, 3, 5.4), whip: lay * 1.1 * swing(max(0, t - .1), 2.5, 5.4), open: u => .3 + .7 * smooth((t - .1 - .2 * u) / .4), wide: .4 + .6 * smooth(t / .5) };
  }
  if (way === 3) {   // rolled up like a young fern, and unrolling
    t -= .05 + .35 * h + .3 * abs(x - .5); if (t <= 0) return false; if (t > 1.9) return null; const e = smooth(t / 1.5), late = 1 - e;
    return { ...still, len: .3 + .7 * out(t / 1.1), curl: m * 6.6 * late ** 1.25, whip: -m * .22 * sin(PI * clamp((t - 1) / .9, 0, 1)), open: u => .12 + .88 * smooth((e * 1.5 - u * .75) / .55), blade: .15 + .85 * e, wide: .2 + .8 * e };
  }
  if (way === 4) {   // shot out of the edge, from the middle of the page to the corners, too far and back again
    t -= .04 + .75 * hypot(x - .5, (y - .5) * .6) + .1 * h; if (t <= 0) return false; if (t > 1.7) return null; const e = 1 - swing(t, 5.2, 10.5);
    return { ...still, len: max(.02, e), root: m * .16 * exp(-3.6 * t) * sin(12 * t), whip: m * .75 * exp(-3.2 * t) * sin(12 * t - .8), open: u => clamp(1 - swing(max(0, t - .05 - .1 * u), 5.5, 10), 0, 1.25), wide: clamp(e, .3, 1.15) };
  }
  // bare stems come up first, then the wind brings the leaves and each one lands on its place
  t -= .02 + .25 * h; if (t <= 0) return false; if (t > 2.6) return null; const e = out(t / .7);
  return { ...still, len: .8 + .2 * e, front: e, whip: .3 * swing(t, 1.7, 4.6) * -sin(p.a), blade: out((t - .3) / .8), open: u => smooth((t - .75 - .5 * u) / .35), fly: j => {
    const q = hash(p.n, 200 + j), a = clamp((t - .15 - .6 * q - .25 * x) / (.85 + .3 * hash(j, 7)), 0, 1), o = 1 - a; if (a <= 0) return null; if (a >= 1) return [0, 0, 0, 1];
    return [-(500 + 700 * q) * o ** 1.7, (sin(o * 5 + q * 6) * 90 + (q - .5) * 240) * o, (q - .5) * 14 * o * o, .45 + .55 * a];
  } };
}

/** How far a loose leaf still is from its place, in px, for the ways that come with wind. */
export const drift = (way, i, t, w) => way !== 2 && way !== 5 ? 0 : -(w * .55 + 260) * (1 - out((t - .1 - .5 * hash(i, 71)) / 1.3)) ** 1.3;
