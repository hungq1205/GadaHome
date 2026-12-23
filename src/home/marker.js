// The end of a search: what the last picture became turns into the map marker and touches down. This is the old front page's version 5,
// "Anchored Stem Whip", with its own poses and easings. Ours are the colours, and a higher jump: the shape turns into the marker
// well above its spot, hangs there for a moment and then drops. It is made of paused animations that are set to
// the time asked for, so it can be slowed and scrubbed like everything else. (x, y) is where the marker's tip ends up.
import { OR, svgEl } from './graphics.js';

const HIGH = 50, HANG = 140, FALL = 115, REST = 510;          // how high it turns into the marker, how long it hangs, the drop, then the old bounce
export const STEM = 880, SLAM = HANG + FALL, TOUCH = SLAM + REST;   // picture → marker; when it hits the ground; touchdown
export const PULL = .18 * STEM, PAD = .35 * STEM;            // the picture is pulled aside until PULL and lies flat at PAD; from there on this file draws it
const INK = '#1B1B1A', out = 'cubic-bezier(.16,1,.3,1)';
const box = (width, height, marginLeft, marginTop, borderRadius, border, transform, more) => ({ width: width + 'px', height: height + 'px', marginLeft: marginLeft + 'px', marginTop: marginTop + 'px', borderRadius, border, transform, ...more });
const icon = d => `<span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
const HOUSE = '<span><svg width="21" height="21" viewBox="0 0 21 21"><path transform="translate(10.5 13.7) scale(.2)" fill="currentColor" stroke="currentColor" stroke-width="12" stroke-linejoin="round" d="M-40 31V-29L-47 -29L0 -69L47 -29L40 -29V31Z"/></svg></span>';
const REEL = HOUSE + icon('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 8h1M14 8h1M9 12h1M14 12h1M9 16h6"/>') + icon('<circle cx="8" cy="15" r="4"/><path d="M10.85 12.15L19 4M18 5l2 2M15 8l2 2"/>') + icon('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>') + icon('<path fill="currentColor" stroke="none" d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z"/>') + icon('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>');

export function createMarker(root, x, y) {
  const add = (cls, html = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.style.cssText = `left:${x}px;top:${y}px;visibility:hidden`; root.appendChild(e); return e; };
  const film = (list, e, frames, duration, delay = 0) => { const a = e.animate(frames, { duration, delay, fill: 'both' }); a.pause(); list.push(a); };
  const up = [], down = [], stem = add('mk-stem'), shadow = add('mk-shadow'), pin = add('mk-pin', `<div class="mk-head"></div><div class="mk-win"><div>${REEL}</div></div>`), fx = svgEl('svg', root, { class: 'mk-fx' });

  film(up, stem, [
    box(164, 60, -82, -30, '16px', '1.5px solid rgba(255,255,255,.2)', 'translate(0px,0px) rotate(0deg) skewX(0deg) scale(1,1)'),
    box(176, 62, -88, -31, '18px', '1.5px solid rgba(255,255,255,.22)', 'translate(14px,0px) rotate(2.5deg) skewX(-6deg) scale(1.02,1.02)', { offset: .18, easing: 'cubic-bezier(.84,0,.16,1)' }),
    box(22, 12, -11, -6, '50%', '1.5px solid rgba(255,255,255,.2)', 'translate(-2px,3px) rotate(-4deg) skewX(6deg) scale(1.25,.74)', { offset: .35, easing: 'ease-in-out' }),
    box(20, 10, -10, -3, '50%', '2px solid #fff', 'translate(0px,6px) rotate(0deg) skewX(0deg) scale(1.42,.6)', { offset: .54, easing: 'cubic-bezier(.14,1,.25,1)' }),
    box(12, 66, -6, -66, '999px', '2px solid #fff', 'translate(0px,-27px) rotate(3deg) skewX(0deg) scale(.9,1.12)', { offset: .74, easing: 'cubic-bezier(.22,1.25,.36,1)' }),
    box(46, 46, -23, -55, '50% 50% 50% 0%', '2.5px solid #fff', `translate(0px,${-HIGH + 8}px) rotate(-45deg) skewX(0deg) scale(.92,1.12)`)
  ], STEM);
  // the charge gathers round the flat pad: three short strokes wind in, six ticks fly out
  const cy = y + 4, at = 330;
  for (let i = 0; i < 3; i++) { const a = svgEl('circle', fx, { cx: x, cy, r: 26, stroke: i ? INK : OR, 'stroke-width': 1.8, 'stroke-dasharray': '14 40' }), r = i * 120 + 18; a.style.transformOrigin = `${x}px ${cy}px`; film(up, a, [{ transform: `rotate(${r}deg) scale(1.65)`, opacity: 0 }, { transform: `rotate(${r + 35}deg) scale(.95)`, opacity: .78, offset: .55, easing: 'cubic-bezier(.22,1,.36,1)' }, { transform: `rotate(${r + 70}deg) scale(.32)`, opacity: .95, offset: .88, easing: 'cubic-bezier(.75,0,.9,.25)' }, { transform: `rotate(${r + 90}deg) scale(.15)`, opacity: 0 }], 240, at); }
  const tick = (list, deg, x1, x2, col, y, go, far, delay, wide) => { const l = svgEl('line', fx, { x1, x2, y1: 0, y2: 0, stroke: col, 'stroke-width': 2 }), c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), to = (d, z) => `translate(${x + c * d}px,${y + s * d}px) rotate(${deg}deg) scaleX(${z})`; film(list, l, [{ transform: to(0, .2), opacity: 0 }, { transform: to(go, wide), opacity: .95, offset: wide > 1.2 ? .35 : .4, easing: out }, { transform: to(far, .12), opacity: 0 }], 280, delay); };
  for (let i = 0; i < 6; i++) tick(up, i * 60 - 30, 14, 25, i % 2 ? OR : INK, cy, 14, 28, at + 190, 1.25);
  [-155, -130, -50, -25].forEach((d, i) => tick(down, d, 12, 21, i % 2 ? OR : INK, y, 10, 22, SLAM + 29, 1.1));

  // it floats up a touch, hangs, falls ever faster, squashes and bounces back to rest; t is ms since it became the marker
  const at_ = t => t / TOUCH, after = f => at_(SLAM + f * REST);
  const up_ = (dy, sx, sy) => `translateY(${dy}px) scale(${sx},${sy})`;
  film(down, pin, [
    { transform: up_(8 - HIGH, .92, 1.12), easing: 'cubic-bezier(.2,.8,.3,1)' }, { transform: up_(-HIGH, 1.04, .97), offset: at_(HANG * .7), easing: 'ease-in-out' }, { transform: up_(3 - HIGH, .98, 1.03), offset: at_(HANG), easing: 'cubic-bezier(.55,0,.85,.35)' },
    { transform: up_(4, 1.26, .72), offset: after(0), easing: 'ease-in-out' }, { transform: up_(5, 1.3, .68), offset: after(.17), easing: 'cubic-bezier(.12,.92,.28,1)' },
    { transform: up_(-16, .86, 1.18), offset: after(.49), easing: 'cubic-bezier(.45,0,.25,1)' }, { transform: up_(2, 1.07, .94), offset: after(.76), easing: 'cubic-bezier(.22,1,.36,1)' }, { transform: up_(0, 1, 1) }], TOUCH);
  // its shadow stays on the ground: faint and small while the marker is high, widest at the hit
  film(down, shadow, [{ transform: 'scale(.4)', opacity: .25 }, { transform: 'scale(.35)', opacity: .2, offset: at_(HANG), easing: 'cubic-bezier(.55,0,.85,.35)' }, { transform: 'scale(1.4)', opacity: 1, offset: after(0) }, { transform: 'scale(1.48)', opacity: 1, offset: after(.17) }, { transform: 'scale(.56)', opacity: .38, offset: after(.49) }, { transform: 'scale(1.08)', opacity: .92, offset: after(.76) }, { transform: 'scale(1)', opacity: 1 }], TOUCH);
  // the icons spin down inside the head like a slot machine and stop at the house
  film(down, pin.children[1].firstChild, [{ transform: 'translateY(-130px)', filter: 'blur(0px)' }, { transform: 'translateY(-76px)', filter: 'blur(1.1px)', offset: .26, easing: 'linear' }, { transform: 'translateY(-20px)', filter: 'blur(.7px)', offset: .56, easing: out }, { transform: 'translateY(4.5px)', filter: 'blur(0px)', offset: .78, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: 'translateY(-1.5px)', filter: 'blur(0px)', offset: .9 }, { transform: 'translateY(0px)', filter: 'blur(0px)' }], 640, SLAM - 110);

  let was = -2;
  /** u is ms since the picture let go: below PAD nothing shows here, from STEM on the marker touches down. */
  return u => {
    if (u < PAD && was < PAD) return; was = u;
    stem.style.visibility = u >= PAD && u < STEM ? 'visible' : 'hidden'; pin.style.visibility = shadow.style.visibility = u >= STEM ? 'visible' : 'hidden'; fx.style.display = u >= PAD ? '' : 'none';
    up.forEach(a => { a.currentTime = Math.min(u, 1200); }); down.forEach(a => { a.currentTime = Math.max(0, u - STEM); });
  };
}
