import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { ACCENT, CSS, play, reduce, squish, ticks } from '../lib/motion.js';
import { DATA, matches, img } from './data.js';
import { createSearchEngine } from './engine.js';
import Filters from './Filters.jsx';
import Results from './Results.jsx';
import Detail from './Detail.jsx';
import './search.css';

// The map bubble, rendered into the focused marker.
function Bubble({ d, host, onOpen, engine, mode }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const b = el.current; if (!b) return;
    L.DomEvent.disableClickPropagation(b); L.DomEvent.disableScrollPropagation(b);
    engine.keepInView(b, mode);
    play(b, [{ transform: 'translateY(10px) scale(.62,.4)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.04,.96)', opacity: 1, offset: .55 }, { transform: 'scale(.99,1.01)', offset: .8 }, { transform: 'none' }], { duration: 420, easing: CSS.out });
  }, [d.id]);
  return createPortal(
    <div className="bub" ref={el}>
      <span className="ph" style={{ backgroundImage: img(d.img) }} role="img" aria-label={d.alt} />
      <div className="t">
        <span className="k">Nhà riêng</span><span className="nm">{d.name}</span><span className="ad">{d.addr}</span>
        <span className="pr">{d.price} <small>/ tháng</small></span>
        <button className="go" onClick={e => { e.stopPropagation(); onOpen(d.id); }}>Xem chi tiết</button>
      </div>
    </div>, host);
}

/**
 * The search page. `handoff` comes from the front page: { x, y, phase } where (x, y) is where its marker lands
 * in the viewport. phase: 'pending' (the front page still covers this one) → 'done' (the marker is ours now).
 * `onMapReady` fires once the map around that point has drawn.
 */
export default function Search({ q, saved, setSaved, handoff, initial, openId, onMapReady }) {
  const [filters, setFilters] = useState(() => ({ ...defaults(), ...initial, q }));
  useEffect(() => { setFilters(f => (f.q === q ? f : { ...f, q })); }, [q]);
  const items = useMemo(() => DATA.filter(d => matches(filters, d)), [filters]);
  const ids = items.map(d => d.id);
  const [focus, setFocusState] = useState(null);
  const [sel, setSel] = useState(null);
  const [stagger, setStagger] = useState(null);
  const [call, setCall] = useState({ busy: null, sent: {} });
  const [said, setSaid] = useState('');
  const [ready, setReady] = useState(false);
  const [chromeOn, setChromeOn] = useState(!handoff);
  const focusSrc = useRef('list');

  const R = { row: useRef(null), map: useRef(null), rail: useRef(null), svg: useRef(null), defs: useRef(null), fx: useRef(null), mapchrome: useRef(null), filters: useRef(null), list: useRef(null), detail: useRef(null) };
  const countRefs = { list: useRef(null), map: useRef(null) };
  const eng = useRef(null);
  const live = useRef({ sel: null }).current;
  live.sel = sel;

  const setFocus = useCallback((id, src = 'list') => {
    focusSrc.current = src;
    setFocusState(prev => { if (prev === id && id && src === 'map') eng.current?.hop(id); return id; });
  }, []);

  // engine: created once, torn down on unmount
  useLayoutEffect(() => {
    const els = Object.fromEntries(Object.entries(R).map(([k, r]) => [k, r.current]));
    const e = eng.current = createSearchEngine(els, live, {
      onMarkerClick: id => setFocus(id, 'map'),
      onMarkerHover: id => setFocus(id, 'map'),
      onMapClick: () => setFocusState(null),
      onMapReady: () => onMapReady?.(),
      onDetailClosed: () => setSel(null),
      onSettled: () => { const b = R.row.current.querySelector('.bub'); if (b) e.keepInView(b, 'fit'); }
    }, { handoff: handoff ? { x: handoff.x, y: handoff.y, topId: ids[0], ids } : null });
    if (!handoff) {
      e.fitAll(ids, false);
      DATA.forEach((d, i) => e.touchdown(d.id, 380 + i * 90));
    }
    setReady(true);
    return () => { e.destroy(); eng.current = null; };
  }, []);

  // the front page has gone: its marker becomes ours, the results panel whips open
  // and the top home lights up in the list and on the map
  const phase = handoff?.phase;
  // swap the front page's marker for the real one in the same frame (no frame with two, none with zero)
  useLayoutEffect(() => { if (phase === 'done' && ids[0]) eng.current?.showTop(ids[0]); }, [phase]);
  useEffect(() => {
    const e = eng.current; if (!e || !handoff) return;
    if (phase === 'done') {
      // 1. the landed marker is the selected home  2. the map's controls fade in
      // 3. the results panel opens  4. the other homes fade in, nearest first
      const top = ids[0], T = reduce ? [0, 0, 0] : [0, 260, 560], timers = [];
      timers.push(setTimeout(() => { if (top) setFocus(top, 'auto'); }, T[0]));
      timers.push(setTimeout(() => setChromeOn(true), T[1]));
      timers.push(setTimeout(() => e.toggleTo('list', false, () => {
        if (top) squish(R.list.current.querySelector(`.card[data-id="${top}"]`));
        if (top) e.spreadFrom(top);
        timers.push(setTimeout(() => e.unfreeze(), 1600));
      }), T[2]));
      return () => timers.forEach(clearTimeout);
    }
  }, [phase]);

  // markers follow the results; focus and details drop houses that are filtered out
  useEffect(() => {
    const e = eng.current; if (!e) return;
    e.setShown(ids);
    setSaid(items.length + ' kết quả');
    if (focus && !ids.includes(focus)) setFocusState(null);
    if (sel && !ids.includes(sel)) e.closeDetail(true);
  }, [ids.join()]);
  useEffect(() => { eng.current?.highlight(focus); }, [focus, ready]);

  const openDetail = useCallback((id, toggle) => {
    const e = eng.current, P = e.PANELS.detail;
    if (live.sel === id && e.detailShown() && !P.closing) { if (toggle || P.want) e.toggleTo(P, !P.want); return; }
    const swapping = live.sel && live.sel !== id && !P.want && e.detailShown();
    setSel(id); setFocus(id, 'open'); e.hop(id);
    if (swapping) { setStagger(0); return; }
    setStagger(e.showDetail() ? 300 : 0);
  }, []);

  // a home picked on the front page opens its details once the panels are in place
  useEffect(() => { if (!openId) return; const t = setTimeout(() => openDetail(openId, false), reduce ? 0 : 520); return () => clearTimeout(t); }, []);

  const onSave = useCallback((id, heart) => {
    setSaved(s => {
      const on = !s[id], svg = heart.querySelector('svg');
      if (on) {
        play(svg, [{ transform: 'scale(.6,.6)' }, { transform: 'scale(1.3,.78)', offset: .4 }, { transform: 'scale(.9,1.14)', offset: .72 }, { transform: 'none' }], { duration: 420, easing: CSS.out });
        const r = heart.getBoundingClientRect(), o = R.row.current.getBoundingClientRect();
        ticks(R.fx.current, r.left - o.left + r.width / 2, r.top - o.top + r.height / 2, ACCENT, 5, 160, -90);
      } else squish(svg);
      return { ...s, [id]: on };
    });
  }, []);

  const onCall = useMemo(() => ({
    start: id => setCall(c => {
      if (c.busy || c.sent[id]) return c;
      setTimeout(() => { setCall(c2 => ({ busy: null, sent: { ...c2.sent, [id]: true } })); setSaid('Đã gửi yêu cầu liên hệ'); }, 1100);
      return { ...c, busy: id };
    }),
    landed: btn => { const r = btn.getBoundingClientRect(), o = R.row.current.getBoundingClientRect(); ticks(R.fx.current, r.left - o.left + r.width / 2, r.top - o.top, '#1B7446', 5, 140, -90); }
  }), []);

  const focusD = focus && ids.includes(focus) ? DATA.find(d => d.id === focus) : null;
  const host = ready && focusD ? eng.current?.mkEl(focusD.id) : null;
  const selD = sel ? DATA.find(d => d.id === sel) : null;

  return (
    <div className={'row' + (chromeOn ? '' : ' chrome-hidden')} ref={R.row}>
      <div className="map" ref={R.map} aria-label="Bản đồ OpenStreetMap" />
      <div className="mapchrome" ref={R.mapchrome}>
        <div className="countchip"><span className="live" aria-hidden="true" /><span className="slot" ref={countRefs.map}>{DATA.length}</span>&nbsp;nhà trong khu vực đang tìm</div>
      </div>
      <div className="zoomer">
        <button className="fab" aria-label="Xem tất cả nhà" onClick={e => { squish(e.currentTarget); eng.current.fitAll(ids, true); }}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.5" fill="currentColor" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg></button>
        <div className="zstack">
          <button aria-label="Phóng to" onClick={e => { squish(e.currentTarget); eng.current.map.zoomIn(); }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></button>
          <button aria-label="Thu nhỏ" onClick={e => { squish(e.currentTarget); eng.current.map.zoomOut(); }}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14" /></svg></button>
        </div>
      </div>
      <div className="rail" ref={R.rail} aria-hidden="true" />
      <aside className="panel filters" ref={R.filters} aria-label="Bộ lọc"><Filters f={filters} set={setFilters} /></aside>
      <main className="panel list" ref={R.list} aria-label="Kết quả">
        <Results items={items} focus={focus} saved={saved} onHover={id => setFocus(id, 'list')} onOpen={id => openDetail(id, true)} onSave={onSave}
          onReset={() => setFilters({ ...defaults(), q: '' })} countRefs={countRefs} />
      </main>
      <section className="panel detail" ref={R.detail} aria-label="Chi tiết nhà">
        <Detail d={selD} staggerDelay={stagger} call={call} onCall={onCall} />
        <button className="close" aria-label="Thu gọn chi tiết" onClick={() => { const P = eng.current.PANELS.detail; if (!P.want) eng.current.toggleTo(P, true); }}>
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>Đóng
        </button>
      </section>
      <svg className="pills" ref={R.svg} aria-hidden="true"><defs ref={R.defs} /><g ref={R.fx} fill="none" strokeLinecap="round" /></svg>
      {host && <Bubble key={focusD.id} d={focusD} host={host} onOpen={id => openDetail(id, false)} engine={eng.current} mode={{ list: 'nudge', auto: 'still' }[focusSrc.current] || 'fit'} />}
      <div role="status" className="sr">{said}</div>
    </div>
  );
}
const defaults = () => ({ type: 'house', room: null, am: {}, lo: 10, hi: 25, q: '' });
