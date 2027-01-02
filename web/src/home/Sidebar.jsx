import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CSS, Sp, play, popIn, reduce, squish } from '../lib/motion.js';
import * as I from './icons.jsx';
import { LOCAL } from '../posting/api.js';

const ITEMS = [
  { k: 'home', label: 'Trang chủ', icon: I.Home },
  { k: 'map', label: 'Bản đồ', icon: I.MapI },
  { k: 'visits', label: 'Lịch xem nhà', icon: I.Cal, soon: true },
  { k: 'saved', label: 'Đã lưu', icon: I.Heart, soon: true },
  { k: 'share', label: 'Ở ghép', icon: I.People, soon: true }
];

// `page` is where it stands: 'home' (the front page) or 'map' (the search page). The other one of the two is a real link: onMap and onHome.
// `leaving` sends the dot home when the page is left some other way.
// `still` skips its entrance, for when the same sidebar was already on the screen.
// Left rail: two white capsules on the background, nothing grows behind them. The dark blob is a spring: it stretches along its travel, and only leans toward pages that don't exist yet.
export default function Sidebar({ savedCount, onSaved, savedOn = false, page = 'home', onMap, onHome, leaving = false, still = false }) {
  const nav = useRef(null), blob = useRef(null), logo = useRef(null);
  const [active, setActive] = useState(page), [soon, setSoon] = useState(null);
  const s = useRef({ sp: null, raf: 0, last: 0, tm: 0 }).current;

  const yOf = k => { const b = nav.current.querySelector(`[data-k="${k}"]`); return b.offsetTop; };
  const run = () => {
    if (s.raf) return;
    s.last = performance.now();
    const step = now => {
      s.sp.step(Math.min(.033, (now - s.last) / 1000)); s.last = now;
      const st = Math.min(.42, Math.abs(s.sp.v) / 2600);
      blob.current.style.transform = `translateY(${s.sp.x}px) scale(${1 - st * .55},${1 + st})`;
      if (Math.abs(s.sp.v) < 2 && Math.abs(s.sp.x - s.sp.t) < .2) { s.raf = 0; blob.current.style.transform = `translateY(${s.sp.t}px)`; return; }
      s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  };
  const go = y => { s.sp.t = y; if (reduce) { s.sp.x = y; s.sp.v = 0; } run(); };

  useLayoutEffect(() => {
    s.sp = new Sp(yOf(page), 620, 32);
    blob.current.style.transform = `translateY(${s.sp.x}px)`;
    const fix = () => { s.sp.x = s.sp.t = yOf(page); blob.current.style.transform = `translateY(${s.sp.x}px)`; };
    addEventListener('resize', fix);
    if (!still) enter();
    return () => { cancelAnimationFrame(s.raf); clearTimeout(s.tm); removeEventListener('resize', fix); };
  }, []);
  const enter = () => {
    play(logo.current, [{ transform: 'translateY(-46px) scale(.9,1.14)', opacity: 0 }, { transform: 'translateY(3px) scale(1.2,.78)', opacity: 1, offset: .45 }, { transform: 'translateY(-5px) scale(.93,1.1)', offset: .72 }, { transform: 'none' }], { duration: 480, delay: 60, easing: CSS.out, fill: 'backwards' });
    popIn(blob.current.firstChild, 180);
    nav.current.querySelectorAll('button').forEach((b, i) => popIn(b.firstChild, 190 + i * 38));
    nav.current.parentElement.querySelectorAll('.foot > *').forEach((b, i) => popIn(b, 400 + i * 45));
  };

  useEffect(() => { if (active === page) return; const t = setTimeout(active === 'map' ? onMap : onHome, reduce ? 0 : 300); return () => clearTimeout(t); }, [active]);

  useEffect(() => { if (leaving && active !== 'home') { setActive('home'); go(yOf('home')); } }, [leaving]);

  const click = (it, e) => {
    squish(e.currentTarget.firstChild);
    clearTimeout(s.tm);
    if (it.k === 'saved' && onSaved) { setSoon(null); onSaved(); return; }
    if (!it.soon) { setSoon(null); setActive(it.k); go(yOf(it.k)); return; }
    // not built yet: the blob is tugged toward it, then lets go
    const home = yOf(active);
    setSoon(it.k); go(home + (yOf(it.k) - home) * .16);
    s.tm = setTimeout(() => { go(home); s.tm = setTimeout(() => setSoon(null), 1100); }, 130);
  };

  return (
    <aside className="side">
      <a href="#/" className="hlogo" ref={logo} aria-label="Gada, trang chủ" onClick={() => play(logo.current.firstChild, [{ transform: 'none' }, { transform: 'rotate(-14deg) scale(1.16,.84)', offset: .28 }, { transform: 'rotate(24deg) scale(.92,1.1)', offset: .66 }, { transform: 'none' }], { duration: 380, easing: CSS.out })}>
        <span className="lmark"><i /><I.Spark s={9} /></span>
        <span className="word">gada</span>
      </a>
      <nav ref={nav} aria-label="Điều hướng">
        <span className="blob" ref={blob} aria-hidden="true"><i /></span>
        {ITEMS.map(it => (
          <button key={it.k} data-k={it.k} className={active === it.k ? 'on' : it.k === 'saved' && savedOn ? 'sel' : ''} aria-current={active === it.k ? 'page' : undefined} aria-pressed={it.k === 'saved' && onSaved ? savedOn : undefined} aria-label={it.label + (it.soon && !(it.k === 'saved' && onSaved) ? ' (sắp có)' : '')} onClick={e => click(it, e)}>
            <span className="ic"><it.icon s={16} />{it.k === 'saved' && savedCount > 0 && <b>{savedCount}</b>}</span>
            <span className={'htip' + (soon === it.k ? ' show' : '')} aria-hidden="true">{soon === it.k ? 'Sắp có' : it.label}</span>
          </button>
        ))}
      </nav>
      <div className="foot">
        {LOCAL && <button aria-label="Đăng tin" onClick={() => { location.hash = '#/post'; }}><span className="ic"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span><span className="htip" aria-hidden="true">Đăng tin</span></button>}
        <button aria-label="Cài đặt (sắp có)" onClick={e => play(e.currentTarget.firstChild, [{ transform: 'none' }, { transform: 'rotate(-24deg)', offset: .25 }, { transform: 'rotate(132deg)', offset: .75 }, { transform: 'rotate(120deg)' }], { duration: 460, easing: CSS.out })}><span className="ic"><I.Gear s={17} /></span><span className="htip" aria-hidden="true">Cài đặt · sắp có</span></button>
        <button aria-label="Tài khoản (sắp có)" className="ava" onClick={e => squish(e.currentTarget.firstChild)}><span className="ic"><I.User s={15} w={2} /></span><span className="htip" aria-hidden="true">Tài khoản · sắp có</span></button>
      </div>
    </aside>
  );
}
