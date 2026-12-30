import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CSS, play, popIn, reduce, squish, ticks } from '../lib/motion.js';
import * as I from './icons.jsx';

const HINTS = ['Mô tả ngôi nhà bạn vẫn hằng mơ tới…', '3 phòng ngủ ở Long Biên, dưới 15 triệu, có sân vườn…', 'Nhà ở Tây Hồ cho nuôi mèo, tầm 17 triệu…'];
const AMS = [['pet', 'Thú cưng'], ['furn', 'Nội thất'], ['yard', 'Sân vườn']];
const tr = n => String(n).replace('.', ',');
// the usual price bands of each kind, in triệu
const QUICK = { house: [[10, 15], [15, 20], [20, 40]], room: [[1, 3], [3, 5], [5, 15]], both: [[1, 5], [5, 10], [10, 40]] };
export const priceLabel = (lo, hi, { min: MIN, max: MAX }) => lo <= MIN ? `dưới ${tr(hi)} triệu` : hi >= MAX ? `trên ${tr(lo)} triệu` : `${tr(lo)}–${tr(hi)} triệu`;

// A chip that reacts whenever it turns on or off, whether it was clicked or switched by the text.
function Chip({ on, className = '', children, ...p }) {
  const el = useRef(null), was = useRef(on);
  useLayoutEffect(() => { if (was.current !== on) { was.current = on; squish(el.current); } }, [on]);
  return <button type="button" ref={el} className={'chip ' + className + (on ? ' on' : '')} aria-pressed={on} {...p}>{children}</button>;
}

function Placeholder({ show }) {
  const [i, setI] = useState(0), el = useRef(null);
  useEffect(() => {
    if (!show || reduce) return;
    const t = setInterval(() => {
      const a = play(el.current, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(4px) scale(1.004,.94)', opacity: 1, offset: .3 }, { transform: 'translateY(-15px) scale(.998,1.1)', opacity: 0 }], { duration: 240, easing: CSS.heavy, fill: 'forwards' });
      if (a) a.onfinish = () => { a.cancel(); setI(n => (n + 1) % HINTS.length); };
    }, 4200);
    return () => clearInterval(t);
  }, [show]);
  useLayoutEffect(() => {
    if (!show) return;
    el.current.querySelectorAll('span').forEach((w, k) => w.animate(reduce ? [] : [{ transform: 'translateY(15px) scale(.94,1.14)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.03,.96)', opacity: 1, offset: .62 }, { transform: 'none' }], { duration: 340, delay: k * 20, easing: CSS.out, fill: 'backwards' }));
  }, [i, show]);
  return <div className="hint" ref={el} aria-hidden="true" hidden={!show}>{HINTS[i].split(' ').map((w, k) => <span key={i + '-' + k}>{w}</span>)}</div>;
}

// What the person typed, drawn by us so the newest letter can land with a bit of ink bounce.
function Ink({ text, fresh }) {
  let at = 0;
  return <div className="ink-layer" aria-hidden="true">{text.split(/(\s+)/).map((w, i) => {
    const start = at; at += w.length;
    if (/^\s*$/.test(w)) return w;
    if (w.length > 24 || fresh == null || fresh < start || fresh >= at) return w;
    const c = fresh - start;
    return <span className="w" key={i}>{w.slice(0, c)}<b key={text.length}>{w[c]}</b>{w.slice(c + 1)}</span>;
  })}{'\u200b'}</div>;
}

export default function Composer({ text, setText, f, upd, parsed, types, range, onSubmit, onFocusChange, busy, fx, refs }) {
  const { root, box, send, strip } = refs;
  const ta = useRef(null), ink = useRef(null), bar = useRef(null), inside = useRef(false), field = useRef(null), spark = useRef(null), seg = useRef(null), thumb = useRef(null), pop = useRef(null), popBtn = useRef(null);
  const [fresh, setFresh] = useState(null), [more, setMore] = useState(false), [open, setOpen] = useState(false), [stripOn, setStripOn] = useState(true);
  const lastH = useRef(0), prevRoom = useRef(null), hadText = useRef(false), closing = useRef(false);
  const { min: MIN, max: MAX, lo: LO, hi: HI } = range, quick = QUICK[types.length > 1 ? 'both' : types[0]];
  const priceOn = f.lo !== LO || f.hi !== HI;
  const at = (el, n = 5, spread = 150, dir = -90, color = '#FF4A0D') => { const r = el.getBoundingClientRect(), o = fx.current.getBoundingClientRect(); ticks(fx.current, r.left - o.left + r.width / 2, r.top - o.top + r.height / 2, color, n, spread, dir); };

  /* text: the box is as high as its text, up to 6 lines. After that the text scrolls inside it with our own thin scrollbar
     (a native one would take width and break the lines differently from our drawing of the text, which follows the real field). */
  const follow = () => { const t = ta.current, h = t.clientHeight, all = t.scrollHeight, b = bar.current, over = all > h + 1; ink.current.firstChild.style.transform = `translateY(${-t.scrollTop}px)`; b.hidden = !over; if (over) { b.firstChild.style.height = h / all * 100 + '%'; b.firstChild.style.top = t.scrollTop / all * 100 + '%'; } };
  const drag = e => {   // the thumb can be dragged, and a click on the bar jumps there
    e.preventDefault(); e.stopPropagation(); const b = bar.current, t = ta.current, r = b.getBoundingClientRect(), k = b.firstChild.getBoundingClientRect(), hold = e.clientY >= k.top && e.clientY <= k.bottom ? e.clientY - k.top : k.height / 2; b.setPointerCapture(e.pointerId);
    const to = v => { t.scrollTop = (v.clientY - hold - r.top) / r.height * t.scrollHeight; }, off = () => { b.onpointermove = b.onpointerup = b.onpointercancel = null; }; to(e); b.onpointermove = to; b.onpointerup = b.onpointercancel = off;
  };
  useLayoutEffect(() => {   // the page makes room downward, so the title and the top of the box stay where they are
    const mid = root.current.closest('.mid'), ro = new ResizeObserver(() => mid.style.setProperty('--grow', Math.max(0, field.current.offsetHeight - 24) + 'px')); ro.observe(field.current); return () => ro.disconnect();
  }, []);
  const change = e => {
    const v = e.target.value, pos = e.target.selectionStart;
    setFresh(v.length === text.length + 1 ? pos - 1 : null); setText(v);
  };
  useLayoutEffect(() => {   // the field grows with a small overshoot when the text wraps
    const h = field.current.offsetHeight, was = lastH.current; lastH.current = h;
    if (was && was !== h) play(field.current, [{ height: was + 'px' }, { height: h + Math.sign(h - was) * 4 + 'px', offset: .6 }, { height: h + 'px' }], { duration: 260, easing: CSS.out });
    if (text && !hadText.current) play(send.current, [{ transform: 'none' }, { transform: 'scale(1.12,.86)', offset: .3 }, { transform: 'translateY(-5px) scale(.94,1.1)', offset: .6 }, { transform: 'none' }], { duration: 360, easing: CSS.out });
    hadText.current = !!text; if (ta.current.selectionEnd === text.length) ta.current.scrollTop = ta.current.scrollHeight; follow();
  }, [text]);
  const focus = () => {
    if (inside.current) return; inside.current = true;   // coming back from a filter is not a new start
    onFocusChange(true);
    play(box.current, [{ transform: 'none' }, { transform: 'scale(1.012,.955)', offset: .3 }, { transform: 'scale(.997,1.02)', offset: .64 }, { transform: 'none' }], { duration: 340, easing: CSS.out });
    play(spark.current, [{ transform: 'none' }, { transform: 'rotate(-24deg) scale(1.2,.8)', offset: .28 }, { transform: 'rotate(200deg) scale(.92,1.14)', offset: .72 }, { transform: 'rotate(180deg)' }], { duration: 440, easing: CSS.out });
  };

  /* room thumb: kinetic slide and skid-stop */
  useEffect(() => { if (f.room === '1') setMore(true); }, [f.room]);
  useLayoutEffect(() => {
    const t = thumb.current, b = f.room && seg.current.querySelector(`[data-v="${f.room}"]`), was = prevRoom.current;
    if (!b) { if (was) play(t, [{ transform: `translateX(${was.x}px)`, opacity: 1 }, { transform: `translateX(${was.x}px) translateY(-3px) scale(.96,1.08)`, opacity: 1, offset: .35 }, { transform: `translateX(${was.x}px) scale(.3)`, opacity: 0 }], { duration: 220, easing: CSS.heavy }); t.style.opacity = 0; prevRoom.current = null; return; }
    const x = b.offsetLeft, to = `translateX(${x}px)`;
    t.style.width = (f.room === '1' ? 47 : b.offsetWidth) + 'px'; t.style.transform = to; t.style.opacity = 1; prevRoom.current = { x };
    if (!was) play(t, [{ transform: to + ' scale(0)' }, { transform: to + ' scale(1.18,.8)', offset: .45 }, { transform: to + ' scale(.94,1.1)', offset: .75 }, { transform: to }], { duration: 360, easing: CSS.out });
    else if (was.x !== x) { const d = Math.sign(x - was.x); play(t, [{ transform: `translateX(${was.x}px)` }, { transform: `translateX(${x + d * 6}px) skewX(${-d * 9}deg) scale(1.06,.94)`, offset: .6, easing: CSS.out }, { transform: `translateX(${x - d * 2}px) skewX(${d * 3}deg)`, offset: .84 }, { transform: to }], { duration: 340, easing: CSS.whip }); }
  }, [f.room]);

  /* price popover */
  const close = () => {
    if (!open || closing.current) return;
    const a = play(pop.current, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-5px) scale(.99,1.03)', opacity: 1, offset: .35 }, { transform: 'translateY(4px) scale(.5,.24)', opacity: 0 }], { duration: 200, easing: CSS.heavy, fill: 'forwards' });
    if (!a) return setOpen(false);
    closing.current = true; a.onfinish = () => { closing.current = false; setOpen(false); };
  };
  useLayoutEffect(() => {
    if (!open) return;
    play(pop.current, [{ transform: 'scale(.4,.16)' }, { transform: 'scale(1.03,1.05)', offset: .55 }, { transform: 'scale(.995,.985)', offset: .8 }, { transform: 'none' }], { duration: 360, easing: CSS.out });
    [...pop.current.children].forEach((c, i) => c.animate(reduce ? [] : [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'translateY(-2px)', opacity: 1, offset: .65 }, { transform: 'none' }], { duration: 300, delay: 70 + i * 40, easing: CSS.out, fill: 'backwards' }));
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const down = e => { if (!pop.current?.contains(e.target) && !popBtn.current.contains(e.target)) close(); };
    const key = e => { if (e.key === 'Escape') { close(); popBtn.current.querySelector('button').focus(); } };
    addEventListener('pointerdown', down); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', down); removeEventListener('keydown', key); };
  }, [open]);

  /* smart strip: reads back what it understood; tucks solidly behind the box when dismissed */
  const toks = [];
  if (parsed.types) toks.push(['type', parsed.types.map(t => (t === 'room' ? 'Phòng trọ' : 'Nhà riêng')).join(', ')]);
  if (parsed.room && f.room === parsed.room) toks.push(['room', parsed.room + ' phòng ngủ']);
  if (parsed.street) toks.push(['street', parsed.street]);
  if (parsed.area) toks.push(['area', parsed.area]);
  if (parsed.hi != null && f.lo === parsed.lo && f.hi === parsed.hi) toks.push(['price', priceLabel(parsed.lo, parsed.hi, range)]);
  AMS.concat([['park', 'Chỗ để xe']]).forEach(([k, l]) => parsed.am[k] && f.am[k] && toks.push([k, l]));
  const nTok = useRef(0);
  useEffect(() => { if (toks.length > nTok.current) { at(spark.current, 4, 200, -90); squish(spark.current); } nTok.current = toks.length; }, [toks.length]);
  const hideStrip = () => {
    const a = play(strip.current, [{ transform: 'none' }, { transform: 'translateY(7px) scale(.995,1.06)', offset: .34 }, { transform: 'translateY(-64px) scale(.97,.8)' }], { duration: 270, easing: CSS.whip, fill: 'forwards' });
    if (a) a.onfinish = () => { setStripOn(false); a.cancel(); }; else setStripOn(false);
  };
  const stripFirst = useRef(true);
  useLayoutEffect(() => {
    if (!stripOn) return;
    play(strip.current, [{ transform: 'translateY(-64px) scale(.97,.8)', opacity: 0 }, { opacity: 1, offset: .02 }, { transform: 'translateY(6px) scale(1.004,1.05)', offset: .6 }, { transform: 'translateY(-1px)', offset: .84 }, { transform: 'none' }], { duration: 400, delay: stripFirst.current ? 420 : 0, easing: CSS.out, fill: 'backwards' });
    stripFirst.current = false;
  }, [stripOn]);

  const toggleAm = k => upd({ am: { [k]: !f.am[k] } });

  return (
    <div className="composer" ref={root} onMouseDown={e => { if (inside.current && e.target.closest('button')) e.preventDefault(); }} onBlur={e => { if (inside.current && !root.current.contains(e.relatedTarget)) { inside.current = false; onFocusChange(false); } }}>
      <div className="cp-wrap">
      <form className="cp-box" ref={box} onSubmit={e => { e.preventDefault(); onSubmit(); }} onPointerDown={e => { if (!e.target.closest('button,textarea')) { e.preventDefault(); ta.current.focus(); } }}>
        <div className="cp-field" ref={field}>
          <button type="button" className="spark" data-piece ref={spark} aria-label={stripOn ? 'Tìm thông minh' : 'Mở gợi ý tìm thông minh'} onClick={() => { if (!stripOn) setStripOn(true); squish(spark.current); }}><I.Spark s={18} /></button>
          <div className="tx" data-piece>
            <Placeholder show={!text} />
            <div className="ink" ref={ink}><Ink text={text} fresh={fresh} /></div>
            <textarea ref={ta} rows={1} value={text} maxLength={2000} spellCheck={false} aria-label="Mô tả ngôi nhà bạn muốn tìm" onChange={change} onScroll={follow} onFocus={focus}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onSubmit(); } }} />
            <div className="tbar" ref={bar} hidden aria-hidden="true" onPointerDown={drag}><i /></div>
          </div>
        </div>
        <div className="cp-row">
          <span data-piece ref={popBtn}><Chip on={priceOn} className="solo" aria-pressed={undefined} aria-expanded={open} aria-label={'Khoảng giá: ' + priceLabel(f.lo, f.hi, range)} onClick={() => (open ? close() : setOpen(true))}><I.Sliders s={14} />{priceOn ? priceLabel(f.lo, f.hi, range) : 'Khoảng giá'}</Chip></span>
          <div className={'group beds' + (more ? ' wide' : '')} data-piece ref={seg} role="group" aria-label="Số phòng ngủ">
            <i className="bthumb" ref={thumb} aria-hidden="true" />
            {['4+', '3', '2', '1'].map(v => <button type="button" key={v} data-v={v} className={'chip' + (f.room === v ? ' lit' : '') + (v === '1' ? ' extra' : '')} tabIndex={v === '1' && !more ? -1 : 0} aria-pressed={f.room === v} aria-label={v + ' phòng ngủ'} onClick={e => { squish(e.currentTarget.firstChild); upd({ room: f.room === v ? null : v }); }}><span>{v}<I.Bed s={13} w={2} /></span></button>)}
            <button type="button" className="arrow" aria-expanded={more} aria-label={more ? 'Thu gọn' : 'Thêm lựa chọn'} onClick={e => { squish(e.currentTarget); setMore(!more); }}><I.Chev s={12} w={2.4} /></button>
          </div>
          <div className="group" data-piece role="group" aria-label="Tiện ích">
            {AMS.map(([k, l]) => <Chip key={k} on={!!f.am[k]} onClick={() => toggleAm(k)}>{l}</Chip>)}
          </div>
        </div>
      </form>
      <button type="button" className={'send' + (busy ? ' busy' : '')} ref={send} aria-label="Tìm nhà" onClick={onSubmit}><I.Search s={18} w={2.3} /></button>
      {open && <div className="pop" ref={pop} role="dialog" aria-label="Khoảng giá">
        <div className="pophd"><b>Khoảng giá</b><button type="button" className="link" disabled={!priceOn} onClick={() => upd({ lo: LO, hi: HI })}>Đặt lại</button></div>
        <div className="rng" style={{ '--a': (f.lo - MIN) / (MAX - MIN), '--b': (f.hi - MIN) / (MAX - MIN) }}>
          <i className="tr" /><i className="tr fill" />
          <input type="range" min={MIN} max={MAX} step=".5" value={f.lo} aria-label="Giá thấp nhất" onChange={e => upd({ lo: Math.min(+e.target.value, f.hi - 1), hi: f.hi })} />
          <input type="range" min={MIN} max={MAX} step=".5" value={f.hi} aria-label="Giá cao nhất" onChange={e => upd({ hi: Math.max(+e.target.value, f.lo + 1), lo: f.lo })} />
        </div>
        <div className="vals"><span>{tr(f.lo)} triệu</span><span>{tr(f.hi)} triệu</span></div>
        <div className="quick">{quick.map(([a, b]) => <Chip key={a} on={f.lo === a && f.hi === b} onClick={() => upd({ lo: a, hi: b })}>{priceLabel(a, b, range).replace(' triệu', ' tr')}</Chip>)}</div>
      </div>}
      </div>
      {stripOn && <div className="strip" ref={strip}>
        <I.Spark s={15} />
        {toks.length ? <div className="toks"><b>Đã hiểu</b>{toks.map(([k, l]) => <Tok key={k} l={l} />)}</div> : <p><b>Tìm thông minh.</b> Cứ viết như đang nói, bộ lọc sẽ tự bật theo.</p>}
        <button type="button" className="x" aria-label="Ẩn gợi ý" onClick={hideStrip}><I.X s={12} w={2.2} /></button>
      </div>}
    </div>
  );
}
function Tok({ l }) {
  const el = useRef(null), first = useRef(true);
  useLayoutEffect(() => { if (first.current) popIn(el.current); else squish(el.current); first.current = false; }, [l]);
  return <span className="tok" ref={el}>{l}</span>;
}
