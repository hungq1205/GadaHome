import { memo, useLayoutEffect, useRef } from 'react';
import { CSS, play, popIn, rollNumber, squish } from '../lib/motion.js';
import { ITEMS, img } from './data.js';
import { RoomCard } from './Room.jsx';
import * as I from './icons.jsx';

const Card = memo(function Card({ d, on, lit, saved, onHover, onLeave, onOpen, onSave }) {
  const heart = useRef(null), was = useRef(saved);
  useLayoutEffect(() => {
    if (was.current === saved) return; was.current = saved; const s = heart.current.firstElementChild;
    if (saved) play(s, [{ transform: 'scale(.6)' }, { transform: 'scale(1.3,.78)', offset: .4 }, { transform: 'scale(.9,1.14)', offset: .72 }, { transform: 'none' }], { duration: 420, easing: CSS.out }); else squish(s);
  }, [saved]);
  return (
    <article className={'hc tall' + (lit ? ' lit' : '')} data-id={d.id} hidden={!on} onPointerEnter={e => { if (e.pointerType !== 'touch') onHover(d.id); }} onPointerLeave={e => { if (e.pointerType !== 'touch') onLeave(); }}>
      <button className="hit" aria-label={`${d.name}, ${d.addr}, ${d.price} một tháng`} onClick={() => onOpen(d.id)} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) onHover(d.id); }} />
      <span className="im"><i style={{ backgroundImage: img(d.img) }} />{d.hot && <em><I.Spark s={11} />Nổi bật</em>}</span>
      <span className="t"><b className="nm">{d.name}</b><small className="ad">{d.addr}</small><span className="pr"><b>{d.price}</b><small>/ tháng</small></span>
        <small className="sp"><I.Bed s={13} />{d.n}<i />{d.m2} m²<i />{d.cars} chỗ xe</small></span>
      <button className={'hrt' + (saved ? ' on' : '')} ref={heart} aria-pressed={!!saved} aria-label={(saved ? 'Bỏ lưu ' : 'Lưu ') + d.name} onClick={() => onSave(d.id)}><I.Heart s={16} w={2} /></button>
    </article>
  );
});

/** The list. When the filters change, homes that stay slide to their new place and new ones rise in. */
export default function Results({ ids, noun, focus, saved, area, onHover, onLeave, onOpen, onShow, onSave, onReset, onFold, list }) {
  const box = useRef(null), count = useRef(null), none = useRef(null), seen = useRef(null);
  const key = ids.join();
  useLayoutEffect(() => {
    const at = {}, before = seen.current; box.current.querySelectorAll('.hc:not([hidden])').forEach(c => { at[c.dataset.id] = [c, c.offsetTop]; });
    seen.current = Object.fromEntries(Object.entries(at).map(([id, [, y]]) => [id, y])); if (!before) return;
    for (const id in at) {
      const [c, y] = at[id];
      if (!(id in before)) play(c, [{ transform: 'translateY(22px) scale(.95,1.04)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: CSS.out });
      else if (before[id] !== y) play(c, [{ transform: `translateY(${before[id] - y}px)` }, { transform: 'none' }], { duration: 440, easing: CSS.settle });
    }
    rollNumber(count.current, ids.length); if (!ids.length) popIn(none.current);
  }, [key]);
  return (
    <section className="list" aria-label="Kết quả" ref={list}>
      <div className="lhd"><button className="chip solo fopen" onClick={onFold}><I.Sliders s={14} />Bộ lọc</button>
        <h1><span className="dim">Tìm thấy</span> <Count n={ids.length} el={count} /> {noun} <span className="dim city">ở {area || 'Hà Nội'}</span></h1></div>
      <div className="cards" ref={box}>{ITEMS.map(d => {
        const p = { key: d.id, on: ids.includes(d.id), lit: focus === d.id, saved: saved[d.id], onHover, onLeave, onOpen, onSave };
        return d.type === 'room' ? <RoomCard {...p} key={d.id} r={d} onShow={onShow} /> : <Card {...p} key={d.id} d={d} />;
      })}</div>
      <div className="none" ref={none} hidden={ids.length > 0}><b>Chưa có {noun} nào khớp</b><p>Thử nới khoảng giá, đổi số phòng ngủ hoặc bỏ bớt tiện ích.</p><button className="chip solo on" onClick={onReset}>Xoá bộ lọc</button></div>
    </section>
  );
}
// the number is written by rollNumber after the first time, so React leaves it alone
const Count = memo(({ n, el }) => <span className="cnt" ref={el}>{n}</span>, () => true);
