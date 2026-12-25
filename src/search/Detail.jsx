import { useLayoutEffect, useRef, useState } from 'react';
import { CSS, play, popIn, squish } from '../lib/motion.js';
import { INSIDE, img } from './data.js';
import * as I from './icons.jsx';
import { RoomSheet } from './Room.jsx';

const LABEL = ['Phòng ngủ', 'Phòng tắm', 'Bếp'];

/** A home's or a room's details, on a sheet next to the list. `d` is null when it is closed; the sheet keeps its last home until it has gone. */
export default function Detail({ d, many, call, onCall, onStep, onClose, onPage, sheet }) {
  const [kept, setKept] = useState(d), [shot, setShot] = useState(null), up = useRef(false);
  const h = d || kept; if (d && d !== kept) setKept(d);
  useLayoutEffect(() => {
    const el = sheet.current; if (!el) return; setShot(null);
    if (d) {
      const again = up.current; up.current = true; el.querySelector('.dt').scrollTop = 0;
      if (!again) play(el, [{ transform: 'translateX(-46px) scale(.97,1.01)', opacity: 0 }, { transform: 'translate(0,-4px) scale(1.004,.998)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 460, easing: CSS.out });
      el.querySelectorAll('.gal,.r-gal,.dt>:not(.r-gal,.r-pad),.r-pad>*').forEach((e, i) => play(e, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'translateY(-2px)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 380, delay: (again ? 0 : 110) + i * 40, easing: CSS.out, fill: 'backwards' }));
      el.querySelectorAll('.r-flags>*,.r-price .r-hand').forEach((e, i) => popIn(e, (again ? 140 : 300) + i * 45));   // a room's icons pop in one by one
      return;
    }
    if (!up.current) return; up.current = false;
    const a = play(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-6px) scale(1.004,.996)', opacity: 1, offset: .3 }, { transform: 'translateY(44px) scale(.96,.94)', opacity: 0 }], { duration: 240, easing: CSS.heavy, fill: 'forwards' });
    if (a) a.onfinish = () => { if (!up.current) setKept(null); }; else setKept(null);
  }, [d]);
  const state = h && (call.busy === h.id ? 1 : call.sent[h.id] ? 2 : 0), btn = useRef(null), was = useRef(state);
  useLayoutEffect(() => { if (state === 2 && was.current === 1) squish(btn.current); was.current = state; }, [state]);
  if (!h) return null;
  if (h.type === 'room') return <section className="sheet rs" aria-label="Chi tiết phòng" ref={sheet} inert={d ? undefined : ''}><RoomSheet r={h} onClose={onClose} onPage={onPage} /></section>;
  return (
    <section className="sheet" aria-label="Chi tiết nhà" ref={sheet} inert={d ? undefined : ''}>
      <div className="gal">
        <div className="big"><i style={{ backgroundImage: img(h.img) }} role="img" aria-label={h.alt} />{INSIDE.map((p, k) => <i key={k} className={'shot' + (shot === k ? ' on' : '')} style={{ backgroundImage: img(p) }} />)}</div>
        <div className="minis">{INSIDE.map((p, k) => <button key={k} className={shot === k ? 'on' : ''} aria-label={'Xem ảnh ' + LABEL[k].toLowerCase()} aria-pressed={shot === k} style={{ backgroundImage: img(p) }} onClick={e => { squish(e.currentTarget); setShot(shot === k ? null : k); }}><span>{LABEL[k]}</span></button>)}</div>
      </div>
      <div className="dt">
        <div className="dhd"><div><h2>{h.name}</h2><span className="ad"><I.Pin s={14} w={2} />{h.addr}</span></div><div className="pr"><b>{h.price}</b><small>/ tháng</small></div></div>
        <ul className="fx"><li><b>{h.m2} m²</b>Diện tích</li><li><b>{h.n}</b>Phòng ngủ</li><li><b>{h.wc}</b>Phòng tắm</li><li><b>{h.cars}</b>Chỗ để xe</li></ul>
        <p>{h.desc}</p>
        <div className="tags"><span>{h.extra}</span><span>Tin do Gada viết lại theo định dạng chuẩn</span><span>Đã gộp các bài đăng trùng</span></div>
        <div className="own"><span className="ini">{h.owner.split(' ').pop()[0]}</span><div><b>{h.owner}</b><small><I.Star s={12} />{h.rating} · {h.reviews}</small></div>
          <button className="rnd" aria-label="Nhắn tin" onClick={e => squish(e.currentTarget)}><I.Msg s={17} w={1.9} /></button>
          <button className={'call' + (state === 2 ? ' done' : '')} ref={btn} onClick={() => onCall(h.id)}><span>{[<><I.Phone s={15} />Liên hệ</>, <><I.Spin s={15} w={3} />Đang gửi…</>, <><I.Check s={16} w={2.8} />Đã gửi yêu cầu</>][state]}</span></button></div>
      </div>
      <div className="dnav">
        {many && <button className="rnd" aria-label="Nhà trước" onClick={() => onStep(-1)}><I.Chev s={14} w={2.3} style={{ transform: 'rotate(180deg)' }} /></button>}
        {many && <button className="rnd" aria-label="Nhà sau" onClick={() => onStep(1)}><I.Chev s={14} w={2.3} /></button>}
        <button className="rnd dark" aria-label="Đóng" onClick={onClose}><I.X s={14} w={2.3} /></button>
      </div>
    </section>
  );
}
