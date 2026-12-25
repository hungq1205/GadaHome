import { useLayoutEffect, useRef, useState } from 'react';
import { CSS, play, popIn } from '../lib/motion.js';
import { RoomSheet } from './Room.jsx';

/** A house's or a room's details, on a sheet next to the list. `d` is null when it is closed; the sheet keeps its last one until it has gone. */
export default function Detail({ d, onClose, onPage, sheet }) {
  const [kept, setKept] = useState(d), up = useRef(false);
  const h = d || kept; if (d && d !== kept) setKept(d);
  useLayoutEffect(() => {
    const el = sheet.current; if (!el) return;
    if (d) {
      const again = up.current; up.current = true; el.querySelector('.dt').scrollTop = 0;
      if (!again) play(el, [{ transform: 'translateX(-46px) scale(.97,1.01)', opacity: 0 }, { transform: 'translate(0,-4px) scale(1.004,.998)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 460, easing: CSS.out });
      el.querySelectorAll('.r-gal,.r-pad>*').forEach((e, i) => play(e, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'translateY(-2px)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 380, delay: (again ? 0 : 110) + i * 40, easing: CSS.out, fill: 'backwards' }));
      play(el.querySelector('.r-go svg'), [{ transform: 'none' }, { transform: 'translateX(-5px) scale(.82,1.16)', offset: .25 }, { transform: 'translateX(7px) scale(1.3,.78)', offset: .52 }, { transform: 'translateX(-1px) scale(.92,1.08)', offset: .76 }, { transform: 'none' }], { duration: 620, delay: again ? 500 : 900, easing: CSS.out });
      el.querySelectorAll('.r-neg>*').forEach((e, i) => popIn(e, (again ? 140 : 300) + i * 90));   // the handshake, then its word
      return;
    }
    if (!up.current) return; up.current = false;
    const a = play(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-6px) scale(1.004,.996)', opacity: 1, offset: .3 }, { transform: 'translateY(44px) scale(.96,.94)', opacity: 0 }], { duration: 240, easing: CSS.heavy, fill: 'forwards' });
    if (a) a.onfinish = () => { if (!up.current) setKept(null); }; else setKept(null);
  }, [d]);
  if (!h) return null;
  return <section className="sheet rs" aria-label={h.type === 'room' ? 'Chi tiết phòng' : 'Chi tiết nhà'} ref={sheet} inert={d ? undefined : ''}><RoomSheet r={h} onClose={onClose} onPage={onPage} /></section>;
}
