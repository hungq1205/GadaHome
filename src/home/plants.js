// Every plant and loose leaf in the garden. A plant is a stem that bends in the wind, with parts that hang on it.
// Leaves are drawn as two halves, one lighter, with a midrib and veins that always end inside the edge.
import { sin, cos, PI, TAU, max, min, abs, floor, hypot, atan2, clamp, lerp, smooth, hash, n1, turn, mix, sign, ramp, OR } from './kit.js';
import { enter } from './entrance.js';

export const HANG = ['vine', 'wisteria', 'leafy', 'willow', 'palm', 'berry', 'vine', 'willow'];
export const RISE = ['broad', 'palm', 'sprig', 'grass', 'fern', 'monstera', 'pampas', 'poppy', 'banana', 'leafy'];
export const SIDE = ['palm', 'leafy', 'monstera', 'fern', 'sprig', 'banana', 'berry', 'broad'];

// small leaves are collected and drawn together: light halves, dark halves, then all the fine lines
let A = [], B = [], V = [];
// while a plant is still coming in: E is how far it is (entrance.js), bud the size of what hangs at the last place asked for on its stem, nth counts its leaves
let E = null, bud = 1, nth = 0;
const pose = (x, y, a, l) => { if (!E.fly) return [x, y, a, l * bud]; const f = E.fly(nth++); return f && [x + f[0], y + f[1], a + f[2], l * f[3]]; };
const half = (o, x, y, a, l, c1, c2, tip, mid) => { const ca = cos(a) * l, sa = sin(a) * l, q = ([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]; o.push([x, y, ...q(c1), ...q(c2), ...q(tip), ...q(mid)]); };
const rib = (x, y, a, l, curl, to = .86) => { const ca = cos(a) * l, sa = sin(a) * l; V.push([x, y, x + ca * .5 - sa * curl * .12, y + sa * .5 + ca * curl * .12, x + ca * to - sa * curl * to * to, y + sa * to + ca * curl * to * to]); };
const leaf = (x, y, a, l, b, curl = 0, veined = l > 13) => { if (E) { const q = pose(x, y, a, l); if (!q || q[3] < 1) return; [x, y, a, l] = q; } half(A, x, y, a, l, [.2, b * 1.15], [.7, b * .92 + curl * .4], [1, curl], [.55, curl * .16]); half(B, x, y, a, l, [.2, -b * 1.15], [.7, -b * .92 + curl * .4], [1, curl], [.55, curl * .16]); if (veined) rib(x, y, a, l, curl); };
const heart = (x, y, a, l) => { if (E) { const q = pose(x, y, a, l); if (!q || q[3] < 1) return; [x, y, a, l] = q; } half(A, x, y, a, l, [-.62, .72], [.34, .98], [1, 0], [.5, 0]); half(B, x, y, a, l, [-.62, -.72], [.34, -.98], [1, 0], [.5, 0]); if (l > 9) rib(x, y, a, l, 0, .72); };
// a round leaf on its short stalk
const disc = (x, y, a, l) => { if (E) { const q = pose(x, y, a, l); if (!q || q[3] < 1) return; [x, y, a, l] = q; } half(A, x, y, a, l, [-.08, .72], [1.02, .74], [1, 0], [.5, 0]); half(B, x, y, a, l, [-.08, -.72], [1.02, -.74], [1, 0], [.5, 0]); if (l > 12) rib(x, y, a, l, 0, .7); };
const line = (x, y, x2, y2, bow = 0) => { if (E) { const k = E.fly ? E.open(.5) : min(1, bud); if (k < .05) return; x2 = lerp(x, x2, k); y2 = lerp(y, y2, k); } V.push([x, y, (x + x2) / 2 - (y2 - y) * bow, (y + y2) / 2 + (x2 - x) * bow, x2, y2]); };
const flush = (c, T, lw = 1) => {
  [A, B].forEach((L, i) => { if (!L.length) return; c.fillStyle = T[i]; c.beginPath(); for (const l of L) { c.moveTo(l[0], l[1]); c.bezierCurveTo(l[2], l[3], l[4], l[5], l[6], l[7]); c.quadraticCurveTo(l[8], l[9], l[0], l[1]); } c.fill(); });
  if (V.length) { c.strokeStyle = T[2]; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (const v of V) { c.moveTo(v[0], v[1]); c.quadraticCurveTo(v[2], v[3], v[4], v[5]); } c.stroke(); } A = []; B = []; V = [];
};
const smoothTo = (c, q) => { for (let i = 1; i < q.length - 1; i++) c.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); const e = q[q.length - 1]; c.lineTo(e[0], e[1]); };

// Half of a monstera, from the stalk round the heart-shaped lobe to the tip, cut by slots that run in along the veins and end round. cut(t) is
// the place on the edge, root(t) the place on the midrib the vein there comes from.
const bez = (a, b, c, d, t) => { const s = 1 - t; return [0, 1].map(i => a[i] * s ** 3 + 3 * b[i] * s * s * t + 3 * c[i] * s * t * t + d[i] * t ** 3); };
const cut = t => t < .4 ? bez([.02, 0], [-.2, .06], [-.24, .8], [.14, .99], t / .4) : bez([.14, .99], [.46, 1.16], [.74, .5], [1, 0], (t - .4) / .6);
const root = t => .03 + .8 * max(0, t - .24) / .76, SLOT = [.3, .42, .53, .64, .75];
// one big leaf. at(u, v): u along the midrib, v from the midrib (0) out to the edge (1), leaning forward the way veins do
const WIDE = { broad: u => 2.95 * u ** .6 * (1 - u) ** 1.08, banana: u => 1.62 * u ** .42 * (1 - u) ** .62 };
function big(c, x, y, a, L, b, curl, kind, T, n) {
  if (E) { const q = pose(x, y, a, L); if (!q || q[3] < 4) return; [x, y, a, L] = q; b *= E.wide; }
  const W = WIDE[kind] || (() => 1), lean = { broad: .2, monstera: .3, banana: .1 }[kind], ca = cos(a) * L, sa = sin(a) * L, at = (u, v, m) => { const e = W(clamp(u, 0, 1)), q = u + lean * v * e * (1 - u), px = q, py = curl * q * q + m * b * e * v; return [x + px * ca - py * sa, y + px * sa + py * ca]; };
  const on = (t, v, m) => { const [ex, ey] = cut(t), r = root(t), u = lerp(r, ex, v), o = ey * v * b * m, py = curl * u * u + o * (1 - .1 * v); return [x + u * ca - py * sa, y + u * sa + py * ca]; };   // the same for a monstera: t along the edge, v from the midrib out
  const ribs = kind === 'banana' ? 13 : kind === 'monstera' ? 5 : 8, edge = m => {
    const q = [[x, y]];
    if (kind === 'monstera') { const T0 = [.0, ...SLOT, 1]; for (let i = 0; i < 6; i++) { const a = T0[i] + (i ? .014 : 0), b = T0[i + 1] - (i < 5 ? .014 : 0), k = i < 5 ? .36 + .16 * hash(n, i + (m > 0 ? 0 : 9)) : 0; for (let j = i ? 0 : 1; j <= 7; j++) q.push(on(lerp(a, b, j / 7), 1, m)); if (k) q.push(on(b + .004, k + .3, m), on(b + .006, k, m), on(b + .02, k, m), on(b + .024, k + .3, m)); } }
    else { const tear = kind === 'banana' ? [.31 + .1 * hash(n, m + 2), .62 + .12 * hash(n, m + 5)] : []; for (let i = 1; i < 26; i++) { const u = i / 26; if (tear.some(t => abs(t - u) < .02)) { q.push(at(u - .008, .99, m), at(u - .008, .99, m), at(u - .012, .36, m), at(u - .012, .36, m), at(u + .014, .97, m), at(u + .014, .97, m)); continue; } q.push(at(u, 1 + .012 * sin(u * 19 + n + m), m)); } }
    q.push(at(1, 0, m)); return q;
  };
  const tip = at(1, 0, 1), mid = [x + ca * .5 - sa * curl * .25, y + sa * .5 + ca * curl * .25], ctl = [2 * mid[0] - (x + tip[0]) / 2, 2 * mid[1] - (y + tip[1]) / 2];
  for (const m of [1, -1]) {
    const q = edge(m); c.beginPath(); c.moveTo(x, y); smoothTo(c, q); c.quadraticCurveTo(ctl[0], ctl[1], x, y); c.closePath(); if (kind === 'monstera' && L > 70) for (const t of [.42, .53, .64]) { const h = on(t - .055, .2, m), e = on(t - .055, .34, m); c.moveTo(h[0] + (e[0] - h[0]) * 1.5, h[1] + (e[1] - h[1]) * 1.5); c.ellipse((h[0] + e[0]) / 2, (h[1] + e[1]) / 2, hypot(e[0] - h[0], e[1] - h[1]) * .55, L * .009, atan2(e[1] - h[1], e[0] - h[0]), 0, 7); } c.fillStyle = T[m > 0 ? 0 : 1]; c.fill('evenodd');
    const g = c.createLinearGradient(x, y, tip[0], tip[1]); g.addColorStop(0, 'rgba(60,42,22,.17)'); g.addColorStop(.45, 'rgba(60,42,22,.03)'); g.addColorStop(1, 'rgba(255,255,255,.13)'); c.fillStyle = g; c.fill('evenodd');
  }
  // panels between the veins catch the light in turn
  c.fillStyle = 'rgba(255,255,255,.085)'; c.beginPath(); for (const m of [1, -1]) for (let i = 0; i < ribs - 1; i += 2) { const u0 = (i + .5) / ribs, u1 = (i + 1.5) / ribs; if (kind === 'monstera') break; c.moveTo(...at(u0, 0, m)); c.lineTo(...at(u0, .5, m)); c.lineTo(...at(u0, .93, m)); c.lineTo(...at(u1, .93, m)); c.lineTo(...at(u1, 0, m)); } c.fill();
  c.strokeStyle = T[2]; c.lineCap = 'round'; c.globalAlpha *= .8; c.lineWidth = max(.7, L * .0055); c.beginPath(); for (const m of [1, -1]) for (let i = 0; i < ribs; i++) { if (kind === 'monstera') { const t = [.2, .36, .475, .585, .695][i], p = on(t, 0, m); c.moveTo(...p); c.quadraticCurveTo(...on(t - .015, .5, m), ...on(t, .92, m)); continue; } const u = (i + .5) / ribs; if (u > .93) continue; const p = at(u, 0, m), q = at(u, .5, m), r = at(u + .012, .9, m); c.moveTo(...p); c.quadraticCurveTo(...q, ...r); } c.stroke(); c.globalAlpha /= .8;
  c.fillStyle = T[2]; const w0 = max(1, L * .011), nx = -sin(a), ny = cos(a); c.beginPath(); c.moveTo(x + nx * w0, y + ny * w0); c.quadraticCurveTo(ctl[0] + nx * w0 * .6, ctl[1] + ny * w0 * .6, ...tip); c.quadraticCurveTo(ctl[0] - nx * w0 * .6, ctl[1] - ny * w0 * .6, x - nx * w0, y - ny * w0); c.fill();
}
const berry = (c, x, y, z, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); c.fillStyle = mix(col, '#7A1E00', .22); c.beginPath(); c.arc(x, y, z, .35, 2.3); c.quadraticCurveTo(x + z * .1, y + z * .45, x + z * .94, y + z * .34); c.fill(); c.fillStyle = mix(col, '#FFFFFF', .5); c.beginPath(); c.ellipse(x - z * .34, y - z * .38, z * .28, z * .18, -.7, 0, 7); c.fill(); };
// a poppy seen from the side: back petals, the heart, front petals
const poppy = (c, x, y, a, z, C, sway) => {
  const ca = cos(a), sa = sin(a), q = (u, v) => [x + (u * ca - v * sa) * z, y + (u * sa + v * ca) * z], petal = (v, w, h, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(...q(0, 0)); c.bezierCurveTo(...q(.1, v - w * 1.3), ...q(h * .95, v * 1.5 - w * 1.35), ...q(h, v * 1.35 - w * .1)); c.bezierCurveTo(...q(h * 1.06, v * 1.4 + w * .5), ...q(h * .55, v + w * 1.25), ...q(0, 0)); c.fill(); };
  petal(-.34, .4, 1.02, C[2]); petal(.36, .4, .98, C[2]); petal(0, .46, 1.1, C[1]); c.strokeStyle = '#3E3B35'; c.lineWidth = max(.8, z * .03); c.beginPath(); for (let i = -3; i <= 3; i++) { c.moveTo(...q(.1, i * .03)); c.lineTo(...q(.66, i * .1 + sway)); } c.stroke(); petal(-.52, .34, .8, C[0]); petal(.54, .34, .76, C[0]); petal(.06, .4, .58, C[1]); const g = q(0, 0); c.fillStyle = '#8F8878'; c.beginPath(); c.arc(...g, z * .1, 0, 7); c.fill();
};

// bells [x, y, the way they hang, size], all of one colour drawn together: the cup, its shaded side, the frilled rim
const bells = (c, D, C) => {
  const at = ([x, y, a, r], u, v) => [x + (u * cos(a) - v * sin(a)) * r, y + (u * sin(a) + v * cos(a)) * r];
  c.fillStyle = C[0]; c.beginPath(); for (const b of D) { const q = (u, v) => at(b, u, v); c.moveTo(...q(-.1, 0)); c.bezierCurveTo(...q(0, .95), ...q(1.1, .5), ...q(1.75, 1.05)); c.quadraticCurveTo(...q(1.95, .6), ...q(1.72, .36)); c.quadraticCurveTo(...q(2.05, 0), ...q(1.72, -.36)); c.quadraticCurveTo(...q(1.95, -.6), ...q(1.75, -1.05)); c.bezierCurveTo(...q(1.1, -.5), ...q(0, -.95), ...q(-.1, 0)); } c.fill();
  c.fillStyle = C[1]; c.beginPath(); for (const b of D) { const q = (u, v) => at(b, u, v); c.moveTo(...q(-.1, 0)); c.bezierCurveTo(...q(0, -.95), ...q(1.1, -.5), ...q(1.75, -1.05)); c.quadraticCurveTo(...q(1.95, -.6), ...q(1.72, -.36)); c.quadraticCurveTo(...q(.9, -.1), ...q(-.1, 0)); } c.fill();
};
export function plant(c, p, s, blow) {
  E = s.way ? enter(s.way, p, s.age, p.x / s.w, p.y / s.h) : null; if (E === false) { E = null; p.S = null; return; } const go = E ? E.len : s.way ? 1 : smooth(s.grow * 1.9 - hash(p.n, 61) * .8); if (go < .02) return; bud = E ? E.blade : 1; nth = 0;
  const down = p.a > .5 && p.a < 2.6, mx = p.x + cos(p.a) * p.len * .6, my = p.y + sin(p.a) * p.len * .6, dx = mx - s.px, g = s.pw * Math.exp(-(dx * dx + (my - s.py) ** 2) / 26000), [wx, wy] = blow(mx, my), w = hypot(wx, wy), idle = sin(s.t * (.7 + p.k * .5) + p.n) * .06 + n1(s.t * .31 + p.n * 3) * .1;
  // a stem gives way at once and swings back past its rest
  const bend = clamp(wy * cos(p.a) - wx * sin(p.a), -1.5, 1.5) * (.75 + .3 * p.k) + sign(dx) * g * -sin(p.a) * .4 + s.wave(mx, my) * .3, dt = s.dt * s.every; p.v = (p.v || 0) + ((bend - p.dx) * 34 - (p.v || 0) * 5.4) * dt; p.dx += p.v * dt;
  const flat = abs(cos(p.a)) > .7, ox = mx - s.from.x, oy = my - s.from.y, away = s.back * clamp((oy * cos(p.a) - ox * sin(p.a)) / (hypot(ox, oy) + 1), -1, 1) * (.3 + .2 * p.k), push = (p.dx + idle) * .72 + away, rest = down ? turn(p.a, PI / 2) * .3 + (hash(p.n, 62) - .5) * .4 : (p.k - .5) * .75 + (flat ? -.4 * sign(cos(p.a)) : 0), L = p.len * go * (1 - (s.back < 0 ? .28 : s.mode ? .11 : 0) * s.back), N = 14, S = [[p.x, p.y, p.a]];
  for (let i = 1; i <= N; i++) { const [x, y] = S[i - 1], q = p.a + rest * (i / N) + push * (i / N) ** 1.4 + (E ? E.root + E.whip * (i / N) ** 1.4 + E.curl * (i / N) ** 1.6 : 0); S.push([x + cos(q) * L / N, y + sin(q) * L / N, q]); }
  p.S = S; const T = p.T, Z = clamp(L / 240, .5, 1.3), H = i => hash(p.n, i), fl = i => sin(s.t * 1.4 + i * 1.7 + p.n) * .05 * (1 + min(w, 2) * 2.4);
  const on = u => { if (E) bud = E.open(u); const q = clamp(u, 0, 1) * N, i = min(N - 1, floor(q)), f = q - i, a = S[i], b = S[i + 1]; return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]; };   // a place on the stem, 0 foot .. 1 tip
  const stem = (r, to = 1, thin = .2) => { if (E) to *= E.front; c.fillStyle = T[2]; c.beginPath(); const M = 16, side = m => { for (let i = 0; i <= M; i++) { const j = m > 0 ? i : M - i, [x, y, a] = on(j / M * to), z = r * lerp(1, thin, j / M); c.lineTo(x - sin(a) * z * m, y + cos(a) * z * m); } }; side(1); side(-1); c.fill(); if (E) bud = E.blade; }, tone = p.k > .5 ? [OR, '#FF7A48', '#D93A05'] : ['#FF9C78', '#FFB899', OR], hot = T[0][1] === 'f' || p.warm;
  const base = p.a + (E ? E.root + E.whip * .5 + clamp(E.curl * .12, -.8, .8) : 0);
  switch (p.kind) {
    case 'broad': case 'monstera': case 'banana': {
      const at = p.kind === 'banana' ? .16 : .34, [x, y, a0] = on(at), a = a0 + push * .55 + fl(0) * .7; stem(2.7 * Z, at + .02, .8); big(c, x, y, a, L * (1 - at) * 1.04, { broad: .3, monstera: .43, banana: .2 }[p.kind] + p.k * .06, (p.k - .5) * .3 + push * .22, p.kind, T, p.n);
      if (L > 130 && !p.single) { const [x2, y2, b0] = on(at * (p.kind === 'monstera' ? .3 : .5)), m = p.k > .5 ? 1 : -1, b = b0 + m * .95 + push * .4 + fl(3); c.strokeStyle = T[2]; c.lineWidth = 2 * Z; c.beginPath(); c.moveTo(x2, y2); const hx = x2 + cos(b) * L * .1, hy = y2 + sin(b) * L * .1; c.lineTo(hx, hy); c.stroke(); big(c, hx, hy, b + m * .12, L * (p.kind === 'monstera' ? .26 : .34), { broad: .3, monstera: .42, banana: .22 }[p.kind], m * .12, p.kind, T, p.n + 1); } break;
    }
    case 'palm': { const M = 21; stem(2 * Z); for (let i = 0; i < M; i++) { const u = .16 + .84 * i / (M - 1), [x, y, a] = on(u), l = L * .4 * sin((i + 1.6) / (M + 1) * PI * .84 + .3); for (const m of [1, -1]) leaf(x, y, a + m * (1.12 - u * .72) + fl(i) * .8, l * (.94 + .1 * H(i + m)), .052, -m * (.1 + .12 * (1 - u)), false); } const [x, y, a] = on(1); leaf(x, y, a, L * .13, .07, 0, false); flush(c, T); break; }
    case 'fern': { const M = 25; stem(1.7 * Z); for (let i = 0; i < M; i++) { const u = .1 + .88 * i / (M - 1), [x, y, a] = on(u), l = L * .23 * min(1, u * 4) * (1.02 - u) ** .8 + 2; for (const m of [1, -1]) leaf(x, y, a + m * (1.28 - u * .25) + fl(i) * .8, l, .15, m * .16, l > 20); } flush(c, T, .8);
      const [x, y, a] = on(E ? E.front : 1), m = p.k > .5 ? 1 : -1, r = 7 * Z; c.strokeStyle = T[2]; c.lineWidth = 1.7 * Z; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 22; i++) { const q = i / 22 * 8, z = r * (1 - i / 25), cx = x - sin(a) * r * m, cy = y + cos(a) * r * m, b = a - m * PI / 2 + q * m; c.lineTo(cx + cos(b) * z, cy + sin(b) * z); } c.stroke(); break; }
    case 'leafy': { const M = 13; stem(2.1 * Z); for (let i = 1; i <= M; i++) { const u = i / M, [x, y, a] = on(u), m = i % 2 ? 1 : -1, l = clamp(L * .21, 18, 56) * (1.12 - u * .5) * (.82 + .36 * H(i)), b = i === M ? a : a + m * (.92 - u * .25 + .2 * H(i + 20)) + fl(i), k = i === M ? 0 : l * .16, x2 = x + cos(b) * k, y2 = y + sin(b) * k; if (k) line(x, y, x2, y2); leaf(x2, y2, b, l, .24 + .05 * H(i + 30), -m * .14); } flush(c, T, 1 * Z); break; }
    case 'sprig': { const M = 8; stem(1.9 * Z); for (let i = 1; i <= M; i++) { const u = i / M, [x, y, a] = on(u), l = clamp(L * .17, 14, 46) * (1.15 - u * .62); for (const m of i === M ? [0] : [1, -1]) { const b = a + m * (1.12 - u * .45) + fl(i + m), k = l * .2, x2 = x + cos(b) * k * abs(m), y2 = y + sin(b) * k * abs(m); if (m) line(x, y, x2, y2); leaf(x2, y2, b, l * (.92 + .16 * H(i + m)), .4, -m * .1); } } flush(c, T, 1 * Z); break; }
    case 'vine': { const M = Math.round(clamp(L / 15, 7, 20)); stem(1.25 * Z, 1, .4); for (let i = 1; i <= M; i++) { const u = i / M, [x, y, a] = on(u), m = i % 2 ? 1 : -1, l = (13 + 13 * H(i)) * clamp(Z, .7, 1.15) * (1.14 - u * .55), b = a + m * (1.02 + .3 * H(i + 40)), k = l * .42, x2 = x + cos(b) * k, y2 = y + sin(b) * k; line(x, y, x2, y2, m * .2); heart(x2, y2, a + m * (.35 + .4 * H(i + 50)) + fl(i) * 1.6, l); if (i % 5 === 2) { const q = a - m * 1.1, r = 5 * Z; line(x, y, x + cos(q) * r * 2, y + sin(q) * r * 2, m * .5); line(x + cos(q) * r * 2, y + sin(q) * r * 2, x + cos(q + .9 * m) * r * 2.7, y + sin(q + .9 * m) * r * 2.7, -m * .9); } } flush(c, T, .9); break; }
    case 'willow': { const M = Math.round(clamp(L / 10, 9, 28)); stem(1.3 * Z, 1, .3); for (let i = 1; i <= M; i++) { const u = i / M, [x, y, a] = on(u); for (const m of [1, -1]) { const l = (27 + 19 * H(i * 2 + m)) * clamp(Z, .7, 1.15) * (1.08 - u * .42); leaf(x, y, a + m * (.36 + .3 * H(i + m * 7)) + fl(i + m), l, .095, -m * (.1 + .1 * H(i)), l > 30); } } flush(c, T, .7); break; }
    case 'wisteria': { stem(1.3 * Z, 1, .3); for (let i = 1; i < 6; i++) { const [x, y, a] = on(i * .055), m = i % 2 ? 1 : -1; leaf(x, y, a + m * (.9 + .1 * i) + fl(i), 31 * Z, .22, -m * .12); } flush(c, T, .9); const C = hot ? ['#FFFFFF', '#FFD9CA', '#FFB899'] : p.k > .42 ? tone : [T[0], '#FFFFFF', T[1]], M = Math.round(clamp(L / 11, 9, 24));
      for (let i = 0; i < M; i++) { const u = i / (M - 1), [x, y, a] = on(.3 + .7 * u), r = 8.4 * clamp(Z, .7, 1.15) * (1 - u * .72) * smooth(u * 5 + .5) * (E ? bud : 1), wide = 1.9 * (1 - u * .55); if (r < .6) continue; for (const m of i % 2 ? [-1, 1] : [-1.5, 0, 1.5]) { const q = fl(i + m) * 1.4, bx = x - sin(a) * m * r * wide * .62, by = y + cos(a) * m * r * wide * .62 + abs(m) * r * .2, b = a - m * .5 + q; c.fillStyle = C[(i + (m > 0 ? 1 : 0)) % 3]; c.beginPath(); c.moveTo(bx - cos(b) * r * .7, by - sin(b) * r * .7); c.bezierCurveTo(bx - sin(b) * r * 1.05, by + cos(b) * r * 1.05, bx + cos(b) * r - sin(b) * r * .6, by + sin(b) * r + cos(b) * r * .6, bx + cos(b) * r, by + sin(b) * r); c.bezierCurveTo(bx + cos(b) * r + sin(b) * r * .6, by + sin(b) * r - cos(b) * r * .6, bx + sin(b) * r * 1.05, by - cos(b) * r * 1.05, bx - cos(b) * r * .7, by - sin(b) * r * .7); c.fill(); if (r > 5) { c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(bx + cos(b) * r * .3, by + sin(b) * r * .3, r * .22, 0, 7); c.fill(); } } } break; }
    case 'berry': { stem(1.8 * Z, 1, .25); const D = []; for (let i = 1; i <= 9; i++) { const u = .12 + i / 9 * .88, [x, y, a] = on(u), m = i % 2 ? 1 : -1; if (i % 3) leaf(x, y, a - m * (.7 + .2 * H(i + 3)) + fl(i), clamp(L * .16, 18, 46) * (1.15 - u * .4) * (.8 + .3 * H(i + 5)), .25, m * .14); const b = a + m * (.75 + .3 * H(i)) + fl(i + 4) * .7, l = L * .1 * (1.2 - u * .5) * (.7 + .6 * H(i + 9)) + 7, x2 = x + cos(b) * l, y2 = y + sin(b) * l; line(x, y, x2, y2, m * .16); const z = E ? bud : 1; D.push([x2, y2 + 2, (3.4 + 2.6 * H(i + 12)) * z]); if (H(i + 60) > .4) { const e = b - m * .8, x3 = x + cos(b) * l * .5 + cos(e) * l * .42, y3 = y + sin(b) * l * .5 + sin(e) * l * .42; line(x + cos(b) * l * .5, y + sin(b) * l * .5, x3, y3); D.push([x3, y3 + 1.5, (2.6 + 1.6 * H(i + 14)) * z]); } } flush(c, T, 1.2 * Z); const col = hot ? '#FFF4EE' : p.k > .4 ? OR : '#E0693A'; for (const [x, y, r] of D) berry(c, x, y, r * clamp(Z, .75, 1.15), col); break; }
    case 'pampas': { stem(1.8 * Z, 1, .4); for (let i = 0; i < 4; i++) { const m = i % 2 ? 1 : -1; leaf(p.x + m * 3, p.y, base + m * (.2 + .12 * i) + push * .5, L * (.5 + .1 * i), .022, m * (.2 + .06 * i), false); } flush(c, T); const M = 108; c.lineCap = 'round'; for (const k of [1, 0, 2]) { c.strokeStyle = k === 2 ? mix(T[0], '#FFFFFF', .45) : T[k]; c.lineWidth = (k === 2 ? .9 : 1.5) * clamp(Z, .7, 1.2); c.beginPath(); for (let i = k; i < M; i += 3) { const u = i / M, [x, y, a] = on(.5 + .5 * u), m = i % 2 ? 1 : -1, l = L * .15 * sin(PI * (u * .8 + .16)) * (.75 + .5 * H(i)) * (E ? bud : 1) + (E ? 4 * bud : 4), b = a + m * (.5 - u * .28) + fl(i) * 1.3, d = m * (.2 + push * m * .3); c.moveTo(x, y); c.quadraticCurveTo(x + cos(b) * l * .6, y + sin(b) * l * .6, x + cos(b + d) * l * 1.06, y + sin(b + d) * l * 1.06); } c.stroke(); } break; }
    case 'poppy': { const G = p.warm ? ['#B4AD9D', '#A39C8B', '#8B8373'] : T, F = [[0, 1, 1], [-.24, .74, .72], [.22, .56, 0]], rise = E ? E.front : 1, bloom = E ? E.open(.9) : 1; const C = hot ? ['#FFFFFF', '#F6E3D8', '#EBCDBD'] : p.k > .45 ? ['#FF6A30', OR, '#D93A05'] : ['#FFD0BC', '#FFB899', '#FF9C78']; F.forEach(([o, h, z], i) => { const a0 = p.a + o + (E ? E.root : 0), Q = [[p.x + o * 12, p.y]]; let q = a0; for (let j = 1; j <= 10; j++) { q = a0 + rest * .5 * j / 10 - o * .9 * j / 10 + (push + fl(i * 5) * .5 + (E ? E.whip : 0)) * (j / 10) ** 1.5 + (E ? E.curl * (j / 10) ** 1.6 : 0); Q.push([Q[j - 1][0] + cos(q) * L * h * rise / 10, Q[j - 1][1] + sin(q) * L * h * rise / 10]); } c.strokeStyle = G[2]; c.lineWidth = 1.7 * Z; c.lineCap = 'round'; c.beginPath(); c.moveTo(...Q[0]); smoothTo(c, Q); c.stroke(); const [x, y] = Q[10]; if (z) { if (bloom > .05) poppy(c, x, y, q + fl(i), 25 * z * clamp(Z, .75, 1.2) * bloom, C, fl(i + 2)); } else if (bloom > .5) { c.fillStyle = G[1]; c.beginPath(); c.ellipse(x + cos(q) * 6 * Z, y + sin(q) * 6 * Z, 9 * Z, 5.4 * Z, q, 0, 7); c.fill(); c.fillStyle = C[1]; c.beginPath(); c.ellipse(x + cos(q) * 12 * Z, y + sin(q) * 12 * Z, 4 * Z, 2.6 * Z, q, 0, 7); c.fill(); } }); for (let i = 0; i < 6; i++) { const m = i % 2 ? 1 : -1; leaf(p.x, p.y, base + m * (.35 + i * .14) + push * .3 + fl(i), L * (.34 - i * .025), .1, -m * .24); } flush(c, G, .8); break; }
    // round leaves in pairs, like eucalyptus
    case 'coin': { const M = Math.round(clamp(L / 32, 5, 10)); stem(1.7 * Z, 1, .35); for (let i = 1; i <= M; i++) { const u = i / M, [x, y, a] = on(u), l = clamp(L * .125, 13, 36) * (1.2 - u * .6); for (const m of i === M ? [0] : [1, -1]) { const b = a + m * (1.18 - u * .3 + .16 * H(i + m)) + fl(i + m) * 1.2, k = l * .16 * abs(m); disc(x + cos(b) * k, y + sin(b) * k, b, l * (.9 + .2 * H(i * 2 + m))); } } flush(c, T, .9 * Z); break; }
    // a drooping stem of small bells, with a few leaves at its foot
    case 'bells': { stem(1.6 * Z, 1, .3); for (let i = 1; i < 5; i++) { const [x, y, a] = on(i * .075), m = i % 2 ? 1 : -1; leaf(x, y, a + m * (.75 + .08 * i) + fl(i), clamp(L * .17, 20, 50) * (1.1 - i * .08), .24, -m * .14); } const M = Math.round(clamp(L / 26, 6, 12)), D = [], C = hot ? T : p.k > .42 ? tone : [T[0], T[1], T[2]];
      for (let i = 0; i < M; i++) { const u = .36 + .64 * i / (M - 1), [x, y, a] = on(u), m = i === M - 1 ? 0 : i % 2 ? 1 : -1, r = clamp(L * .036, 5, 12) * (1.25 - u * .6) * (E ? bud : 1), b = a + m * .95, k = r * (m ? 1.5 : .3), x2 = x + cos(b) * k, y2 = y + sin(b) * k; line(x, y, x2, y2, m * .3); D.push([x2, y2, (down ? turn(a, PI / 2) * .5 + a : PI / 2) + m * .16 + fl(i) * 2.2, r]); } flush(c, T, 1 * Z); bells(c, D, C); break; }
    default: { for (let i = 0; i < 13; i++) { const o = i - 6, h = .45 + .55 * H(i + 9); leaf(p.x + o * 3.2 * Z, p.y, base + o * .062 + push * (.45 + H(i) * .5), L * h, .026 + .012 * H(i + 3), o * .042 + push * .3 + (H(i + 5) - .5) * .12, i % 3 === 0); } flush(c, T, .8); }   // grass
  }
  E = null;
}

/* ---- loose leaves ---- */
// Each is a thin sheet in space: two halves folded up a little along the midrib, bowed along its length and twisted. It turns over as it
// flies, so a half gets narrow, catches the light or shows its paler underside. Everything on it (veins too) goes through the same turn.
// A half outline runs from the stalk (0, 0) to the tip (1, 0) as [along, out], in leaf lengths. A vein is [from, to, out at the end].
const toothed = (w, n, d) => [[0, 0], ...Array.from({ length: n }, (_, i) => { const u = (i + .15) / n, t = min(.995, (i + .95) / n); return [[u, w(u)], [t, w(t) + d * sin(PI * t)]]; }).flat(), [1, 0]];
const even = (w, n = 22) => Array.from({ length: n + 1 }, (_, i) => { const u = (1 - cos(PI * i / n)) / 2; return [u, w(u)]; });
const pairs = (w, n, lift, a = .07, b = .8) => Array.from({ length: n }, (_, i) => { const u = lerp(a, b, i / (n - 1)), t = u + lift * (1 - u * .55); return [u, t, w(t) * .9]; });
const W = {
  beech: u => 1.02 * u ** .62 * (1 - u) ** .86 * .8, birch: u => 1.9 * u ** .52 * (1 - u) ** 1.35 * .56, willow: u => .34 * u ** .75 * (1 - u) ** .95,
  oak: u => .72 * u ** .95 * (1 - u) ** .42, oakEdge: u => W.oak(u) * (.52 + .48 * abs(sin(PI * u * 4.5)) ** .8)
};
const FAN = Array.from({ length: 19 }, (_, i) => { const a = lerp(1.2, .07, i / 18), r = .84 * (1 - .16 * smooth((a - .85) / .35)) * (1 + .022 * sin(a * 23) + .012 * sin(a * 41)) * (1 - .2 * smooth((.2 - a) / .14)); return [r * cos(a), r * sin(a)]; });
const MAPLE = [[.14, 0], [.07, .13], [.1, .2], [0, .36], [.13, .33], [.15, .41], [.24, .33], [.27, .45], [.33, .44], [.36, .52], [.42, .49], [.56, .62], [.54, .5], [.6, .47], [.54, .39], [.57, .34], [.46, .22], [.42, .13], [.58, .19], [.6, .25], [.67, .17], [.76, .2], [.77, .12], [.86, .09], [1, 0]];
const SHAPE = [
  { q: toothed(W.beech, 15, .014), v: pairs(W.beech, 7, .2) },
  { q: even(W.willow), v: pairs(W.willow, 6, .16), bow: 1.5 },
  { q: even(u => W.beech(u) * .82), v: pairs(u => W.beech(u) * .82, 6, .22), bow: 1.2 },
  { q: Array.from({ length: 46 }, (_, i) => { const u = i / 45; return [min(1, u + .16 * W.oakEdge(u) * (1 - u)), W.oakEdge(u)]; }), v: [.5, 1.5, 2.5, 3.5].map(k => { const t = k / 4.5; return [max(.03, t - .13), t + .03, W.oak(t) * .84]; }) },
  { q: toothed(W.birch, 13, .02), v: pairs(W.birch, 6, .17, .05, .66) },
  { q: MAPLE, v: [[.14, .04, .31], [.14, .5, .54], [.2, .3, .4], [.5, .6, .19], [.62, .75, .15]], from: .14, sharp: 1 },
  { q: even(W.willow), v: pairs(W.willow, 6, .16), bow: 2 },
  { q: [[0, 0], [.05, .012], [.13, .1], ...FAN, [.6, 0]], v: [.12, .3, .48, .66, .84, 1.02].map(a => [0, .72 * cos(a), .72 * sin(a)]), fan: 1 }
];
export const SHAPES = SHAPE.length;
// from one colour: the upper side from shade to light, the underside from shade to light, and the veins
const pale = v => (parseInt(v.slice(1, 3), 16) + parseInt(v.slice(3, 5), 16) + parseInt(v.slice(5, 7), 16)) / 765 > .72;
export const LEAF = ['#F2480F', '#EE7B4B', '#F7BFA6', '#F3F0EA', '#B94A1C', '#8C8473', '#4B463E', '#CFC8B9', '#DB5A24', '#E9D2C2'].map(v => { const p = pale(v), dark = v === '#4B463E'; return { top: ramp(mix(v, dark ? '#1E1B17' : '#6B3A1E', p ? .22 : .24), mix(v, '#FFFFFF', p ? .55 : .13), 12), under: ramp(mix(v, '#8F8068', .24), mix(v, '#F4EDE2', dark ? .26 : .42), 12), vein: p ? mix(v, '#7A5A40', .34) : mix(v, '#FFE9D8', dark ? .26 : .4), stalk: mix(v, '#5B3A22', p ? .4 : .3) }; });
export function blade(c, l, z) {   // l.ph turns it over, l.a turns it on the page
  const Q = SHAPE[l.shape], C = l.col, own = l.i || 0, turnAt = l.ph - .42 * sin(2 * l.ph), fold = .3 + .16 * hash(own, 91), twist = (hash(own, 92) - .5) * 1.1, curl = (.16 + .26 * hash(own, 93)) * (Q.fan ? .6 : 1), side = (hash(own, 94) - .5) * .16 * (Q.bow || .7), size = z * (Q.fan ? 1.5 : 2) * (l.shape === 5 ? .9 : 1), cf = cos(fold), sf = sin(fold);
  const P = (u, v, m) => { const r = turnAt + twist * (u - .5), q = u * 2 - 1, h = v * sf + curl * (q * q - .35) * .5; return [(u - .5) * size, (v * cf * m * cos(r) - h * sin(r) + side * (q * q - .35)) * size]; };
  c.save(); c.translate(l.x, l.y); c.rotate(l.a); c.lineCap = 'round'; c.lineJoin = 'round';
  const near = sin(turnAt) > 0 ? 1 : -1;
  for (const m of [-near, near]) {
    const n = turnAt + m * fold, up = cos(n) > 0, L = clamp(.5 + .5 * cos(n - (up ? .7 : PI + .7)), 0, 1), R = up ? C.top : C.under, q = Q.q; let f = R(L * .85 + .08);
    if (z > 7) { f = c.createLinearGradient(-size / 2, 0, size / 2, 0); f.addColorStop(0, R(L * .85 - .22)); f.addColorStop(.42, R(L * .85 + .08)); f.addColorStop(1, R(L * .85 + .2)); }
    c.fillStyle = f; c.beginPath(); c.moveTo(...P(q[0][0], 0, m)); for (let i = 1; i < q.length; i++) c.lineTo(...P(q[i][0], q[i][1], m));
    for (let i = 7; i >= 0; i--) c.lineTo(...P(lerp(q[0][0], q[q.length - 1][0], i / 8), 0, m)); c.fill();
    // veins: from the midrib they swing forward and stop just inside the edge
    if (z > 6 && abs(cos(n)) > .22) { c.strokeStyle = C.vein; c.globalAlpha *= .62; c.lineWidth = max(.4, z * (Q.fan ? .018 : .024)); c.beginPath(); for (const [a, b, e] of Q.v) { c.moveTo(...P(a, 0, m)); c.quadraticCurveTo(...P(a + (b - a) * (Q.fan ? .5 : .38), e * .55, m), ...P(b, e, m)); } c.stroke(); c.globalAlpha /= .62; }
  }
  // the midrib thins out towards the tip, and the stalk is a slim, bent continuation of it
  const from = Q.from || 0, w0 = max(.55, z * .034), foot = P(from, 0, 1), next = P(from + .1, 0, 1), dy = (foot[1] - next[1]) / (foot[0] - next[0]), len = size * (Q.fan ? .42 : .2), bend = (hash(own, 95) - .5) * .5 * len;
  if (!Q.fan) { c.fillStyle = C.vein; c.beginPath(); const M = 8; for (let i = 0; i <= M; i++) { const [x, y] = P(lerp(from, .96, i / M), 0, 1); c.lineTo(x, y - w0 * (1 - i / M) - .12); } for (let i = M; i >= 0; i--) { const [x, y] = P(lerp(from, .96, i / M), 0, 1); c.lineTo(x, y + w0 * (1 - i / M) + .12); } c.fill(); }
  c.strokeStyle = C.stalk; c.lineWidth = max(.7, z * .055); c.beginPath(); c.moveTo(...foot); c.quadraticCurveTo(foot[0] - len * .5, foot[1] - dy * len * .5, foot[0] - len, foot[1] - dy * len + bend); c.stroke(); c.restore();
}
