import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CSS, play, popIn, reduce } from '../lib/motion.js';
import { jiggle } from '../lib/jiggle.js';
import { parse } from '../home/parse.js';
import Sidebar from '../home/Sidebar.jsx';
import { DEFAULT_FILTERS, ITEMS, matches, rangeOf } from './data.js';
import { RoomPage } from './Room.jsx';
import { createMap } from './map.js';
import Filters from './Filters.jsx';
import Results from './Results.jsx';
import Detail from './Detail.jsx';
import { PlaceCard, PlaceWindow } from './Place.jsx';
import { PLACES } from './places.js';
import { Menu, SearchBox, Tag, Tools } from './parts.jsx';
import '../home/home.css';
import './search.css';
import './room.css';

const none = (type = 'house') => ({ ...DEFAULT_FILTERS, type, lo: rangeOf(type).lo, hi: rangeOf(type).hi, am: {} }), byId = id => ITEMS.find(d => d.id === id);
// #/search/room opens on the rooms, #/search/room/<id> on one room's own page
const roomRoute = () => { const m = location.hash.match(/^#\/?search\/room(?:\/([\w-]+))?/); return m && { id: byId(m[1])?.type === 'room' ? m[1] : null }; };
const phone = () => innerWidth <= 760;
const KEYS = ['pet', 'furn', 'yard', 'park'];
const GLIDE = 760;   // the map moving over while the cards come in

/**
 * The search page: a map with everything floating on it.
 *   start    { q, text, filters, openId } what the front page collected; `openId` opens that home right away
 *   how      'fresh' (opened by its address), 'over' (from the sidebar or a picked home) or 'marker' (a search)
 *   handoff  for 'marker': { x, y, phase }. The front page's marker lands at (x, y). While phase is 'pending' only the map is here,
 *            under the front page; with 'done' the marker is ours and the rest comes in around it
 *   leaving  the front page is coming back
 *   onMapReady fires once the map has drawn
 */
export default function Search({ start = {}, how = 'fresh', handoff, leaving = false, saved, setSaved, onMapReady, onHome }) {
  const [f, setF] = useState(() => ({ ...none(roomRoute() ? 'room' : 'house'), ...start.filters, q: start.q || '' })), [text, setText] = useState(start.text || start.q || '');
  const [focus, setFocus] = useState({ id: null, photo: false }), [sel, setSel] = useState(null);
  const [spot, setSpot] = useState(null), [win, setWin] = useState(null);   // the place with a card, and the place whose window is open
  const [folded, setFolded] = useState(innerWidth <= 1180), [call, setCall] = useState({ busy: null, sent: {} });
  const [page, setPage] = useState(() => roomRoute()?.id || null), pushed = useRef(false);   // the room whose own page is open
  const root = useRef(null), mapEl = useRef(null), list = useRef(null), sheet = useRef(null), map = useRef(null), timers = useRef([]);
  const [host, setHost] = useState(() => () => null);
  const ids = useMemo(() => ITEMS.filter(d => matches(f, d)).map(d => d.id), [f]), key = ids.join();
  const waiting = handoff?.phase === 'pending', read = useRef(null); read.current ??= parse(text);
  const now = useRef({}); Object.assign(now.current, { ids, sel, focus, waiting, win, spot, page });
  const later = (fn, ms) => timers.current.push(setTimeout(fn, reduce ? 0 : ms));

  /* ---- the card on a marker ---- */
  // It is there while the pointer is on its marker, on the card, or on its home in the list. A clicked marker keeps its card.
  const kept = useRef(null), going = useRef(0);
  const stay = useCallback(() => clearTimeout(going.current), []);
  const rest = () => setFocus({ id: kept.current, photo: !!kept.current, back: true });
  const leave = useCallback(() => { stay(); going.current = setTimeout(() => { setSpot(null); if (!now.current.sel) rest(); }, 180); }, []);   // time to cross from the marker to its card
  // markers can lie between a marker and its card, so an open card only gives way to one the pointer rests on
  const turn = (busy, show) => { stay(); if (busy) going.current = setTimeout(show, 110); else show(); };

  /* ---- the map ---- */
  // how much of it is covered on the left, top, right and bottom
  const room = () => {
    if (phone()) return [40, 190, 60, innerHeight - list.current.offsetTop + 14];
    if (now.current.sel && sheet.current) return [sheet.current.offsetLeft + sheet.current.offsetWidth + 8, 150, 12, 60];
    return [list.current.offsetLeft + list.current.offsetWidth + 46, 150, 90, 60];
  };
  const look = useCallback((id, photo = false) => setFocus(o => (o.id === id && (o.photo || !photo) ? o : { id, photo })), []);
  useLayoutEffect(() => {
    const m = map.current = createMap(mapEl.current, {
      ids, room, at: handoff, onReady: () => onMapReady?.(), onEmpty: () => { if (now.current.sel) return; stay(); kept.current = null; look(null); },
      onHover: id => { if (!now.current.sel) turn(now.current.spot !== null, () => { setSpot(null); look(id, true); }); }, onStay: stay, onLeave: leave,
      onSpot: i => { const n = now.current; turn(n.spot !== null || (n.focus.photo && !n.sel), () => { setSpot(i); if (!n.sel) rest(); }); }, onSpotOpen: openPlace,
      onPin: id => { if (now.current.sel || phone()) { open(id); return; } stay(); kept.current = id; look(id, true); m.hop(id); }
    });
    setHost(() => id => m.pin(id));
    let w = root.current.clientWidth, h = root.current.clientHeight;
    const ro = new ResizeObserver(() => { const { clientWidth: a, clientHeight: b } = root.current; if (a === w && b === h) return; w = a; h = b; if (!now.current.waiting) m.resize(now.current.ids); });
    ro.observe(root.current); const still = jiggle(root.current);
    return () => { ro.disconnect(); still(); timers.current.forEach(clearTimeout); stay(); m.destroy(); };
  }, []);

  const first = useRef(true);
  useLayoutEffect(() => {   // the filters changed what is found
    if (first.current) { first.current = false; return; }
    if (kept.current && !ids.includes(kept.current)) kept.current = null;
    if (focus.id && !ids.includes(focus.id)) setFocus({ id: null });
    if (sel && !ids.includes(sel)) setSel(null);
    map.current.show(ids); if (ids.length && !(sel && ids.includes(sel))) map.current.fit(ids);
  }, [key]);
  useLayoutEffect(() => { if (!waiting) map.current.look(focus.id); }, [focus.id, waiting]);
  useLayoutEffect(() => map.current.raise(spot), [spot]);

  /* ---- coming in, and leaving ---- */
  const $ = s => root.current.querySelector(s), $$ = s => [...root.current.querySelectorAll(s)];
  useLayoutEffect(() => {
    if (waiting) return;
    const m = map.current, from = how === 'marker', top = ids[0], t = from ? 60 : 0;
    const drop = (s, delay) => play($(s), [{ transform: 'translateY(-26px) scale(.97,1.04)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 480, delay, easing: CSS.out, fill: 'backwards' });
    if (from && !reduce) {
      // the sidebar comes back the way it left, the map moves over with the cards, and the other homes light up around the one that was found
      const slide = (s, away, past) => play($(s), [{ transform: away }, { transform: past, offset: .62 }, { transform: 'none' }], { duration: 520, delay: t, easing: CSS.out, fill: 'backwards' });
      if (phone()) { slide('.side nav', 'translateY(64px)', 'translateY(-4px)'); slide('.hlogo', 'translateY(-60px)', 'translateY(3px)'); play($('.side'), [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: t, fill: 'backwards' }); }
      else slide('.side', 'translateX(-90px)', 'translateX(6px)');
      if (top) { m.take(top); later(() => m.glide(ids, GLIDE), t + 60); m.spread(top, t + GLIDE); later(() => { look(top); play($(`.hc[data-id="${top}"]`), [{ transform: 'none' }, { transform: 'scale(1.012,.985)', offset: .35 }, { transform: 'scale(.996,1.006)', offset: .7 }, { transform: 'none' }], { duration: 360, easing: CSS.out }); }, t + GLIDE - 80); }
    } else if (from) { if (top) { m.take(top); m.fit(ids, false); look(top); } }
    else ids.forEach((id, i) => m.drop(id, 350 + i * 80));
    play($('.veil'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: t, easing: 'ease-out', fill: 'backwards' });
    drop('.finder>.slim', t + 120); drop('.bar', t + 90);
    play($('.fcard'), [{ transform: from ? 'translateX(-60px) scale(.98,1.01)' : 'translateY(30px) scale(.97,1.02)', opacity: 0 }, { transform: from ? 'translateX(4px)' : 'translateY(-3px)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 480, delay: t + 140, easing: CSS.out, fill: 'backwards' });
    [$('.lhd'), ...$$('.hc:not([hidden]),.none:not([hidden])')].forEach((c, i) => play(c, [{ transform: 'translateY(34px) scale(.95,1.05)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.01,.99)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 520, delay: t + 110 + i * 55, easing: CSS.out, fill: 'backwards' }));
    $$('.tools>*').forEach((b, i) => popIn(b, t + 420 + i * 70));
    if (how === 'over') play(root.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    const first = start.openId || now.current.page; if (first) later(() => open(first), 480);
  }, [waiting]);

  useLayoutEffect(() => {
    if (!leaving || reduce) return;
    timers.current.forEach(clearTimeout); map.current.leave();
    const off = (e, i, x, y) => play(e, [{ transform: 'none', opacity: 1 }, { transform: `translate(${-x * .16}px,${-y * .16}px) scale(1.01,.98)`, opacity: 1, offset: .34 }, { transform: `translate(${x}px,${y}px) scale(.96,.94)`, opacity: 0 }], { duration: 250, delay: i * 22, easing: CSS.heavy, fill: 'forwards' });
    [$('.sheet'), $('.lhd'), ...$$('.hc:not([hidden]),.none:not([hidden])')].forEach((e, i) => e && off(e, i, 0, 46));
    off($('.fcard'), 1, -56, 0); off($('.finder>.slim'), 0, 0, -60); off($('.bar'), 1, 0, -60); off($('.tools'), 2, 50, 0);
    play(root.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 240, easing: 'ease-in-out', fill: 'forwards' });
  }, [leaving]);

  /* ---- what people do ---- */
  const upd = p => setF(o => ({ ...o, ...p, am: { ...o.am, ...p.am } }));
  const write = v => {   // the front page's reading of plain words. Only what the words newly say changes a filter
    const n = parse(v), o = read.current, p = { am: {} };
    if (n.room !== o.room) p.room = n.room;
    if (f.type === 'house' && (n.lo !== o.lo || n.hi !== o.hi)) { p.lo = n.lo ?? DEFAULT_FILTERS.lo; p.hi = n.hi ?? DEFAULT_FILTERS.hi; }   // the words are read as house prices
    for (const k of KEYS) if (!!n.am[k] !== !!o.am[k]) p.am[k] = !!n.am[k];
    const understood = n.area || n.room || n.hi != null || Object.keys(n.am).length;
    p.q = n.area || (understood || v.trim().length < 2 ? '' : v.trim()); read.current = n; setText(v); upd(p);
  };
  const reset = useCallback(() => { read.current = parse(''); setText(''); setF(o => none(o.type)); }, []);
  const fold = useCallback(() => { setFolded(o => !o); list.current.scrollTo(0, 0); later(() => { const n = now.current; if (n.sel) map.current.center(n.sel); else map.current.fit(n.ids); }, 420); }, []);
  const open = useCallback(id => { now.current.sel = id; setSel(id); look(id); map.current.hop(id); }, []);
  const openPlace = useCallback(i => { stay(); setSpot(null); setWin(i); }, []);
  const toggle = useCallback(id => { if (now.current.sel === id) close(); else open(id); }, []);
  const close = useCallback(() => {
    const id = now.current.sel; if (!id) return; now.current.sel = null; setSel(null); rest(); map.current.fit(now.current.ids);
    root.current.querySelector(`.hc[data-id="${id}"] .hit`)?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => { if (sel) map.current.center(sel); }, [sel]);
  useLayoutEffect(() => { if (focus.photo && focus.id && !focus.back) { $(`.hc[data-id="${focus.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); } }, [focus]);
  const openPage = useCallback(id => { pushed.current = true; location.hash = '#/search/room/' + id; }, []);
  const closePage = useCallback(() => { if (pushed.current) { pushed.current = false; history.back(); } else location.hash = '#/search/room'; }, []);
  useEffect(() => {
    const on = () => { const id = roomRoute()?.id || null; if (!id) pushed.current = false; setPage(id); };
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { const k = e => { if (e.key === 'Escape' && now.current.win === null && !now.current.page) close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const save = useCallback(id => setSaved(s => ({ ...s, [id]: !s[id] })), []);
  const ask = id => {
    if (call.busy || call.sent[id]) return; setCall(c => ({ ...c, busy: id }));
    timers.current.push(setTimeout(() => setCall(c => ({ busy: null, sent: { ...c.sent, [id]: true } })), 1100));
  };
  const hover = useCallback(id => { if (!now.current.sel) { stay(); setSpot(null); look(id); } }, []);

  const seen = !waiting && !leaving && !sel && spot === null && focus.id && ids.includes(focus.id) ? host(focus.id) : null;
  const cls = ['page home finder', folded && 'nofilter', sel && 'open', waiting && 'waiting', (how === 'over' || leaving) && 'over'].filter(Boolean).join(' ');
  return (
    <div className={cls} ref={root} inert={waiting || leaving ? '' : undefined} aria-hidden={waiting || undefined}>
      <Sidebar page="map" savedCount={Object.values(saved).filter(Boolean).length} still={how !== 'fresh'} leaving={leaving} onHome={onHome} />
      <div className="mapbox"><div className="map" ref={mapEl} aria-label="Bản đồ" /></div>
      <i className="veil" />
      <SearchBox text={text} onText={write} onFind={() => { if (sel) close(); else if (ids.length) map.current.fit(ids); }} />
      <Menu onHome={onHome} />
      <Filters f={f} area={read.current.area} upd={upd} onReset={reset} onFold={fold} />
      <Results ids={ids} noun={f.type === 'room' ? 'phòng' : 'nhà'} onShow={open} focus={focus.id} saved={saved} area={read.current.area} onHover={hover} onLeave={leave} onOpen={toggle} onSave={save} onReset={reset} onFold={fold} list={list} />
      <Tools onAll={() => map.current.fit(ids)} onZoom={n => (n > 0 ? map.current.map.zoomIn() : map.current.map.zoomOut())} />
      <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>
      <Detail d={sel ? byId(sel) : null} many={ids.length > 1} call={call} onCall={ask} onClose={close} onPage={openPage} sheet={sheet}
        onStep={n => open(ids[(ids.indexOf(sel) + n + ids.length) % ids.length])} />
      {seen && <Tag key={focus.id + focus.photo} d={byId(focus.id)} host={seen} photo={focus.photo} onOpen={open}
        room={() => [phone() ? 10 : list.current.getBoundingClientRect().right + 10, innerWidth - 12]} />}
      {spot !== null && !waiting && !leaving && <PlaceCard key={'p' + spot} place={PLACES[spot]} host={map.current.spot(spot)} onOpen={() => openPlace(spot)}
        room={() => [(sel && sheet.current ? sheet.current : list.current).getBoundingClientRect().right + 10, innerWidth - 12]} />}
      {win !== null && !leaving && <PlaceWindow key={win} place={PLACES[win]} from={map.current.spot(win)} homes={ids.map(byId)} onHome={open} onClose={() => setWin(null)} />}
      <RoomPage room={page && !waiting && !leaving ? byId(page) : null} from={sheet} onBack={closePage} onHome={onHome} />
      <div role="status" className="sr">{waiting ? '' : call.sent[sel] ? 'Đã gửi yêu cầu liên hệ' : ids.length + ' kết quả'}</div>
    </div>
  );
}
