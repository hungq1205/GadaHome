import { useEffect, useState } from 'react';
import App from '../App.jsx';
import './lab.css';

const START = { amount: 64, corner: 80, fill: 46, reach: 53, leaves: 40, strong: 24 }, KEY = 'gada-lab-14';
const saved = () => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return START; } };
const Slider = ({ label, value, onChange }) => <label className="lab-slide"><span>{label}<b>{value}</b></span><input type="range" min="0" max="100" value={value} onChange={e => onChange(+e.target.value)} /></label>;

// The real app with a small bar on top of it. Corners: 50 is as full as the middle of the edges, lower is emptier, higher is fuller. The numbers are 0 to 100 and are remembered on this computer.
export default function Lab() {
  const [t, setT] = useState(saved), [storm, setStorm] = useState(0), [hidden, setHidden] = useState(false);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* private window */ } }, [t]);
  const set = k => v => setT(o => ({ ...o, [k]: v })), tune = { amount: t.amount / 100, corner: t.corner / 100, fill: t.fill / 100, leaves: t.leaves / 100, strong: t.strong / 100, reach: t.reach / 100, storm };
  return (
    <>
      <App tune={tune} />
      {hidden ? <button className="lab-show" onClick={() => setHidden(false)}>Show bar</button> : (
        <div className="lab-bar">
          <Slider label="Plants" value={t.amount} onChange={set('amount')} />
          <Slider label="Corners" value={t.corner} onChange={set('corner')} />
          <Slider label="Top left" value={t.fill} onChange={set('fill')} />
          <Slider label="Reach" value={t.reach} onChange={set('reach')} />
          <Slider label="Leaves" value={t.leaves} onChange={set('leaves')} />
          <Slider label="Strong wind" value={t.strong} onChange={set('strong')} />
          <button onClick={() => setStorm(n => n + 1)}>Blow now</button>
          <button onClick={() => setT(START)}>Reset</button>
          <button onClick={() => setHidden(true)}>Hide</button>
        </div>)}
    </>
  );
}
