// Motion kit shared by the hero and the search page.
// Principles: anticipation, charged hold, volume-preserving squash, whip travel, overshoot + elastic settle.
export const ACCENT = '#2F49E0', INK = '#16161D', LINE = '#E2E2EA', NS = 'http://www.w3.org/2000/svg';
export const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function cubic(x1, y1, x2, y2) {
  const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
  const calc = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 28; i++) { const v = calc(t, x1, x2); if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return calc(t, y1, y2);
  };
}
export const E = { travel: cubic(.7, 0, .2, 1), settle: cubic(.22, 1.25, .36, 1), out: cubic(.23, 1, .32, 1), lin: t => t };
export const CSS = {
  whip: 'cubic-bezier(.82,0,.18,1)', pop: 'cubic-bezier(.14,1,.28,1)', spring: 'cubic-bezier(.22,1.32,.36,1)',
  heavy: 'cubic-bezier(.55,0,.85,.35)', settle: 'cubic-bezier(.22,1.25,.36,1)', out: 'cubic-bezier(.23,1,.32,1)'
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Damped spring, sub-stepped at 240 Hz so it stays stable at any frame rate.
export class Sp {
  constructor(x, k = 640, c = 26) { this.x = x; this.v = 0; this.t = x; this.k = k; this.c = c; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (-this.k * (this.x - this.t) - this.c * this.v) * h; this.x += this.v * h; }
  }
}

// Token-gated WAAPI: a new animation on an element cancels the previous one.
const runs = new WeakMap();
export function play(el, frames, opts) {
  if (!el || reduce) return null;
  const old = runs.get(el); if (old) old.cancel();
  const a = el.animate(frames, Object.assign({ fill: 'none' }, opts));
  runs.set(el, a); a.onfinish = () => { if (runs.get(el) === a) runs.delete(el); };
  return a;
}
export const squish = el => play(el, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.13,.84)', offset: .35 }, { transform: 'scale(.95,1.08)', offset: .7 }, { transform: 'scale(1,1)' }], { duration: 300, easing: CSS.out });
export const popIn = (el, delay = 0) => play(el, [{ transform: 'scale(0,0)', opacity: 0 }, { transform: 'scale(1.24,.8)', opacity: 1, offset: .45 }, { transform: 'scale(.92,1.12)', offset: .75 }, { transform: 'scale(1,1)' }], { duration: 430, delay, easing: CSS.out, fill: 'backwards' });

// Crisp tension ticks (never rings), drawn into an SVG group.
export function ticks(fx, x, y, color = ACCENT, n = 5, spread = 150, start = -90) {
  if (reduce || !fx) return;
  const g = document.createElementNS(NS, 'g');
  for (let i = 0; i < n; i++) {
    const a = (start - spread / 2 + spread * i / (n - 1)) * Math.PI / 180, l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', 0); l.setAttribute('y1', 0); l.setAttribute('x2', 7); l.setAttribute('y2', 0);
    l.setAttribute('stroke', color); l.setAttribute('stroke-width', 2.2);
    g.appendChild(l);
    l.animate([
      { transform: `translate(${x}px,${y}px) rotate(${a}rad) translateX(9px) scaleX(.2)` },
      { transform: `translate(${x}px,${y}px) rotate(${a}rad) translateX(16px) scaleX(1)`, offset: .45 },
      { transform: `translate(${x}px,${y}px) rotate(${a}rad) translateX(21px) scaleX(0)` }
    ], { duration: 300, easing: CSS.out, fill: 'forwards' });
  }
  fx.appendChild(g); setTimeout(() => g.remove(), 340);
}

export function rollNumber(el, v) {
  if (!el || el.textContent === String(v)) return;
  const up = Number(v) >= Number(el.textContent);
  el.textContent = v;
  play(el, [{ transform: `translateY(${up ? 70 : -70}%) scale(.9,1.12)`, opacity: 0 }, { transform: `translateY(${up ? -10 : 10}%) scale(1.06,.94)`, opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 340, easing: CSS.out });
}
