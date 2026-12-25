// The small floating pieces of the search page: text box, menu bar, map tools, and the little card on a marker.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { CSS, play, squish } from '../lib/motion.js';
import { img } from './data.js';
import * as I from './icons.jsx';

/** The front page's text box as one line. What was written there is still in it. */
export function SearchBox({ text, onText, onFind }) {
  return (
    <form className="slim" onSubmit={e => { e.preventDefault(); onFind(); }} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.querySelector('input').focus(); }}>
      <span className="spark"><I.Spark s={16} /></span>
      <input className="q" type="text" spellCheck="false" autoComplete="off" aria-label="Mô tả ngôi nhà bạn muốn tìm" placeholder="Mô tả ngôi nhà bạn vẫn hằng mơ tới…" value={text} onChange={e => onText(e.target.value)} />
      <button className="send" aria-label="Tìm nhà" onClick={e => squish(e.currentTarget)}><I.Search s={15} w={2.4} /></button>
    </form>
  );
}

const LINKS = ['Khám phá', 'Thuê nhà', 'Ở ghép', 'Đăng tin'], HERE = 1;
/** The menu bar. The first link goes to the front page; pages that do not exist yet tug at the orange shape and let go. */
export function Menu({ onHome }) {
  const nav = useRef(null), thumb = useRef(null), list = useRef(null), box = useRef(null), [open, setOpen] = useState(false);
  const spot = () => nav.current.querySelector('.on');
  useLayoutEffect(() => {
    const put = () => { const b = spot(); if (b.offsetWidth) Object.assign(thumb.current.style, { width: b.offsetWidth + 'px', transform: `translateX(${b.offsetLeft}px)` }); };
    put(); const ro = new ResizeObserver(put); ro.observe(nav.current); return () => ro.disconnect();
  }, []);
  const pick = (i, e) => {
    squish(e.currentTarget.firstElementChild); if (i === HERE) return; if (i === 0) return onHome();
    const x = spot().offsetLeft, d = Math.sign(e.currentTarget.offsetLeft - x) * 9;
    play(thumb.current, [{ transform: `translateX(${x}px)` }, { transform: `translateX(${x + d}px) scale(1.06,.94)`, offset: .35 }, { transform: `translateX(${x - d * .2}px)`, offset: .75 }, { transform: `translateX(${x}px)` }], { duration: 380, easing: CSS.out });
  };
  useEffect(() => {
    if (!open) return;
    play(list.current, [{ transform: 'scale(.5,.2)' }, { transform: 'scale(1.03,1.04)', offset: .55 }, { transform: 'none' }], { duration: 320, easing: CSS.out });
    [...list.current.children].forEach((c, i) => play(c, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, delay: 50 + i * 30, easing: CSS.out, fill: 'backwards' }));
    const away = e => { if (!box.current.contains(e.target)) setOpen(false); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('click', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('click', away); document.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <header className="bar">
      <nav className="links" aria-label="Menu" ref={nav}>
        <span className="lthumb" aria-hidden="true" ref={thumb} />
        {LINKS.map((l, i) => <button key={l} className={i === HERE ? 'on' : ''} aria-current={i === HERE ? 'page' : undefined} onClick={e => pick(i, e)}><span>{l}</span></button>)}
      </nav>
      <div className="fold" ref={box}>
        <button className="foldbtn" aria-expanded={open} onClick={() => setOpen(!open)}><span>{LINKS[HERE]}</span><I.Down s={13} w={2.2} /></button>
        <div className="foldlist" ref={list} hidden={!open}>{LINKS.map((l, i) => <button key={l} className={i === HERE ? 'on' : ''} onClick={() => { setOpen(false); if (i === 0) onHome(); }}>{l}</button>)}</div>
      </div>
      <button className="login" onClick={e => squish(e.currentTarget.firstElementChild)}><span style={{ display: 'block' }}>Đăng nhập</span></button>
    </header>
  );
}

export function Tools({ onAll, onZoom }) {
  return (
    <div className="tools">
      <button className="rnd" aria-label="Xem tất cả nhà" onClick={e => { squish(e.currentTarget); onAll(); }}><I.All s={18} /></button>
      <div className="zm">
        <button aria-label="Phóng to" onClick={e => { squish(e.currentTarget); onZoom(1); }}><I.Plus s={15} w={2} /></button>
        <button aria-label="Thu nhỏ" onClick={e => { squish(e.currentTarget); onZoom(-1); }}><I.Minus s={15} w={2} /></button>
      </div>
    </div>
  );
}

/** The card on a marker: just the price when the home is pointed at in the list, with its picture when it is pointed at on the map.
 *  `room` gives how far it may reach to the left and the right. */
export function Tag({ d, host, photo, room, onOpen }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const t = el.current; L.DomEvent.disableClickPropagation(t); t.style.left = 0;
    const r = t.getBoundingClientRect(), [lo, hi] = room(); t.style.left = Math.round(Math.max(lo - r.left, Math.min(0, hi - r.right))) + 'px';   // keep clear of the list and the edge
    play(t, [{ transform: 'translateX(-50%) translateY(8px) scale(.6,.4)', opacity: 0 }, { transform: 'translateX(-50%) translateY(-3px) scale(1.03,.97)', opacity: 1, offset: .6 }, { transform: 'translateX(-50%)' }], { duration: 340, easing: CSS.out });
  }, [d.id, photo]);
  return createPortal(photo
    ? <div className="tagp photo" ref={el}><i style={{ backgroundImage: img(d.img) }} /><span><b>{d.name}</b><small>{d.addr}</small><b>{d.price} {!d.ask && <small>/ tháng</small>}</b></span><button className="arrow" aria-label="Xem chi tiết" onClick={() => onOpen(d.id)}><I.Chev s={12} w={2.4} /></button></div>
    : <div className="tagp" ref={el}><b>{d.price}</b>{d.name}</div>, host);
}
