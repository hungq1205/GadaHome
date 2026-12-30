import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './base.css';
import App from './App.jsx';
import { REAL, loadCards } from './search/api.js';
import { useReal } from './search/data.js';

const root = createRoot(document.getElementById('root'));
const say = (text, retry) => root.render(
  <div role="status" style={{ display: 'grid', placeContent: 'center', gap: 12, height: '100vh', textAlign: 'center' }}>
    <p>{text}</p>{retry && <button onClick={start}>Thử lại</button>}
  </div>);
async function start() {
  if (REAL) {
    say('Đang tải tin…');
    try {
      const items = await loadCards();
      if (!items.length) return say('Chưa có tin nào.', true);
      useReal(items);
    } catch { return say('Chưa tải được tin.', true); }
  }
  root.render(<App />);
}
start();
