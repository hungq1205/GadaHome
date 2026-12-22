import { useEffect, useState } from 'react';
import Header from './shell/Header.jsx';
import Search from './search/Search.jsx';
import { DATA, DEFAULT_FILTERS, matches } from './search/data.js';
import Home from './home/Home.jsx';

const routeOf = () => (location.hash.replace(/^#\/?/, '').startsWith('search') ? 'search' : 'home');

// Two views:
//   #/        the front page
//   #/search  the map search page, opened with what the front page collected
// `tune` passes design options to the front page (the lab does).
// A search from the front page starts the search page underneath it, and the front page then breaks away around the marker.
export default function App({ tune }) {
  const [route, setRoute] = useState(routeOf);
  const [q, setQ] = useState('');
  const [start, setStart] = useState({});         // { filters, openId } handed over by the front page
  const [handoff, setHandoff] = useState(null);   // { x, y, phase: 'pending' | 'done' } while and after the marker takes over
  const [mapReady, setMapReady] = useState(false);
  const [saved, setSaved] = useState({ c: true });

  useEffect(() => {
    const on = () => { const r = routeOf(); setRoute(r); if (r === 'home') { setStart({}); setQ(''); setHandoff(null); setMapReady(false); } };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const go = (s = {}) => { setStart(s); setQ(s.q || ''); location.hash = '#/search'; };
  const search = (s, at) => {
    setStart(s); setQ(s.q || ''); if (at) setHandoff({ ...at, phase: 'pending' });
    return DATA.some(d => matches({ ...DEFAULT_FILTERS, ...s.filters, q: s.q || '' }, d));
  };
  const arrive = () => { setHandoff(h => h && { ...h, phase: 'done' }); setRoute('search'); location.hash = '#/search'; };
  const savedCount = Object.values(saved).filter(Boolean).length, waiting = route === 'home';

  return (
    <>
      {(!waiting || handoff) && (
        <div className="page" inert={waiting ? '' : undefined} aria-hidden={waiting || undefined}>
          <Header q={q} onQ={setQ} savedCount={savedCount} />
          <div className="stagewrap">
            <Search q={q} saved={saved} setSaved={setSaved} initial={start.filters} openId={start.openId} handoff={handoff} onMapReady={() => setMapReady(true)} />
          </div>
        </div>
      )}
      {waiting && <Home savedCount={savedCount} {...tune} mapReady={mapReady} onSearch={search} onDone={arrive} onOpen={openId => go({ openId })} onMap={() => go()} />}
    </>
  );
}
