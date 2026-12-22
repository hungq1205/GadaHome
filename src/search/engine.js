// The search page's motion engine: the Leaflet map, its markers, the collapsible panels with
// Key Pill toggles, the side menu's dashed traces, and keeping the map's view centre.
// React owns the content; this owns the per-frame geometry (60fps work stays out of React renders).
import L from 'leaflet';
import { ACCENT, INK, LINE, NS, reduce, E, CSS, clamp, lerp, Sp, play } from '../lib/motion.js';
import { loop } from '../lib/loop.js';
import { DATA } from './data.js';

const RAIL = 52, TOP0 = 30, STEP = 50;
const ICON = {
  collapse: '<path d="M14.5 6l-6 6 6 6"/>',
  filters: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  list: '<path d="M9.5 6.5h10M9.5 12h10M9.5 17.5h10"/><circle cx="5" cy="6.5" r="1.1" fill="currentColor"/><circle cx="5" cy="12" r="1.1" fill="currentColor"/><circle cx="5" cy="17.5" r="1.1" fill="currentColor"/>',
  detail: '<path d="M3.5 11L12 4.5l8.5 6.5V20h-17z"/><path d="M10 20v-5.5h4V20"/>'
};
const PIN = '<span class="hs-pin"><span class="hs-pin-shadow"></span><span class="hs-pin-head"></span><span class="hs-pin-icon"><svg width="21" height="21" viewBox="0 0 21 21"><path transform="translate(10.5 13.7) scale(.2)" fill="currentColor" stroke="currentColor" stroke-width="12" stroke-linejoin="round" d="M-40 31V-29L-47 -29L0 -69L47 -29L40 -29V31Z"/></svg></span></span>';
const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createSearchEngine(R, live, cb, opts = {}) {
  const { row, rail, svg, defs } = R;
  const handoff = opts.handoff || null;
  let alive = true, stop = null;

  /* ---------------- map ---------------- */
  const map = L.map(R.map, { zoomControl: false, attributionControl: true, zoomSnap: .25 });
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  let drawn = false;
  const mapDrawn = () => { if (!drawn && alive) { drawn = true; cb.onMapReady?.(); } };
  tiles.once('load', mapDrawn); const slow = setTimeout(mapDrawn, 3500);   // a slow or missing connection never holds the search up
  map.setView([21.04, 105.83], 12);
  const markers = {};
  DATA.forEach(d => {
    const icon = L.divIcon({ className: '', iconSize: [0, 0], iconAnchor: [0, 0],
      html: `<div class="mk" data-id="${d.id}"><div class="pw"><button class="pp" aria-label="Xem ${esc(d.name)} trên bản đồ">${PIN}</button></div></div>` });
    markers[d.id] = { m: L.marker(d.ll, { icon, keyboard: false }).addTo(map), shown: true };
  });
  const mkEl = id => markers[id]?.m.getElement()?.querySelector('.mk');

  function touchdown(id, delay = 0) {
    const pp = mkEl(id)?.querySelector('.pp'); if (!pp) return;
    play(pp, [
      { transform: 'translateY(-46px) scale(.92,1.12)', opacity: 0, easing: CSS.heavy },
      { transform: 'translateY(-12px) scale(.92,1.12)', opacity: 1, offset: .26, easing: 'linear' },
      { transform: 'translateY(4px) scale(1.26,.72)', offset: .36 },                 // slam on the arrival frame
      { transform: 'translateY(5px) scale(1.30,.68)', offset: .5, easing: CSS.pop },   // charged hold
      { transform: 'translateY(-16px) scale(.86,1.18)', offset: .7, easing: CSS.out },
      { transform: 'translateY(2px) scale(1.07,.94)', offset: .86 },
      { transform: 'none' }
    ], { duration: 680, delay, fill: 'backwards' });
  }
  function hop(id) {
    const pp = mkEl(id)?.querySelector('.pp'); if (!pp) return;
    play(pp, [{ transform: 'none' }, { transform: 'translateY(2px) scale(1.16,.86)', offset: .22 }, { transform: 'translateY(-14px) scale(.9,1.12)', offset: .55, easing: CSS.heavy }, { transform: 'translateY(1px) scale(1.08,.93)', offset: .82 }, { transform: 'none' }], { duration: 460, easing: CSS.out });
  }
  function setShown(ids) {
    let k = 0;
    DATA.forEach(d => {
      const on = ids.includes(d.id), r = markers[d.id], delay = 70 * k++;
      if (r.shown === on) return; r.shown = on;
      const el = mkEl(d.id), pp = el?.querySelector('.pp'); if (!el) return;
      if (on) { el.style.display = ''; touchdown(d.id, delay); }
      else if (pp && !reduce) {
        const a = play(pp, [{ transform: 'none' }, { transform: 'translateY(-8px) scale(.94,1.08)', offset: .35 }, { transform: 'translateY(0) scale(.2,.2)', opacity: 0 }], { duration: 260, easing: CSS.heavy, fill: 'forwards' });
        if (a) a.onfinish = () => { if (!markers[d.id].shown) el.style.display = 'none'; };
      } else el.style.display = 'none';
    });
  }
  function highlight(id) {
    DATA.forEach(d => { const el = mkEl(d.id); if (el) el.classList.toggle('on', d.id === id); markers[d.id].m.setZIndexOffset(d.id === id ? 1000 : 0); });
  }

  // markers: click focuses, hover shows the bubble too; empty map clears
  const onMapDivClick = e => { const mk = e.target.closest('.mk'); if (!mk || e.target.closest('.bub')) return; cb.onMarkerClick(mk.dataset.id); };
  const onMapDivOver = e => { const mk = e.target.closest('.mk'); if (!mk || e.target.closest('.bub')) return; if (mk.contains(e.relatedTarget)) return; cb.onMarkerHover(mk.dataset.id); };
  R.map.addEventListener('click', onMapDivClick);
  R.map.addEventListener('pointerover', onMapDivOver);
  map.on('click', () => cb.onMapClick());

  /* ---------------- keep the map's view centre ---------------- */
  const VIS = { left: 0, right: 0, h: 0 };
  let anchor = null, selfMove = false, userMove = false;
  const visCenter = () => [(VIS.left + VIS.right) / 2, VIS.h / 2];
  const recordAnchor = () => { if (VIS.right - VIS.left < 60) return; anchor = map.containerPointToLatLng(visCenter()); };
  map.on('movestart zoomstart', () => { if (!selfMove) userMove = true; });
  map.on('moveend zoomend', () => { if (!selfMove) { userMove = false; recordAnchor(); } });
  let frozen = !!handoff;   // during the hero handoff the map must not move at all
  function holdCenter() {
    if (frozen || !anchor || userMove) return;
    const p = map.latLngToContainerPoint(anchor), c = visCenter(), dx = p.x - c[0];
    if (Math.abs(dx) < .25) return;
    selfMove = true; map.panBy([dx, 0], { animate: false }); selfMove = false;
  }
  const mapVisible = () => VIS.right - VIS.left >= 260;

  // Pan so the bubble sits inside the visible map. With nudge, also drift a little toward the house
  // (about a third of the way to the centre, never a snap).
  function keepInView(b, mode) {
    if (!b?.isConnected || mode === 'still' || frozen) return;
    const nudge = mode === 'nudge';
    if (ORDER.some(p => p.seq)) { requestAnimationFrame(() => keepInView(b, mode)); return; }   // wait for panels to settle
    if (!mapVisible()) return;
    let dx = 0, dy = 0;
    const id = b.closest('.mk')?.dataset.id;
    if (nudge && id) {
      const p = map.latLngToContainerPoint(markers[id].m.getLatLng()), c = visCenter();
      dx = (p.x - c[0]) * .32; dy = (p.y - 60 - c[1]) * .32;
    }
    const r = b.getBoundingClientRect(), o = row.getBoundingClientRect();
    const left = o.left + VIS.left + 16, right = o.right - 80, top = o.top + 70, bottom = o.bottom - 20;
    const L0 = r.left - dx, R0 = r.right - dx, T0 = r.top - dy, B0 = r.bottom - dy;
    if (L0 < left) dx += L0 - left; else if (R0 > right) dx += R0 - right;
    if (T0 < top) dy += T0 - top; else if (B0 > bottom) dy += B0 - bottom;
    if (Math.abs(dx) > .5 || Math.abs(dy) > .5) map.panBy([dx, dy], { animate: !reduce, duration: .5, easeLinearity: .2 });
  }

  /* ---------------- panels + Key Pill toggles + side-menu traces ---------------- */
  const railW = new Sp(RAIL, 520, 42);
  const PANELS = {
    filters: { key: 'filters', name: 'Bộ lọc', el: R.filters, w0: 232, bg: '#F3F3F6', idx: 0 },
    list: { key: 'list', name: 'Danh sách', el: R.list, w0: 392, bg: '#F3F3F6', idx: 1 },
    detail: { key: 'detail', name: 'Chi tiết', el: R.detail, w0: 600, bg: '#ffffff', idx: 2 }
  };
  const ORDER = [PANELS.filters, PANELS.list, PANELS.detail];
  const detailEl = R.detail;
  detailEl.hidden = true;
  ORDER.forEach(p => {
    Object.assign(p, { w: p.w0, collapsed: false, want: false, seq: null, phase: 'idle', token: 0, lean: new Sp(0, 500, 34) });
    if (p.key === 'detail' || handoff) { p.w = 0; p.collapsed = true; p.want = true; }
    p.inner = p.el.querySelector('.pin-in');
    makePill(p);
  });

  function makePill(p) {
    const k = p.pill = { xa: new Sp(0, 700, 38), xb: new Sp(0, 700, 38), h: new Sp(34, 600, 34), tone: new Sp(p.collapsed ? 1 : 0, 420, 30),
      chevS: new Sp(p.collapsed ? 0 : 1, 700, 34), panS: new Sp(p.collapsed ? 1 : 0, 700, 34), sq: new Sp(1, 560, 32), hover: false, pressed: false, init: false };
    const cp = document.createElementNS(NS, 'clipPath'); cp.id = 'pc' + p.idx; cp.innerHTML = '<rect/>'; defs.appendChild(cp); k.clip = cp.firstChild;
    k.g = document.createElementNS(NS, 'g'); svg.insertBefore(k.g, R.fx);
    k.g.innerHTML = `<path class="f"/><path class="e" fill="none" stroke="${LINE}" stroke-width="1" clip-path="url(#pc${p.idx})"/><g class="ic" fill="none" stroke-linecap="round" stroke-linejoin="round"><g class="cv" stroke-width="2.3">${ICON.collapse}</g><g class="pi" stroke-width="2">${ICON[p.key]}</g></g>`;
    k.f = k.g.querySelector('.f'); k.e = k.g.querySelector('.e'); k.ic = k.g.querySelector('.ic'); k.cv = k.g.querySelector('.cv'); k.pi = k.g.querySelector('.pi');
    const h = k.hit = document.createElement('button'); h.type = 'button'; h.className = 'hit'; row.appendChild(h);
    const press = on => { if (on === k.pressed) return; k.pressed = on; if (!p.seq) { k.sq.t = on ? .74 : 1; p.lean.t = on ? (p.want ? -3 : 6) : 0; } };
    h.addEventListener('pointerenter', () => { if (!k.hover) { k.hover = true; k.xb.v -= 90; } });
    h.addEventListener('pointerleave', () => { k.hover = false; press(false); });
    h.addEventListener('pointerdown', () => press(true));
    h.addEventListener('focus', () => { if (h.matches(':focus-visible')) k.hover = true; });
    h.addEventListener('blur', () => { k.hover = false; });
    h.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') press(true); });
    h.addEventListener('click', () => { k.pressed = false; if (p.key === 'detail' && !live.sel) return; toggleTo(p, !p.want); });

    // the trace an open panel leaves in the side menu; clicking it collapses the panel from there
    const G = k.ghost = { a: new Sp(0, 520, 34), s: new Sp(1, 640, 34), hov: new Sp(0, 600, 34), hover: false, pressed: false, dash: 0 };
    G.g = document.createElementNS(NS, 'g'); svg.insertBefore(G.g, k.g);
    G.g.innerHTML = `<circle class="gc" fill="#ffffff" stroke="#9C9CB0" stroke-width="1.3" stroke-dasharray="3.4 3.1" r="16"/><g class="gi" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:${INK}">${ICON[p.key]}</g>`;
    G.c = G.g.querySelector('.gc'); G.i = G.g.querySelector('.gi');
    const gh = G.hit = document.createElement('button'); gh.type = 'button'; gh.className = 'hit ghit'; row.appendChild(gh);
    gh.setAttribute('aria-label', 'Thu gọn ' + p.name.toLowerCase()); gh.title = 'Thu gọn ' + p.name.toLowerCase();
    const gpress = on => { if (on === G.pressed) return; G.pressed = on; G.s.t = on ? .8 : 1; };
    gh.addEventListener('pointerenter', () => { G.hover = true; G.s.v += 2.2; });
    gh.addEventListener('pointerleave', () => { G.hover = false; gpress(false); });
    gh.addEventListener('pointerdown', () => gpress(true));
    gh.addEventListener('focus', () => { if (gh.matches(':focus-visible')) G.hover = true; });
    gh.addEventListener('blur', () => { G.hover = false; });
    gh.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') gpress(true); });
    gh.addEventListener('click', () => { gpress(false); if (p.want) return; G.s.x = .72; G.s.v = 9; toggleTo(p, true); });
  }

  // Each click flips the wanted state; the sequence runs from wherever the panel is now, so rapid clicks never get lost.
  function toggleTo(p, collapse, done) {
    if (typeof p === 'string') p = PANELS[p];
    const k = p.pill, cur = p.w; p.want = collapse; p.token++; p.lean.t = 0;
    k.from = k.rect ? Object.assign({}, k.rect) : null;
    if (reduce) { p.w = collapse ? 0 : p.w0; p.collapsed = collapse; p.seq = null; afterState(p); done && done(); cb.onSettled?.(p.key); return; }
    const near = Math.abs(cur - (collapse ? 0 : p.w0)) < p.w0 * .5;   // mid-flight reversal: skip the wind-up
    const keys = collapse
      ? [{ to: cur + (near ? 0 : 2), dur: near ? 1 : 40, ease: E.lin }, { to: -10, dur: 240, ease: E.travel }, { to: 3, dur: 80, ease: E.out }, { to: 0, dur: 110, ease: E.settle }]
      : [{ to: cur - (near ? 0 : 2), dur: near ? 1 : 40, ease: E.lin }, { to: p.w0 + 12, dur: 250, ease: E.travel }, { to: p.w0 - 4, dur: 80, ease: E.out }, { to: p.w0, dur: 110, ease: E.settle }];
    const ev = [
      () => { p.phase = 'hold'; k.sq.t = .68; },
      () => { p.phase = 'go'; k.sq.t = 1; k.sq.v += 7; p.collapsed = collapse; afterState(p); },
      () => { p.phase = 'settle'; k.sq.x = .74; k.sq.v = 0; },
      () => {}
    ];
    p.seq = { keys, ev, i: 0, t: 0, from: cur, tok: p.token, end: () => { p.phase = 'idle'; k.sq.t = 1; k.from = null; done && done(); cb.onSettled?.(p.key); } };
    ev[0]();
  }
  function afterState(p) {
    const h = p.pill.hit;
    h.setAttribute('aria-label', (p.collapsed ? 'Mở ' : 'Thu gọn ') + p.name.toLowerCase());
    h.setAttribute('aria-expanded', String(!p.collapsed));
  }
  ORDER.forEach(afterState);
  function stepSeq(p, ms) {
    const s = p.seq; if (!s || s.tok !== p.token) return;
    s.t += ms;
    while (s.t >= s.keys[s.i].dur) {
      s.t -= s.keys[s.i].dur; s.from = s.keys[s.i].to; p.w = s.from; s.i++;
      if (s.i >= s.keys.length) { p.seq = null; s.end(); return; }
      s.ev[s.i]();
    }
    const kf = s.keys[s.i]; p.w = s.from + (kf.to - s.from) * kf.ease(s.t / kf.dur);
  }

  function layout(dt) {
    const RW = row.clientWidth, F = PANELS.filters, Li = PANELS.list, D = PANELS.detail;
    railW.t = RAIL; railW.step(dt);   // the side menu is always there
    const r = railW.x;
    rail.style.width = Math.max(0, r) + 'px'; rail.style.borderRightWidth = r > 1 ? '1px' : '0';
    const wF = F.w + F.lean.x, wL = Li.w + Li.lean.x;
    F.left = r; F.edge = r + wF;
    Li.left = r + Math.max(-10, wF); Li.edge = Li.left + wL;
    D.left = Li.left + Math.max(-10, wL);
    D.w0 = Math.max(420, RW - RAIL - F.w0 - Li.w0);
    if (!D.seq && !D.collapsed) D.w = D.w0;
    const wD = D.w + D.lean.x; D.edge = D.left + wD;
    for (const p of ORDER) {
      const w = Math.max(0, p === D ? wD : p.w + p.lean.x);
      Object.assign(p.el.style, { left: p.left + 'px', width: w + 'px', visibility: w < .5 ? 'hidden' : 'visible' });
      p.inner.style.width = p.w0 + 'px';
      const skew = clamp(-(p.vEdge || 0) * .006, -6, 6);
      p.inner.style.transform = `translateX(${((p === D ? wD : p.w + p.lean.x) - p.w0).toFixed(2)}px) skewX(${skew.toFixed(2)}deg)`;
    }
    const mapLeft = detailEl.hidden ? Li.edge : Math.max(Li.edge, D.left + Math.max(0, wD));
    VIS.left = Math.max(r, mapLeft); VIS.right = RW; VIS.h = row.clientHeight;
    R.mapchrome.style.left = (VIS.left + 20) + 'px'; R.mapchrome.style.opacity = (VIS.right - VIS.left) < 380 ? '0' : '1';
    row.classList.toggle('map-covered', !mapVisible());
    return r;
  }

  function ghostOn(p) {
    if (p.want) return false;
    if (p.key === 'detail') return !!live.sel && !detailEl.hidden && !p.closing;
    return true;
  }
  function drawGhost(p, dt, r) {
    const G = p.pill.ghost, y0 = TOP0 + p.idx * STEP, cx = r / 2;
    const on = ghostOn(p) && r > 30 && !p.seq;
    G.a.t = on ? 1 : 0; G.hov.t = G.hover && on ? 1 : 0; if (!G.pressed) G.s.t = 1;
    G.a.step(dt); G.s.step(dt); G.hov.step(dt);
    const a = clamp(G.a.x, 0, 1), hv = clamp(G.hov.x, 0, 1);
    G.g.style.display = a < .01 ? 'none' : ''; G.hit.style.display = on ? '' : 'none';
    if (a < .01) return;
    const q = clamp(G.s.x, .6, 1.4), base = .7 + .3 * a, sx = base / Math.sqrt(q), sy = base * q;   // volume-preserving, round at rest
    G.dash = (G.dash + dt * (8 + 26 * hv)) % 6.5;   // the dashes creep; faster on hover
    G.g.setAttribute('opacity', (a * (.5 + .45 * hv)).toFixed(3));
    G.c.setAttribute('transform', `translate(${cx.toFixed(2)} ${y0}) scale(${(sx * (1 + .06 * hv)).toFixed(3)} ${(sy * (1 + .06 * hv)).toFixed(3)})`);
    G.c.setAttribute('stroke', mix('#9C9CB0', INK, hv * .6)); G.c.setAttribute('stroke-dashoffset', (-G.dash).toFixed(2));
    G.i.setAttribute('transform', `translate(${cx.toFixed(2)} ${y0}) scale(${(.66 * sx).toFixed(3)} ${(.66 * sy).toFixed(3)}) translate(-12 -12)`);
    Object.assign(G.hit.style, { left: (cx - 21) + 'px', top: (y0 - 21) + 'px', width: '42px', height: '42px' });
  }

  function drawPill(p, dt, r) {
    const k = p.pill, present = p.key !== 'detail' || (!detailEl.hidden && p.collapsed && !p.closing);
    if (!present) k.init = false;
    k.g.style.display = present ? '' : 'none'; k.hit.style.display = present ? '' : 'none';
    if (!present) return;
    const y0 = TOP0 + p.idx * STEP, docked = p.collapsed;
    let a, b, h = 34;
    if (docked) { const cx = r / 2; a = cx - 17; b = cx + 17; if (k.hover) { b += 10; h = 36; } }
    else { a = p.edge - 16; b = p.edge + 18; if (k.hover) { a += 2; b += 14; h = 36; } }   // a little more than half a circle at rest
    if (k.pressed || p.phase === 'hold') { b -= 3; h += 6; }
    if (!k.init) { k.xa.x = a; k.xb.x = b; k.init = true; }
    k.xa.t = a; k.xb.t = b; k.h.t = h; k.tone.t = docked ? 1 : 0; k.chevS.t = docked ? 0 : 1; k.panS.t = docked ? 1 : 0;
    for (const s of [k.xa, k.xb, k.h, k.tone, k.chevS, k.panS, k.sq]) s.step(dt);
    const vel = Math.abs(k.xa.v + k.xb.v) / 2, st = clamp(k.sq.x * (1 + Math.min(.3, vel * .0011)), .6, 1.45);
    const cxm = (k.xa.x + k.xb.x) / 2, span = Math.max(16, (k.xb.x - k.xa.x) * st), hh = Math.max(16, k.h.x / st) / 2;
    const x0 = cxm - span / 2, x1 = cxm + span / 2, rr = Math.min(hh, span / 2), q = .44, f = n => n.toFixed(2);
    const d = `M${f(x0 + rr)} ${f(y0 - hh)} L${f(x1 - rr)} ${f(y0 - hh)} C${f(x1 - rr * q)} ${f(y0 - hh)} ${f(x1)} ${f(y0 - hh + rr * q)} ${f(x1)} ${f(y0 - hh + rr)} L${f(x1)} ${f(y0 + hh - rr)} C${f(x1)} ${f(y0 + hh - rr * q)} ${f(x1 - rr * q)} ${f(y0 + hh)} ${f(x1 - rr)} ${f(y0 + hh)} L${f(x0 + rr)} ${f(y0 + hh)} C${f(x0 + rr * q)} ${f(y0 + hh)} ${f(x0)} ${f(y0 + hh - rr * q)} ${f(x0)} ${f(y0 + hh - rr)} L${f(x0)} ${f(y0 - hh + rr)} C${f(x0)} ${f(y0 - hh + rr * q)} ${f(x0 + rr * q)} ${f(y0 - hh)} ${f(x0 + rr)} ${f(y0 - hh)} Z`;
    const tone = clamp(k.tone.x, 0, 1);
    k.f.setAttribute('d', d); k.e.setAttribute('d', d);
    k.f.setAttribute('fill', mix(p.bg, ACCENT, tone));   // docked = call-to-action blue; open = the panel's own surface
    const icol = mix(INK, '#ffffff', tone); k.ic.setAttribute('stroke', icol); k.ic.style.color = icol;
    k.e.setAttribute('opacity', f(1 - tone));
    k.clip.setAttribute('x', f(p.edge + .5)); k.clip.setAttribute('y', f(y0 - 60)); k.clip.setAttribute('width', 399.5); k.clip.setAttribute('height', 120);
    const cs = clamp(k.chevS.x, 0, 1.3), ps = clamp(k.panS.x, 0, 1.3), sc = .7;
    const pk = Math.min(1, Math.max(0, 1 - ps) * 4), psx = ps * (1 + .18 * pk), psy = ps * (1 - .14 * pk);
    const cvx = p.collapsed ? cxm : Math.max(cxm, (p.edge + x1) / 2 - 1);
    k.cv.setAttribute('transform', `translate(${f(cvx)} ${f(y0)}) scale(${f(sc * cs)}) translate(-12 -12)`);
    k.pi.setAttribute('transform', `translate(${f(cxm)} ${f(y0)}) scale(${f(sc * psx)} ${f(sc * psy)}) translate(-12 -12)`);
    k.cv.style.display = cs < .02 ? 'none' : ''; k.pi.style.display = ps < .02 ? 'none' : '';
    let L0 = x0 - 4, R0 = x1 + 4; const T = y0 - Math.max(22, hh + 5), B = y0 + Math.max(22, hh + 5);
    k.rect = { L: L0, R: R0 };
    if (p.seq && k.from) { L0 = Math.min(L0, k.from.L); R0 = Math.max(R0, k.from.R); }
    Object.assign(k.hit.style, { left: f(L0) + 'px', top: f(T) + 'px', width: f(R0 - L0) + 'px', height: f(B - T) + 'px' });
  }

  let last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const p of ORDER) { stepSeq(p, dt * 1000); p.lean.step(dt); }
    const r = layout(dt);
    holdCenter();
    for (const p of ORDER) {
      const e = p.edge ?? 0; if (p.prevE == null) p.prevE = e;
      p.vEdge = dt > 0 ? (e - p.prevE) / dt : 0; p.prevE = e;
      drawGhost(p, dt, r);
      drawPill(p, dt, r);
    }
  }

  function fitAll(ids, animate, visLeft, duration) {
    if (!ids.length) return;
    const left = (visLeft ?? VIS.left) + 60;
    map.fitBounds(L.latLngBounds(ids.map(id => DATA.find(d => d.id === id).ll)), { paddingTopLeft: [left, 120], paddingBottomRight: [100, 90], animate: !!animate, duration: duration || .6, easeLinearity: .15 });
    if (!animate) recordAnchor();
  }

  /* ---------------- details panel ---------------- */
  function showDetail() {
    const P = PANELS.detail;
    if (detailEl.hidden) {
      detailEl.hidden = false; P.closing = false; P.w = 0; P.collapsed = false;
      const k = P.pill; k.init = false; k.tone.x = 0; k.chevS.x = 1; k.panS.x = 0; afterState(P);
    }
    toggleTo(P, false);
    return !!P.seq;
  }
  function closeDetail(instant) {
    const P = PANELS.detail; if (detailEl.hidden) return;
    const done = () => { detailEl.hidden = true; cb.onDetailClosed(); };
    if (instant || reduce) { P.w = 0; P.collapsed = true; P.want = true; P.seq = null; done(); return; }
    P.closing = true;
    toggleTo(P, true, () => { P.closing = false; done(); });
  }

  // Pin the top result exactly at viewport point (x, y), where the hero's Finding pin lands.
  // The map never travels afterwards, so use the closest zoom at which every result already fits
  // in the area the map shows once the results panel is open.
  function placeTop(x, y) {
    const top = DATA.find(d => d.id === handoff.topId) || DATA[0];
    const o = row.getBoundingClientRect();   // viewport → this row (it sits under the header)
    const px = x - o.left, py = y - o.top, RW = row.clientWidth, RH = row.clientHeight;
    const box = { l: RAIL + PANELS.list.w0 + 40, r: RW - 90, t: 70, b: RH - 30 };
    const ids = handoff.ids && handoff.ids.length ? handoff.ids : [top.id];
    let z = 15;
    for (; z > 9; z -= .25) {
      const c = map.project(top.ll, z);
      if (ids.every(id => { const q = map.project(DATA.find(d => d.id === id).ll, z); const x = px + q.x - c.x, y = py + q.y - c.y; return x >= box.l && x <= box.r && y - 55 >= box.t && y <= box.b; })) break;
    }
    selfMove = true;
    map.setView(top.ll, z, { animate: false });
    const p = map.latLngToContainerPoint(top.ll);
    map.panBy([p.x - px, p.y - py], { animate: false });
    selfMove = false;
  }

  /* ---------------- start ---------------- */
  layout(0);
  if (handoff) {
    // The hero's pin lands at (x, y) in this row: put the top result exactly under it.
    placeTop(handoff.x, handoff.y);
    const top = DATA.find(d => d.id === handoff.topId) || DATA[0];
    // every marker waits, including the top one: the hero's own pin stands in for it until its landing is fully done
    DATA.forEach(d => { const el = mkEl(d.id); if (el) el.style.visibility = 'hidden'; });
  }
  stop = loop(frame, 3000);   // panels also open while the tab is in the background

  return {
    map, PANELS, VIS, toggleTo, showDetail, closeDetail, fitAll, touchdown, hop, setShown, highlight, keepInView, mkEl, mapVisible,
    detailShown: () => !detailEl.hidden,
    // the handoff is over: from here on the map keeps its view centre as panels open and close
    placeTop,
    unfreeze() { frozen = false; userMove = false; recordAnchor(); },
    // the hero's reveal has uncovered the map: other homes touch down
    // The other homes appear last: a plain fade, rippling outward from the selected one (further = later).
    showTop(topId) { const el = mkEl(topId); if (!el) return; const h = el.querySelector('.hs-pin-head'); h.style.transition = 'none'; el.classList.add('on'); el.style.visibility = ''; h.offsetWidth; h.style.transition = ''; },
    spreadFrom(topId) {
      const c = map.latLngToContainerPoint(markers[topId].m.getLatLng());
      DATA.forEach(d => {
        const el = mkEl(d.id); if (!el || d.id === topId) return;
        el.style.visibility = '';
        if (!markers[d.id].shown) return;
        const p = map.latLngToContainerPoint(markers[d.id].m.getLatLng()), dist = Math.hypot(p.x - c.x, p.y - c.y);
        play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: Math.min(1400, dist * 1.5), easing: 'ease-out', fill: 'backwards' });
      });
    },
    destroy() {
      alive = false; stop(); clearTimeout(slow);
      R.map.removeEventListener('click', onMapDivClick); R.map.removeEventListener('pointerover', onMapDivOver);
      ORDER.forEach(p => { p.pill.hit.remove(); p.pill.ghost.hit.remove(); p.pill.g.remove(); p.pill.ghost.g.remove(); });
      defs.innerHTML = '';
      map.remove();
    }
  };
}
