import { useLayoutEffect, useRef } from 'react';
import { ACCENT, CSS, play, popIn, squish } from '../lib/motion.js';
import { DATA, cost, money } from './data.js';

const TYPES = [
  { v: 'house', label: 'Nhà riêng', icon: <path d="M3 11l9-7 9 7v9H3zM10 20v-6h4v6" /> },
  { v: 'apt', label: 'Căn hộ', icon: <path d="M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3" /> },
  { v: 'room', label: 'Phòng trọ', icon: <path d="M6 21V4h12v17M4 21h16M14.5 12v1.5" /> },
  { v: 'share', label: 'Ở ghép', icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></> }
];
const ROOMS = ['1', '2', '3', '4+'].map(v => ({ v, label: v }));
const AMS = [['park', 'Chỗ để xe'], ['pet', 'Cho nuôi thú cưng'], ['furn', 'Có nội thất'], ['yard', 'Có sân vườn']];
const pct = n => (n - 10) / 30 * 100;

// Segmented control whose thumb travels with a kinetic slide and skid-stop.
function Seg({ className, options, value, onChange, nullable, withIcons }) {
  const box = useRef(null), thumb = useRef(null), prev = useRef({ value, x: null });
  useLayoutEffect(() => {
    const b = box.current, t = thumb.current, btn = b.querySelector(`button[data-v="${CSS_ESC(value)}"]`);
    const was = prev.current; prev.current = { value, x: null };
    if (!btn) {   // turned off
      if (was.value != null && t.style.transform) play(t, [{ transform: t.style.transform, opacity: 1 }, { transform: t.style.transform + ' translateY(-4px) scale(.9,1.08)', opacity: 1, offset: .35 }, { transform: t.style.transform + ' scale(.3,.3)', opacity: 0 }], { duration: 260, easing: CSS.heavy, fill: 'forwards' });
      t.style.opacity = 0; return;
    }
    const sr = b.getBoundingClientRect(), br = btn.getBoundingClientRect(), x = br.left - sr.left, y = br.top - sr.top, to = `translate(${x}px,${y}px)`;
    prev.current.x = x;
    const from = t.style.transform; t.style.transform = to; t.style.opacity = 1;
    if (was.value === value && from) return;             // first paint or unrelated re-render
    if (!from || was.value == null) { if (from || nullable) popIn(t); return; }
    const dx = was.x == null ? 0 : x - was.x, dir = Math.sign(dx);
    if (!dx) { squish(t); return; }
    play(t, [{ transform: from + ' skewX(0deg)' },
      { transform: `translate(${x + dir * 7}px,${y}px) skewX(${-dir * 8}deg) scale(1.05,.95)`, offset: .62, easing: CSS.out },
      { transform: `translate(${x - dir * 2}px,${y}px) skewX(${dir * 3}deg)`, offset: .84 },
      { transform: to }], { duration: 380, easing: CSS.whip });
  }, [value, nullable]);
  return (
    <div className={'seg ' + className} ref={box}>
      <span className="thumb" ref={thumb} aria-hidden="true" style={{ opacity: 0 }} />
      {options.map(o => (
        <button key={o.v} data-v={o.v} aria-pressed={value === o.v}
          onClick={e => { squish(e.currentTarget.querySelector('span')); onChange(nullable && value === o.v ? null : o.v); }}>
          <span>{withIcons && <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">{o.icon}</svg>}{o.label}</span>
        </button>
      ))}
    </div>
  );
}
const CSS_ESC = v => String(v).replace(/"/g, '\\"');

export default function Filters({ f, set }) {
  const upd = patch => set(prev => ({ ...prev, ...patch }));
  return (
    <div className="pin-in">
      <h2>Bộ lọc</h2>
      <div className="grp">
        <div className="lbl">Loại nhà</div>
        <Seg className="tiles" options={TYPES} value={f.type} onChange={v => upd({ type: v })} withIcons />
      </div>
      <div className="grp">
        <div className="lbl">Khu vực</div>
        <button className="field press">
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
          <span>Hà Nội, Việt Nam</span>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <div className="grp">
        <div className="lbl">Khoảng giá</div>
        <div className="price">
          <div className="track" aria-hidden="true" />
          <div className="track on" aria-hidden="true" style={{ clipPath: `inset(0 ${(100 - pct(f.hi)).toFixed(2)}% 0 ${pct(f.lo).toFixed(2)}%)` }} />
          <div>{DATA.map(d => { const on = cost(d) >= f.lo && cost(d) <= f.hi; return <span key={d.id} className="mark" style={{ left: pct(cost(d)).toFixed(2) + '%', background: on ? ACCENT : '#B9B9C8', transform: `scale(${on ? 1 : .7})` }} />; })}</div>
          <input type="range" className="range" aria-label="Giá thấp nhất" min="10" max="40" step="0.5" value={f.lo} onChange={e => upd({ lo: Math.min(Number(e.target.value), f.hi - 1) })} />
          <input type="range" className="range" aria-label="Giá cao nhất" min="10" max="40" step="0.5" value={f.hi} onChange={e => upd({ hi: Math.max(Number(e.target.value), f.lo + 1) })} />
        </div>
        <div className="pv">
          <div><span className="box">{money(f.lo)}</span><small>thấp nhất</small></div>
          <span className="dash" aria-hidden="true">–</span>
          <div><span className="box">{money(f.hi)}</span><small>cao nhất</small></div>
        </div>
      </div>
      <div className="grp">
        <div className="lbl">Số phòng ngủ</div>
        <Seg className="rooms" options={ROOMS} value={f.room} onChange={v => upd({ room: v })} nullable />
      </div>
      <div className="grp">
        <div className="lbl">Tiện ích thêm</div>
        <div className="checks">
          {AMS.map(([k, label]) => (
            <label key={k}><input type="checkbox" className="cb" checked={!!f.am[k]} onChange={e => { squish(e.currentTarget); upd({ am: { ...f.am, [k]: e.target.checked } }); }} />{label}</label>
          ))}
        </div>
      </div>
    </div>
  );
}
