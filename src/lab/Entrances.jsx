import { useEffect, useState } from 'react';
import App from '../App.jsx';
import { ENTRANCES } from '../home/entrance.js';
import './lab.css';

const KEY = 'gada-entrance';
// The real app, with a bar to choose how the plants come in. Every press plays it again and the choice is remembered on this computer.
export default function Entrances() {
  const [way, setWay] = useState(() => { const n = +(new URLSearchParams(location.search).get('way') ?? localStorage.getItem(KEY) ?? 1); return n in ENTRANCES ? n : 1; }), [replay, setReplay] = useState(0);
  useEffect(() => { try { localStorage.setItem(KEY, way); } catch { /* private window */ } }, [way]);
  const pick = i => { setWay(i); setReplay(n => n + 1); };
  useEffect(() => { const key = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key >= '0' && e.key <= '5') pick(+e.key); else if (e.key === 'r') setReplay(n => n + 1); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  return (
    <>
      <App tune={{ entrance: way, replay }} />
      <div className="lab-bar ways">
        {ENTRANCES.map((name, i) => <button key={name} aria-pressed={i === way} onClick={() => pick(i)}>{i ? `${i}. ` : ''}{name}</button>)}
        <button onClick={() => setReplay(n => n + 1)}>Replay</button>
      </div>
    </>
  );
}
