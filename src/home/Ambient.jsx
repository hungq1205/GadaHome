import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { clamp, reduce } from '../lib/motion.js';
import { loop } from '../lib/loop.js';
import { garden } from './garden.js';
import { LAST } from './entrance.js';
import { MS, settle, tiles } from './reveal.js';

const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/**
 * The living garden behind the page (drawn by garden.js). It never stops, keeps out of the sidebar's icons, follows the pointer, and
 * stands still for people who prefer less motion. The numbers go from 0 to 1, and their defaults are the ones chosen in the lab:
 *   amount how many plants, corner how full the corners are against the middle of the edges (.5 is equal), fill how close the plants come
 *   to the logo's corner (0 pushed far away, 1 not at all), reach how far they come in, leaves how many fly around, strong how hard the strong wind blows.
 * `entrance` is the way the plants come in (see entrance.js, the front page uses 2, Gust) and a new `replay` number plays it again.
 * A new `storm` number calls a strong wind and `slow` is slow motion.
 * Its handle: pulse(x, y, power) sends a ripple, push(x, y) blows everything outward from there (it stays back while `slow`).
 * For a search: gather(x, y) draws everything in towards that point and the plants reach `pull` far, burst(x, y) blows it all off the page, empty() tells when
 * nothing is left, and open(x, y, pace) uncovers what is under the page (see reveal.js) and returns how many ms that takes.
 */
export default forwardRef(function Ambient({ amount = .64, corner = .8, fill = .46, reach = .59, pull = .67, leaves = .22, strong = .24, storm = 0, slow = false, entrance = 0, replay = 0 }, ref) {
  const el = useRef(null), draw = useRef(null), s = useRef({ mode: '', modeT: 0, rv: 0, to: null, empty: false, pulses: [], px: -999, py: -999, tx: 0, ty: 0, pw: 0, pt: 0, open: null, back: 0, bv: 0, from: { x: 0, y: 0 } }).current;
  s.amount = amount; s.reachTo = reach; s.pull = pull; s.cornerTo = corner; s.fillTo = fill; s.strong = strong; s.leaves = leaves; s.storm = storm; s.slow = slow; s.entrance = entrance;
  useImperativeHandle(ref, () => ({
    pulse: (x, y, p = 1) => { s.pulses.push({ x, y, p, at: performance.now() }); if (s.pulses.length > 5) s.pulses.shift(); },
    push: (x, y) => { s.from = { x, y }; s.bv = 9; },
    gather: (x, y) => { Object.assign(s, { mode: 'in', modeT: 0, to: { x, y } }); },
    burst: (x, y) => { Object.assign(s, { mode: 'out', modeT: 0, from: { x, y }, to: { x, y } }); s.bv = 14; },
    empty: () => s.empty,
    open: (x, y, pace = 1) => { s.open = { x, y, t: 0, pace }; settle(document.querySelector('.page'), x, y, pace); draw.current?.(); return MS / pace; }
  }), []);

  useEffect(() => {
    const cv = el.current, c = cv.getContext('2d'); let stop = null, w = 0, h = 0, r = 1, art = null, last = 0, born = 0, cost = 0, odd = false, clock = 20, age = 0, speed = 1, rush = 0;
    const S = { still: reduce, keep: [],
      wave: (x, y) => { let v = 0; for (const p of s.pulses) { const a = p.age, d = Math.hypot(x - p.x, y - p.y) - a * 620; v += p.p * Math.exp(-d * d / 5200) * Math.max(0, 1 - a / 1.7); } return v; } };
    let n = 0;
    const measure = () => {   // where the sidebar and the text box are
      const home = cv.parentElement, side = home.querySelector('.side'), rail = side && side.offsetWidth < side.offsetHeight;
      S.floor = side && !rail ? h - side.offsetHeight : h;
      // the logo and the icons keep their own place free: nothing grows or flies behind them
      if (!home.classList.contains('leaving')) S.keep = side ? [...side.querySelectorAll(rail ? '.hlogo,nav,.foot' : '.hlogo')].map(e => { const o = cv.getBoundingClientRect(), q = e.getBoundingClientRect(); return [q.left - o.left + q.width / 2, q.top - o.top + q.height / 2, q.width / 2, q.height / 2]; }) : [];
    };
    const paint = (now, blind) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; age = s.replay ? 0 : age + dt; if (s.replay) born = now; s.replay = false;
      // slow motion: the garden has its own clock. It brakes at once, crawls (almost stands still at each keystroke) and whips back
      const aim = s.slow ? now - (s.pulses.at(-1)?.at ?? 0) < 420 ? .035 : .09 : 1; if (s.slow) { speed += (aim - speed) * Math.min(1, dt * 22); rush = 0; } else { rush += ((1 - speed) * 46 - rush * 8.5) * dt; speed = clamp(speed + rush * dt, .015, 1.5); } clock += dt * speed;
      // and in true time everything is pushed back from the text box, like from a small blow
      const h2 = dt / 2; for (let i = 0; i < 2; i++) { s.bv += (((s.mode === 'in' ? -1 : s.mode ? 1.7 : s.slow ? 1 : 0) - s.back) * (s.slow ? 250 : 120) - s.bv * 14) * h2; s.back += s.bv * h2; } if (!s.slow && !s.mode && Math.abs(s.back) < .001 && Math.abs(s.bv) < .01) s.back = s.bv = 0;
      s.haze = (s.haze || 0) + ((s.slow ? 1 : 0) - (s.haze || 0)) * Math.min(1, dt * 9); s.amt += (s.amount - s.amt) * Math.min(1, dt * 6); if (s.mode) { s.modeT += dt; const k = Math.min(1, dt * 8); s.from = { x: s.from.x + (s.to.x - s.from.x) * k, y: s.from.y + (s.to.y - s.from.y) * k }; s.rv += ((s.pull - s.reach) * 70 - s.rv * 11) * dt; s.reach += s.rv * dt; } else s.reach += (s.reachTo - s.reach) * Math.min(1, dt * 7); s.corner += (s.cornerTo - s.corner) * Math.min(1, dt * 7); s.fill += (s.fillTo - s.fill) * Math.min(1, dt * 7); s.px += (s.tx - s.px) * Math.min(1, dt * 9); s.py += (s.ty - s.py) * Math.min(1, dt * 9); s.pw += (s.pt - s.pw) * Math.min(1, dt * 4);
      s.pulses = s.pulses.filter(p => (p.age = (now - p.at) / 1000) < 1.7);
      if (n++ % 20 === 0) measure();
      Object.assign(S, { mode: s.mode, modeT: s.modeT, dt: dt * (s.mode ? Math.max(speed, .8) : speed), real: dt, back: s.back, haze: s.haze, from: s.from, rush: Math.abs(s.bv) > .05 || (s.entrance > 0 && age < LAST), way: reduce || age > LAST ? 0 : s.entrance, age, amt: s.amt, reach: s.reach, rest: s.mode ? s.reachTo : s.reach, pull: s.pull, go: s.mode ? (Math.abs(s.pull - s.reachTo) < .02 ? 1 : (s.reach - s.reachTo) / (s.pull - s.reachTo)) : 0, corner: s.corner, fill: s.fill, strong: s.strong, leaves: s.leaves, storm: s.storm, t: clock, grow: reduce ? 1 : smooth((now - born) / 1300), px: s.px, py: s.py, pw: s.pw });
      S.blind = blind; if (!blind) { c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); } art.draw(c, w, S.floor, S); s.empty = !!S.empty; if (s.open) s.open.t += dt * 1000 * s.open.pace; if (!blind) { veil(); if (s.open) curtain(); }
    };
    // the empty page opens onto the map: the page colour goes behind the garden, and the tiles cut through both
    const curtain = () => { c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#F2F2F0'; c.fillRect(0, 0, w, h); tiles(c, w, h, s.open); };
    // nothing shows behind the logo and the icons, or under the phone's bar
    const veil = () => {
      c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out';
      // whatever still swings in there is trimmed softly
      if (S.keep.length) { c.save(); c.shadowColor = '#000'; c.shadowBlur = 14 * r; c.fillStyle = '#000'; for (const [x, y, rx, ry] of S.keep) { c.globalAlpha = (s.mode ? Math.max(0, 1 - s.modeT * 3) : 1) * (x === S.keep[0][0] && y === S.keep[0][1] ? 1 - s.fill : 1); c.beginPath(); c.roundRect(x - rx - 3, y - ry - 3, rx * 2 + 6, ry * 2 + 6, rx + 3); c.fill(); } c.restore(); }
      c.globalCompositeOperation = 'source-over'; if (S.floor < h) c.clearRect(0, S.floor, w, h);
    };
    const fit = () => { w = cv.clientWidth; h = cv.clientHeight; r = Math.min(1.5, devicePixelRatio || 1); cv.width = Math.max(1, w * r); cv.height = Math.max(1, h * r); measure(); art?.size?.(w, S.floor, S); if (art) paint(performance.now()); };
    const frame = (now, away) => {
      if (away) return void paint(now, true);   // nobody is looking: the garden lives on without being drawn
      odd = !odd; if (cost > 6 && odd && s.mode !== 'out') return;   // on a slow computer the background gives every other frame to the animation in front
      const a = performance.now(); paint(now); cost += (performance.now() - a - cost) * .1; };
    const move = e => { if (e.pointerType === 'touch') return; const o = cv.getBoundingClientRect(); s.tx = e.clientX - o.left; s.ty = e.clientY - o.top; if (s.pw < .02) { s.px = s.tx; s.py = s.ty; } s.pt = s.ty >= 0 && s.ty <= o.height ? 1 : 0; }, out = () => { s.pt = 0; };
    const down = e => { const o = cv.getBoundingClientRect(), y = e.clientY - o.top; if (y < o.height && !e.target.closest?.('button,textarea,input,.cp-box')) s.pulses.push({ x: e.clientX - o.left, y, p: 1, at: performance.now(), age: 0 }); };
    const ro = new ResizeObserver(fit); ro.observe(cv);
    draw.current = () => paint(performance.now());
    s.amt = s.amount; s.reach = s.reachTo; s.corner = s.cornerTo; s.fill = s.fillTo;
    art = garden(); born = last = performance.now(); fit(); if (!reduce) stop = loop(frame);
    if (!reduce) { addEventListener('pointermove', move); addEventListener('pointerdown', down); document.documentElement.addEventListener('pointerleave', out); }
    return () => { stop?.(); ro.disconnect(); removeEventListener('pointermove', move); removeEventListener('pointerdown', down); document.documentElement.removeEventListener('pointerleave', out); };
  }, [reduce ? [amount, reach, corner, fill, leaves].join() : 0]);
  useEffect(() => { if (replay) s.replay = true; }, [replay]);
  return <canvas className="ambient" ref={el} aria-hidden="true" />;
});
