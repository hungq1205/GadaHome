// Icons jiggle for as long as the pointer stays on their button: they snap between two shapes, wide and flat, then narrow and tall.
// The shapes are measured from a screen recording of the motion; the pace is a little slower than in it.
import { reduce } from './motion.js';
const HOLD = 160, SNAP = 55;         // ms: how long each shape stays, and how much of that is the change into it
const REST = [1, 1, SNAP], WIDE = [1.085, .935, HOLD], TALL = [.92, 1.07, HOLD];
const live = new Map(); let raf = 0;
const ease = t => 1 - (1 - t) ** 3;

// It writes `scale`, which adds to the `transform` an icon has from the styles (an arrow that points the other way) and leaves that free to move.
const loop = now => {
  for (const [b, s] of live) {
    if (s.on && !(b.isConnected && b.offsetWidth && getComputedStyle(b).visibility === 'visible')) s.on = false;   // the button went away under the pointer
    const done = !s.on && s.to === REST, hold = s.to[2];
    if (now - s.at >= (!s.on && s.to !== REST ? SNAP : hold)) {
      if (done) { s.icons.forEach(i => { i.style.scale = ''; }); live.delete(b); continue; }
      s.from = s.to; s.to = !s.on ? REST : s.to === WIDE ? TALL : WIDE; s.at = now - s.at < hold * 1.5 ? s.at + hold : now;   // keeps the beat, unless frames were missed
    }
    const e = ease(Math.min(1, Math.max(0, (now - s.at) / SNAP))), [x, y] = [0, 1].map(k => (s.from[k] + (s.to[k] - s.from[k]) * e).toFixed(4));
    s.icons.forEach(i => { i.style.scale = `${x} ${y}`; });
  }
  raf = live.size ? requestAnimationFrame(loop) : 0;
};
const start = b => {
  const s = live.get(b); if (s) { s.on = true; return; }
  live.set(b, { on: true, icons: [...b.querySelectorAll('svg:not(.spin)')], from: REST, to: WIDE, at: performance.now() }); if (!raf) raf = requestAnimationFrame(loop);
};
const end = b => { const s = live.get(b); if (s) s.on = false; };
/** One short go, for touch and the keyboard. */
const pulse = (b, ms = HOLD * 3) => { start(b); setTimeout(() => { if (!b.matches(':hover') || matchMedia('(hover:none)').matches) end(b); }, ms); };
/** The button an event is about. A map pin and a home card keep their own movement. */
const buttonOf = e => { const b = e.target.closest?.('button,a.hlogo'); return b && !b.matches('.pp,.hit,.pc button') && b.querySelector('svg') ? b : null; };

/** Every button with an icon inside `root` does it. Returns a function that turns it off. */
export function jiggle(root) {
  if (reduce) return () => {};
  const over = e => { const b = buttonOf(e); if (b && !b.contains(e.relatedTarget)) (e.pointerType === 'touch' ? pulse : start)(b); };
  const out = e => { if (e.pointerType === 'touch') return; const b = buttonOf(e); if (b && !b.contains(e.relatedTarget)) end(b); };
  const focus = e => { const b = buttonOf(e); if (b && b.matches(':focus-visible') && !b.matches(':hover')) pulse(b); };
  root.addEventListener('pointerover', over); root.addEventListener('pointerout', out); root.addEventListener('focusin', focus);
  return () => {
    root.removeEventListener('pointerover', over); root.removeEventListener('pointerout', out); root.removeEventListener('focusin', focus);
    for (const b of live.keys()) if (root.contains(b)) end(b);
  };
}
