import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './base.css';
import App from './App.jsx';
import { REAL, loadCards, loadPlaceFile } from './search/api.js';
import { useReal } from './search/data.js';
import { usePlaces } from './search/places.js';
import { loadFiles, placeItems } from './search/feed.js';
import Posting from './posting/Posting.jsx';
import { LOCAL } from './posting/api.js';

const root = createRoot(document.getElementById('root'));
const say = (text, retry) => root.render(
  <div role="status" style={{ display: 'grid', placeContent: 'center', gap: 12, height: '100vh', textAlign: 'center' }}>
    <p>{text}</p>{retry && <button onClick={start}>Thử lại</button>}{retry && LOCAL && <a href="#/post">Đăng tin</a>}
  </div>);
// With a backend address the homes come from it. Without one, from the data files beside the site, else the samples.
async function load() {
  if (!REAL) return loadFiles();
  say('Đang tải tin…');
  // places are an extra: the homes show even when they cannot load
  const [homes, places] = await Promise.all([loadCards(), loadPlaceFile().then(placeItems).catch(() => [])]);
  return { homes, places };
}
async function start() {
  try {
    const { homes, places } = await load();
    if (homes && !homes.length) return say('Chưa có tin nào.', true);
    if (homes) useReal(homes);
    if (places) usePlaces(places);
  } catch { return say('Chưa tải được tin.', true); }
  root.render(<App />);
}
// The posting screen needs no listings, so it is its own page: going to or from it loads afresh.
const posting = () => LOCAL && location.hash.startsWith('#/post');
const here = posting();
addEventListener('hashchange', () => { if (posting() !== here) location.reload(); });
if (here) root.render(<Posting />);
else start();
