import { useEffect, useRef, useState } from 'react';
import { reduce } from './lib/motion.js';
import Search from './search/Search.jsx';
import { DEFAULT_FILTERS, ITEMS, matches } from './search/data.js';
import { useSaved } from './saved/index.js';
import { REAL } from './search/api.js';
import Home from './home/Home.jsx';

const routeOf = () => (location.hash.replace(/^#\/?/, '').startsWith('search') ? 'search' : 'home');
const COVER = reduce ? 0 : 320, CLEAR = reduce ? 0 : 200, FADE = reduce ? 0 : 560;   // ms: a page fading in over the other; the search page's cards going; all of it gone

// Two views:
//   #/        the front page
//   #/search  the search page, opened with what the front page collected
// `tune` passes design options to the front page (the lab does).
// Both are there for a moment whenever one makes way for the other:
//   a search            the search page starts underneath, the front page opens up from the marker, and the marker stays as the found home
//   sidebar, or a home  the search page fades in over the front page; the sidebar is in the same spot on both
//   back                its cards go first, then the map fades and the front page comes in underneath
export default function App({ tune }) {
  const [home, setHome] = useState(() => (routeOf() === 'home' ? { n: 0 } : null));      // { n, back }
  const [search, setSearch] = useState(() => (routeOf() === 'search' ? { n: 0, how: 'fresh' } : null));   // { n, how, start, handoff, leaving }
  const [mapReady, setMapReady] = useState(false);
  const [saved, setSaved] = useSaved(REAL ? 'gada.saved' : 'gada.saved.sample', REAL ? {} : { c: true });   // the samples start with one saved
  const n = useRef(1), timers = useRef([]), now = useRef({}); now.current = { home, search };
  const after = (fn, ms) => timers.current.push(setTimeout(fn, ms)), clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  // the search page comes in over the front page
  const cover = (start = {}) => { clear(); setSearch({ n: n.current++, how: 'over', start }); after(() => setHome(null), COVER); };
  // the front page comes back
  const uncover = () => {
    clear(); setMapReady(false); setSearch(s => ({ ...s, leaving: true }));
    after(() => setHome({ n: n.current++, back: true }), CLEAR); after(() => setSearch(null), FADE);
  };
  useEffect(() => {
    const on = () => {
      const { home: h, search: s } = now.current, up = s && !s.leaving;
      if (routeOf() === 'home') { if (up && !h) uncover(); else if (up && s.how === 'over') { clear(); setSearch(null); setHome({ n: n.current++, back: true }); } } else if (!up) cover();
    };
    window.addEventListener('hashchange', on);
    return () => { window.removeEventListener('hashchange', on); clear(); };
  }, []);

  const go = start => { cover(start); location.hash = '#/search'; };
  const find = (start, at) => {
    clear(); setSearch({ n: n.current++, how: 'marker', start, handoff: at && { ...at, phase: 'pending' } });
    return ITEMS.some(d => matches({ ...DEFAULT_FILTERS, ...start.filters, q: start.q || '' }, d));
  };
  const arrive = () => { setSearch(s => ({ ...s, handoff: s.handoff && { ...s.handoff, phase: 'done' } })); setHome(null); location.hash = '#/search'; };
  const savedCount = ITEMS.filter(d => saved[d.id]).length;   // one that is gone from the site is kept, not counted
  const onSaved = () => go({ onlySaved: true });

  return (
    <>
      {search && <Search key={'s' + search.n} {...search} saved={saved} setSaved={setSaved} onMapReady={() => setMapReady(true)} onHome={() => { location.hash = '#/'; }} />}
      {home && <Home key={'h' + home.n} savedCount={savedCount} onSaved={onSaved} {...tune} back={home.back} mapReady={mapReady} onSearch={find} onDone={arrive} onOpen={openId => go({ openId })} onMap={() => go()} />}
    </>
  );
}
