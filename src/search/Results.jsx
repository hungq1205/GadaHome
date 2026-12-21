import { memo, useLayoutEffect, useRef, useState } from 'react';
import { ACCENT, INK, CSS, play, popIn, reduce, rollNumber, squish } from '../lib/motion.js';
import { DATA, img } from './data.js';

const Card = memo(function Card({ d, focus, saved, enterDelay, firstRender, onHover, onOpen, onSave, leavingTop }) {
  const el = useRef(null), heart = useRef(null);
  useLayoutEffect(() => {   // entering: rise in with a small overshoot
    if (enterDelay == null) return;
    play(el.current, [{ transform: 'translateY(26px) scale(.96,1.05)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.01,.99)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: firstRender ? 560 : 420, delay: enterDelay, easing: CSS.out, fill: 'backwards' });
  }, []);
  const leaving = leavingTop != null;
  return (
    <div ref={el} className={'card' + (focus ? ' focus' : '')} data-id={d.id}
      style={leaving ? { position: 'absolute', left: 0, right: 0, top: leavingTop, zIndex: 0, pointerEvents: 'none' } : undefined}>
      {d.hot && <span className="hot"><svg aria-hidden="true" width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" /></svg>Nổi bật</span>}
      <button className="open" onMouseEnter={() => onHover(d.id)} onFocus={() => onHover(d.id)}
        onClick={() => { play(el.current, [{ transform: 'none' }, { transform: 'scale(.97,1.02)', offset: .4 }, { transform: 'none' }], { duration: 260, easing: CSS.out }); onOpen(d.id); }}>
        <span className="pic" role="img" aria-label={d.alt}><span className="ph" style={{ backgroundImage: img(d.img) }} /></span>
        <span className="t">
          <span className="pr"><b>{d.price}</b><small>/ tháng</small></span>
          <span className="nm">{d.name}<svg aria-hidden="true" className="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={ACCENT} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg></span>
          <span className="ad">{d.addr}</span>
          <span className="chips">
            <span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 15h18M7 9V6h10v3" /></svg>{d.n}</span>
            <span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6" /></svg>{d.m2} m²</span>
            <span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 16l1.5-5h11L19 16M4 16h16v3H4zM7.5 19v1.5M16.5 19v1.5" /></svg>{d.cars} chỗ xe</span>
          </span>
        </span>
      </button>
      <button className="heart" ref={heart} aria-pressed={saved} aria-label={(saved ? 'Bỏ lưu ' : 'Lưu ') + d.name} onClick={() => onSave(d.id, heart.current)}>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill={saved ? INK : 'none'}><path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20z" /></svg>
      </button>
    </div>
  );
});

// The results list. Cards that leave hop up and tuck away; survivors slide to their new place; newcomers rise in.
export default function Results({ items, focus, saved, onHover, onOpen, onSave, onReset, countRefs }) {
  const box = useRef(null), tops = useRef({}), first = useRef(true), lastIds = useRef([]);
  const leaving = useRef({}), [, bump] = useState(0), enter = useRef({});
  const ids = items.map(d => d.id);

  // during render: work out who is leaving (keep them rendered where they were) and who is new
  if (ids.join() !== lastIds.current.join() || first.current) {
    const prev = lastIds.current;
    prev.forEach(id => { if (!ids.includes(id) && !reduce) leaving.current[id] = tops.current[id] ?? 0; });
    ids.forEach(id => delete leaving.current[id]);
    let fresh = 0;
    ids.forEach(id => { if (!prev.includes(id)) enter.current[id] = (first.current ? 120 : 60) + fresh++ * (first.current ? 55 : 45); });
    lastIds.current = ids;
  }
  const shown = DATA.filter(d => ids.includes(d.id) || d.id in leaving.current);

  useLayoutEffect(() => {
    const el = box.current, pr = el.getBoundingClientRect(), before = tops.current, now = {};
    el.querySelectorAll('.card').forEach(c => { if (!(c.dataset.id in leaving.current)) now[c.dataset.id] = c.getBoundingClientRect().top - pr.top + el.scrollTop; });
    ids.forEach(id => {   // survivors: slide with a small overshoot
      if (!(id in before) || enter.current[id] != null) return;
      const dy = before[id] - now[id]; if (Math.abs(dy) < 1) return;
      const c = el.querySelector(`.card[data-id="${id}"]`);
      play(c, [{ transform: `translateY(${dy}px)` }, { transform: `translateY(${-Math.sign(dy) * 4}px) scale(1,.99)`, offset: .75 }, { transform: 'none' }], { duration: 420, easing: CSS.out });
    });
    Object.keys(leaving.current).forEach(id => {   // leavers: small upward hop, then tuck away
      const c = el.querySelector(`.card[data-id="${id}"]`); if (!c || c.dataset.leaving) return;
      c.dataset.leaving = '1';
      const a = play(c, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(1.02,.97)', opacity: 1, offset: .3 }, { transform: 'translateY(14px) scale(.86,.7)', opacity: 0 }], { duration: 300, easing: CSS.heavy, fill: 'forwards' });
      const gone = () => { delete leaving.current[id]; bump(n => n + 1); };
      if (a) a.onfinish = gone; else gone();
    });
    tops.current = now; enter.current = {};
    rollNumber(countRefs.list.current, items.length); rollNumber(countRefs.map.current, items.length);
    first.current = false;
  }, [ids.join()]);

  const emptyRef = useRef(null), wasEmpty = useRef(false);
  useLayoutEffect(() => { const e = !items.length; if (e && !wasEmpty.current) popIn(emptyRef.current); wasEmpty.current = e; }, [items.length]);

  const firstRender = first.current;
  return (
    <div className="pin-in">
      <h1>Kết quả tìm kiếm (<span className="slot" ref={countRefs.list}>{DATA.length}</span>)</h1>
      <div className="cards" ref={box} style={{ position: 'relative' }}>
        {shown.map(d => (
          <Card key={d.id} d={d} focus={d.id === focus} saved={!!saved[d.id]} enterDelay={enter.current[d.id]} firstRender={firstRender}
            leavingTop={d.id in leaving.current ? leaving.current[d.id] : null} onHover={onHover} onOpen={onOpen} onSave={onSave} />
        ))}
      </div>
      <div className="empty" ref={emptyRef} hidden={items.length > 0}>
        <p className="t">Chưa có nhà nào khớp bộ lọc</p>
        <p>Thử bỏ bớt tiện ích, nới khoảng giá, đổi số phòng ngủ hoặc loại nhà.</p>
        <button className="cta press" onClick={onReset}>Xoá bộ lọc</button>
      </div>
    </div>
  );
}
export { squish };
