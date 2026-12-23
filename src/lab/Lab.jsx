import { useEffect, useState } from 'react';
import App from '../App.jsx';
import './lab.css';

const START = { amount: 64, corner: 80, fill: 46, reach: 59, pull: 67, leaves: 22, strong: 24, delay: 300, pace: 100 }, KEY = 'gada-lab-25';
const saved = () => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY) || JSON.stringify({ ...JSON.parse(localStorage.getItem('gada-lab-23')), reach: START.reach })) }; } catch { return START; } };
const Slider = ({ label, value, onChange, min = 0, max = 100, step = 1, unit = '' }) => <label className="lab-slide"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} /></label>;

// The real app with a small bar on top of it. Corners: 50 is as full as the middle of the edges, lower is emptier, higher is fuller. The numbers are 0 to 100 and are remembered on this computer.
export default function Lab() {
  const [t, setT] = useState(saved), [storm, setStorm] = useState(0), [hidden, setHidden] = useState(false), [tryout, setTryout] = useState(0);
  // shows the end of a search right away, from the front page
  const show = () => { const away = !document.querySelector('.home:not(.finder)'); if (away) location.hash = '#/'; setTimeout(() => setTryout(n => n + 1), away ? 1700 : 60); };
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* private window */ } }, [t]);
  const set = k => v => setT(o => ({ ...o, [k]: v })), tune = { amount: t.amount / 100, corner: t.corner / 100, fill: t.fill / 100, leaves: t.leaves / 100, strong: t.strong / 100, reach: t.reach / 100, pull: t.pull / 100, delay: t.delay, pace: t.pace / 100, storm, tryout };
  return (
    <>
      <App tune={tune} />
      {hidden ? <button className="lab-show" onClick={() => setHidden(false)}>Show bar</button> : (
        <div className="lab-bar">
          <Slider label="Plants" value={t.amount} onChange={set('amount')} />
          <Slider label="Corners" value={t.corner} onChange={set('corner')} />
          <Slider label="Top left" value={t.fill} onChange={set('fill')} />
          <Slider label="Reach" value={t.reach} onChange={set('reach')} />
          <Slider label="Reach on Find" value={t.pull} onChange={set('pull')} />
          <Slider label="Leaves" value={t.leaves} onChange={set('leaves')} />
          <Slider label="Strong wind" value={t.strong} onChange={set('strong')} />
          <Slider label="Delay" value={t.delay} onChange={set('delay')} max={1500} step={50} unit="ms" />
          <Slider label="Tile speed" value={t.pace} onChange={set('pace')} min={30} max={250} step={5} unit="%" />
          <button onClick={show}>Play transition</button>
          <button onClick={() => setStorm(n => n + 1)}>Blow now</button>
          <button onClick={() => setT(START)}>Reset</button>
          <button onClick={() => setHidden(true)}>Hide</button>
        </div>)}
    </>
  );
}
