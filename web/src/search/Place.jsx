// A place around the homes: the card on its marker, and its details in a window over the page.
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { CSS, play, reduce } from '../lib/motion.js';
import { img } from './data.js';
import { KINDS, nearest } from './places.js';
import * as I from './icons.jsx';

const Kind = ({ of }) => <span className="kind" aria-hidden="true" dangerouslySetInnerHTML={{ __html: KINDS[of].svg }} />;

/** `room` gives how far the card may reach to the left and the right. Near the top of the page it hangs under its marker. */
export function PlaceCard({ place, host, room, onOpen }) {
  const el = useRef(null), k = KINDS[place.kind], first = place.facts.findIndex(f => f != null);
  useLayoutEffect(() => {
    const t = el.current; L.DomEvent.disableClickPropagation(t);
    const r = t.getBoundingClientRect(), [lo, hi] = room(), under = r.top < 76, y = under ? -1 : 1;
    t.classList.toggle('below', under); t.style.left = Math.round(Math.max(lo - r.left, Math.min(0, hi - r.right))) + 'px';
    play(t, [{ transform: `translateX(-50%) translateY(${8 * y}px) scale(.6,.4)`, opacity: 0 }, { transform: `translateX(-50%) translateY(${-3 * y}px) scale(1.03,.97)`, opacity: 1, offset: .6 }, { transform: 'translateX(-50%)' }], { duration: 340, easing: CSS.out });
  }, []);
  return createPortal(
    <button className="tagp photo spot" ref={el} onClick={onOpen} aria-label={'Xem chi tiết ' + place.name}>
      <Kind of={place.kind} /><span><b>{place.name}</b><small>{[k.name, place.area].filter(Boolean).join(' · ')}</small>{first >= 0 && <small>{k.facts[first]}: <b>{place.facts[first]}</b></small>}</span><span className="go"><I.Chev s={12} w={2.4} /></span>
    </button>, host);
}

/** `from` is the marker the window grows out of; `homes` are the ones that can be opened from here. */
export function PlaceWindow({ place, from, homes, onHome, onClose }) {
  const box = useRef(null), win = useRef(null), going = useRef(false), k = KINDS[place.kind], near = nearest(place, homes);
  useLayoutEffect(() => {
    const d = box.current, w = win.current; d.showModal();
    const b = w.getBoundingClientRect(), a = from?.getBoundingClientRect() ?? b;   // its marker may have left the view w.style.transformOrigin = `${a.left - b.left}px ${a.top - 20 - b.top}px`;
    play(d.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    play(w, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.015)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 400, easing: CSS.out });
    return () => d.close();
  }, []);
  const shut = then => {
    if (going.current) return; going.current = true;
    const end = () => { onClose(); then?.(); };
    if (reduce) return end();
    play(box.current.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    play(win.current, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.5)', opacity: 0 }], { duration: 200, easing: CSS.heavy, fill: 'forwards' }).onfinish = end;
  };
  return (
    <dialog className="over-all" ref={box} aria-label={place.name} onCancel={e => { e.preventDefault(); shut(); }} onClose={onClose} onClick={e => { if (!win.current.contains(e.target)) shut(); }}>
      <div className="shade" />
      <div className="win" ref={win}>
        <div className="whd"><Kind of={place.kind} /><div><h2>{place.name}</h2><span className="ad">{[k.name, place.area].filter(Boolean).join(' · ')}</span></div></div>
        {place.facts.some(f => f != null) && <ul className="fx">{k.facts.map((f, i) => place.facts[i] != null && <li key={f}><b>{place.facts[i]}</b>{f}</li>)}</ul>}
        {/* the words about a kind are made up for the samples, so a real place does not claim them */}
        {place.sample && <><p>{k.about}</p><div className="tags">{k.tags.map(t => <span key={t}>{t}</span>)}</div></>}
        {near.length > 0 && <><h3>{near.every(n => n.home.type === 'room') ? 'Phòng' : near.every(n => n.home.type === 'house') ? 'Nhà' : 'Chỗ ở'} gần đây</h3>
          <div className="near">{near.map(({ home, far }) => <button key={home.id} onClick={() => shut(() => onHome(home.id))}><i style={{ backgroundImage: img(home.img) }} /><span>{home.name}<small>{home.price}{!home.ask && ' / tháng'}</small></span><em>{far}</em></button>)}</div></>}
        <button className="rnd shut" aria-label="Đóng" onClick={() => shut()}><I.X s={14} w={2.3} /></button>
      </div>
    </dialog>
  );
}
