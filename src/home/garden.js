// Windy day. Plants grow in from every side and stop short of the content. They stand in four depths, and every depth mixes
// pale, strong and dark ones. Loose leaves fly between the depths.
import { HANG, RISE, SIDE, LEAF, SHAPES, plant, blade } from './plants.js';
import { sin, cos, PI, TAU, max, min, abs, exp, floor, ceil, hypot, sqrt, atan2, clamp, lerp, smooth, hash, n1, turn, mix, middle, sheet, sign } from './kit.js';

const sized = make => { let W0 = 0, H0 = 0; return (w, h, S) => { if (abs(w - W0) < 40 && abs(h - H0) < 120) return; W0 = w; H0 = h; make(w, h, S); }; };


/* ---- plants ---- */
// [light half, dark half, veins and stem] from one colour
const shades = v => { const dark = v === '#3E3B35' || v === '#5F594D'; return [mix(v, '#FFFFFF', dark ? .09 : .16), mix(v, '#4A3520', dark ? 0 : .07), mix(v, dark ? '#FFFFFF' : '#4A3520', dark ? .2 : .2)]; };
// far to near. Each row starts with the ones that must always be there, so few plants still have the full range of colour
const TONE = [['#E4E1D9', '#F9DDD0', '#DAD6CB', '#ECEAE5', '#D3CEC2'], ['#CFCABD', '#FFC4AB', '#FFFFFF', '#B9B3A4', '#DEDACF', '#A29B8A'], ['#A39C8B', '#E98A60', '#E3E0D7', '#7F7868', '#FFFFFF', '#C4BEB0'], ['#3E3B35', '#FF5A1F', '#B4AD9D', '#FFFFFF', '#5F594D', '#D0CBBF', '#C9521F']].map(L => L.map(shades));
const REACH = [1.75, 1.55, 1.34, 1.1, .92, .76];   // the ellipse round the content where stems stop, from the least reach to the most
const WARM = [[1], [1], [1], [1, 6]];
// about how far a plant's leaves stand out from its stem, as a part of its length
const WIDE = { broad: .24, monstera: .34, banana: .2, palm: .3, fern: .2, leafy: .17, sprig: .15, grass: .3, pampas: .16, poppy: .16 };
function grow(w, h, keep) {
  const P = [], u = clamp(min(w / 1440, h / 860), .56, 1.25), phone = w < 760;
  // how far a stem may go from (x, y) towards a before it comes too near the content, for each step of the reach
  const space = (x, y, a, n) => REACH.map((e, i) => { let d = i < 3 ? 44 + 46 * hash(n, 9) * u : 0; while (d < 700 && middle(x + cos(a) * d, y + sin(a) * d, w, h) > e) d += 8; return d; });
  // those along the top come in further, each by its own amount, but never into the title
  const room = (side, x, y, a, n) => { const D = space(x, y, a, n); if (side !== 't') return D; let end = 0; while (end < 700 && middle(x + cos(a) * end, y + sin(a) * end, w, h) > .84) end += 8; const more = 1 + .5 * hash(n, 71); return D.map(d => max(d, min(end, d * more + 22 * hash(n, 72) * u))); };
  // the sidebar's own places stay free: how far a plant can grow before one of its leaves would go behind them. The first place is the logo.
  const clear = (keep, x, y, a, r) => { for (let d = 0; d < 700; d += 8) { const px = x + cos(a) * d, py = y + sin(a) * d; if (keep.some(([kx, ky, rx, ry]) => hypot(max(0, abs(px - kx) - rx), max(0, abs(py - ky) - ry)) < r)) return max(0, d - 8); } return 700; };
  // place(k) gives the k-th try for a spot; the first one with enough free room is taken
  const add = (side, place, want, z, kind, n, tries = 1) => {
    want *= u; const r = (WIDE[kind] ? WIDE[kind] * want * .8 : 22) + 12;
    for (let k = 0; k < tries; k++) {
      const [x, y, a] = place(k), least = min(110, want * .8), far = clear(keep.slice(1), x, y, a, r); if (far < least) continue;
      // how much it belongs to a corner, where the plants of two edges meet
      const mx = clamp(x + cos(a) * want * .5, 0, w), my = clamp(y + sin(a) * want * .5, 0, h), corner = smooth((1.3 - hypot(min(mx, w - mx) / (w * .22), min(my, h - my) / (h * .42))) / .6);
      P.push({ side, x, y, a, want, free: room(side, x, y, a, n).map(d => min(d, far)), r, len: 0, z, kind, n, k: hash(n, 52), corner, dx: 0, v: 0 }); return;
    }
  };
  for (let z = 0; z < 4; z++) {
    const gap = [124, 140, 165, 205][z] * sqrt(u), top = Math.round(w / gap), tall = Math.round(h / gap), reach = [1.12, 1, .92, 1.08][z];
    for (let i = 0; i < top; i++) for (const m of [0, 1]) { const n = z * 100 + i + m * 1000, at = k => (i + .1 + hash(n, 1) * .8 + k * .3) / top, want = (190 + 130 * hash(n, 3)) * reach; if (m) add('b', k => [at(k) * w, h + 8, -PI / 2 + (hash(n, 2) - .5) * .5 - (at(k) - .5) * .2], want, z, RISE[(i * 3 + z * 4 + floor(hash(n, 51) * 2)) % RISE.length], n, 2); else add('t', k => [at(k) * w, -8, PI / 2 + (hash(n, 2) - .5) * .4 + (at(k) - .5) * .25], want, z, HANG[(i * 3 + z * 5 + floor(hash(n, 51) * 2)) % HANG.length], n); }
    for (let i = 0; i < tall; i++) for (const m of [1, -1]) { const n = z * 100 + i + (m > 0 ? 2000 : 2500), y0 = (i + .15 + hash(n, 1) * .7) / tall; if (y0 < .1 || y0 > .9) continue; add(m > 0 ? 'r' : 'l', () => [m > 0 ? w + 8 : -8, y0 * h, (m > 0 ? PI : 0) + (hash(n, 2) - .5) * .5], (phone ? 80 : 130) + 130 * hash(n, 3), z, SIDE[(i * 3 + z * 3 + (m > 0 ? 0 : 4) + floor(hash(n, 51) * 2)) % SIDE.length], n); }
  }
  // the order in which plants join as the amount goes up: the golden ratio keeps any part of them evenly spread along the edge
  for (let z = 0; z < 4; z++) 'tblr'.split('').forEach((d, q) => { const L = P.filter(p => p.z === z && p.side === d).sort((a, b) => 'lr'.includes(d) ? a.y - b.y : a.x - b.x); L.forEach((p, i) => { p.at = (i * .618 + hash(z * 9 + q, 60)) % 1; }); L.sort((a, b) => a.at - b.at).forEach((p, i) => { p.at = (i + .5) / L.length; const at = (i + q * 2) % TONE[z].length; p.T = TONE[z][at]; p.warm = WARM[z].includes(at); }); });
  // how long the plants in the middle of each edge can get: with even corners, the ones there are about as long
  for (const d of 'tblr') { const M = P.filter(p => p.corner < .3 && (p.side === d || d === 'l' && p.side === 'r')), even = REACH.map((_, i) => M.length ? M.reduce((v, p) => v + min(p.free[i], p.want), 0) / M.length : 200); for (const p of P) if (p.side === d) p.even = even.map(v => max(90, v * (1 + .7 * p.k))); }
  // The logo's corner: the same plants, pushed away from it along the edges. Those on the top edge slide to the right and those on the left
  // edge slide down. Down there the icons are in the way: a plant draws in just before them and comes out again below.
  // fill 1 is not pushed at all (they grow behind the logo), 0 is pushed the furthest.
  const far = w * .5, nav = keep[1], foot = keep[2], above = nav ? nav[1] - nav[3] - 26 : h * .5, from = nav ? nav[1] + nav[3] + 26 : above, below = max(20, (foot ? foot[1] - foot[3] - 26 : h * .85) - from), whole = above + below;
  const moved = P.filter(p => p.side === 't' && p.x < far || p.side === 'l'); for (const p of moved) { p.logo = p.side === 't' || p.y < above ? 1 : 0; p.u = p.side === 't' ? p.x : clamp(p.y < above ? p.y : above + max(0, p.y - from), 0, whole); }   // this corner has more plants than the others, so it is full when nothing is pushed away
  P.slide = fill => { if (abs(fill - (P.at ?? -1)) < .001) return; P.at = fill; for (const p of moved) {
    const top = p.side === 't', all = top ? far : whole, gap = (1 - fill) * (top ? w * .2 : min(w * .2, above + below * .2)), u = gap + p.u * (all - gap) / all;
    if (top) p.x = u; else { p.y = u < above ? u : from + u - above; p.thin = smooth(abs(u - above) / 22); }
    const d = clear(keep.slice(1), p.x, p.y, p.a, top ? p.r : 14); p.free = room(p.side, p.x, p.y, p.a, p.n).map(v => min(v, d));
  } };
  return P.sort((a, b) => a.z - b.z || a.k - b.k);
}

// How much of the amount a plant's place gets. s.corner balances the corners against the middle of the edges: at .5 both look
// equally full, which takes fewer plants in a corner because two edges meet there.
const EVEN = .62, MORE = { t: 1.6, b: 1.3, l: 1.2, r: 1.3 };
const share = (p, b) => lerp((b > .5 ? 1.75 - b * 1.5 : 1) * MORE[p.side], (p.logo ? 1.5 : EVEN) * b * 2, p.corner);

// Each depth is kept on its own sheet. The near ones are redrawn every other frame and the far ones every fourth, which leaves the time to the flying leaves.
function layer(c, P, s, z, blow) {
  const K = P.sheets ??= [], r = c.getTransform().a, W = c.canvas.width, H = c.canvas.height; let k = K[z]; const fresh = !k || k.v.width !== W || k.v.height !== H;
  if (fresh) { const [v, q] = sheet(W, H); k = K[z] = { v, q, n: 0 }; }
  if (fresh || s.still || ++k.n % (z > 1 || s.rush ? 2 : 4) === (z > 1 || s.rush ? z % 2 : z * 2)) { k.q.setTransform(1, 0, 0, 1, 0, 0); k.q.clearRect(0, 0, W, H); k.q.setTransform(r, 0, 0, r, 0, 0); for (const p of P) if (p.z === z) { const on = smooth((min(1, s.amt * share(p, s.corner)) - p.at) * 14 + .5); const q = clamp(s.reach, 0, 1) * (REACH.length - 1), i = min(REACH.length - 2, floor(q)); p.len = min(p.want * (.5 + s.reach), lerp(p.free[i], p.free[i + 1], q - i)); p.len = lerp(p.len, min(p.len, lerp(p.even[i], p.even[i + 1], q - i)), p.corner * min(1, 2 - 2 * s.corner)) * on * (p.thin ?? 1); if (p.len > 32) plant(k.q, p, s, blow); else p.S = null; } }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k.v, 0, 0); c.restore();
}

/* ---- the air ---- */
// time to the next event: mostly short, sometimes a long calm
const pause = (t, lo, hi) => lo + (hi - lo) * hash(t, 77) ** 2.2;
const rim = (k, w, h) => { const a = hash(k) * TAU, r = .8 + hash(k, 2) * .35; return [w / 2 + cos(a) * w * .47 * r, h / 2 + sin(a) * h * .46 * r]; };   // a place near the edge of the page
const STORM = [30, 60], BLOW = 2.3, LONGEST = 8, EASE = .45;   // seconds between two strong winds, the least and the most one lasts (it blows until the last leaf is gone), and how long it dies down
const EMPTY = 1.8, REFILL = 4.2;   // then the page stays empty for 2 seconds, and from second 2 to 6 the leaves come back one by one (they need a moment to fly in)

/** All the air on the page: small gusts from any side, now and then a whirl, the pointer, and rarely one strong wind that clears everything. at(x, y) is its speed there in px/s. */
function weather() {
  let G = [], W = [], T = [], K = null, gustAt = 0, whirlAt = 0, stormAt = 0, asked = 0, lx = null, ly = 0;
  const air = { storm: 0, a: 0, ends: 0, step(s, w, h) {
    const t = s.t, dt = s.dt; if (!stormAt) { stormAt = t + 16; whirlAt = t + 4; asked = s.storm; }
    // a strong wind: everything holds its breath, then a front crosses the page
    if (!K && (t > stormAt || s.storm !== asked)) { asked = s.storm; K = { t: -.55, v: 300 + 1900 * s.strong, a: hash(t, 3) * TAU, far: abs(w) + abs(h) }; air.a = K.a; G = []; W = []; }
    if (K) { K.t += dt; K.w = w; K.h = h; if (!K.off && (K.t > BLOW && !s.flying || K.t > LONGEST)) { K.off = K.t; air.ends = t; } if (K.off && K.t > K.off + EASE) { K = null; stormAt = t + lerp(...STORM, hash(t, 8)); gustAt = t + 2; whirlAt = t + 9; } } air.storm = K ? (K.t > 0 ? 1 : -1) : 0;
    if (!K && t > gustAt) { const n = hash(t, 5) > .74 ? 2 : 1; for (let i = 0; i < n; i++) { const [x, y] = rim(t + i * 9, w, h); G.push({ x, y, a: hash(t, i + 1) * TAU, r: 170 + 260 * hash(t, i + 2), v: 190 + 330 * hash(t, i + 3) ** 1.5, age: 0, life: .9 + 1.7 * hash(t, i + 4), bow: (hash(t, i + 6) - .5) * 1.1 }); } gustAt = t + pause(t, .4, 4.4); }
    G = G.filter(g => (g.age += dt / g.life) < 1); for (const g of G) { g.a += g.bow * dt; g.x += cos(g.a) * g.v * .5 * dt; g.y += sin(g.a) * g.v * .5 * dt; g.on = smooth(g.age * 4) * smooth((1 - g.age) * 1.8) * g.v; }
    if (!K && t > whirlAt) { const [x, y] = rim(t, w, h); W.push({ x, y, m: hash(t, 1) > .5 ? 1 : -1, r: 80 + 120 * hash(t, 2), v: 230 + 190 * hash(t, 3), age: 0, life: 3 + 4 * hash(t, 4), k: hash(t, 5) * 90 }); whirlAt = t + 7 + 11 * hash(t, 9); }
    W = W.filter(g => (g.age += dt / g.life) < 1); for (const g of W) { const q = n1(t * .35 + g.k) * PI * 1.4 + g.k, o = smooth((1.5 - middle(g.x, g.y, w, h)) * 2), dx = g.x - w / 2, dy = g.y - h / 2, r = hypot(dx, dy) + 1; g.vx = cos(q) * 62 + dx / r * o * 120; g.vy = sin(q) * 44 + dy / r * o * 120; g.x = clamp(g.x + g.vx * dt, 10, w - 10); g.y = clamp(g.y + g.vy * dt, 10, h - 10); g.on = smooth(g.age * 5) * smooth((1 - g.age) * 5); }
    // the pointer drags the air along behind it
    if (s.pw > .1) { if (lx !== null) { const vx = (s.px - lx) / max(.008, s.real), vy = (s.py - ly) / max(.008, s.real), v = hypot(vx, vy), e = T[T.length - 1]; if (v > 60 && (!e || hypot(e.x - s.px, e.y - s.py) > 26)) T.push({ x: s.px, y: s.py, vx: vx * min(1, 900 / v), vy: vy * min(1, 900 / v), age: 0 }); } lx = s.px; ly = s.py; } else lx = null;
    T = T.filter(q => (q.age += dt / 1.25) < 1).slice(-26); for (const q of T) { q.x += q.vx * .16 * dt; q.y += q.vy * .16 * dt; }
  }, at(x, y) {
    let vx = 0, vy = 0;
    if (K) { const ca = cos(K.a), sa = sin(K.a), along = ((x - K.w / 2) * ca + (y - K.h / 2) * sa) / K.far + .5, v = K.t < 0 ? -70 * smooth((K.t + .55) / .5) : K.v * smooth((K.t - along * .55) * 5) * (K.off ? smooth(1 - (K.t - K.off) / EASE) : 1), sway = n1(x * .004 + y * .003 - K.t * 3) * .28; vx += (ca - sa * sway) * v; vy += (sa + ca * sway) * v; }
    for (const g of G) { const d = ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.r * g.r); if (d < 5) { const q = exp(-d) * g.on; vx += cos(g.a) * q; vy += sin(g.a) * q; } }
    for (const g of W) { const dx = x - g.x, dy = y - g.y, d = hypot(dx, dy) + 1, u = d / g.r; if (u > 4) continue; const spin = u * exp(1 - u) * g.v * g.on * g.m, pull = (g.age < .8 ? -.36 * (u - .55) * exp(1 - u) : .9 * exp(-u)) * g.v * g.on; vx += -dy / d * spin + dx / d * pull + g.vx * exp(-u) * g.on; vy += dx / d * spin + dy / d * pull + g.vy * exp(-u) * g.on; }
    let hx = 0, hy = 0, n = 0; for (const q of T) { const d = ((x - q.x) ** 2 + (y - q.y) ** 2) / 15000; if (d > 5) continue; const k = exp(-d) * (1 - q.age); hx += q.vx * k; hy += q.vy * k; n += k; } const m = .75 / max(1, n * .8); return [vx + hx * m, vy + hy * m];
  } }; return air;
}

/* ---- the garden ---- */
/** size(w, h, s) and draw(c, w, h, s), with s = t seconds and dt since the last frame (both slow down in slow motion), real the true dt, still for
 *  less motion, grow 0..1 at the start, the numbers of Ambient.jsx (amt, corner, fill, reach, leaves, strong, storm), px, py, pw the pointer and
 *  its weight, keep the sidebar's places that stay free [x, y, half width, half height] with the logo first, back how far everything has stepped back from
 *  the text box (0, or 1 while someone writes; it runs in true time and springs past 1 at first) and from the point it is pushed away from, wave(x, y) height of the ripples there. */
export function garden() {
  let P = [], L = [], air = weather();
  // a new leaf waits its turn, then drifts in from any edge
  const enter = (l, s, w, h) => { const k = s.t + l.i, e = hash(k, 1) * (w + h) * 2, a = e < w ? [e, -34] : e < w + h ? [w + 34, e - w] : e < w * 2 + h ? [e - w - h, h + 34] : [-34, e - w * 2 - h]; l.x = a[0]; l.y = a[1]; const q = atan2(h / 2 - l.y, w / 2 - l.x) + (hash(k, 2) - .5) * 1.5, v = 55 + 60 * hash(k, 3); l.vx = cos(q) * v; l.vy = sin(q) * v; l.push = 1; l.in = [l.vx, l.vy]; l.back = 0; };
  return { size: sized((w, h, S) => { P = grow(w, h, S?.keep || []); L = Array.from({ length: Math.round(clamp(w * h / 4100, 80, 440)) }, (_, i) => { let x, y, k = 0; do { x = hash(i, 1 + k) * w; y = hash(i, 2 + k) * h; k += 7; } while (middle(x, y, w, h) < 1.1 && k < 90); return { i, x, y, vx: 0, vy: 0, d: hash(i, 3), k: hash(i, 4), a: hash(i, 5) * TAU, sp: 0, ph: hash(i, 6) * 9, shape: i % SHAPES, z: 8 + 9 * hash(i, 8) + 14 * hash(i, 8) ** 4, col: LEAF[(i * 3 + (i / 10 | 0)) % LEAF.length], back: 0, push: 0 }; }); }), draw(c, w, h, s) {
    P.slide(s.fill); air.step(s, w, h); const most = 170 + 240 * s.strong, blow = (x, y) => { const [a, b] = air.at(x, y), v = hypot(a, b), k = v > most ? most / v / 175 : 1 / 175; return [a * k, b * k]; }, n = Math.round(L.length * clamp(s.leaves, 0, 1)), dt = s.dt, storm = air.storm > 0;
    for (let i = 0; i < n; i++) {
      const l = L[i]; if (l.back === Infinity && !air.storm) l.back = air.ends + EMPTY + REFILL * hash(s.t, i); if (l.back) { if (s.t > l.back && !air.storm) enter(l, s, w, h); continue; }
      let [vx, vy] = air.at(l.x, l.y); const near = .6 + l.d * .8, own = l.i * 5.3;
      // depth drifts too, so a leaf passes in front of a plant and later behind it
      l.d = clamp(l.d + n1(s.t * .13 + own) * dt * .22, 0, 1);
      // on top of the wind each leaf has a mind of its own: a slow private course, stronger at some times than at others
      const mood = .5 + .5 * n1(s.t * .23 + own * 2), q = n1(s.t * .19 + own) * TAU, v = 30 * (.25 + mood); vx = vx * near + cos(q) * v; vy = vy * near + sin(q) * v * .8 + 15 * (.5 + l.k) + sin(l.ph) * 14;
      if (l.push) { vx += l.in[0] * l.push; vy += l.in[1] * l.push; l.push = max(0, l.push - dt / 3.5); }
      // each leaf dares to come a different way into the middle before it slides off round the content. A strong wind takes it straight across.
      const e = middle(l.x, l.y, w, h), edge = .82 + .42 * hash(l.i, 12); if (e < edge && !storm) { const dx = l.x - w / 2, dy = l.y - h / 2, r = hypot(dx, dy) + 1, g = .92 * smooth((edge - e) / .3), m = dx * vy - dy * vx > 0 ? 1 : -1, sp = hypot(vx, vy); vx = lerp(vx, -dy / r * m * sp + dx / r * 60, g); vy = lerp(vy, dx / r * m * sp + dy / r * 60, g); }
      for (const [x, y, rx, ry] of s.fill > .5 ? s.keep.slice(1) : s.keep) { const dx = l.x - x, dy = l.y - y, ox = abs(dx) - rx, oy = abs(dy) - ry, m = l.z * 1.3 + 16; if (ox > m || oy > m) continue; const g = 150 * smooth((m - max(ox, oy)) / 26); if (oy > ox) vy += sign(dy) * g; else vx += sign(dx) * g + (storm ? 0 : 20); }
      vy -= s.wave(l.x, l.y) * 200;
      const quick = min(1, dt * (1.6 + l.k * 2.2) * (storm ? 1.8 : 1)); l.vx += (vx - l.vx) * quick; l.vy += (vy - l.vy) * quick; l.x += l.vx * dt; l.y += l.vy * dt;
      const sp = min(700, hypot(l.vx, l.vy)); l.sp += ((.35 + sp * .017) * (l.i & 1 ? 1 : -1) * (.6 + mood * .8) - l.sp) * min(1, dt * 2); l.a += l.sp * dt * .8; l.ph += (abs(l.sp) * 1.4 + .5) * dt;
      // gone: a single leaf is soon replaced, but those that a strong wind took wait until it is over
      if (l.x < -60 || l.x > w + 60 || l.y > h + 60 || l.y < -60) l.back = air.storm ? Infinity : s.t + 2.5 * hash(s.t, l.i);
    }
    s.flying = 0; for (let i = 0; i < n; i++) if (!L[i].back) s.flying++;
    // stepped back: each leaf is pushed outward its own way, a little smaller and deeper among the plants
    const b = s.back, deep = l => l.d - .3 * b, fly = (from, to) => { for (let i = 0; i < n; i++) { const l = L[i], d = deep(l); if (l.back || d < from || d >= to) continue;
      const z = l.z * (.62 + l.d * .85) * (.3 + .7 * s.grow); if (abs(b) < .002) { blade(c, l, z); continue; }
      const dx = l.x - s.from.x, dy = l.y - s.from.y, r = hypot(dx, dy) + 1, m = b * (26 + 44 * hash(l.i, 41)) * (.55 + .8 * exp(-r / 420)), x = l.x, y = l.y, a = l.a; l.x += dx / r * m; l.y += dy / r * m; l.a += b * (hash(l.i, 42) - .5) * .9; blade(c, l, z * (1 - .16 * b)); l.x = x; l.y = y; l.a = a; } };
    layer(c, P, s, 0, blow); fly(-9, .25); layer(c, P, s, 1, blow); fly(.25, .5); layer(c, P, s, 2, blow); fly(.5, .76); layer(c, P, s, 3, blow); fly(.76, 2);
  } };
}
