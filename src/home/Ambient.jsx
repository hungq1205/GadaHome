import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { clamp, reduce } from '../lib/motion.js';
import { garden } from './garden.js';

const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const CELL = 76, OPEN = 620;   // the tiles the page breaks into when the map is uncovered, and how long the wave takes

/**
 * The living garden behind the page (drawn by garden.js). It never stops, keeps out of the sidebar's icons, follows the pointer, and
 * stands still for people who prefer less motion. The numbers go from 0 to 1, and their defaults are the ones chosen in the lab:
 *   amount how many plants, corner how full the corners are against the middle of the edges (.5 is equal), fill how close the plants come
 *   to the logo's corner (0 pushed far away, 1 not at all), reach how far they come in, leaves how many fly around, strong how hard the strong wind blows.
 * A new `storm` number calls a strong wind and `slow` is slow motion.
 * Its handle: pulse(x, y, power) sends a ripple, push(x, y) blows everything outward from there (it stays back while `slow`), open(x, y) breaks the page away tile by tile.
 */
export default forwardRef(function Ambient({ amount = .64, corner = .8, fill = .46, reach = .53, leaves = .4, strong = .24, storm = 0, slow = false }, ref) {
  const el = useRef(null), s = useRef({ pulses: [], px: -999, py: -999, tx: 0, ty: 0, pw: 0, pt: 0, open: null, back: 0, bv: 0, from: { x: 0, y: 0 } }).current;
  s.amount = amount; s.reachTo = reach; s.cornerTo = corner; s.fillTo = fill; s.strong = strong; s.leaves = leaves; s.storm = storm; s.slow = slow;
  useImperativeHandle(ref, () => ({
    pulse: (x, y, p = 1) => { s.pulses.push({ x, y, p, at: performance.now() }); if (s.pulses.length > 5) s.pulses.shift(); },
    push: (x, y) => { s.from = { x, y }; s.bv = 9; },
    open: (x, y) => { const cv = el.current, shot = document.createElement('canvas'); shot.width = cv.width; shot.height = cv.height; const c = shot.getContext('2d'); c.fillStyle = '#F2F2F0'; c.fillRect(0, 0, shot.width, shot.height); c.drawImage(cv, 0, 0); cv.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); cv.getContext('2d').drawImage(shot, 0, 0); s.open = { x, y, shot, at: performance.now() }; }
  }), []);

  useEffect(() => {
    const cv = el.current, c = cv.getContext('2d'); let raf = 0, w = 0, h = 0, r = 1, art = null, last = 0, born = 0, cost = 0, odd = false, clock = 20, speed = 1, rush = 0;
    const S = { still: reduce, keep: [],
      wave: (x, y) => { let v = 0; for (const p of s.pulses) { const a = p.age, d = Math.hypot(x - p.x, y - p.y) - a * 620; v += p.p * Math.exp(-d * d / 5200) * Math.max(0, 1 - a / 1.7); } return v; } };
    let n = 0;
    const measure = () => {   // where the sidebar and the text box are
      const home = cv.parentElement, side = home.querySelector('.side'), rail = side && side.offsetWidth < side.offsetHeight;
      S.floor = side && !rail ? h - side.offsetHeight : h;
      // the logo and the icons keep their own place free: nothing grows or flies behind them
      if (!home.classList.contains('leaving')) S.keep = side ? [...side.querySelectorAll(rail ? '.hlogo,nav,.foot' : '.hlogo')].map(e => { const o = cv.getBoundingClientRect(), q = e.getBoundingClientRect(); return [q.left - o.left + q.width / 2, q.top - o.top + q.height / 2, q.width / 2, q.height / 2]; }) : [];
    };
    const paint = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      // slow motion: the garden has its own clock. It brakes at once, crawls (almost stands still at each keystroke) and whips back
      const aim = s.slow ? now - (s.pulses.at(-1)?.at ?? 0) < 420 ? .02 : .055 : 1; if (s.slow) { speed += (aim - speed) * Math.min(1, dt * 22); rush = 0; } else { rush += ((1 - speed) * 46 - rush * 8.5) * dt; speed = clamp(speed + rush * dt, .015, 1.5); } clock += dt * speed;
      // and in true time everything is pushed back from the text box, like from a small blow
      const h2 = dt / 2; for (let i = 0; i < 2; i++) { s.bv += (((s.slow ? 1 : 0) - s.back) * (s.slow ? 250 : 120) - s.bv * 14) * h2; s.back += s.bv * h2; } if (!s.slow && Math.abs(s.back) < .001 && Math.abs(s.bv) < .01) s.back = s.bv = 0;
      s.amt += (s.amount - s.amt) * Math.min(1, dt * 6); s.reach += (s.reachTo - s.reach) * Math.min(1, dt * 7); s.corner += (s.cornerTo - s.corner) * Math.min(1, dt * 7); s.fill += (s.fillTo - s.fill) * Math.min(1, dt * 7); s.px += (s.tx - s.px) * Math.min(1, dt * 9); s.py += (s.ty - s.py) * Math.min(1, dt * 9); s.pw += (s.pt - s.pw) * Math.min(1, dt * 4);
      s.pulses = s.pulses.filter(p => (p.age = (now - p.at) / 1000) < 1.7);
      if (n++ % 20 === 0) measure();
      Object.assign(S, { dt: dt * speed, real: dt, back: s.back, from: s.from, rush: Math.abs(s.bv) > .05, amt: s.amt, reach: s.reach, corner: s.corner, fill: s.fill, strong: s.strong, leaves: s.leaves, storm: s.storm, t: clock, grow: reduce ? 1 : smooth((now - born) / 1300), px: s.px, py: s.py, pw: s.pw });
      c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); art.draw(c, w, S.floor, S); veil();
    };
    // nothing shows behind the logo and the icons, or under the phone's bar
    const veil = () => {
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out';
      // whatever still swings in there is trimmed softly
      if (S.keep.length) { c.save(); c.shadowColor = '#000'; c.shadowBlur = 14 * r; c.fillStyle = '#000'; for (const [x, y, rx, ry] of S.keep) { c.globalAlpha = x === S.keep[0][0] && y === S.keep[0][1] ? 1 - s.fill : 1; c.beginPath(); c.roundRect(x - rx - 3, y - ry - 3, rx * 2 + 6, ry * 2 + 6, rx + 3); c.fill(); } c.restore(); }
      c.globalCompositeOperation = 'source-over'; if (S.floor < h) c.clearRect(0, S.floor, w, h);
    };
    // the page's own background, cut into tiles that drop away in a wave from (x, y)
    const breakUp = now => {
      const { x, y, shot, at } = s.open, t = now - at, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      for (let j = 0; j * CELL < h; j++) for (let i = 0; i * CELL < w; i++) {
        const X = (i + .5) * CELL, Y = (j + .5) * CELL, p = clamp((t - Math.hypot(X - x, Y - y) / far * (OPEN - 260)) / 260, 0, 1); if (p >= 1) continue;
        const z = (p < .25 ? 1 - p * .35 : (1 - .0875) * (1 - ((p - .25) / .75) ** 2)) * CELL + (p ? 0 : 1), k = r; c.save(); c.translate(X * k, Y * k); if (p) c.rotate(p * p * .5);
        c.drawImage(shot, i * CELL * k, j * CELL * k, CELL * k, CELL * k, -z * k / 2, -z * k / 2, z * k, z * k); c.restore();
      }
    };
    const fit = () => { w = cv.clientWidth; h = cv.clientHeight; r = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.max(1, w * r); cv.height = Math.max(1, h * r); measure(); art?.size?.(w, S.floor, S); if (art && !s.open) paint(performance.now()); };
    const loop = now => { raf = requestAnimationFrame(loop); if (s.open) return breakUp(now);
      odd = !odd; if (cost > 6 && odd) return;   // on a slow computer the background gives every other frame to the animation in front
      const a = performance.now(); paint(now); cost += (performance.now() - a - cost) * .1; };
    const move = e => { if (e.pointerType === 'touch') return; const o = cv.getBoundingClientRect(); s.tx = e.clientX - o.left; s.ty = e.clientY - o.top; if (s.pw < .02) { s.px = s.tx; s.py = s.ty; } s.pt = s.ty >= 0 && s.ty <= o.height ? 1 : 0; }, out = () => { s.pt = 0; };
    const down = e => { const o = cv.getBoundingClientRect(), y = e.clientY - o.top; if (y < o.height && !e.target.closest?.('button,textarea,input,.cp-box')) s.pulses.push({ x: e.clientX - o.left, y, p: 1, at: performance.now(), age: 0 }); };
    const ro = new ResizeObserver(fit); ro.observe(cv);
    s.amt = s.amount; s.reach = s.reachTo; s.corner = s.cornerTo; s.fill = s.fillTo;
    art = garden(); born = last = performance.now(); fit(); if (!reduce) raf = requestAnimationFrame(loop);
    if (!reduce) { addEventListener('pointermove', move); addEventListener('pointerdown', down); document.documentElement.addEventListener('pointerleave', out); }
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); document.documentElement.removeEventListener('pointerleave', out); };
  }, [reduce ? [amount, reach, corner, fill, leaves].join() : 0]);
  return <canvas className="ambient" ref={el} aria-hidden="true" />;
});
