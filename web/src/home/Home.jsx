import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CSS, play, reduce, ticks } from '../lib/motion.js';
import { loop } from '../lib/loop.js';
import { jiggle } from '../lib/jiggle.js';
import Sidebar from './Sidebar.jsx';
import Composer from './Composer.jsx';
import Previews, { picks } from './Previews.jsx';
import Ambient from './Ambient.jsx';
import { createFinding } from './finding.js';
import { createTuck } from './tuck.js';
import { PICTURES } from './graphics.js';
import { parse } from '../sentence-search/index.js';
import { ITEMS, rangeOf } from '../search/data.js';
import './home.css';
import './finding.css';

const NONE = { am: {} }, LONG = 4;   // with this many lines or more the homes stay away, also when nobody is writing
let lastFirst = null;   // the picture the previous search began with, so two in a row never look the same

/**
 * The front page. A search turns the text box into a Finding picture and then into a marker on the map:
 *   onSearch({ q, text, filters }, { x, y })  the first picture is up: put the map underneath, the marker lands at (x, y).
 *                                       Returns false when nothing matches.
 *   mapReady                            the map has drawn; the pictures keep changing until then
 *   onDone()                            the page has opened up and only the marker is left
 * `back` is true when the search page has just made room for it, so the sidebar is already there.
 * `amount`, `reach`, `pull`, `corner`, `fill`, `leaves`, `strong` and `storm` tune the background (see Ambient.jsx) and `pace` how fast the map
 * is uncovered (1 is normal, see reveal.js). A new `tryout` number runs a short search with one picture, for looking at the end of it.
 * The wind plays along: it draws everything in `delay` ms after the text box starts to shrink, and blows the page empty when the marker lands.
 * While someone writes, everything behind the text box moves in slow motion and the homes wait behind it (tuck.js).
 */
export default function Home({ savedCount = 0, onSaved, onSearch, onDone, onOpen, onMap, mapReady, back = false, tryout = 0, pace = 1, delay = 300, amount, reach, pull, corner, fill, leaves, strong, storm, entrance = 2, replay }) {
  const el = useRef(null), head = useRef(null), fx = useRef(null), tm = useRef([]);
  const refs = { root: useRef(null), box: useRef(null), send: useRef(null), strip: useRef(null) };
  const [text, setTextRaw] = useState(''), [man, setMan] = useState(NONE), [focused, setFocused] = useState(false), [busy, setBusy] = useState(false);
  const bg = useRef(null), ready = useRef(false), run = useRef(null), homes = useRef(null), gone = useRef(false), calm = useRef(null);
  ready.current = !!mapReady;
  const names = useMemo(() => ITEMS.map(d => d.name + ' ' + d.addr), []);
  const parsed = useMemo(() => parse(text, { names }), [text]);
  const types = parsed.types ?? ['house'], range = rangeOf(types);

  // clicks win over the text until the text says something new about the same thing
  const f = {
    room: man.room !== undefined ? man.room : parsed.room,
    lo: man.lo ?? parsed.lo ?? range.lo, hi: man.hi ?? parsed.hi ?? range.hi,
    am: Object.fromEntries(['pet', 'furn', 'yard', 'park'].map(k => [k, man.am[k] ?? !!parsed.am[k]]))
  };
  const upd = p => setMan(m => ({ ...m, ...p, am: { ...m.am, ...p.am } }));
  const setText = v => {
    const n = parse(v, { names });
    setMan(m => {
      const o = { ...m, am: { ...m.am } };
      if (n.room !== parsed.room) delete o.room;
      if (n.lo !== parsed.lo || n.hi !== parsed.hi || String(n.types) !== String(parsed.types)) { delete o.lo; delete o.hi; }
      for (const k of ['pet', 'furn', 'yard', 'park']) if (!!n.am[k] !== !!parsed.am[k]) delete o.am[k];
      return o;
    });
    setTextRaw(v);
    const b = refs.box.current.getBoundingClientRect(), o = el.current.getBoundingClientRect();   // every keystroke sends a small ripple into the background
    bg.current.pulse(b.left - o.left + b.width / 2, b.top - o.top + b.height / 2, .45);
  };

  useLayoutEffect(() => {
    head.current.querySelectorAll('span').forEach((w, i) => play(w, [{ transform: 'translateY(34px) scale(.9,1.2)', opacity: 0 }, { transform: 'translateY(-5px) scale(1.04,.94)', opacity: 1, offset: .58 }, { transform: 'translateY(1px)', offset: .82 }, { transform: 'none' }], { duration: 460, delay: 90 + i * 34, easing: CSS.out, fill: 'backwards' }));
    // the box arrives narrow and tall, slams wide, settles
    play(refs.box.current, [{ transform: 'translateY(60px) scale(.8,.72)', opacity: 0 }, { transform: 'translateY(-8px) scale(.965,1.09)', opacity: 1, offset: .42 }, { transform: 'translateY(3px) scale(1.012,.955)', offset: .7 }, { transform: 'none' }], { duration: 560, delay: 130, easing: CSS.out, fill: 'backwards' });
    play(refs.send.current, [{ transform: 'scale(0) rotate(-90deg)' }, { transform: 'scale(1.26,.8) rotate(10deg)', offset: .5 }, { transform: 'scale(.92,1.1)', offset: .76 }, { transform: 'none' }], { duration: 440, delay: 430, easing: CSS.out, fill: 'backwards' });
    refs.box.current.querySelectorAll('.cp-row > *').forEach((c, i) => play(c, [{ transform: 'translateY(20px) scale(.9,1.14)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.03,.95)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 380, delay: 300 + i * 45, easing: CSS.out, fill: 'backwards' }));
    calm.current = jiggle(el.current);
    return () => { tm.current.forEach(clearTimeout); run.current?.(); calm.current(); };
  }, []);

  // set by hand: other code also puts classes here (leaving, opening, tucked), and React would wipe them
  useLayoutEffect(() => { el.current.classList.toggle('focused', focused); }, [focused]);

  // while someone writes, the homes wait behind the text box
  useEffect(() => {
    homes.current ??= createTuck(el.current);
    if (!focused) { if (!gone.current && refs.box.current.querySelector('.tx').offsetHeight < LONG * 24) homes.current.show(); return; }
    homes.current.hide();
    const b = refs.box.current.getBoundingClientRect(), o = el.current.getBoundingClientRect(); bg.current.push(b.left - o.left + b.width / 2, b.top - o.top + b.height / 2);
  }, [focused]);

  const leave = done => {   // plain, quick exit: opening a home or the map directly, or when motion is reduced
    el.current.classList.add('leaving'); calm.current();
    const H = [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(1.01,.98)', opacity: 1, offset: .34 }, { transform: 'translateY(46px) scale(.95,.9)', opacity: 0 }];
    const o = i => ({ duration: 230, delay: i * 24, easing: CSS.heavy, fill: 'forwards' });
    [...el.current.querySelectorAll('.pc')].forEach((c, i) => play(c, H, o(i)));
    [refs.root.current, head.current].forEach((c, i) => c && play(c, H, o(i + 2)));
    tm.current.push(setTimeout(done, reduce ? 0 : 330));
  };
  const submit = (short = false) => {
    if (busy) return;
    setBusy(true); gone.current = true; calm.current(); document.activeElement?.blur?.();
    const what = { q: [parsed.street, parsed.area].filter(Boolean).join(' '), text, filters: { types, room: f.room, am: f.am, lo: f.lo, hi: f.hi } };
    if (reduce) return leave(() => { onSearch(what); onDone(); });

    const home = el.current, r = home.getBoundingClientRect(), at = { x: r.width / 2, y: r.height / 2 + 20 };
    const left = PICTURES.filter(p => p !== lastFirst), first = lastFirst = left[Math.floor(Math.random() * left.length)], i0 = PICTURES.indexOf(first);
    const m = createFinding(home, { target: at, pictures: Array.from({ length: short ? 1 : 6 }, (_, i) => PICTURES[(i0 + i) % 3]) });
    let pulled = false, t = 0, last = performance.now(), asked = false, found = true, ended = false, landed = 0, opened = 0;
    const step = now => {
      t += Math.min(34, now - last); last = now; m.render(t);   // a slow frame (the map starting up) delays the motion instead of skipping it
      if (!pulled && t >= delay) { pulled = true; bg.current.gather(at.x, at.y); }
      if (!asked && m.settled()) { asked = true; found = onSearch(what, { x: r.left + at.x, y: r.top + at.y }) !== false; }
      if (!ended && asked && ready.current) { ended = true; m.finish(); }
      if (!landed && t >= m.lands) { landed = t; bg.current.burst(at.x, at.y); }
      // the map is uncovered only when the last leaf and plant are off the page
      if (landed && !opened && (bg.current.empty() || t > landed + 1500)) { opened = t + bg.current.open(at.x, at.y, pace); home.classList.add('opening'); }
      if (!opened || t < opened + 30) return;
      if (found) { onDone(); return false; }
      const pin = home.querySelector('.mx'); pin.style.transformOrigin = `${at.x}px ${at.y}px`;   // nothing to point at: the marker hops away
      pin.animate([{ transform: 'none' }, { transform: 'scale(1.1,.84)', offset: .3 }, { transform: 'scale(0)' }], { duration: 260, easing: CSS.heavy, fill: 'forwards' }).onfinish = onDone;
      return false;
    };
    m.render(0); run.current = loop(step);
  };

  const tried = useRef(tryout); useEffect(() => { if (tryout !== tried.current) { tried.current = tryout; submit(true); } }, [tryout]);

  return (
    <div className="home" ref={el}>
      <Ambient amount={amount} reach={reach} pull={pull} corner={corner} fill={fill} leaves={leaves} strong={strong} storm={storm} entrance={entrance} replay={replay} slow={focused} ref={bg} />
      <Sidebar savedCount={savedCount} onSaved={onSaved} onMap={onMap} still={back} />
      <main>
        <div className="mid">
          <h1 ref={head} aria-label="Xin chào! Sẵn sàng tìm nhà mới chưa?">{'Xin chào! Sẵn sàng tìm nhà mới chưa?'.split(' ').map((w, i) => <span key={i} aria-hidden="true" className={i < 2 ? 'dim' : ''}>{w}</span>)}</h1>
          <Composer text={text} setText={setText} f={f} upd={upd} parsed={parsed} types={types} range={range} onSubmit={() => submit()} onFocusChange={setFocused} busy={busy} fx={fx} refs={refs} />
          {picks().length > 0 && <Previews onOpen={id => { if (busy) return; setBusy(true); leave(() => onOpen?.(id)); }} />}
        </div>
      </main>
      <svg className="hfx" ref={fx} aria-hidden="true" fill="none" strokeLinecap="round" />
    </div>
  );
}
