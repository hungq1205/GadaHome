import { memo, useLayoutEffect, useRef } from 'react';
import { CSS, play, popIn, rollNumber } from '../lib/motion.js';
import { ITEMS } from './data.js';
import { RoomCard } from './Room.jsx';
import * as I from './icons.jsx';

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
        const p = { on: ids.includes(d.id), lit: focus === d.id, saved: saved[d.id], onHover, onLeave, onOpen, onSave };
        return <RoomCard {...p} key={d.id} r={d} onShow={onShow} />;
      })}</div>
      <div className="none" ref={none} hidden={ids.length > 0}><b>Chưa có {noun} nào khớp</b><p>Thử nới khoảng giá, đổi số phòng ngủ hoặc bỏ bớt tiện ích.</p><button className="chip solo on" onClick={onReset}>Xoá bộ lọc</button></div>
    </section>
  );
}
// the number is written by rollNumber after the first time, so React leaves it alone
const Count = memo(({ n, el }) => <span className="cnt" ref={el}>{n}</span>, () => true);
