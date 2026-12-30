// A listing for rent, a room or a whole house: its card in the list, its details on the side sheet, and its own page.
// Numbers and text are written out. Yes/no facts are icons, always all of them: dark for yes, greyed under a dark line for no, faint with a "?" when the post did not say.
// The card shows the bare icons; the details put the words under each one.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CSS, play, popIn, rollNumber, squish } from '../lib/motion.js';
import { S } from '../home/icons.jsx';
import { img } from './data.js';
import { REAL, report, useListing } from './api.js';
import { MATCH, bedsOf, cardFlags, feeRows, flags, infoRows, num } from './rooms.js';
import { areaLabel, houseCardFlags, houseFlags, houseRows } from './houses.js';
import * as I from './icons.jsx';

const PATHS = {
  bath: <path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2" />,
  loft: <path d="M7 3v18M17 3v18M7 7.5h10M7 12h10M7 16.5h10" />,
  washer: <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l8-8M16 7l3 3" /></>,
  paw: <><circle cx="6" cy="11" r="1.8" /><circle cx="10" cy="6.500" r="1.8" /><circle cx="14" cy="6.500" r="1.8" /><circle cx="18" cy="11" r="1.8" /><path d="M8 17.500c0-2.500 2-4.500 4-4.500s4 2 4 4.500c0 3-2.500 1.500-4 1.500s-4 1.500-4-1.500z" /></>,
  sofa: <path d="M5 12V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 12a2 2 0 0 1 2 2v1h14v-1a2 2 0 1 1 2 2v2H3v-4M6 18v2M18 18v2" />,
  area: <path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6" />,
  expand: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />,
  // car, moto, lift and floors are from Tabler Icons (MIT)
  car: <path d="M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M5 17h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5" />,
  moto: <path d="M2 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M16 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M7.5 14h5l4 -4h-10.5m1.5 4l4 -4M13 6h2l1.5 3l2 4" />,
  // under a roof: the car goes into the house. A "P": it parks nearby
  garage: <path d="M5 20a2 2 0 1 0 4 0a2 2 0 0 0 -4 0M15 20a2 2 0 1 0 4 0a2 2 0 0 0 -4 0M5 20h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5M3 6l9 -4l9 4" />,
  parking: <path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14M10 16v-8h2.667c.736 0 1.333 .895 1.333 2s-.597 2 -1.333 2h-2.667" />,
  yard: <path d="M12 3a5 5 0 0 1 4 8a4 4 0 0 1 -3 6.5h-2a4 4 0 0 1 -3 -6.5a5 5 0 0 1 4 -8M12 10v11" />,
  lift: <path d="M5 5a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1l0 -14M10 10l2 -2l2 2M10 14l2 2l2 -2" />,
  floors: <path d="M12 4l-8 4l8 4l8 -4l-8 -4M4 12l8 4l8 -4M4 16l8 4l8 -4" />
};
// all that differs between the two kinds
const KIND = {
  room: { noun: 'phòng', Noun: 'Phòng', rows: infoRows, flags, card: cardFlags },
  house: { noun: 'nhà', Noun: 'Nhà', rows: houseRows, flags: houseFlags, card: houseCardFlags }
};
export const Ic = ({ of, ...p }) => <S {...p}>{PATHS[of]}</S>;
// filled handshake from Phosphor Icons (MIT)
const Shake = ({ s = 18 }) => <svg aria-hidden="true" width={s} height={s} viewBox="0 0 256 256" fill="currentColor"><path d="M254.3,107.91,228.78,56.85a16,16,0,0,0-21.47-7.15L182.44,62.13,130.05,48.27a8.14,8.14,0,0,0-4.1,0L73.56,62.13,48.69,49.7a16,16,0,0,0-21.47,7.15L1.7,107.9a16,16,0,0,0,7.15,21.47l27,13.51,55.49,39.63a8.06,8.06,0,0,0,2.71,1.25l64,16a8,8,0,0,0,7.6-2.1l40-40,15.08-15.08,26.42-13.21a16,16,0,0,0,7.15-21.46Zm-54.89,33.37L165,113.72a8,8,0,0,0-10.68.61C136.51,132.27,116.66,130,104,122L147.24,80h31.81l27.21,54.41Zm-41.87,41.86L99.42,168.61l-49.2-35.14,28-56L128,64.28l9.8,2.59-45,43.68-.08.09a16,16,0,0,0,2.72,24.81c20.56,13.13,45.37,11,64.91-5L188,152.66Zm-25.72,34.8a8,8,0,0,1-7.75,6.06,8.13,8.13,0,0,1-1.95-.24L80.41,213.33a7.89,7.89,0,0,1-2.71-1.25L51.35,193.26a8,8,0,0,1,9.3-13l25.11,17.94L126,208.24A8,8,0,0,1,131.82,217.94Z" /></svg>;
const Back = p => <I.Chev {...p} style={{ transform: 'rotate(180deg)' }} />;

/** An icon that says what it means on hover, focus or a tap. With `onOpen`, a mouse click opens the room; a tap shows the words. */
function Fact({ label, className = '', onOpen, children }) {
  return (
    <button type="button" className={'r-ic ' + className} data-tip={label} aria-label={label}
      onClick={e => { squish(e.currentTarget); if (onOpen && !matchMedia('(hover: none)').matches) onOpen(); else e.currentTarget.focus(); }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') e.currentTarget.blur(); }}>{children}</button>
  );
}
const Flags = ({ list, s, onOpen }) => (
  <span className="r-flags">{list.map(f => <Fact key={f.icon} label={f.label} className={'is-' + f.state} onOpen={onOpen}><Ic of={f.draw || f.icon} s={s} w={1.9} /></Fact>)}</span>
);
const Hand = ({ r, s, onOpen }) => r.negotiable ? <Fact label="Thương lượng" className="r-hand" onOpen={onOpen}><Shake s={s} /></Fact> : null;
// the icons start bunched in the middle, then each goes to its own column and its words drop out under it
function unfold(row) {
  const box = row.getBoundingClientRect(), mid = box.left + box.width / 2, n = row.children.length;
  [...row.children].forEach((item, i) => {
    const [icon, words] = item.children, at = icon.getBoundingClientRect(), x = mid + (i - (n - 1) / 2) * 30 - at.left - at.width / 2, go = i * 30;
    play(icon, [{ transform: `translate(${x}px,0)` }, { transform: `translate(${x * 1.06}px,-3px) scale(1.12,.88)`, offset: .14, easing: CSS.whip },
      { transform: `translate(${-x * .05}px,0) scale(.92,1.1)`, offset: .7 }, { transform: 'scale(1.08,.93)', offset: .86 }, { transform: 'none' }], { duration: 520, delay: go, fill: 'backwards' });
    play(words, [{ transform: 'translateY(-10px) scale(1.2,.3)', opacity: 0 }, { transform: 'translateY(2px) scale(.96,1.06)', opacity: 1, offset: .65 }, { transform: 'none', opacity: 1 }], { duration: 340, delay: go + 260, easing: CSS.out, fill: 'backwards' });
  });
}
/** The yes/no facts in the details, each with its words. They open out as soon as they are in view. */
function Told({ list }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const row = el.current; row.style.opacity = 0;
    const io = new IntersectionObserver(es => { if (!es.some(e => e.intersectionRatio >= .4)) return; io.disconnect(); row.style.opacity = ''; unfold(row); }, { threshold: .4 });
    io.observe(row); return () => io.disconnect();
  }, []);
  return (
    <ul className="r-told" ref={el}>{list.map(f => (
      <li key={f.icon} className={'is-' + f.state}><span className={'r-ic is-' + f.state}><Ic of={f.draw || f.icon} s={20} w={1.9} /></span><span className="r-say">{f.label}</span></li>
    ))}</ul>
  );
}
/** By the price in the details: the handshake pops in first, then its words spring out of it. */
export function greet(root, delay) {
  const sign = root.querySelectorAll('.r-neg>svg'), words = root.querySelectorAll('.r-bub');
  sign.forEach(e => popIn(e, delay));
  words.forEach(e => play(e, [{ transform: 'translateY(12px) scale(.1,.15)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.12,.88)', opacity: 1, offset: .55 }, { transform: 'translateY(1px) scale(.95,1.06)', offset: .78 }, { transform: 'none', opacity: 1 }],
    { duration: 440, delay: delay + 380, easing: CSS.out, fill: 'backwards' }));
}
/** A number that rolls over when it changes. */
function Roll({ n }) {
  const el = useRef(null), first = useRef(n);
  useLayoutEffect(() => rollNumber(el.current, n), [n]);
  return <span className="r-roll" ref={el}>{first.current}</span>;
}

export const RoomCard = memo(function RoomCard({ r, on, lit, saved, onHover, onLeave, onOpen, onShow, onSave }) {
  const heart = useRef(null), was = useRef(saved), beds = bedsOf(r), facts = KIND[r.type].card(r), floors = r.type === 'house' ? r.floors : null, show = () => onShow(r.id);
  useLayoutEffect(() => {
    if (was.current === saved) return; was.current = saved; const s = heart.current.firstElementChild;
    if (saved) play(s, [{ transform: 'scale(.6)' }, { transform: 'scale(1.3,.78)', offset: .4 }, { transform: 'scale(.9,1.14)', offset: .72 }, { transform: 'none' }], { duration: 420, easing: CSS.out }); else squish(s);
  }, [saved]);
  return (
    <article className={'hc tall listing' + (lit ? ' lit' : '')} data-id={r.id} hidden={!on} onPointerEnter={e => { if (e.pointerType !== 'touch') onHover(r.id); }} onPointerLeave={e => { if (e.pointerType !== 'touch') onLeave(); }}>
      <button className="hit" aria-label={`${r.name}, ${r.addr}, ${r.ask ? r.price : r.price + ' một tháng'}`} onClick={() => onOpen(r.id)} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) onHover(r.id); }} />
      <span className="im">{r.img ? <i style={{ backgroundImage: img(r.img) }} /> : <span className="r-none"><I.House s={26} w={1.5} />Chưa có ảnh</span>}
        {r.images.length > 1 && <span className="r-dots" aria-hidden="true">{r.images.map((p, k) => <b key={k} className={k ? '' : 'on'} />)}</span>}</span>
      <span className="t">
        <span className="r-row"><b className="nm">{r.name}</b><span className="r-cardpr"><Hand r={r} s={17} onOpen={show} /><span className="pr"><b>{r.price}</b>{!r.ask && <small>/ tháng</small>}</span></span></span>
        <small className="ad">{r.addr}</small>
        <span className="r-line">
          {(beds || r.max_people != null || r.area_m2 != null) && <span className="r-nums">
            {beds && <Fact label={beds.long} className="r-num" onOpen={show}><I.Bed s={14} />{beds.short}</Fact>}
            {r.max_people != null && <Fact label={`Tối đa ${r.max_people} người`} className="r-num" onOpen={show}><I.People s={14} />{r.max_people}</Fact>}
            {r.area_m2 != null && <Fact label={r.type === 'house' ? areaLabel(r) : 'Diện tích'} className="r-num" onOpen={show}><Ic of="area" s={13} />{num(r.area_m2)} m²</Fact>}
            {floors != null && <Fact label={floors + ' tầng'} className="r-num" onOpen={show}><Ic of="floors" s={13} />{floors}</Fact>}
          </span>}
          <Flags list={facts} s={15} onOpen={show} />
        </span>
      </span>
      <button className={'hrt' + (saved ? ' on' : '')} ref={heart} aria-pressed={!!saved} aria-label={(saved ? 'Bỏ lưu ' : 'Lưu ') + r.name} onClick={() => onSave(r.id)}><I.Heart s={16} w={2} /></button>
    </article>
  );
});

/* ---- pieces the sheet and the page share ---- */
const Price = ({ r }) => (
  <div className={'r-price' + (r.negotiable ? ' neg' : '')}>
    {r.negotiable && <span className="r-neg"><span className="r-bub">Thương lượng</span><Shake s={22} /></span>}
    <b>{r.price}</b>{!r.ask && <small>/ tháng</small>}
  </div>
);
const Where = ({ r, as: H = 'h2' }) => <div className="r-addr"><H>{r.name}</H><span><I.Pin s={14} w={2} />{r.district}, Hà Nội</span></div>;
const Rows = ({ rows }) => rows.length > 0 && <dl className="r-dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const Sec = ({ title, children }) => <section className="r-sec"><h3>{title}</h3>{children}</section>;
function Info({ r }) {
  const k = KIND[r.type];
  return <Sec title={'Thông tin ' + k.noun}><Rows rows={k.rows(r)} /><Told key={r.id} list={k.flags(r)} /></Sec>;
}
const RISE = [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'translateY(-2px)', opacity: 1, offset: .65 }, { transform: 'none' }];
const Post = ({ r }) => (
  <details className="r-more" open>
    <summary onClick={e => { const d = e.currentTarget.parentNode; if (!d.open) requestAnimationFrame(() => play(d.lastElementChild, RISE, { duration: 380, easing: CSS.out })); }}>Bài đăng gốc · {r.posted}</summary>
    <p>{r.state === 'loading' ? 'Đang tải…' : r.state === 'failed' ? 'Chưa tải được bài đăng.' : r.text}</p>
  </details>
);
const WRONG = [['rented', 'Đã cho thuê'], ['wrong', 'Sai thông tin'], ['scam', 'Nghi lừa đảo'], ['remove', 'Tin của tôi, xin gỡ']];
/** Says thank you at once; if it did not reach the server, the buttons come back. Not on the sample site, which has no server. */
function Report({ id }) {
  const [state, setState] = useState(null);
  if (!REAL) return null;
  const send = reason => { setState('sent'); report(id, reason).catch(() => setState('failed')); };
  return (
    <div className="r-report" aria-live="polite">
      {state === 'sent' ? <p>Đã gửi. Gada sẽ kiểm tra tin này.</p> : <>
        <p>{state === 'failed' ? 'Chưa gửi được. Bạn thử lại nhé.' : 'Tin này có gì không đúng?'}</p>
        <div>{WRONG.map(([reason, words]) => <button key={reason} type="button" onClick={e => { squish(e.currentTarget); send(reason); }}>{words}</button>)}</div>
      </>}
    </div>
  );
}
const dial = phone => (/^[\d .+-]+$/.test(phone) ? 'tel:' + phone.replace(/[^\d+]/g, '') : undefined);   // a sample's masked number dials nothing
const Call = ({ r, say }) => {
  if (r.state === 'loading') return <span className="r-call" aria-live="polite">Đang tải liên hệ…</span>;
  if (r.state === 'failed') return <button className="r-call" onClick={r.retry}>Thử lại</button>;
  if (r.phone) return <a className="r-call" href={dial(r.phone)}><I.Phone s={15} />{say || 'Gọi ' + r.phone}</a>;
  return <a className="r-call" href={r.contactUrl} target="_blank" rel="noopener noreferrer">Nhắn người đăng</a>;   // no number in the post
};
const Contact = ({ r, call }) => (
  <div className="r-contact">
    {r.phone && <a className="r-msg" href={/\d{9}/.test(r.phone.replace(/[ .()-]/g, '')) ? 'https://zalo.me/' + r.phone.replace(/\D/g, '') : undefined} target="_blank" rel="noopener noreferrer" onClick={e => squish(e.currentTarget)}>Nhắn Zalo</a>}
    <Call r={r} say={call} />
  </div>
);
const Empty = () => <span className="r-none"><I.House s={30} w={1.5} />Chưa có ảnh</span>;

function Gallery({ r }) {
  const [at, setAt] = useState(0), n = r.images.length, step = d => setAt((at + d + n) % n);
  if (!n) return <div className="r-gal empty"><div className="r-main"><Empty /></div></div>;
  return (
    <div className="r-gal">
      <div className="r-main">{r.images.map((p, k) => <i key={p} className={k === at ? 'on' : ''} style={{ backgroundImage: img(p) }} role="img" aria-label={'Ảnh ' + (k + 1)} aria-hidden={k !== at} />)}
        {n > 1 && <><button className="r-arr prev" aria-label="Ảnh trước" onClick={() => step(-1)}><Back s={14} w={2.3} /></button><button className="r-arr next" aria-label="Ảnh sau" onClick={() => step(1)}><I.Chev s={14} w={2.3} /></button><em><Roll n={at + 1} /> / {n}</em></>}</div>
      {n > 1 && <div className="r-thumbs">{r.images.map((p, k) => <button key={p} className={k === at ? 'on' : ''} aria-label={'Ảnh ' + (k + 1)} aria-pressed={k === at} style={{ backgroundImage: img(p) }} onClick={e => { squish(e.currentTarget); setAt(k); }} />)}</div>}
    </div>
  );
}

/** What goes inside the side sheet. */
export function RoomSheet({ r: card, onClose, onPage }) {
  const r = useListing(card), { noun } = KIND[r.type];
  return <>
    <div className="dt">
      <Gallery key={r.id} r={r} />
      <div className="r-pad">
        <Where r={r} /><Price r={r} /><Info r={r} />
        {feeRows(r).length > 0 && <Sec title="Chi phí"><Rows rows={feeRows(r)} /></Sec>}
        <Post r={r} />
        <Report key={r.id} id={r.id} />
      </div>
    </div>
    <div className="r-bar"><div className="r-contact">
      <Call r={r} />
      <button className="r-go" aria-label={'Xem trang ' + noun} onClick={() => onPage(r.id)}><span><span>Xem chi tiết</span></span><i><I.Arrow s={17} w={2.2} /></i></button>
    </div></div>
    <div className="dnav">
      <button className="rnd" aria-label={'Mở trang ' + noun} title={'Mở trang ' + noun} onClick={() => onPage(r.id)}><Ic of="expand" s={15} w={2.2} /></button>
      <button className="rnd dark" aria-label="Đóng" onClick={onClose}><I.X s={14} w={2.3} /></button>
    </div>
  </>;
}

function MiniMap({ r }) {
  const el = useRef(null);
  useEffect(() => {
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false }).setView(r.ll, 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(m);
    return () => m.remove();
  }, [r.id]);
  return <figure className="r-map"><div ref={el} /><span><I.House s={20} w={2.2} /></span><figcaption>{MATCH[r.match]} · © OpenStreetMap</figcaption></figure>;
}

// where the sheet is, as a cut through the page: what the page grows from and shrinks back to
function cut(sheet, page, grow = 0) {
  const s = sheet.getBoundingClientRect(), o = page.getBoundingClientRect();
  return `inset(${[s.top - o.top, o.right - s.right, o.bottom - s.bottom, s.left - o.left].map(v => Math.max(0, v + grow)).join('px ')}px round 36px)`;
}
const WHOLE = 'inset(0px 0px 0px 0px round 0px)';

/** The listing's own page, over the search page. `room` is null when it is closed; the page keeps its last room until it has gone. */
export function RoomPage({ room, from, onBack, onHome }) {
  const el = useRef(null), back = useRef(null), up = useRef(false), [kept, setKept] = useState(room);
  const card = room || kept; if (room && room !== kept) setKept(room);
  const r = useListing(card);
  useLayoutEffect(() => {
    const d = el.current; if (!d) return;
    const sheet = from.current?.offsetWidth ? from.current : null;
    if (room) {
      up.current = true; if (!d.open) d.showModal(); d.focus({ preventScroll: true });   // on the page itself, so no button starts out ringed
      // a small pull back first, then the whip out to the whole page
      if (sheet) play(d, [{ clipPath: cut(sheet, d) }, { clipPath: cut(sheet, d, 8), offset: .2, easing: CSS.whip }, { clipPath: WHOLE }], { duration: 560, easing: CSS.out });
      else play(d, [{ transform: 'translateY(30px) scale(.97,1.02)', opacity: 0 }, { transform: 'translateY(-3px)', opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 480, easing: CSS.out });
      d.querySelectorAll('.r-mos,.r-left>:not(.r-narrow),.r-box').forEach((e, i) => play(e, RISE, { duration: 420, delay: (sheet ? 250 : 110) + i * 45, easing: CSS.out, fill: 'backwards' }));
      greet(d, sheet ? 420 : 280);
      return;
    }
    if (!up.current) return; up.current = false;
    const done = () => { if (up.current) return; d.close(); setKept(null); };
    const a = play(d, sheet ? [{ clipPath: WHOLE, opacity: 1 }, { clipPath: 'inset(8px 8px 8px 8px round 24px)', opacity: 1, offset: .18, easing: CSS.whip }, { clipPath: cut(sheet, d), opacity: .3 }]
      : [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-6px)', opacity: 1, offset: .3 }, { transform: 'translateY(44px) scale(.96,.94)', opacity: 0 }], { duration: sheet ? 420 : 240, easing: CSS.heavy, fill: 'forwards' });
    if (a) a.onfinish = done; else done();
  }, [room]);
  if (!r) return null;
  const n = Math.min(r.images.length, 3), fees = feeRows(r);
  return (
    <dialog className="r-page" ref={el} tabIndex={-1} aria-label={KIND[r.type].Noun + ' ' + r.name} onCancel={e => { e.preventDefault(); onBack(); }} onClose={() => { if (room) onBack(); }}>
      <div className="r-site">
        <button className="r-logo" onClick={e => { squish(e.currentTarget); onHome(); }}><span />gada</button>
        <button className="r-back" ref={back} onClick={e => { squish(e.currentTarget); onBack(); }}><Back s={13} w={2.3} />Về trang tìm kiếm</button>
      </div>
      <div className="r-scroll">
        <div className="r-wrap">
          <div className={'r-mos n' + n}>{n ? r.images.slice(0, 3).map(p => <i key={p} style={{ backgroundImage: img(p) }} />) : <Empty />}</div>
          <div className="r-cols">
            <div className="r-left">
              <Where r={r} as="h1" />
              <div className="r-narrow"><Price r={r} /></div>
              <Info r={r} />
              <Sec title="Vị trí"><MiniMap r={r} /></Sec>
              <Sec title="Bài đăng"><Post r={r} /></Sec>
              <Report key={r.id} id={r.id} />
            </div>
            <aside>
              <div className={'r-box' + (fees.length ? '' : ' bare')}>
                <Price r={r} />
                {fees.length > 0 && <Sec title="Chi phí"><Rows rows={fees} /></Sec>}
                <Contact r={r} call="Gọi chủ nhà" />
                <small className="r-fine">{[...(r.phones || [r.phone]).filter(Boolean), 'đăng ngày ' + r.posted].join(' · ')}</small>
              </div>
            </aside>
          </div>
        </div>
      </div>
      <div className="r-dock r-narrow"><Contact r={r} /></div>
    </dialog>
  );
}
