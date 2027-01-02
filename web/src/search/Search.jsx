import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CSS, play, popIn, reduce } from '../lib/motion.js';
import { jiggle } from '../lib/jiggle.js';
import { parse } from '../sentence-search/index.js';
import Sidebar from '../home/Sidebar.jsx';
import { DEFAULT_FILTERS, ITEMS, matches, rangeOf, spread } from './data.js';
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

const none = (types = DEFAULT_FILTERS.types) => ({ ...DEFAULT_FILTERS, types, lo: rangeOf(types).lo, hi: rangeOf(types).hi, am: {} }), byId = id => ITEMS.find(d => d.id === id);
// #/search/room or /house opens on that kind, #/search/room/<id> on one listing's own page
const route = () => { const m = location.hash.match(/^#\/?search\/(room|house)(?:\/([\w-]+))?/); return m && { type: m[1], id: byId(m[2])?.type === m[1] ? m[2] : null }; };
const phone = () => innerWidth <= 760;
const KEYS = ['pet', 'furn', 'yard', 'park'];
const names = () => ITEMS.map(d => d.name + ' ' + d.addr);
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
  const [f, setF] = useState(() => ({ ...none(route() ? [route().type] : undefined), ...start.filters, am: spread(start.filters?.am || {}), q: start.q || '' })), [text, setText] = useState(start.text || start.q || '');
  const [focus, setFocus] = useState({ id: null, photo: false }), [sel, setSel] = useState(null);
  const [spot, setSpot] = useState(null), [win, setWin] = useState(null);   // the place with a card, and the place whose window is open
  const [peek, setPeek] = useState(null), [peekHost, setPeekHost] = useState(null);   // with a home open: { id, x, y } of the marker under the pointer. The open home stays the lit one
  const [folded, setFolded] = useState(innerWidth <= 1180);
  const [page, setPage] = useState(() => route()?.id || null), pushed = useRef(false);   // the listing whose own page is open
  const root = useRef(null), mapEl = useRef(null), list = useRef(null), sheet = useRef(null), map = useRef(null), timers = useRef([]);
  const [host, setHost] = useState(() => () => null);
  // the saved list: what was saved when it was opened, whatever the filters say. Un-saving keeps the card until the list is left, so a slip can be undone
  const savedNow = () => new Set(ITEMS.filter(d => saved[d.id]).map(d => d.id));
  const [onlySaved, setOnlySaved] = useState(() => (start.onlySaved ? savedNow() : null));
  const ids = useMemo(() => ITEMS.filter(d => (onlySaved ? onlySaved.has(d.id) : matches(f, d))).map(d => d.id), [f, onlySaved]), key = ids.join();
  const waiting = handoff?.phase === 'pending', read = useRef(null); read.current ??= parse(text, { names: names() });
  const now = useRef({}); Object.assign(now.current, { ids, sel, focus, waiting, win, spot, peek, page });
  const later = (fn, ms) => timers.current.push(setTimeout(fn, reduce ? 0 : ms));

  /* ---- the card on a marker ---- */
  // It is there while the pointer is on its marker, on the card, or on its home in the list. A clicked marker keeps its card.
  const kept = useRef(null), going = useRef(0);
  const stay = useCallback(() => clearTimeout(going.current), []);
  const rest = () => setFocus({ id: kept.current, photo: !!kept.current, back: true });
  const leave = useCallback(() => { stay(); going.current = setTimeout(() => { setSpot(null); if (now.current.sel) setPeek(null); else rest(); }, 180); }, []);   // time to cross from the marker to its card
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
  // the card for it stands over the whole page, not in the map, so the open sheet cannot hide it
  const peekAt = id => { const p = map.current.pin(id).getBoundingClientRect(), o = root.current.getBoundingClientRect(); setPeek({ id, x: p.left - o.left, y: p.top - o.top }); };
  useLayoutEffect(() => {
    const m = map.current = createMap(mapEl.current, {
      ids, room, at: handoff, onReady: () => onMapReady?.(), onEmpty: bare => { if (now.current.sel) { if (bare) { kept.current = null; close('map'); } return; } stay(); kept.current = null; look(null); },
      onHover: id => { const n = now.current; turn(n.spot !== null || (!!n.sel && !!n.peek && n.peek.id !== id), () => { setSpot(null); if (now.current.sel) peekAt(id); else look(id, true); }); }, onStay: stay, onLeave: leave, onMove: () => setPeek(null),
      onSpot: i => { const n = now.current; turn(n.spot !== null || (n.sel ? n.peek !== null : n.focus.photo), () => { setSpot(i); setPeek(null); if (!n.sel) rest(); }); }, onSpotOpen: openPlace,
      onPin: id => { if (now.current.sel || phone()) { open(id); return; } stay(); kept.current = id; look(id, true); m.hop(id); },
      onChoose: open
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
    if (sel && !ids.includes(sel)) { setSel(null); setPeek(null); }
    map.current.show(ids); if (ids.length && !(sel && ids.includes(sel))) map.current.fit(ids);
  }, [key]);
  useLayoutEffect(() => { if (!waiting) map.current.look(focus.id); }, [focus.id, waiting]);
  useLayoutEffect(() => map.current.raise(spot), [spot]);
  useLayoutEffect(() => map.current.over(peek?.id), [peek]);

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
    else ids.forEach((id, i) => m.drop(id, 350 + Math.min(i, 12) * 80));
    play($('.veil'), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: t, easing: 'ease-out', fill: 'backwards' });
    drop('.finder>.slim', t + 120); drop('.bar', t + 90);
    play($('.fcard'), [{ transform: from ? 'translateX(-60px) scale(.98,1.01)' : 'translateY(30px) scale(.97,1.02)', opacity: 0 }, { transform: from ? 'translateX(4px)' : 'translateY(-3px)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 480, delay: t + 140, easing: CSS.out, fill: 'backwards' });
    [$('.lhd'), ...$$('.hc:not([hidden]),.none:not([hidden])')].forEach((c, i) => play(c, [{ transform: 'translateY(34px) scale(.95,1.05)', opacity: 0 }, { transform: 'translateY(-4px) scale(1.01,.99)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 520, delay: t + 110 + Math.min(i, 8) * 55, easing: CSS.out, fill: 'backwards' }));
    $$('.tools>*').forEach((b, i) => popIn(b, t + 420 + i * 70));
    if (how === 'over') play(root.current, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    const first = start.openId || now.current.page; if (first) later(() => open(first), 480);
  }, [waiting]);

  useLayoutEffect(() => {
    if (!leaving || reduce) return;
    timers.current.forEach(clearTimeout); map.current.leave();
    const off = (e, i, x, y) => play(e, [{ transform: 'none', opacity: 1 }, { transform: `translate(${-x * .16}px,${-y * .16}px) scale(1.01,.98)`, opacity: 1, offset: .34 }, { transform: `translate(${x}px,${y}px) scale(.96,.94)`, opacity: 0 }], { duration: 250, delay: Math.min(i, 8) * 22, easing: CSS.heavy, fill: 'forwards' });
    [$('.sheet'), $('.lhd'), ...$$('.hc:not([hidden]),.none:not([hidden])')].forEach((e, i) => e && off(e, i, 0, 46));
    off($('.fcard'), 1, -56, 0); off($('.finder>.slim'), 0, 0, -60); off($('.bar'), 1, 0, -60); off($('.tools'), 2, 50, 0);
    play(root.current, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 240, easing: 'ease-in-out', fill: 'forwards' });
  }, [leaving]);

  /* ---- what people do ---- */
  const upd = p => { setOnlySaved(null); setF(o => ({ ...o, ...p, am: { ...o.am, ...p.am } })); };
  const write = v => {   // the front page's reading of plain words. Only what the words newly say changes a filter
    const n = parse(v, { names: names(), kinds: f.types }), o = read.current, p = { am: {} };
    if (n.room !== o.room) p.room = n.room;
    const types = n.types ?? (o.types ? DEFAULT_FILTERS.types : null), changed = types && types.join() !== f.types.join();
    if (changed) p.types = types;
    if (changed || n.lo !== o.lo || n.hi !== o.hi) { const r = rangeOf(types || f.types); p.lo = n.lo ?? r.lo; p.hi = n.hi ?? r.hi; }
    for (const k of KEYS) if (!!n.am[k] !== !!o.am[k]) Object.assign(p.am, spread({ [k]: !!n.am[k] }));
    const understood = n.types || n.area || n.street || n.room || n.hi != null || Object.keys(n.am).length;
    p.places = [n.street, n.area].filter(Boolean); p.q = understood || v.trim().length < 2 ? '' : v.trim(); read.current = n; setText(v); upd(p);
  };
  const reset = useCallback(() => { read.current = parse(''); setText(''); setOnlySaved(null); setF(o => none(o.types)); }, []);
  const fold = useCallback(() => { setFolded(o => !o); list.current.scrollTo(0, 0); later(() => { const n = now.current; if (n.sel) map.current.center(n.sel); else map.current.fit(n.ids); }, 420); }, []);
  const open = useCallback(id => { stay(); setPeek(null); now.current.sel = id; setSel(id); look(id); map.current.hop(id); }, []);
  const openPlace = useCallback(i => { stay(); setSpot(null); setWin(i); }, []);
  const toggle = useCallback(id => { if (now.current.sel === id) close(); else open(id); }, []);
  // a click on the bare map closes the sheet and leaves the map where it is; every other way shows all the homes again
  const close = useCallback(from => {
    const id = now.current.sel; if (!id) return; now.current.sel = null; setSel(null); setPeek(null); rest(); if (from === 'map') return;
    map.current.fit(now.current.ids); root.current.querySelector(`.hc[data-id="${id}"] .hit`)?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => { if (sel) map.current.center(sel); }, [sel]);
  useLayoutEffect(() => { if (focus.photo && focus.id && !focus.back) { $(`.hc[data-id="${focus.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); } }, [focus]);
  const openPage = useCallback(id => { pushed.current = true; location.hash = `#/search/${byId(id).type}/${id}`; }, []);
  const closePage = useCallback(() => { if (pushed.current) { pushed.current = false; history.back(); } else location.hash = '#/search/' + (byId(now.current.page)?.type || 'house'); }, []);
  useEffect(() => {
    const on = () => { const id = route()?.id || null; if (!id) pushed.current = false; setPage(id); };
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { const k = e => { if (e.key === 'Escape' && now.current.win === null && !now.current.page) close(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useEffect(() => {   // with a home open, the arrow keys walk the list: down or right for the next one, up or left for the one before
    const STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    const k = e => {
      const by = STEP[e.key], n = now.current;
      if (!by || !n.sel || n.page || n.win !== null || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;   // the search box and the price sliders keep their arrows
      e.preventDefault(); e.stopPropagation();   // neither the page nor the map moves by itself
      const next = n.ids[n.ids.indexOf(n.sel) + by]; if (!next) return;   // the list stops at its ends
      open(next);
      const card = root.current.querySelector(`.hc[data-id="${next}"]`);
      if (list.current.contains(document.activeElement)) card.querySelector('.hit').focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, []);
  const save = useCallback(id => setSaved(s => ({ ...s, [id]: !s[id] })), []);
  const hover = useCallback(id => { if (!now.current.sel) { stay(); setSpot(null); look(id); } }, []);

  const seen = !waiting && !leaving && !sel && spot === null && focus.id && ids.includes(focus.id) ? host(focus.id) : null;
  const peeked = !waiting && !leaving && sel && spot === null && peek && ids.includes(peek.id) ? peek : null;
  const cls = ['page home finder', folded && 'nofilter', sel && 'open', waiting && 'waiting', (how === 'over' || leaving) && 'over'].filter(Boolean).join(' ');
  return (
    <div className={cls} ref={root} inert={waiting || leaving ? '' : undefined} aria-hidden={waiting || undefined}>
      <Sidebar page="map" savedCount={ITEMS.filter(d => saved[d.id]).length} savedOn={!!onlySaved} onSaved={() => { close(); setOnlySaved(onlySaved ? null : savedNow()); }} still={how !== 'fresh'} leaving={leaving} onHome={onHome} />
      <div className="mapbox"><div className="map" ref={mapEl} aria-label="Bản đồ" /></div>
      <i className="veil" />
      <SearchBox text={text} onText={write} onFind={() => { if (sel) close(); else if (ids.length) map.current.fit(ids); }} />
      <Menu onHome={onHome} />
      <Filters f={f} area={read.current.area} upd={upd} onReset={reset} onFold={fold} />
      <Results onlySaved={!!onlySaved} onAll={() => setOnlySaved(null)} ids={ids} noun={!f.types.length || (f.types.includes('room') && f.types.length > 1) ? 'kết quả' : f.types[0] === 'room' ? 'phòng' : 'nhà'} onShow={open} focus={focus.id} saved={saved} area={read.current.area} onHover={hover} onLeave={leave} onOpen={toggle} onSave={save} onReset={reset} onFold={fold} list={list} />
      <Tools onAll={() => map.current.fit(ids)} onZoom={n => (n > 0 ? map.current.map.zoomIn() : map.current.map.zoomOut())} />
      <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>
      <Detail d={sel ? byId(sel) : null} onClose={close} onPage={openPage} sheet={sheet} />
      {seen && <Tag key={focus.id + focus.photo} d={byId(focus.id)} host={seen} photo={focus.photo} onOpen={open}
        room={() => [phone() ? 10 : list.current.getBoundingClientRect().right + 10, innerWidth - 12]} />}
      {peeked && <div className="peek" key={peeked.id} ref={setPeekHost} style={{ left: peeked.x, top: peeked.y }} onPointerEnter={stay} onPointerLeave={leave} />}
      {peeked && peekHost?.isConnected && <Tag key={'peek' + peeked.id} d={byId(peeked.id)} host={peekHost} photo onOpen={open}
        room={() => [Math.min(sheet.current.getBoundingClientRect().right + 10, innerWidth - 12 - peekHost.firstElementChild.offsetWidth), innerWidth - 12]} />}
      {spot !== null && !waiting && !leaving && map.current.spot(spot) && <PlaceCard key={'p' + spot} place={PLACES[spot]} host={map.current.spot(spot)} onOpen={() => openPlace(spot)}
        room={() => [(sel && sheet.current ? sheet.current : list.current).getBoundingClientRect().right + 10, innerWidth - 12]} />}
      {win !== null && !leaving && <PlaceWindow key={win} place={PLACES[win]} from={map.current.spot(win)} homes={ids.map(byId)} onHome={open} onClose={() => setWin(null)} />}
      <RoomPage room={page && !waiting && !leaving ? byId(page) : null} from={sheet} onBack={closePage} onHome={onHome} />
      <div role="status" className="sr">{waiting ? '' : ids.length + ' kết quả'}</div>
    </div>
  );
}
