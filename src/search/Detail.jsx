import { useLayoutEffect, useRef, useState } from 'react';
import { ACCENT, INK, CSS, play, squish } from '../lib/motion.js';
import { INSIDE, img } from './data.js';

const FACES = [
  <><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h4l1.5 5-2.5 1.5a12 12 0 0 0 5.5 5.5L16 12.5l5 1.5v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" /></svg>Liên hệ</>,
  <><svg aria-hidden="true" className="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><circle cx="12" cy="12" r="9" opacity=".3" /><path d="M21 12a9 9 0 0 0-9-9" /></svg>Đang gửi…</>,
  <><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4.5 4.5L19 7" /></svg>Đã gửi yêu cầu</>
];
const MINI_LABELS = ['Xem ảnh phòng ngủ', 'Xem ảnh phòng tắm', 'Xem ảnh bếp'];

// The house details. Sections stagger in whenever a new house is shown.
export default function Detail({ d, staggerDelay, call, onCall }) {
  const [shot, setShot] = useState(0);
  const root = useRef(null), callBtn = useRef(null), lastStep = useRef(null);
  useLayoutEffect(() => {
    setShot(0);
    if (staggerDelay == null || !root.current) return;
    root.current.querySelectorAll('[data-in]').forEach((n, i) => play(n, [{ transform: `translateY(${[18, 14, 10, 8, 6][i] || 6}px) scale(.99,1.02)`, opacity: 0 }, { transform: 'translateY(-2px)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 420, delay: staggerDelay + i * 50, easing: CSS.out, fill: 'backwards' }));
  }, [d?.id, staggerDelay]);
  const step = !d ? 0 : call.busy === d.id ? 1 : (call.sent[d.id] ? 2 : 0);
  useLayoutEffect(() => {   // the request lands: squash the button and spark green ticks
    if (lastStep.current === 1 && step === 2 && callBtn.current) { squish(callBtn.current); onCall.landed(callBtn.current); }
    lastStep.current = step;
  }, [step]);
  if (!d) return <div className="pin-in" />;
  return (
    <div className="pin-in" ref={root}>
      <div className="gal" data-in>
        <div className="big">
          <div className="ph" role="img" aria-label={d.alt} style={{ backgroundImage: img(d.img) }} />
          {INSIDE.map((h, i) => <div key={h} className="ph shot" aria-hidden="true" style={{ backgroundImage: img(h), opacity: shot === i + 1 ? 1 : 0, scale: shot === i + 1 ? '1' : '1.05' }} />)}
        </div>
        <div className="minis">
          {INSIDE.map((h, i) => (
            <button key={h} className="mini ph" aria-pressed={shot === i + 1} aria-label={MINI_LABELS[i]} style={{ backgroundImage: img(h) }}
              onClick={e => { squish(e.currentTarget); setShot(s => (s === i + 1 ? 0 : i + 1)); }}>
              {i === 2 && <span className="more">+6</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="dhead" data-in>
        <div><h2>{d.name}</h2><span className="ad"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12zm0-9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z" /></svg>{d.addr}</span></div>
        <div className="dprice"><b>{d.price}</b><small>/ tháng</small></div>
      </div>
      <div className="dchips" data-in><span>{d.m2} m²</span><span>{d.n} phòng ngủ</span><span>{d.wc} phòng tắm</span><span>{d.cars} chỗ để xe</span><span>{d.extra}</span></div>
      <div className="dinfo" data-in>
        <h3>Thông tin chi tiết</h3>
        <p>{d.desc} <a href="#/search" onClick={e => e.preventDefault()} style={{ color: ACCENT, fontWeight: 500, textDecoration: 'underline' }}>Xem thêm</a></p>
        <div className="tags"><span>Tin do Gada viết lại theo định dạng chuẩn</span><span>Đã gộp các bài đăng trùng</span></div>
      </div>
      <div className="dfoot" data-in>
        <div className="owner">
          <span className="ini" aria-hidden="true">{d.owner.split(' ').pop().charAt(0)}</span>
          <div><b>{d.owner}</b><small><svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="#B7791F" style={{ verticalAlign: -1 }}><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" /></svg> <b style={{ display: 'inline', color: INK }}>{d.rating}</b> ({d.reviews})</small></div>
        </div>
        <div className="acts">
          <button ref={callBtn} className={'call' + (step === 2 ? ' done' : '')} aria-busy={step === 1} onClick={() => onCall.start(d.id)}>
            {FACES.map((f, i) => (
              <span key={i} className="face" aria-hidden={step !== i} style={{ opacity: step === i ? 1 : 0, transform: step === i ? 'none' : step > i ? 'translateY(-14px) scale(1.1,.8)' : 'translateY(14px) scale(.9,1.1)' }}>{f}</span>
            ))}
          </button>
          <button className="msg" aria-label="Nhắn tin cho người đăng"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M5 5h14v11H10l-5 4zM9 9h6M9 12h4" /></svg></button>
        </div>
      </div>
    </div>
  );
}
