// Windy day. Plants grow in from every side and stop short of the content. They stand in four depths, and every depth mixes
// pale, strong and dark ones. Loose leaves fly between the depths.
import { drift } from './entrance.js';
import { HANG, RISE, SIDE, LEAF, SHAPES, plant, blade } from './plants.js';
import { sin, cos, PI, TAU, max, min, abs, exp, floor, ceil, hypot, sqrt, atan2, clamp, lerp, smooth, hash, n1, turn, mix, middle, sheet, sign } from './kit.js';

// Plants are placed again for every new size, however small the step. Only on a phone a change in height alone can be the address bar coming and going.
const sized = make => { let W0 = 0, H0 = 0; return (w, h, S) => { if (w === W0 && (h === H0 || w < 760 && abs(h - H0) < 120)) return; make(w, h, S, W0, H0); W0 = w; H0 = h; }; };


/* ---- plants ---- */
// [light half, dark half, veins and stem] from one colour
const shades = v => { const dark = v === '#3E3B35' || v === '#5F594D'; return [mix(v, '#FFFFFF', dark ? .09 : .16), mix(v, '#4A3520', dark ? 0 : v === '#FFFFFF' ? .17 : v === '#ECEAE5' ? .13 : .08), mix(v, dark ? '#FFFFFF' : '#4A3520', dark ? .2 : .2)]; };
// far to near. Each row starts with the ones that must always be there, so few plants still have the full range of colour
const TONE = [['#E4E1D9', '#F9DDD0', '#DAD6CB', '#ECEAE5', '#D3CEC2'], ['#CFCABD', '#FFC4AB', '#FFFFFF', '#B9B3A4', '#DEDACF', '#A29B8A'], ['#A39C8B', '#E98A60', '#E3E0D7', '#7F7868', '#FFFFFF', '#C4BEB0'], ['#3E3B35', '#FF5A1F', '#B4AD9D', '#FFFFFF', '#5F594D', '#D0CBBF', '#C9521F']].map(L => L.map(shades));
const REACH = [1.75, 1.55, 1.34, 1.1, .92, .76];   // the ellipse round the content where stems stop, from the least reach to the most
const WARM = [[1], [1], [1], [1, 6]];
const COSTLY = ['palm', 'banana', 'monstera', 'willow', 'fern', 'pampas'];
const PALMS = ['palm', 'willow', 'fern'], LIGHT = ['bells', 'coin'];
const QUICK = { t: ['vine', 'leafy', 'sprig', 'wisteria', 'berry'], b: ['sprig', 'leafy'], l: ['leafy', 'sprig', 'berry'], r: ['leafy', 'sprig', 'berry'] };
// about how far a plant's leaves stand out from its stem, as a part of its length
const WIDE = { broad: .24, monstera: .34, banana: .2, palm: .3, fern: .2, leafy: .17, sprig: .15, grass: .3, pampas: .16, poppy: .16 };
// The garden is laid out once, for a browser window on a full HD screen, and every other screen shows that same garden, bigger or smaller.
// DESK is that page and RAIL its sidebar [x, y, half width, half height]. Before a search the plants keep a little more distance (IDLE, less so in
// the corners, and SHORT everywhere). During a search they reach as far in as they do on a laptop (LAP), as a part of the page. Phones have a layout of their own.
const DESK = [1920, 969], RAIL = [[40, 42, 18, 24], [40, 463, 25, 117], [40, 906, 25, 47]], LAP = [1527, 731], IDLE = { t: .9, b: .8, l: .98, r: .98 }, SHORT = { t: .93, b: .93, l: 1, r: 1 }, PAIR = .9;   // PAIR: the two big leaves at the bottom left
// the part of the plants at the back that come to the front, along each edge
const FORWARD = { t: .3, b: .2, l: .2, r: .2 };
const BIG = ['broad', 'banana', 'monstera'];
// big leaves among those that hang from the top: where along the edge, the kind, its size against the plant it replaces, and its depth
const CROWD = 82;   // how strongly plants that stand too close are left out on a smaller screen
const LEAVES = [[.18, 'broad', .9, 2], [.335, 'banana', .85, 2], [.6, 'monstera', .72, 1], [.735, 'broad', 1.02, 2], [.9, 'banana', 1.08, 1]];
/** What is free on a page of w by h that is drawn at the scale K (all lengths are in the garden's own units, a page pixel is K of them). */
const ground = (w, h, keep, u, K = 1) => {
  // how far a stem may go from (x, y) towards a before it comes too near the content, for each step of the reach
  const mid = (x, y) => middle(x * K, y * K, w * K, h * K), space = (x, y, a, n) => REACH.map((e, i) => { let d = i < 3 ? 44 + 46 * hash(n, 9) * u : 0; while (d < 700 && mid(x + cos(a) * d, y + sin(a) * d) > e) d += 8; return d; });
  // those along the top come in further, each by its own amount, but never into the title
  const room = (side, x, y, a, n) => { const D = space(x, y, a, n); if (side !== 't') return D; let end = 0; while (end < 700 && mid(x + cos(a) * end, y + sin(a) * end) > .84) end += 8; const more = 1 + .5 * hash(n, 71); return D.map(d => max(d, min(end, d * more + 22 * hash(n, 72) * u))); };
  // the sidebar's own places stay free: how far a plant can grow before one of its leaves would go behind them. The first place is the logo.
  const clear = (x, y, a, r) => { for (let d = 0; d < 700; d += 8) { const px = x + cos(a) * d, py = y + sin(a) * d; if (keep.slice(1).some(([kx, ky, rx, ry]) => hypot(max(0, abs(px - kx) - rx), max(0, abs(py - ky) - ry)) < r)) return max(0, d - 8); } return 700; };
  return { room, clear };
};
// how long the plants in the middle of each edge can get, for each step of the reach: with even corners, the ones there are about as long
const level = (all, free, even, want) => { const P = all.filter(p => !p.long); for (const d of 'tblr') { const M = P.filter(p => p.corner < .3 && (p.side === d || d === 'l' && p.side === 'r')), E = REACH.map((_, i) => M.length ? M.reduce((v, p) => v + min(p[free][i], p[want]), 0) / M.length : 200); for (const p of P) if (p.side === d) p[even] = E.map(v => max(90, v * (1 + .7 * p.k))); } };
// The logo's corner: the same plants, pushed away from it along the edges. Those on the top edge slide to the right and those on the left
// edge slide down. Down there the icons are in the way: a plant draws in just before them and comes out again below.
// fill 1 is not pushed at all (they grow behind the logo), 0 is pushed the furthest. measure(p) sets how long p can get where it stands now.
const slider = (P, w, h, keep, measure) => {
  const far = w * .5, nav = keep[1], foot = keep[2], above = nav ? nav[1] - nav[3] - 26 : h * .5, from = nav ? nav[1] + nav[3] + 26 : above, below = max(20, (foot ? foot[1] - foot[3] - 26 : h * .85) - from), whole = above + below;
  const moved = P.filter(p => !p.long && (p.side === 't' && p.x < far || p.side === 'l')); for (const p of moved) { p.logo = p.side === 't' || p.y < above ? 1 : 0; p.u = p.side === 't' ? p.x : clamp(p.y < above ? p.y : above + max(0, p.y - from), 0, whole); }   // this corner has more plants than the others, so it is full when nothing is pushed away
  return fill => { if (abs(fill - (P.at ?? -1)) < .001) return; P.at = fill; for (const p of moved) {
    const top = p.side === 't', all = top ? far : whole, gap = (1 - fill) * (top ? w * .2 : min(w * .2, above + below * .2)), u = gap + p.u * (all - gap) / all;
    if (top) p.x = u; else { p.y = u < above ? u : from + u - above; p.thin = smooth(abs(u - above) / 22); }
    measure(p);
  } };
};

/** The plants for a page of w by h: which ones, where, how big and in which colours. */
function design(w, h, keep) {
  const P = [], u = clamp(min(w / 1440, h / 860), .56, 1.25), phone = w < 760, { room, clear } = ground(w, h, keep, u);
  // place(k) gives the k-th try for a spot; the first one with enough free room is taken
  const add = (side, place, want, z, kind, n, tries = 1) => {
    want *= u; const r = (WIDE[kind] ? WIDE[kind] * want * .8 : 22) + 12;
    for (let k = 0; k < tries; k++) {
      const [x, y, a] = place(k), least = min(110, want * .8), far = clear(x, y, a, r); if (far < least) continue;
      // how much it belongs to a corner, where the plants of two edges meet
      const mx = clamp(x + cos(a) * want * .5, 0, w), my = clamp(y + sin(a) * want * .5, 0, h), corner = smooth((1.3 - hypot(min(mx, w - mx) / (w * .22), min(my, h - my) / (h * .42))) / .6);
      P.push({ side, x, y, a, want, free: room(side, x, y, a, n).map(d => min(d, far)), r, len: 0, z, kind, n, k: hash(n, 52), corner, dx: 0, v: 0 }); return;
    }
  };
  // no plant stands straight: each leans its own way, some a little and some more
  const lean = n => (hash(n, 2) > .5 ? 1 : -1) * (.1 + .36 * hash(n, 16));
  for (let z = 0; z < 4; z++) {
    const gap = [124, 140, 165, 205][z] * sqrt(u), top = Math.round(w / gap), tall = Math.round(h / gap), reach = [1.12, 1, .92, 1.08][z];
    for (let i = 0; i < top; i++) for (const m of [0, 1]) { const n = z * 100 + i + m * 1000, at = k => (i + .1 + hash(n, 1) * .8 + k * .3) / top, want = (190 + 130 * hash(n, 3)) * reach; if (m) add('b', k => [at(k) * w, h + 8, -PI / 2 + lean(n) - (at(k) - .5) * .2], want, z, RISE[(i * 3 + z * 4 + floor(hash(n, 51) * 2)) % RISE.length], n, 2); else add('t', k => [at(k) * w, -8, PI / 2 + lean(n) + (at(k) - .5) * .25], want, z, HANG[(i * 3 + z * 5 + floor(hash(n, 51) * 2)) % HANG.length], n); }
    for (let i = 0; i < tall; i++) for (const m of [1, -1]) { const n = z * 100 + i + (m > 0 ? 2000 : 2500), y0 = (i + .15 + hash(n, 1) * .7) / tall; if (y0 < .1 || y0 > .9) continue; add(m > 0 ? 'r' : 'l', () => [m > 0 ? w + 8 : -8, y0 * h, (m > 0 ? PI : 0) + lean(n) * 1.15], (phone ? 80 : 130) + 130 * hash(n, 3), z, SIDE[(i * 3 + z * 3 + (m > 0 ? 0 : 4) + floor(hash(n, 51) * 2)) % SIDE.length], n); }
  }
  // the order in which plants join as the amount goes up: the golden ratio keeps any part of them evenly spread along the edge
  for (let z = 0; z < 4; z++) 'tblr'.split('').forEach((d, q) => { const L = P.filter(p => p.z === z && p.side === d).sort((a, b) => 'lr'.includes(d) ? a.y - b.y : a.x - b.x); L.forEach((p, i) => { p.at = (i * .618 + hash(z * 9 + q, 60)) % 1; }); L.sort((a, b) => a.at - b.at).forEach((p, i) => { p.at = (i + .5) / L.length; const at = (i + q * 2) % TONE[z].length; p.T = TONE[z][at]; p.warm = WARM[z].includes(at); }); });
  // Along the bottom: no bare stretch, and none that barely shows. Where nothing would stand within a step, the nearest plant always does,
  // and every one there grows a quarter taller than on the other edges.
  const low = P.filter(p => p.side === 'b'), up = p => (share(p, .8) * .64 - p.at) * 14 + .5 > .6;
  for (const p of low) { const g = (share(p, .8) * .64 - p.at) * 14 + .5; if (g > 0) { p.raised = g < 1; p.at = 0; } }   // none half grown
  for (let x = 60; x < w - 20; x += 80) {
    if (low.some(p => up(p) && abs(p.x - x) < 48)) continue;
    const near = low.filter(p => !up(p) && abs(p.x - x) < 90).sort((a, b) => abs(a.x - x) - abs(b.x - x))[0]; if (near) { near.at = 0; near.raised = true; }
  }
  // Those that were short or missing before stand about a fifth lower than the rest.
  for (const p of low) { const k = p.raised || p.free[3] * 1.25 < 130 * u ? 1.0125 : 1.25; p.want *= k; p.lift = k; p.stump = 104 * k * u; p.free = p.free.map(d => max(d * k, p.stump)); }   // never a stump, also below the content
  P.slide = slider(P, w, h, keep, p => { const d = clear(p.x, p.y, p.a, p.side === 't' ? p.r : 14); p.free = room(p.side, p.x, p.y, p.a, p.n).map(v => min(v, d)); });
  // Of each kind that is slow to draw only the three biggest stay, counting those on the page first (at the usual amount and corners), and
  // none that is smaller than the usual plant. The others give their place to quick kinds that can grow from the same edge.
  const seen = p => (share(p, .8) * .64 - p.at) * 14 + .5 > 0, big = p => (seen(p) ? 1e4 : 0) + min(p.want, p.free[3]);
  const usual = P.reduce((v, p) => v + min(p.want, p.free[3]), 0) / P.length;
  for (const kind of COSTLY) for (const p of P.filter(p => p.kind === kind).sort((a, b) => big(b) - big(a)).filter((p, i) => i >= 3 || min(p.want, p.free[3]) < usual)) { const L = QUICK[p.side]; p.kind = L[floor(hash(p.n, 81) * L.length)]; }
  // Along the top they hang side by side, so there each quick one takes the kind whose nearest twin is furthest away.
  const top = P.filter(p => p.side === 't'), done = top.filter(p => COSTLY.includes(p.kind));
  for (const p of top.filter(p => !COSTLY.includes(p.kind)).sort((a, b) => seen(b) - seen(a) || a.x - b.x)) {
    const score = k => { const same = done.filter(q => q.kind === k); return min(1e4, ...same.map(q => abs(q.x - p.x))) - same.length; };
    p.kind = QUICK.t.reduce((best, k) => (score(k) > score(best) ? k : best)); done.push(p);
  }
  // The palms, and the willows and ferns that look like them, are the slowest where they hang close together: at the top left (both edges), lighter kinds take their places.
  let m = 0; for (const p of P.filter(p => PALMS.includes(p.kind) && (p.side === 't' && p.x < w * .42 || p.side === 'l' && p.y < h * .45)).sort((a, b) => a.x - b.x)) p.kind = LIGHT[m++ % LIGHT.length];
  // A few more stand in front: along every edge, those of the back that are furthest from the plants in front come forward and take their strong colours.
  for (const d of 'tblr') { const E = P.filter(p => p.side === d && seen(p)), v = p => 'lr'.includes(d) ? p.y : p.x, front = E.filter(p => p.z === 3), back = E.filter(p => p.z < 2);
    for (let i = Math.round(back.length * FORWARD[d]); i > 0; i--) {
      const gap = p => min(1e4, ...front.map(q => abs(v(q) - v(p)))), p = back.reduce((a, b) => (gap(b) > gap(a) ? b : a)), near = front.slice().sort((a, b) => abs(v(a) - v(p)) - abs(v(b) - v(p))).slice(0, 3).map(q => q.T);
      const L = [0, 2, 3, 1, 5, 4].filter(i => !near.includes(TONE[3][i])), at = L[floor(hash(p.n, 83) * min(3, L.length))]; p.z = 3; p.T = TONE[3][at]; p.warm = WARM[3].includes(at); front.push(p); back.splice(back.indexOf(p), 1);
    } }
  return P;
}

// Placed by hand: a single orange leaf beside the logo and some more plants in the middle of the bottom. [side, where along the edge (units for
// the leaf, a part of the page below), the lean, length, depth, kind, colour of TONE, one leaf only]
const EXTRA = [['t', 158, .14, 145, 3, 'monstera', [2, 1], true], ['b', .392, -.16, 150, 1, 'leafy', [2, 2]], ['b', .468, .12, 172, 2, 'poppy', [3, 1]], ['b', .492, -.2, 104, 3, 'grass', [2, 3]], ['b', .545, .1, 140, 1, 'broad', [1, 1], true], ['b', .598, -.12, 188, 1, 'sprig', [2, 0]], ['b', .645, .2, 112, 2, 'leafy', [2, 1]]];
const extras = (w, h) => EXTRA.map(([side, at, lean, long, z, kind, [a, b], single], i) => ({ side, x: side === 't' ? at : at * w, y: side === 't' ? -8 : h + 8, a: (side === 't' ? PI / 2 : -PI / 2) + lean, long, z, kind, single, T: TONE[a][b], warm: b === 1, n: 3000 + i * 7, k: hash(i, 91), at: .02 * i, corner: 1, dx: 0, v: 0 }));

// the big leaves along the top take the places of visible plants that are not in front
const hang = (P, w, L) => { const free = P.filter(p => p.side === 't' && p.z < 3 && (share(p, .8) * .64 - p.at) * 14 + .5 > .6); for (const [at, kind, size, z] of L) { if (!free.length) return; const p = free.reduce((a, b) => (abs(b.x / w - at) < abs(a.x / w - at) ? b : a)); free.splice(free.indexOf(p), 1); p.kind = kind; p.leaf = size; p.z = z; } };

let desk = null;
/** The garden on a page of w by h. K is its scale: P is in the garden's own units, on a page of P.w by P.h of them. */
function grow(w, h, keep) {
  const order = P => P.sort((a, b) => a.z - b.z || a.k - b.k);
  if (w < 760) { const P = design(w, h, keep); hang(P, w, [[.4, 'monstera', 1, 2], [.8, 'broad', 1, 2]]); level(P, 'free', 'even', 'want'); P.K = 1; P.w = w; P.h = h; return order(P); }
  const [W, H] = DESK, K = min(h / H, w / W * clamp(1.6 * h / w, 1, 1.3)), vw = w / K, vh = h / K, rail = keep.map(q => q.map(v => v / K));
  if (!desk) {
    desk = design(W, H, RAIL);
    hang(desk, W, LEAVES);
  }
  // the same plants at the same places, and their own order for when there is no room for all: first those in front and the big leaves
  let P = desk.map(p => ({ ...p, x: p.side === 'r' ? vw + 8 : p.x * (p.side === 'l' ? 1 : vw / W), y: p.side === 'b' ? vh + 8 : p.y * (p.side === 't' ? 1 : vh / H), dx: 0, v: 0 }));
  const tall = p => p.side === 'b' && BIG.includes(p.kind) && p.x < vw * .36;   // the two big leaves at the bottom left
  const need = max(0, 1 / K - 1) * CROWD, kept = [], shown = p => (share(p, .8) * .64 - p.at) * 14 + .5 > 0, first = p => (p.leaf || tall(p) ? -1 : BIG.includes(p.kind) || p.z === 3 ? 0 : 1) + p.at;
  for (const p of P.filter(shown).sort((a, b) => first(a) - first(b))) { const x = p.x + cos(p.a) * 120, y = p.y + sin(p.a) * 120; if (tall(p) || p.kind === 'grass' && p.z === 3 || kept.every(q => q.side !== p.side || p.side === 'b' && p.x > vw * .38 && p.x < vw * .66 || hypot(q.x + cos(q.a) * 120 - x, q.y + sin(q.a) * 120 - y) >= need)) kept.push(p); }
  P = P.filter(p => !shown(p) || kept.includes(p)).concat(extras(vw, vh));
  const here = ground(vw, vh, rail, 1.127, K), then = ground(W, H, RAIL, 1.127), lap = LAP[1] / H, reach = ground(LAP[0] / lap, H, [], 1.127, lap);
  const measure = p => {
    if (p.long) { const d = p.side === 'b' ? min(p.long, vh / 2 - 205 / K) : p.long; p.idle = p.most = 1e4; p.free = p.even = REACH.map(() => d); p.wide = p.evenWide = REACH.map(() => p.long * 1.15); return; }
    const X = p.x / vw, Y = p.y / vh, on = (g, w, h) => { const D = g.room(p.side, p.side === 'l' ? -8 : p.side === 'r' ? w + 8 : X * w, p.side === 't' ? -8 : p.side === 'b' ? h + 8 : Y * h, p.a, p.n); return p.side === 'b' ? D.map(d => max(d * p.lift, p.stump)) : D; };
    const far = here.clear(p.x, p.y, p.a, p.side === 't' ? p.r : 14), high = tall(p), size = (p.leaf || 1) * SHORT[p.side] * (high ? 1 : lerp(IDLE[p.side], 1, p.corner));
    // on a small screen the content takes more of the page: only what would run into it is shorter there. It has the title 185 px above the
    // middle of the page, the text box from 135 px above to 45 px below it and the homes down to 200 px. What hangs from the top ends clear of
    // the title and the text box, each plant at its own height
    const off = abs(p.x + cos(p.a) * p.want * .5 - vw / 2) * K, now = here.room(p.side, p.x, p.y, p.a, p.n), low = p.side === 'b';
    const px = low ? high || off > 330 && off < 400 ? h / 2 - 45 : off < 400 ? h / 2 - 200 : h : w / 2 - 400, above = max(80, h / 2 - lerp(212, 168, smooth((off - 240) / 60)) - 34 * hash(p.n, 90)) / K;
    const limit = i => p.side === 't' ? off < 440 ? above : vh : max(now[i], px / K, low ? p.stump : 0);
    p.most = p.want * (p.leaf || 1); p.cap = high ? (LAP[1] / 2 - 45) / lap * PAIR : 0;   // those are far in already
    p.idle = p.want * size * (high ? PAIR : 1); p.free = on(then, W, H).map((d, i) => min(d * size, limit(i), far) * (high ? PAIR : 1)); p.wide = on(reach, LAP[0] / lap, H).map(d => min(d * (p.leaf || 1), far));
  };
  for (const p of P) measure(p);
  P.slide = slider(P, vw, vh, rail, measure); P.K = K; P.w = vw; P.h = vh; level(P, 'free', 'even', 'idle'); level(P, 'wide', 'evenWide', 'most');
  return order(P);
}

// How much of the amount a plant's place gets. s.corner balances the corners against the middle of the edges: at .5 both look
// equally full, which takes fewer plants in a corner because two edges meet there.
const EVEN = .62, MORE = { t: 1.6, b: 1.3, l: 1.2, r: 1.3 };
const share = (p, b) => lerp((b > .5 ? 1.75 - b * 1.5 : 1) * MORE[p.side], (p.logo ? 1.5 : EVEN) * b * 2, p.corner);

// Blown off the page: a plant is swept past its own edge, foot and all, the ones nearest to the blast first
const GONE = .62;
function leave(c, p, s, blow) {
  if (s.mode !== 'out') return plant(c, p, s, blow);
  const { x, y } = p, u = clamp((s.modeT - .05 - .1 * p.k - hypot(x - s.from.x, y - s.from.y) / 9000) / .4, 0, 1), d = (p.len * 1.25 + 90) * u ** 2; if (u >= 1) return;
  p.x -= cos(p.a) * d; p.y -= sin(p.a) * d; plant(c, p, s, blow); p.x = x; p.y = y;
}

// how long a plant is right now: its own length, or as far as it can go. Those in a corner are held back to about the length of the others.
const step = (L, reach) => { const q = clamp(reach, 0, 1) * (REACH.length - 1), i = min(REACH.length - 2, floor(q)); return lerp(L[i], L[i + 1], q - i); };
const length = (p, s) => {
  const at = (want, free, even, reach) => { const d = min(want * (.5 + reach), step(free, reach)); return lerp(d, min(d, step(even, reach)), p.corner * min(1, 2 - 2 * s.corner)); };
  if (!p.wide) return at(p.want, p.free, p.even, s.reach);
  const rest = at(p.idle, p.free, p.even, s.rest); if (p.cap) return lerp(rest, min(rest, p.cap), s.go); return s.go ? rest + (max(rest, at(p.most, p.wide, p.evenWide, s.pull)) - rest) * s.go : rest;
};

// Each depth is kept on its own sheet. The near ones are redrawn every other frame and the far ones every fourth, which leaves the time to the flying leaves.
function layer(c, P, s, z, blow) {
  const K = P.sheets ??= [], r = c.getTransform().a, W = c.canvas.width, H = c.canvas.height; const every = s.mode === 'out' ? (z > 1 ? 1 : 2) : z > 1 || s.rush ? 2 : 4; let k = K[z]; const fresh = !k || k.v.width !== W || k.v.height !== H;
  if (fresh) { const [v, q] = sheet(W, H); k = K[z] = { v, q, n: 0 }; }
  if (fresh || s.still || ++k.n % every === (every > 2 ? z * 2 : z % every)) { s.every = every; k.q.setTransform(1, 0, 0, 1, 0, 0); k.q.clearRect(0, 0, W, H); k.q.setTransform(r * P.K, 0, 0, r * P.K, 0, 0); for (const p of P) if (p.z === z) { const on = smooth((min(1, s.amt * share(p, s.corner)) - p.at) * 14 + .5); p.len = length(p, s) * on * (p.thin ?? 1); if (p.len > 32) leave(k.q, p, s, blow); else p.S = null; } }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(k.v, 0, 0); c.restore();
}

/* ---- the air ---- */
// time to the next event: mostly short, sometimes a long calm
const pause = (t, lo, hi) => lo + (hi - lo) * hash(t, 77) ** 2.2;
const rim = (k, w, h) => { const a = hash(k) * TAU, r = .8 + hash(k, 2) * .35; return [w / 2 + cos(a) * w * .47 * r, h / 2 + sin(a) * h * .46 * r]; };   // a place near the edge of the page
const BLOW = 2.3, LONGEST = 8, EASE = .45;   // the least and the most seconds a strong wind lasts (it blows until the last leaf is gone), and how long it dies down
const EMPTY = .4, REFILL = 9, CALM = 12;   // then the leaves drift back gradually, a few at a time and loosely overlapping, until the page is full after 10 seconds. It stays full for 2, and then it blows again
const FULL = 2200;   // the speed of a strong wind at 100

/** All the air on the page: small gusts from any side, now and then a whirl, the pointer, and rarely one strong wind that clears everything. at(x, y) is its speed there in px/s. */
function weather() {
  let G = [], W = [], T = [], K = null, gustAt = 0, whirlAt = 0, stormAt = 0, asked = 0, lx = null, ly = 0;
  // small gusts and whirls: when new ones come, how they move, and their speed at (x, y)
  const spawn = (t, w, h) => {
    if (t > gustAt) { const n = hash(t, 5) > .74 ? 2 : 1; for (let i = 0; i < n; i++) { const [x, y] = rim(t + i * 9, w, h); G.push({ x, y, a: hash(t, i + 1) * TAU, r: 170 + 260 * hash(t, i + 2), v: 190 + 330 * hash(t, i + 3) ** 1.5, age: 0, life: .9 + 1.7 * hash(t, i + 4), bow: (hash(t, i + 6) - .5) * 1.1 }); } gustAt = t + pause(t, .4, 4.4); }
    if (t > whirlAt) { const [x, y] = rim(t, w, h); W.push({ x, y, m: hash(t, 1) > .5 ? 1 : -1, r: 80 + 120 * hash(t, 2), v: 230 + 190 * hash(t, 3), age: 0, life: 3 + 4 * hash(t, 4), k: hash(t, 5) * 90 }); whirlAt = t + 7 + 11 * hash(t, 9); }
  }, step = (t, dt, w, h) => {
    G = G.filter(g => (g.age += dt / g.life) < 1); for (const g of G) { g.a += g.bow * dt; g.x += cos(g.a) * g.v * .5 * dt; g.y += sin(g.a) * g.v * .5 * dt; g.on = smooth(g.age * 4) * smooth((1 - g.age) * 1.8) * g.v; }
    W = W.filter(g => (g.age += dt / g.life) < 1); for (const g of W) { const q = n1(t * .35 + g.k) * PI * 1.4 + g.k, o = smooth((1.5 - middle(g.x, g.y, w, h)) * 2), dx = g.x - w / 2, dy = g.y - h / 2, r = hypot(dx, dy) + 1; g.vx = cos(q) * 62 + dx / r * o * 120; g.vy = sin(q) * 44 + dy / r * o * 120; g.x = clamp(g.x + g.vx * dt, 10, w - 10); g.y = clamp(g.y + g.vy * dt, 10, h - 10); g.on = smooth(g.age * 5) * smooth((1 - g.age) * 5); }
  }, eddies = (x, y) => {
    let vx = 0, vy = 0; for (const g of G) { const d = ((x - g.x) ** 2 + (y - g.y) ** 2) / (g.r * g.r); if (d < 5) { const q = exp(-d) * g.on; vx += cos(g.a) * q; vy += sin(g.a) * q; } } 
    for (const g of W) { const dx = x - g.x, dy = y - g.y, d = hypot(dx, dy) + 1, u = d / g.r; if (u > 4) continue; const spin = u * exp(1 - u) * g.v * g.on * g.m, pull = (g.age < .8 ? -.36 * (u - .55) * exp(1 - u) : .9 * exp(-u)) * g.v * g.on; vx += -dy / d * spin + dx / d * pull + g.vx * exp(-u) * g.on; vy += dx / d * spin + dy / d * pull + g.vy * exp(-u) * g.on; }
    return [vx, vy];
  };
  const air = { eddies, storm: 0, a: 0, ends: 0, step(s, w, h) {
    const t = s.t, dt = s.dt; if (!stormAt) { stormAt = t + 7; whirlAt = t + 4; asked = s.storm; }
    // a search takes over: all winds stop, and the page breathes in, then out (see at)
    air.mode = s.mode; air.mt = s.modeT; air.s = s; air.w = w; air.h = h; if (s.mode) {
      K = null; air.storm = 0; T = []; stormAt = t + CALM; if (s.mode !== 'in' || s.modeT < dt * 2) { G = []; W = []; gustAt = t + 1; whirlAt = t + 1.6; }
      // while the pictures play, the small gusts and the whirls go on as always
      if (s.mode === 'in') spawn(t, w, h);
      step(t, dt, w, h); return;
    }
    // a strong wind: everything holds its breath, then a front crosses the page
    if (!K && (t > stormAt || s.storm !== asked)) { asked = s.storm; K = { t: -.55, v: 300 + 1900 * s.strong, a: hash(t, 3) * TAU, far: abs(w) + abs(h) }; air.a = K.a; G = []; W = []; }
    if (K) { K.t += dt; K.w = w; K.h = h; if (!K.off && (K.t > BLOW && !s.flying || K.t > LONGEST)) { K.off = K.t; air.ends = t; } if (K.off && K.t > K.off + EASE) { K = null; stormAt = air.ends + CALM; gustAt = t + 2; whirlAt = t + 9; } } air.storm = K ? (K.t > 0 ? 1 : -1) : 0;
    if (!K) spawn(t, w, h);
    step(t, dt, w, h);
    // the pointer drags the air along behind it
    if (s.pw > .1) { if (lx !== null) { const vx = (s.px - lx) / max(.008, s.real), vy = (s.py - ly) / max(.008, s.real), v = hypot(vx, vy), e = T[T.length - 1]; if (v > 60 && (!e || hypot(e.x - s.px, e.y - s.py) > 26)) T.push({ x: s.px, y: s.py, vx: vx * min(1, 900 / v), vy: vy * min(1, 900 / v), age: 0 }); } lx = s.px; ly = s.py; } else lx = null;
    T = T.filter(q => (q.age += dt / 1.25) < 1).slice(-26); for (const q of T) { q.x += q.vx * .16 * dt; q.y += q.vy * .16 * dt; }
  }, at(x, y) {
    let vx = 0, vy = 0;
    // in: every edge has its own wind that blows straight away from it, hard at first and then steady. out: one blast from the middle
    if (air.mode === 'in') { const { w, h, mt } = air, v = (760 * exp(-mt * 1.5) + 130 + 50 * n1(mt * 1.7 + (x + y) * .002)) * smooth(mt * 7), a = w * .24, b = h * .26, [ex, ey] = eddies(x, y); return [ex + v * (exp(-max(0, x) / a) - exp(-max(0, w - x) / a)), ey + v * (exp(-max(0, y) / b) - exp(-max(0, h - y) / b))]; }
    if (air.mode === 'out') { const dx = x - air.s.from.x, dy = y - air.s.from.y, r = hypot(dx, dy) + 1, v = FULL * smooth((air.mt - r / 5200) * 14), q = n1(x * .006 + y * .005 + air.mt * 4) * .3; return [(dx - dy * q) / r * v, (dy + dx * q) / r * v]; }
    if (K) { const ca = cos(K.a), sa = sin(K.a), along = ((x - K.w / 2) * ca + (y - K.h / 2) * sa) / K.far + .5, v = K.t < 0 ? -70 * smooth((K.t + .55) / .5) : K.v * smooth((K.t - along * .55) * 5) * (K.off ? smooth(1 - (K.t - K.off) / EASE) : 1), sway = n1(x * .004 + y * .003 - K.t * 3) * .28; vx += (ca - sa * sway) * v; vy += (sa + ca * sway) * v; }
    const [ex, ey] = eddies(x, y); vx += ex; vy += ey;
    let hx = 0, hy = 0, n = 0; for (const q of T) { const d = ((x - q.x) ** 2 + (y - q.y) ** 2) / 15000; if (d > 5) continue; const k = exp(-d) * (1 - q.age); hx += q.vx * k; hy += q.vy * k; n += k; } const m = .75 / max(1, n * .8); return [vx + hx * m, vy + hy * m];
  } }; return air;
}

/* ---- the garden ---- */
const HAZE = '#D6D0C9';
/** size(w, h, s) and draw(c, w, h, s), with s = t seconds and dt since the last frame (both slow down in slow motion), real the true dt, still for
 *  less motion, grow 0..1 at the start, the numbers of Ambient.jsx (amt, corner, fill, reach, leaves, strong, storm), px, py, pw the pointer and
 *  its weight, keep the sidebar's places that stay free [x, y, half width, half height] with the logo first, back how far everything has stepped back from
 *  the text box (0, or 1 while someone writes; it runs in true time and springs past 1 at first, and below 0 everything is drawn towards it) and from the point it is pushed away from, wave(x, y) height of the ripples there,
 *  haze 0..1 how far away it looks, blind to let time pass without drawing. For a search, mode is 'in' or 'out' for modeT seconds; empty is set once everything has left the page. */
export function garden() {
  let P = [], L = [], air = weather(), shared = false;
  // where a leaf stays during a search: its own place on the page, round which it keeps wandering
  const spot = (l, s, w, h) => [(l.to?.[0] ?? .5) * w + 30 * n1(s.t * .2 + l.i * 3) + 12 * sin(s.modeT * .9 + l.i), (l.to?.[1] ?? .1) * h + 26 * n1(s.t * .23 + l.i * 7 + 40)];
  // Places for n leaves: some in every corner, a good part loosely along the four edges, the rest between there and the middle, which stays free.
  // Each goes to the leaf that is nearest, starting from the middle. Leaves from number `had` on are not on the page yet and fly in.
  const scatter = (n, had, w, h) => {
    const Q = [], free = L.slice(0, n), rx = min(w * .3, 360) + 20, ry = min(h * .3, 240), open = (x, y, k = 1) => hypot((x - .5) * w / rx, ((y - .5) * h - 20) / ry) > k; for (let i = had; i < n; i++) L[i].back = 1;
    const M = min(3, Math.round(n / 22)); for (let c = 0; c < 4; c++) for (let i = 0; i < M; i++) { const x = .025 + (.03 + .1 * hash(c * 9 + i, 31)) * (i ? 1 : .4), y = .04 + (.03 + .15 * hash(c * 9 + i, 32)) * (i === 1 ? .4 : 1); Q.push([c & 1 ? 1 - x : x, c > 1 ? 1 - y : y]); }
    const E = Math.round(n * .36), round = 2 * (w + h); for (let i = 0; i < E; i++) { let d = (i + .2 + .6 * hash(i, 33)) / E * round; const m = .025 + .075 * hash(i, 34); if (d < w) Q.push([d / w, m * 1.5]); else if ((d -= w) < h) Q.push([1 - m, d / h]); else if ((d -= h) < w) Q.push([1 - d / w, 1 - m * 1.5]); else Q.push([m, 1 - (d - w) / h]); }
    for (let k = 1; Q.length < n && k < n * 9; k++) { const x = .08 + .84 * ((k * .7549 + .05 * hash(k, 21)) % 1), y = .1 + .8 * ((k * .5698 + .07 * hash(k, 22)) % 1); if (open(x, y)) Q.push([x, y]); }
    Q.sort((a, b) => hypot(a[0] - .5, a[1] - .5) - hypot(b[0] - .5, b[1] - .5)); for (const q of Q) { let best = 0, near = 1e9; free.forEach((l, i) => { const d = l.back ? 260 + 300 * hash(l.i, 15) : hypot(l.x - q[0] * w, l.y - q[1] * h); if (d < near) { near = d; best = i; } }); const [l] = free.splice(best, 1); if (l) l.to = q; }
  };
  // a new leaf waits its turn, then drifts in from any edge
  const enter = (l, s, w, h) => { const k = s.t + l.i, e = hash(k, 1) * (w + h) * 2, a = e < w ? [e, -34] : e < w + h ? [w + 34, e - w] : e < w * 2 + h ? [e - w - h, h + 34] : [-34, e - w * 2 - h]; l.x = a[0]; l.y = a[1]; const q = atan2(h / 2 - l.y, w / 2 - l.x) + (hash(k, 2) - .5) * 1.5, v = 55 + 60 * hash(k, 3); l.vx = cos(q) * v; l.vy = sin(q) * v; l.push = 1; l.in = [l.vx, l.vy]; l.back = 0; };
  return { size: sized((w, h, S, w0, h0) => {
    // the plants that were there already keep swaying, and the leaves in the air stay where they were on the page
    const old = new Map(P.map(p => [p.side + p.n, p])); P = grow(w, h, S?.keep || []); for (const p of P) { const o = old.get(p.side + p.n); if (o) { p.dx = o.dx; p.v = o.v; } } const had = L;
    L = Array.from({ length: Math.round(clamp(w * h / 4100, 80, 440)) }, (_, i) => { let x, y, k = 0; do { x = hash(i, 1 + k) * w; y = hash(i, 2 + k) * h; k += 7; } while (middle(x, y, w, h) < 1.1 && k < 90); return { i, x, y, vx: 0, vy: 0, d: hash(i, 3), k: hash(i, 4), a: hash(i, 5) * TAU, sp: 0, ph: hash(i, 6) * 9, shape: i % SHAPES, z: (z => z > 19 ? 19 + (z - 19) * .35 : z)(8 + 9 * hash(i, 8) + 14 * hash(i, 8) ** 4), col: LEAF[(i * 3 + (i / 10 | 0)) % LEAF.length], back: 0, push: 0 }; }); L = L.map((l, i) => had[i] ? { ...had[i], x: had[i].x * w / w0, y: had[i].y * h / h0 } : l); }), draw(c, w, h, s) {
    const K = P.K; P.slide(s.fill); air.step(s, w, h); const most = 170 + 240 * s.strong, blow = (x, y) => { const [a, b] = air.at(x, y), v = hypot(a, b), k = v > most ? most / v / 175 : 1 / 175; return [a * k, b * k]; }, had = Math.round(L.length * clamp(s.leaves, 0, 1)), n = s.mode ? min(L.length, Math.round(had * 1.5)) : had, dt = s.dt, storm = air.storm > 0, inn = s.mode === 'in', off = s.mode === 'out';
    if (inn && !shared) scatter(n, had, w, h); shared = inn;
    for (let i = 0; i < n; i++) {
      const l = L[i]; if (l.back && off) { l.back = Infinity; continue; } if (l.back && inn) { if (hash(i, 14) < s.modeT / .9) { enter(l, s, w, h); const [x, y] = l.to || [.5, 0], m = min(x * w, w - x * w, y * h, h - y * h); if (m === x * w) { l.x = -34; l.y = y * h; } else if (m === w - x * w) { l.x = w + 34; l.y = y * h; } else { l.x = x * w; l.y = m === y * h ? -34 : h + 34; } l.push = 0; } continue; } if (l.back && air.storm) l.back = Infinity; if (l.back === Infinity && !air.storm) l.back = air.ends + EMPTY + REFILL * hash(s.t, i) ** .85; if (l.back) { if (s.t > l.back && !air.storm) enter(l, s, w, h); continue; }
      let [vx, vy] = air.at(l.x, l.y); const near = .6 + l.d * .8, own = l.i * 5.3;
      // depth drifts too, so a leaf passes in front of a plant and later behind it
      l.d = clamp(l.d + n1(s.t * .13 + own) * dt * .22, 0, 1);
      // on top of the wind each leaf has a mind of its own: a slow private course, stronger at some times than at others
      const mood = .5 + .5 * n1(s.t * .23 + own * 2), q = n1(s.t * .19 + own) * TAU, v = 30 * (.25 + mood); vx = vx * near + cos(q) * v; vy = vy * near + sin(q) * v * .8 + 15 * (.5 + l.k) + sin(l.ph) * 14;
      if (l.push) { vx += l.in[0] * l.push; vy += l.in[1] * l.push; l.push = max(0, l.push - dt / 3.5); }
      // a search draws the leaves in, each to its own place, so they end up all over the page
      // first the wind takes it there, then it is only loosely held: gusts and whirls carry it off and it drifts back, but not into the middle
      if (inn) {
        const [tx, ty] = spot(l, s, w, h), dx = tx - l.x, dy = ty - l.y, r = hypot(dx, dy) + 1, loose = smooth((s.modeT - .8) / .8), v = min(r * lerp(1.9, .75, loose), 190 + 420 * exp(-s.modeT * .9)) * (.7 + .5 * l.k), [ex, ey] = air.eddies(l.x, l.y);
        vx = (vx - ex) * .22 + ex + dx / r * v; vy = (vy - ey) * .22 + ey + dy / r * v;
        const mx = l.x - w / 2, my = l.y - h / 2 - 20, m = hypot(mx, my) + 1, g = smooth((1.12 - hypot(mx / min(w * .3, 360), my / min(h * .3, 240))) / .35) * 260; vx += mx / m * g; vy += my / m * g;
      }
      // each leaf dares to come a different way into the middle before it slides off round the content. A strong wind takes it straight across.
      const e = middle(l.x, l.y, w, h), edge = .82 + .42 * hash(l.i, 12); if (e < edge && !storm && !s.mode) { const dx = l.x - w / 2, dy = l.y - h / 2, r = hypot(dx, dy) + 1, g = .92 * smooth((edge - e) / .3), m = dx * vy - dy * vx > 0 ? 1 : -1, sp = hypot(vx, vy); vx = lerp(vx, -dy / r * m * sp + dx / r * 60, g); vy = lerp(vy, dx / r * m * sp + dy / r * 60, g); }
      if (!s.mode) for (const [x, y, rx, ry] of s.fill > .5 ? s.keep.slice(1) : s.keep) { const dx = l.x - x, dy = l.y - y, ox = abs(dx) - rx, oy = abs(dy) - ry, m = l.z * 1.3 + 16; if (ox > m || oy > m) continue; const g = 150 * smooth((m - max(ox, oy)) / 26); if (oy > ox) vy += sign(dy) * g; else vx += sign(dx) * g + (storm ? 0 : 20); }
      vy -= s.wave(l.x, l.y) * 200;
      const quick = min(1, dt * (off ? 9 : (1.6 + l.k * 2.2) * (storm || inn ? 1.8 : 1))); l.vx += (vx - l.vx) * quick; l.vy += (vy - l.vy) * quick; l.x += l.vx * dt; l.y += l.vy * dt;
      const sp = min(700, hypot(l.vx, l.vy)); l.sp += ((.35 + sp * .017) * (l.i & 1 ? 1 : -1) * (.6 + mood * .8) - l.sp) * min(1, dt * 2); l.a += l.sp * dt * .8; l.ph += (abs(l.sp) * 1.4 + .5) * dt;
      // gone: a single leaf is soon replaced, but those that a strong wind took wait until it is over
      if (l.x < -60 || l.x > w + 60 || l.y > h + 60 || l.y < -60) l.back = air.storm || off ? Infinity : s.t + 2.5 * hash(s.t, l.i);
    }
    s.flying = 0; for (let i = 0; i < n; i++) if (!L[i].back) s.flying++; s.empty = off && !s.flying && s.modeT > GONE;
    if (s.blind) return;
    // stepped back: each leaf is pushed outward its own way and deeper among the plants, at its own size
    const b = s.back, deep = l => s.mode && hash(l.i, 17) < .7 ? 1 : l.d - .3 * b, fly = (from, to) => { for (let i = 0; i < n; i++) { const l = L[i], d = deep(l); if (l.back || d < from || d >= to) continue;
      const z = l.z * (.62 + l.d * .85) * (s.way ? 1 : .3 + .7 * s.grow), aside = s.way ? drift(s.way, l.i, s.age, w) : 0; if (aside < -2) { const x = l.x; l.x += aside; blade(c, l, z); l.x = x; continue; } if (abs(b) < .002) { blade(c, l, z); continue; }
      const dx = l.x - s.from.x, dy = l.y - s.from.y, r = hypot(dx, dy) + 1, m = b * (b < 0 ? .3 : 1) * (26 + 44 * hash(l.i, 41)) * (.55 + .8 * exp(-r / 420)), x = l.x, y = l.y, a = l.a; l.x += dx / r * m; l.y += dy / r * m; l.a += b * (hash(l.i, 42) - .5) * .9; blade(c, l, z * (1 - (s.mode ? .16 : 0) * b)); l.x = x; l.y = y; l.a = a; } };
    // while someone writes, the garden seems further away: air lies between it and the eye, a little more in front of each depth behind.
    // It takes away contrast and colour (darks get lighter, whites get duller) but nothing changes size.
    const air_ = k => { if (s.haze < .01) return; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = k * s.haze; c.fillStyle = HAZE; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); };
    // the plants live in the garden's own units
    const own = { ...s, w: P.w, h: P.h, px: s.px / K, py: s.py / K, from: { x: s.from.x / K, y: s.from.y / K }, wave: (x, y) => s.wave(x * K, y * K) }, wind = (x, y) => blow(x * K, y * K);
    layer(c, P, own, 0, wind); fly(-9, .25); air_(.14); layer(c, P, own, 1, wind); fly(.25, .5); air_(.14); layer(c, P, own, 2, wind); fly(.5, .76); air_(.14); layer(c, P, own, 3, wind); fly(.76, 2); air_(.44);
  } };
}
