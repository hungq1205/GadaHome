import { useLayoutEffect, useRef, useState } from 'react';
import { CSS, Sp, clamp, play, reduce } from '../lib/motion.js';
import { Bed } from './icons.jsx';
import { DATA, img } from '../search/data.js';
import { REAL } from '../search/api.js';

// real listings arrive before the first drawing; a row of empty pictures is worse than no row
export const picks = () => (REAL ? DATA.filter(d => d.img).slice(0, 12) : DATA);


const GAP = 11;
// the least and the most a card may be wide
const WIDTH = [128, 136], SHOWN = 4;

// Row of homes: a small picture, the price, bedrooms and size (the full name is there for screen readers). Drag, swipe, scroll or tab through them; the track is one spring and the cards lean with its speed.
export default function Previews({ onOpen }) {
  const view = useRef(null), track = useRef(null);
  const [page, setPage] = useState(0), [per, setPer] = useState(4);
  const s = useRef({ sp: new Sp(0, 260, 27), raf: 0, last: 0, w: 0, max: 0, drag: null, moved: false, wheel: 0 }).current;

  const paint = () => {
    track.current.style.transform = `translateX(${s.sp.x}px)`;
    track.current.style.setProperty('--lean', clamp(s.sp.v / 420, -5, 5).toFixed(2) + 'deg');
  };
  const run = () => {
    if (s.raf) return; s.last = performance.now();
    const f = now => {
      const dt = Math.min(.033, (now - s.last) / 1000); s.last = now;
      if (s.drag) { const x0 = s.sp.x; s.sp.x += (s.drag.x - s.sp.x) * Math.min(1, dt * 30); s.sp.v = (s.sp.x - x0) / Math.max(dt, .004); } else s.sp.step(dt);
      paint();
      if (!s.drag && Math.abs(s.sp.v) < 3 && Math.abs(s.sp.x - s.sp.t) < .3) { s.sp.x = s.sp.t; s.sp.v = 0; paint(); s.raf = 0; return; }
      s.raf = requestAnimationFrame(f);
    };
    s.raf = requestAnimationFrame(f);
  };
  const to = p => { p = clamp(p, 0, s.max); setPage(p); s.sp.t = -p * (s.w + GAP); if (reduce) { s.sp.x = s.sp.t; s.sp.v = 0; } run(); };

  useLayoutEffect(() => {
    const fit = () => {
      const W = view.current.clientWidth - 32, [lo, hi] = WIDTH, n = clamp(Math.floor((W + GAP) / (lo + GAP)), 1, SHOWN);
      s.w = Math.min(hi, (W - GAP * (n - 1)) / n); s.max = picks().length - n; setPer(n);
      track.current.style.setProperty('--w', s.w + 'px');
      setPage(p => { p = Math.min(p, s.max); s.sp.x = s.sp.t = -p * (s.w + GAP); s.sp.v = 0; paint(); return p; });
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(view.current);
    track.current.querySelectorAll('.pc').forEach((c, i) => play(c, [{ transform: 'translate(60px,46px) rotate(3deg) scale(.9,1.08)', opacity: 0 }, { transform: 'translate(-5px,-6px) rotate(-.8deg) scale(1.02,.98)', opacity: 1, offset: .6 }, { transform: 'translate(1px,1px)', offset: .84 }, { transform: 'none' }], { duration: 520, delay: 330 + i * 55, easing: CSS.out, fill: 'backwards' }));
    const wheel = e => {   // a plain mouse wheel moves the homes too, until the end of the row or when the page itself can scroll
      const side = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = side ? e.deltaX : e.deltaY, m = view.current.closest('main'), at = Math.round(-s.sp.t / (s.w + GAP)), next = clamp(at + Math.sign(d), 0, s.max);
      if (!side && m.scrollHeight > m.clientHeight + 1) return;
      e.preventDefault(); const now = performance.now(); if (next === at || now - s.wheel < 260 || Math.abs(d) < 8) return; s.wheel = now; to(next);
    };
    view.current.addEventListener('wheel', wheel, { passive: false });
    const v = view.current;
    return () => { ro.disconnect(); cancelAnimationFrame(s.raf); v.removeEventListener('wheel', wheel); };
  }, []);

  const down = e => { if (e.button) return; s.moved = false; s.drag = { id: e.pointerId, px: e.clientX, x0: s.sp.x, x: s.sp.x }; };
  const move = e => {
    if (!s.drag) return;
    const dx = e.clientX - s.drag.px;
    if (!s.moved) { if (Math.abs(dx) < 6) return; s.moved = true; view.current.setPointerCapture(s.drag.id); }
    const lo = -s.max * (s.w + GAP); let x = s.drag.x0 + dx;
    if (x > 0) x *= .32; else if (x < lo) x = lo + (x - lo) * .32;   // rubber band past the ends
    s.drag.x = x; run();
  };
  const up = () => { if (!s.drag) return; s.drag = null; if (s.moved) to(Math.round(-(s.sp.x + s.sp.v * .16) / (s.w + GAP))); };

  return (
    <section className="previews" aria-label="Nhà gợi ý">
      <div className="pv-view" ref={view} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDragStart={e => e.preventDefault()}>
        <div className="pv-track" ref={track}>
          {picks().map((d, i) => (
            <div className={'pc' + (i < page || i >= page + per ? ' off' : '')} key={d.id}>
              <button type="button" onFocus={() => { view.current.scrollLeft = 0; if (i < page) to(i); else if (i >= page + per) to(i - per + 1); }} aria-label={`${d.name}, ${d.addr}, ${d.price} một tháng`} onClick={e => { if (s.moved) return; const el = e.currentTarget; const a = play(el, [{ transform: 'none' }, { transform: 'scale(1.03,.9)', offset: .4 }, { transform: 'translateY(-8px) scale(.98,1.05)' }], { duration: 230, easing: CSS.out, fill: 'forwards' }); if (a) a.onfinish = () => onOpen(d.id); else onOpen(d.id); }}>
                <span className="im"><i style={{ backgroundImage: img(d.img) }} /></span>
                <span className="t"><b>{d.price}</b><small className="sp"><Bed />{d.n}<i />{d.m2} m²</small></span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
