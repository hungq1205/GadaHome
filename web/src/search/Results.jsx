import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CSS, play, popIn, rollNumber } from '../lib/motion.js';
import { ITEMS } from './data.js';

const STEP = 30;   // cards drawn at a time
import { RoomCard } from './Room.jsx';
import * as I from './icons.jsx';

/** The list. When the filters change, homes that stay slide to their new place and new ones rise in. */
export default function Results({ onlySaved, onAll, ids, noun, focus, saved, area, onHover, onLeave, onOpen, onShow, onSave, onReset, onFold, list }) {
  const box = useRef(null), count = useRef(null), none = useRef(null), seen = useRef(null);
  const key = ids.join(), shown = useMemo(() => new Set(ids), [key]);
  const [limit, setLimit] = useState(STEP), end = useRef(null);
  // the home being looked at is always drawn, and a few after it, so the arrow keys have somewhere to go
  const count_ = Math.max(limit, ids.indexOf(focus) + 6);
  const rows = ITEMS.length <= STEP ? ITEMS : ITEMS.filter(d => shown.has(d.id)).slice(0, count_);
  useLayoutEffect(() => { setLimit(STEP); }, [key]);
  useEffect(() => {
    if (!end.current) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) setLimit(n => Math.max(n, count_) + STEP); }, { root: list.current, rootMargin: '600px' });
    io.observe(end.current); return () => io.disconnect();
  }, [key, count_]);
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
        <h1><span className="dim">{onlySaved ? 'Đã lưu' : 'Tìm thấy'}</span> <Count n={ids.length} el={count} /> {onlySaved ? 'chỗ ở' : noun} <span className="dim city">{onlySaved ? '' : 'ở ' + (area || 'Hà Nội')}</span></h1>
        {onlySaved && <button className="chip solo" onClick={onAll}>Xem tất cả</button>}</div>
      <div className="cards" ref={box}>{rows.map(d => {
        const p = { on: shown.has(d.id), lit: focus === d.id, saved: saved[d.id], onHover, onLeave, onOpen, onSave };
        return <RoomCard {...p} key={d.id} r={d} onShow={onShow} />;
      })}</div>
      {ids.length > count_ && <div ref={end} style={{ height: 1 }} />}
      <div className="none" ref={none} hidden={ids.length > 0}>{onlySaved
        ? <><b>Chưa lưu chỗ nào</b><p>Bấm trái tim trên một thẻ để giữ lại. Danh sách nằm trên máy này.</p><button className="chip solo on" onClick={onAll}>Xem tất cả</button></>
        : <><b>Chưa có {noun} nào khớp</b><p>Thử nới khoảng giá, đổi số phòng ngủ hoặc bỏ bớt tiện ích.</p><button className="chip solo on" onClick={onReset}>Xoá bộ lọc</button></>}</div>
    </section>
  );
}
// the number is written by rollNumber after the first time, so React leaves it alone
const Count = memo(({ n, el }) => <span className="cnt" ref={el}>{n}</span>, () => true);
