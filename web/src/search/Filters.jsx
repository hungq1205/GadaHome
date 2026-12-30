import { useLayoutEffect, useRef } from 'react';
import { CSS, play, squish } from '../lib/motion.js';
import * as I from './icons.jsx';
import { rangeOf } from './data.js';
import { Ic } from './Room.jsx';

const TYPES = [['house', 'Nhà riêng', I.House], ['apt', 'Căn hộ', I.Apt], ['room', 'Phòng trọ', I.Room], ['share', 'Ở ghép', I.People]];
const ROOMS = ['1', '2', '3', '4+'], comma = n => String(n).replace('.', ',');
// each kind's amenities: the same drawings and words as the icons on its cards. [key, words, drawing]
const AMS = {
  house: ['Nhà riêng', [['car', 'Chỗ ô tô', 'car'], ['moto', 'Chỗ xe máy', 'moto'], ['lift', 'Thang máy', 'lift'], ['furn', 'Nội thất', 'sofa']]],
  room: ['Phòng trọ', [['bath', 'WC riêng', 'bath'], ['loft', 'Gác xép', 'loft'], ['washer', 'Máy giặt', 'washer'], ['key', 'Không chung chủ', 'key'], ['pet', 'Thú cưng', 'paw'], ['furn', 'Nội thất', 'sofa']]]
};
// these only come from the words typed on the front page. They show while they are on, so they can be turned off
const TYPED = [['park', 'Chỗ để xe', 'parking'], ['yard', 'Sân vườn', 'yard'], ['pet', 'Thú cưng', 'paw']];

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
  const { min: MIN, max: MAX } = rangeOf(f.types), part = n => (n - MIN) / (MAX - MIN);
  const kind = type => {   // tick or untick. A new price range starts over; the same one keeps what was set
    const types = f.types.includes(type) ? f.types.filter(t => t !== type) : [...f.types, type], to = rangeOf(types);
    upd({ types, ...(to.min === MIN && to.max === MAX ? {} : { lo: to.lo, hi: to.hi }) });
  };
  const sections = Object.keys(AMS).filter(t => !f.types.length || f.types.includes(t));
  return (
    <section className="fcard" aria-label="Bộ lọc"><div className="fin">
      <div className="ft-hd"><b>Bộ lọc</b><button className="link" onClick={onReset}>Đặt lại</button><button className="arrow" aria-label="Thu gọn bộ lọc" onClick={onFold}><I.Chev s={12} w={2.4} /></button></div>
      <div className="ft"><div className="types" role="group" aria-label="Loại nhà">{TYPES.map(([v, l, Icon]) => {
        const on = f.types.includes(v);
        return <button key={v} data-v={v} className={on ? 'on' : ''} aria-pressed={on} onClick={e => { squish(e.currentTarget); kind(v); }}><Icon s={16} /><span>{l}</span></button>;
      })}</div></div>
      <div className="ft"><span className="lb">Khu vực</span><button className="area" onClick={e => squish(e.currentTarget)}><I.Pin s={14} w={2} /><span>{area ? area + ', Hà Nội' : 'Hà Nội, Việt Nam'}</span><I.Down s={13} w={2.2} /></button></div>
      <div className="ft"><span className="lb">Khoảng giá <small className="pv">{comma(f.lo)}–{comma(f.hi)} triệu</small></span>
        <div className="rng" style={{ '--a': part(f.lo), '--b': part(f.hi) }}><i className="tr" /><i className="tr fill" />
          <input type="range" min={MIN} max={MAX} step=".5" aria-label="Giá thấp nhất" value={f.lo} onChange={e => upd({ lo: Math.min(+e.target.value, f.hi - 1) })} />
          <input type="range" min={MIN} max={MAX} step=".5" aria-label="Giá cao nhất" value={f.hi} onChange={e => upd({ hi: Math.max(+e.target.value, f.lo + 1) })} /></div></div>
      <div className="ft"><span className="lb">Phòng ngủ</span>
        <Seg className="rooms" value={f.room}>{ROOMS.map(v => <button key={v} data-v={v} className={f.room === v ? 'lit' : ''} aria-pressed={f.room === v} onClick={() => upd({ room: f.room === v ? null : v })}><span>{v}</span></button>)}</Seg></div>
      {sections.map(t => {
        const [name, list] = AMS[t], typed = t === 'house' ? TYPED.filter(([k]) => f.am['house:' + k]) : [];
        return (
          <div className="ft" key={t}><span className="lb">{name}</span>
            <div className="ams" role="group" aria-label={'Tiện ích ' + name}>{[...list, ...typed].map(([k, words, of]) => {
              const at = t + ':' + k, on = !!f.am[at];
              return <button key={k} data-v={at} className={on ? 'on' : ''} aria-pressed={on} onClick={e => { squish(e.currentTarget); upd({ am: { [at]: !on } }); }}><Ic of={of} s={19} w={1.9} /><span>{words}</span></button>;
            })}</div></div>
        );
      })}
    </div></section>
  );
}
