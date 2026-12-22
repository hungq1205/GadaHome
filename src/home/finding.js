// Text box → Finding pictures → map marker. A pure function of time, so it can be scrubbed, slowed and cut short safely.
// The orange search button becomes the first orange piece of the first picture; the last picture shrinks into the marker's icon.
import { cubic, clamp, lerp } from '../lib/motion.js';
import { GRAPHICS, NS, OR, set, svgEl } from './graphics.js';

const EZ = {
  lin: t => t, whip: cubic(.82, 0, .18, 1), pop: cubic(.14, 1, .28, 1), out: cubic(.23, 1, .32, 1), heavy: cubic(.55, 0, .85, .35),
  spring: cubic(.22, 1.32, .36, 1), io: cubic(.5, 0, .3, 1), snap: cubic(.6, 0, .2, 1.22)
};
/** Keyframes: k(t, [t0, v0], [t1, v1, ease], ...) */
const k = (t, ...f) => {
  if (t <= f[0][0]) return f[0][1];
  for (let i = 1; i < f.length; i++) if (t < f[i][0]) return lerp(f[i - 1][1], f[i][1], (f[i][2] || EZ.out)((t - f[i - 1][0]) / (f[i][0] - f[i - 1][0])));
  return f[f.length - 1][1];
};
const { sin, cos, PI, max, min, abs } = Math;
const S = 46, FOOT = 37;            // marker head size; the pictures' feet, measured from their centre
const IN_MS = 720, SWAP = 400;       // the box becomes the first picture; one picture changes into the next
const LEAD = 80, GAP = 760;         // first jump of a picture; from one jump to the next, so there is a rest in between
const turnOf = id => LEAD + GAP * 3 + GRAPHICS[id].take + 240;
const OUT = 500, LANDING = 440;     // last picture → marker; touchdown
const ALL = 3;                      // a search always shows this many pictures
const N = 140;                      // points per outline while a shape is changing

/* ---- outlines ---- */
const probe = document.createElementNS(NS, 'path');
const sample = d => { probe.setAttribute('d', d); const L = probe.getTotalLength(); return Array.from({ length: N }, (_, i) => { const p = probe.getPointAtLength(L * i / N); return [p.x, p.y]; }); };
const shapes = {}, shape = id => shapes[id] ||= sample(GRAPHICS[id].d);
const unit = P => { const xs = P.map(p => p[0]), ys = P.map(p => p[1]), a = min(...xs), b = min(...ys), w = max(...xs) - a || 1, h = max(...ys) - b || 1; return P.map(p => [(p[0] - a) / w, (p[1] - b) / h]); };
// turn B's points so each one starts closest to its partner in A
const align = (A, B) => {
  const a = unit(A), b = unit(B); let best = 1e9, at = 0;
  for (let r = 0; r < N; r++) { let s = 0; for (let i = 0; i < N; i += 2) { const q = b[(i + r) % N]; s += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2; } if (s < best) { best = s; at = r; } }
  return A.map((_, i) => B[(i + at) % N]);
};
const mix = (A, B, e) => A.map((p, i) => { const q = typeof e === 'function' ? e(p, i) : e; return [lerp(p[0], B[i][0], q), lerp(p[1], B[i][1], q)]; });
const line = P => 'M' + P.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
// the drawn outline carries a 12px round stroke, so every box is inset by 6
const rrect = (x, y, w, h, r) => { x += 6; y += 6; w = max(1, w - 12); h = max(1, h - 12); r = clamp(r - 6, .1, min(w, h) / 2); return `M${x + w / 2} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; };

/**
 * `pictures` is the running order, first one first. `finish()` ends the run after the picture that is showing
 * (or right after a change, the one coming up), but never before all three have been seen; without it every picture gets its turn.
 * `target` is where the marker's tip lands, in home's own pixels.
 */
export function createFinding(home, { pictures, target }) {
  const t1 = IN_MS, o = home.getBoundingClientRect();
  const q = s => home.querySelector(s), rect = el => { const r = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const boxEl = q('.cp-box'), sendEl = q('.send'), strip = q('.strip'), head = q('h1'), side = q('.side');
  // measure the resting layout, not whatever squash is playing on the elements
  const still = e => e.getAnimations({ subtree: true }).forEach(a => a.cancel());
  still(boxEl); still(sendEl);
  sendEl.style.transition = 'none'; sendEl.style.scale = '1'; sendEl.style.translate = '0 0';
  const B = rect(boxEl), b0 = rect(sendEl), R0 = parseFloat(getComputedStyle(boxEl).borderTopLeftRadius);
  const bx = b0.x + b0.w / 2, by = b0.y + b0.h / 2, s0 = b0.w, cx = target.x, ground = target.y, cy = ground - S * .707, HY = ground - 28;
  const L = B.x - cx, my = B.y + B.h / 2 - HY;   // the box in the pictures' own coordinates

  const div = (cls, parent) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };
  const root = div('mx', home), sv = svgEl('svg', root, { class: 'mx-house' }), g = svgEl('g', sv);
  const body = svgEl('path', g, { fill: '#fff', stroke: '#fff', 'stroke-width': 12, 'stroke-linejoin': 'round' }), inner = div('mx-inner', root);
  const top = svgEl('svg', root, { class: 'mx-top' }), ball = div('mx-ball', root), fx = svgEl('svg', root, { class: 'mx-fx' });
  ball.innerHTML = `<div class="mx-shadow"></div><div class="mx-head"></div><div class="mx-ic"><svg viewBox="0 0 21 21" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.6" cy="9.6" r="5.7"/><path d="M14 14l4 4"/></svg><svg viewBox="0 0 21 21"><path transform="translate(10.5 13.7) scale(.2)" fill="currentColor" stroke="currentColor" stroke-width="12" stroke-linejoin="round" d="${GRAPHICS.house.d}"/></svg></div>`;
  const [shadow, headEl, ic] = ball.children;

  const cards = home.classList.contains('tucked') || home.classList.contains('tucking') ? [] : [...home.querySelectorAll('.pc:not(.off)')], all = [strip, head, side, ...cards].filter(Boolean);
  all.forEach(still);

  // the text, and the filters, as loose things inside the box
  const pieces = [...boxEl.querySelectorAll('[data-piece]')].map(e => {
    const r = rect(e), c = e.cloneNode(true), d = div('mx-piece', inner); c.querySelectorAll('textarea').forEach(t => t.remove());
    let w = r.w; if (e.classList.contains('tx')) { const h = e.querySelector('.hint:not([hidden])'); w = min(r.w, h ? max(...[...h.children].map(s => s.offsetLeft + s.offsetWidth)) : textWidth(e.querySelector('.ink-layer'))); }
    c.style.cssText = `width:${r.w}px;height:${r.h}px;margin:0`; d.appendChild(c); d.setAttribute('inert', '');
    return { d, x: r.x + w / 2 - cx, y: r.y + r.h / 2 - HY, w, h: r.h };
  });
  boxEl.style.visibility = sendEl.style.visibility = 'hidden'; home.classList.add('leaving');

  /* ---- drawing ---- */
  // x,y is the ball's centre when unsquashed; squash pivots on its foot unless pv is 0 (centre)
  const drawBall = ({ x, y, s = S, sx = 1, sy = 1, rot = 0, tip = 0, house = 0, ics = 1, pv = 1, sh = 0, flat = 0, show = 1 }) => {
    const foot = s * (.5 + .207 * tip) * pv;
    ball.style.cssText = `transform:translate(${x}px,${y + foot}px) rotate(${rot}deg) scale(${sx},${sy}) translateY(${-foot}px);visibility:${show && s > .5 ? 'visible' : 'hidden'}`;
    headEl.style.cssText = `width:${s}px;height:${s}px;left:${-s / 2}px;top:${-s / 2}px;border-radius:50% 50% 50% ${50 * (1 - tip)}%;transform:rotate(-45deg);border-width:${2.5 * tip}px;` + (flat ? 'box-shadow:none' : '');
    ic.style.transform = `scale(${s / 46 * ics})`; ic.children[0].style.display = house ? 'none' : ''; ic.children[1].style.display = house ? '' : 'none';
    shadow.style.cssText = `top:${foot - 2}px;opacity:${sh}`;
  };
  // the white body: outline `d` in picture coordinates, squashed around its feet
  const drawBody = (d, { x = 0, y = 0, sx = 1, sy = 1, rot = 0, sc = 1, foot = FOOT } = {}) => {
    sv.style.visibility = d ? 'visible' : 'hidden'; if (!d) { inner.style.visibility = 'hidden'; return; }
    set(body, { d }); const tr = `translate(${cx + x} ${HY + y + foot * sc}) rotate(${rot}) scale(${sc * sx} ${sc * sy}) translate(0 ${-foot})`; set(g, { transform: tr }); layer.setAttribute('transform', tr);
    if (inner.style.visibility !== 'hidden') inner.style.clipPath = `path("${d}")`;
  };
  const layer = svgEl('g', top);
  inner.style.left = cx + 'px'; inner.style.top = HY + 'px';
  // loose things keep their place until `at(piece)` says otherwise: { x, y, s, r }
  const drawPieces = at => { let any = 0; pieces.forEach((p, i) => { const a = at(p, i); if (a.s > .04) any = 1; p.d.style.cssText = `width:${p.w}px;height:${p.h}px;transform:translate(${a.x - p.w / 2}px,${a.y - p.h / 2}px) rotate(${a.r || 0}deg) scale(${a.s});visibility:${a.s > .04 ? 'inherit' : 'hidden'}`; }); inner.style.visibility = any ? 'visible' : 'hidden'; };

  // short crisp strokes that snap outward
  const bursts = [];
  const burst = (at, x, y, { n = 3, spread = 60, start = -90, r = 26, dur = 240, len = 7 } = {}) => {
    const ls = Array.from({ length: n }, () => svgEl('line', fx, { stroke: OR }));
    bursts.push(t => {
      const p = (t - (typeof at === 'function' ? at() : at)) / dur, on = p > 0 && p < 1;
      ls.forEach((l, i) => {
        l.style.display = on ? '' : 'none'; if (!on) return;
        const a = (start - spread / 2 + (n > 1 ? spread * i / (n - 1) : 0)) * PI / 180, d = r + EZ.out(p) * 13, Z = len * sin(PI * min(1, p * 1.02));
        set(l, { x1: x + cos(a) * d, y1: y + sin(a) * d, x2: x + cos(a) * (d + Z), y2: y + sin(a) * (d + Z) });
      });
    });
  };
  burst(() => T + 25, cx, ground, { spread: 50, start: 180 }); burst(() => T + 25, cx, ground, { spread: 50, start: 0 });

  // "Đang tìm" with three dots; letters spring in one by one and tuck away the same way
  const lab = div('mx-label', root), ch = [...'Đang tìm'].map(c => { const s = document.createElement('span'); s.textContent = c === ' ' ? '\u00a0' : c; lab.appendChild(s); return s; });
  const letters = [...ch, ...[0, 1, 2].map(() => { const s = document.createElement('i'); lab.appendChild(s); return s; })];
  const drawLabel = t => {
    lab.style.transform = `translate(${cx}px,${HY + FOOT + 32}px) translate(-50%,-50%)`;
    letters.forEach((s, i) => {
      const e = k(t, [t1 - 130 + i * 16, 0], [t1 + 70 + i * 16, 1, EZ.spring]), z = k(t, [t2 + 10 + i * 8, 0], [t2 + 120 + i * 8, 1, EZ.heavy]);
      const dot = i >= ch.length && t > t1 && t < t2 ? -4 * max(0, sin((t - t1) / 210 - (i - ch.length) * .75)) : 0;
      s.style.transform = `translateY(${(1 - e) * 13 - sin(PI * z) * 4 + z * 11 + dot}px) scale(${(.7 + .3 * e) * (1 - z * .7)},${(1.2 - .2 * e) * (1 - z)})`; s.style.opacity = min(1, e * 2) * (z < 1 ? 1 : 0);
    });
  };

  /* ---- the pictures ---- */
  const hit = t1 - 110;                 // the button arrives and becomes the first orange piece
  let at0 = t1;
  const turns = pictures.map((id, i) => {
    const G = GRAPHICS[id], P = shape(id), gg = svgEl('g', layer), draw = G.build(gg), start = at0, end = start + turnOf(id), on = i ? start - 170 : t1 - 170, w = max(...P.map(p => abs(p[0]))) + 6;
    at0 = end + SWAP;
    const first = n => !i && !n, beat = n => first(n) ? hit : start + LEAD + n * GAP, down = n => beat(n) + (first(n) ? 0 : G.land * G.take);   // when piece n sets off, when it touches down
    G.at.forEach(([x, y], n) => burst(() => start < t2 ? down(n) + 40 : -1e4, cx + (x < 0 ? -w : w), HY + y, { start: x < 0 ? 200 : -20, spread: 70, r: id === 'lens' ? 18 : 8, len: 6, dur: 240 }));
    return {
      id, P, gg, start, end,
      bump: t => { let b = 0; for (let n = 0; n < 4; n++) { const v = (t - down(n)) / 170; if (v > 0 && v < 1) b = sin(PI * v) * (1 - v * .4); } return b; },
      draw(t) {
        const vis = t >= on && t < end + 150 && start < t2; gg.style.display = vis ? '' : 'none'; if (!vis) return;
        draw({ ms: t - start, lit: n => t >= beat(n), v: n => (t - beat(n)) / G.take + (first(n) ? G.land : 0), show: n => (first(n) && t >= hit ? 1 : k(t, [on + n * 22, 0], [on + n * 22 + 170, 1, EZ.spring])) * k(t, [end + n * 10, 1], [end + n * 10 + 100, 0, EZ.heavy]) });
      }
    };
  });
  let last, t2, T, toIcon;
  const stopAfter = i => { last = turns[i]; t2 = last.end; T = t2 + OUT; toIcon = [last.P, align(last.P, shape('house'))]; };
  stopAfter(turns.length - 1);
  const first = turns[0], slot = GRAPHICS[first.id].at[0];
  const steps = turns.slice(1).map((n, i) => [turns[i].P, align(turns[i].P, n.P)]);
  const indexAt = t => max(0, turns.findIndex(c => t < c.end + SWAP));
  const finding = t => {
    const i = indexAt(t), c = turns[i], u = t - c.end;
    if (u < 0) { const b = c.bump(t); return drawBody(GRAPHICS[c.id].d, { sx: 1 + b * .07, sy: 1 - b * .08 }); }
    // crouch, spring up while the outline changes, land as the next picture
    const [A, Z] = steps[i], e = k(u, [90, 0], [270, 1, EZ.whip]);
    drawBody(u < 90 ? GRAPHICS[c.id].d : line(mix(A, Z, e)), { y: k(u, [100, 0], [200, -16, EZ.pop], [285, 0, EZ.heavy]), sx: k(u, [0, 1], [90, 1.16], [190, .84, EZ.pop], [285, 1.1, EZ.heavy], [SWAP, 1]), sy: k(u, [0, 1], [90, .8], [190, 1.18, EZ.pop], [285, .88, EZ.heavy], [SWAP, 1]) });
  };

  /* ---- the way in: one piece of jelly, the middle goes first and the two ends whip in after it ---- */
  const whole = sample(rrect(L, my - B.h / 2, B.w, B.h, R0)), press = t => ({ sx: k(t, [0, 1], [70, 1.18], [170, .92], [280, 1]), sy: k(t, [0, 1], [70, .82], [170, 1.1], [280, 1]) });
  const thud = (t, a) => ({ sx: k(t, [a, 1], [a + 60, 1.13], [a + 150, .95], [a + 230, 1]), sy: k(t, [a, 1], [a + 60, .84], [a + 150, 1.07], [a + 230, 1]) });
  const enter = (() => {
    const Z = align(whole, first.P), far = x => min(1, abs(x) / (B.w / 2));
    const e = (t, x) => EZ.snap(clamp((t - 70 - far(x) ** 1.4 * 120) / 340, 0, 1));
    return t => {
      const a = k(t, [0, 0], [70, 1], [150, 0]), d = t < 1 ? rrect(L, my - B.h / 2, B.w, B.h, R0) : line(mix(whole, Z, p => e(t, p[0])).map(([x, y], i) => [x * (1 + a * .014), y + (whole[i][1] - my) * -a * .07]));
      drawPieces(p => { const f = e(t, p.x); return { x: lerp(p.x, 0, f), y: lerp(p.y, -14, f), s: max(0, 1 - f * 1.5), r: f * (p.x < 0 ? 14 : -14) }; });
      drawBody(d, thud(t, 500));
      const f = e(t, B.w / 2 - 40); if (t < hit) drawBall({ x: lerp(bx, cx + slot[0], f), y: lerp(by, HY + slot[1], f), s: lerp(s0, 17, clamp(f, 0, 1)), pv: 0, flat: t > 160 ? 1 : 0, ...press(t), ics: k(f, [.3, 1], [.8, 0]) }); else drawBall({ x: 0, y: 0, show: 0 });
    };
  })();

  /* ---- last picture → marker ---- */
  // whatever is showing shrinks into a tiny house while the orange grows behind it: it ends up as the icon in the marker
  const leave = t => {
    const u = t - t2, m = k(u, [0, 0], [90, -.06], [270, 1, EZ.whip]), c = clamp(m, 0, 1), sc = lerp(1, .2, m), hop = u > 270, y = -6 * c + (hop ? k(u, [270, 0], [360, -58, EZ.pop], [OUT, cy - 12 - (HY - 6), EZ.heavy]) : 0);
    const sx = hop ? k(u, [270, 1.2], [350, .84, EZ.pop], [OUT, .9]) : 1, sy = hop ? k(u, [270, .8], [350, 1.2, EZ.pop], [OUT, 1.14]) : 1, tip = k(u, [300, 0], [OUT - 20, 1, EZ.io]);
    drawBody(hop ? '' : u < 2 ? GRAPHICS[last.id].d : line(mix(...toIcon, k(u, [70, 0], [250, 1, EZ.whip]))), { y: y + 3.2 * c, sc, foot: 0 });
    drawBall({ x: cx, y: HY + y, s: k(u, [60, 0], [270, S + 6, EZ.whip], [360, S]), pv: hop ? 1 : 0, sx, sy, tip, house: 1, ics: hop ? 1 : 0 });
  };
  const landing = t => {
    const u = t - T; drawBody('');
    drawBall({
      x: cx, tip: 1, house: 1, sh: k(u, [0, .5], [45, 1], [190, .35], [300, 1]),
      y: cy + k(u, [0, -12], [40, 3, EZ.lin], [115, 4], [215, -13, EZ.pop], [320, 2, EZ.heavy], [LANDING, 0]),
      sx: k(u, [0, .9], [40, 1.26, EZ.lin], [115, 1.3], [215, .87, EZ.pop], [320, 1.07, EZ.heavy], [LANDING, 1]),
      sy: k(u, [0, 1.14], [40, .73, EZ.lin], [115, .69], [215, 1.17, EZ.pop], [320, .94, EZ.heavy], [LANDING, 1])
    });
  };
  // everything that isn't the text box gets out of the way
  const surroundings = t => {
    const st = (e, tr, op = 1) => { if (e) { e.style.transform = tr; e.style.opacity = op; } };
    if (strip) st(strip, `translateY(${k(t, [0, 0], [45, 5], [140, -66, EZ.heavy])}px) scaleX(${k(t, [0, 1], [140, .94])})`, t > 142 ? 0 : 1);
    cards.forEach((c, i) => { const u = t - 30 - i * 26; st(c, `translateY(${k(u, [0, 0], [80, -8], [330, 380, EZ.heavy])}px) rotate(${k(u, [80, 0], [330, (i % 2 ? 1 : -1) * 6, EZ.heavy])}deg)`, k(u, [230, 1], [330, 0, EZ.lin])); });
    st(head, `translateY(${k(t, [20, 0], [100, 6], [300, -80, EZ.heavy])}px) scale(${k(t, [20, 1], [100, 1.01], [300, .97])},${k(t, [20, 1], [100, .92], [300, 1.1])})`, k(t, [180, 1], [290, 0, EZ.lin]));
    st(side, `translateX(${k(t, [60, 0], [140, 6], [360, -90, EZ.heavy])}px)`);
  };

  let now = 0;
  return {
    // times that depend on where the run ends: the marker's touchdown and the very end
    get lands() { return T + 40; }, get duration() { return T + LANDING; },
    settled: () => now > t1 + 140, finish: () => { const i = indexAt(now); if (now < t2) stopAfter(max(ALL - 1, now < turns[i].end ? i : min(i + 1, turns.length - 1))); },
    render(t) {
      now = t = clamp(t, 0, T + LANDING); surroundings(t); inner.style.visibility = 'hidden';
      if (t < t1) enter(t); else if (t < t2) { finding(t); drawBall({ x: 0, y: 0, show: 0 }); } else if (t < T) leave(t); else landing(t);
      root.classList.toggle('small', t > t2 + 120); ball.style.zIndex = t >= t2 ? 0 : 3; turns.forEach(c => c.draw(t)); drawLabel(t); bursts.forEach(b => b(t));
    },
    destroy() {
      root.remove(); home.classList.remove('leaving'); boxEl.style.visibility = ''; sendEl.style.cssText = '';
      all.forEach(e => { e.style.transform = ''; e.style.opacity = ''; });
    }
  };
}
const textWidth = el => { const r = document.createRange(); r.selectNodeContents(el); return max(20, r.getBoundingClientRect().width); };
