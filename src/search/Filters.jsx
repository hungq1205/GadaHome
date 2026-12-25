import { useLayoutEffect, useRef } from 'react';
import { CSS, play, squish } from '../lib/motion.js';
import * as I from './icons.jsx';
import { rangeOf } from './data.js';

const TYPES = [['house', 'Nhà riêng', I.House], ['apt', 'Căn hộ', I.Apt], ['room', 'Phòng trọ', I.Room], ['share', 'Ở ghép', I.People]];
const ROOMS = ['1', '2', '3', '4+'], EXTRAS = [['pet', 'Thú cưng'], ['furn', 'Nội thất'], ['yard', 'Sân vườn'], ['park', 'Chỗ để xe']];
const comma = n => String(n).replace('.', ','), HOUSE_ONLY = ['yard', 'park'];

// A row of choices with one shape that slides to the chosen one.
function Seg({ className, value, children }) {
  const el = useRef(null), was = useRef(null);
  useLayoutEffect(() => {
    const t = el.current.firstElementChild;
    const put = moving => {
      const b = el.current.querySelector('.lit'); if (!b || !b.offsetWidth) { t.style.opacity = 0; was.current = null; return; }
      const from = was.current, to = was.current = `translate(${b.offsetLeft}px,${b.offsetTop}px)`;
      Object.assign(t.style, { width: b.offsetWidth + 'px', height: b.offsetHeight + 'px', transform: to, opacity: 1 }); if (!moving || from === to) return;
      if (from) play(t, [{ transform: from }, { transform: to + ' scale(1.05,.95)', offset: .62, easing: CSS.out }, { transform: to }], { duration: 340, easing: CSS.whip });
      else play(t, [{ transform: to + ' scale(0)' }, { transform: to + ' scale(1.1,.86)', offset: .5 }, { transform: to }], { duration: 320, easing: CSS.out });
    };
    put(true); const ro = new ResizeObserver(() => put(false)); ro.observe(el.current); return () => ro.disconnect();
  }, [value]);
  return <div className={className + ' seg'} ref={el}><i className="th" />{children}</div>;
}

export default function Filters({ f, area, upd, onReset, onFold }) {
  const { min: MIN, max: MAX } = rangeOf(f.type), part = n => (n - MIN) / (MAX - MIN);
  const kind = type => { if (type === f.type) return; const { lo, hi } = rangeOf(type); upd({ type, lo, hi, am: type === 'room' ? { yard: false, park: false } : {} }); };
  return (
    <section className="fcard" aria-label="Bộ lọc"><div className="fin">
      <div className="ft-hd"><b>Bộ lọc</b><button className="link" onClick={onReset}>Đặt lại</button><button className="arrow" aria-label="Thu gọn bộ lọc" onClick={onFold}><I.Chev s={12} w={2.4} /></button></div>
      <div className="ft"><span className="lb">Loại nhà</span>
        <Seg className="types" value={f.type}>{TYPES.map(([v, l, Icon]) => <button key={v} data-v={v} className={f.type === v ? 'lit' : ''} aria-pressed={f.type === v} onClick={() => kind(v)}><Icon s={16} /><span>{l}</span></button>)}</Seg></div>
      <div className="ft"><span className="lb">Khu vực</span><button className="area" onClick={e => squish(e.currentTarget)}><I.Pin s={14} w={2} /><span>{area ? area + ', Hà Nội' : 'Hà Nội, Việt Nam'}</span><I.Down s={13} w={2.2} /></button></div>
      <div className="ft"><span className="lb">Khoảng giá <small className="pv">{comma(f.lo)}–{comma(f.hi)} triệu</small></span>
        <div className="rng" style={{ '--a': part(f.lo), '--b': part(f.hi) }}><i className="tr" /><i className="tr fill" />
          <input type="range" min={MIN} max={MAX} step=".5" aria-label="Giá thấp nhất" value={f.lo} onChange={e => upd({ lo: Math.min(+e.target.value, f.hi - 1) })} />
          <input type="range" min={MIN} max={MAX} step=".5" aria-label="Giá cao nhất" value={f.hi} onChange={e => upd({ hi: Math.max(+e.target.value, f.lo + 1) })} /></div></div>
      <div className="ft"><span className="lb">Phòng ngủ</span>
        <Seg className="rooms" value={f.room}>{ROOMS.map(v => <button key={v} data-v={v} className={f.room === v ? 'lit' : ''} aria-pressed={f.room === v} onClick={() => upd({ room: f.room === v ? null : v })}><span>{v}</span></button>)}</Seg></div>
      <div className="ft"><span className="lb">Tiện ích</span>
        <div className="ams">{EXTRAS.filter(([v]) => f.type !== 'room' || !HOUSE_ONLY.includes(v)).map(([v, l]) => <button key={v} data-v={v} className={'chip solo' + (f.am[v] ? ' on' : '')} aria-pressed={!!f.am[v]} onClick={e => { squish(e.currentTarget); upd({ am: { [v]: !f.am[v] } }); }}>{l}</button>)}</div></div>
    </div></section>
  );
}
