import { lazy, Suspense, useEffect, useState } from 'react';
import Header from './shell/Header.jsx';
import Search from './search/Search.jsx';

const Hero = lazy(() => import('./hero/Hero.jsx'));
const routeOf = () => (location.hash.replace(/^#\/?/, '').startsWith('search') ? 'search' : 'hero');

// One app, two views sharing the header and the area below it:
//   #/        the hero search
//   #/search  the map search page
// Searching on the hero mounts the search page underneath; the hero's pin lands on it and the
// hero's grid tiles uncover it, so the transition is a single continuous scene.
export default function App() {
  const [route, setRoute] = useState(routeOf);
  const [handoff, setHandoff] = useState(null);   // { x, y, phase: 'pending' | 'reveal' | 'done' }
  const [q, setQ] = useState('');
  const [saved, setSaved] = useState({ c: true });

  useEffect(() => {
    const on = () => { const r = routeOf(); setRoute(r); if (r === 'hero') setHandoff(null); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const searchOn = route === 'search' || !!handoff;
  const heroOn = route === 'hero' && handoff?.phase !== 'done';
  const savedCount = Object.values(saved).filter(Boolean).length;

  return (
    <div className="page">
      {searchOn && <Header q={q} onQ={setQ} savedCount={savedCount} />}
      <div className="stagewrap">
        {searchOn && <Search key="search" q={q} saved={saved} setSaved={setSaved} handoff={handoff} />}
        {heroOn && (
          <Suspense fallback={null}>
            <Hero
              onStart={p => setHandoff({ x: p.x, y: p.y, phase: 'pending' })}
              onCancel={() => setHandoff(null)}
              onReveal={p => setHandoff(h => h && { ...h, x: p.x, y: p.y, phase: 'reveal' })}
              onDone={() => { setHandoff(h => h && { ...h, phase: 'done' }); history.pushState(null, '', '#/search'); setRoute('search'); }}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
