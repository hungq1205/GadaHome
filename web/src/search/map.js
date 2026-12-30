// The map behind the search page: OpenStreetMap, the homes on it, and how the view moves. React owns everything that floats on top.
import L from 'leaflet';
import { CSS, play, reduce } from '../lib/motion.js';
import { homeIcon } from '../lib/homeIcons.js';
import { DATA, ITEMS } from './data.js';
import { KINDS, PLACES } from './places.js';

const CLOSE = 14.5;                 // the closest the map goes by itself
const GLIDE = { duration: .7, easeLinearity: .15 };
const PIN = type => `<span class="hs-pin"><span class="hs-pin-shadow"></span><span class="hs-pin-head"></span><span class="hs-pin-icon">${homeIcon(type)}</span></span>`;
const NEAR = 44;                    // pins closer than this on screen (px) become one with a number
// names come from strangers' posts and go into markup, so they are escaped
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/**
 * `ids`   the homes that match when the page starts
 * `room`  () => [left, top, right, bottom], how much of the map is covered on each side
 * `at`    { x, y } where the front page's marker lands; the first home is put exactly there. Without it the map frames all homes.
 */
export function createMap(el, { ids, room, at, onReady, onPin, onChoose, onHover, onStay, onLeave, onEmpty, onSpot, onSpotOpen, onMove }) {
  let alive = true, shown = new Set(ids), order = ids, focus = null, lifted = null, popup = null;
  const byId = new Map(ITEMS.map(d => [d.id, d])), home = id => byId.get(id);
  const groups = new Map();         // the home whose pin is drawn => the homes it stands for
  const map = L.map(el, { zoomControl: false, attributionControl: false, zoomSnap: .5, minZoom: 10, maxZoom: 18 });
  const pins = {}, pin = id => pins[id].getElement()?.querySelector('.mk'), pp = id => pin(id)?.querySelector('.pp');

  // the view in which these homes fill the part of the map that nothing covers
  const frame = list => {
    const [l, t, r, b] = room(), box = L.latLngBounds((list.length ? list : DATA.map(d => d.id)).map(id => home(id).ll));
    const zoom = Math.min(CLOSE, map.getBoundsZoom(box, false, L.point(l + r, t + b)));
    const mid = map.project(box.getSouthWest(), zoom).add(map.project(box.getNorthEast(), zoom)).divideBy(2).add([(r - l) / 2, (b - t) / 2]);
    return { zoom, center: map.unproject(mid, zoom) };
  };
  const fit = (list, animate = true) => { const v = frame(list); map.setView(v.center, v.zoom, { animate: animate && !reduce, ...GLIDE }); };

  if (at && ids.length) {
    const z = frame(ids).zoom, s = map.getSize();
    map.setView(map.unproject(map.project(home(ids[0]).ll, z).subtract([at.x - s.x / 2, at.y - s.y / 2]), z), z, { animate: false });
  } else { map.setView([21.03, 105.83], 12, { animate: false }); fit(ids, false); }

  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, keepBuffer: 4 }).addTo(map);
  let ready = false; const drawn = () => { if (!ready && alive) { ready = true; onReady?.(); } };
  tiles.once('load', drawn); const slow = setTimeout(drawn, 3500);   // a slow or missing connection never holds the search up

  // the places around, under the homes
  const places = PLACES.map((p, i) => L.marker(p.ll, { keyboard: false, zIndexOffset: -1000,
    icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pl" data-i="${i}"><button class="pl-pin" aria-label="${p.name}, ${KINDS[p.kind].name}">${KINDS[p.kind].svg}</button></div>` }) }).addTo(map));
  // zoomed far out they would only pile up on the homes, so they wait until the map is closer
  const crowd = () => el.classList.toggle('far', map.getZoom() < 12);
  map.on('zoomend viewreset load', crowd);
  map.whenReady(crowd);
  const spot = m => m.getElement()?.querySelector('.pl');

  ITEMS.forEach(d => {
    const html = `<div class="mk${d.match === 'district' ? ' rough' : ''}" data-id="${esc(d.id)}"><div class="pw"><button class="pp" aria-label="Xem ${esc(d.name)} trên bản đồ">${PIN(d.type)}<b class="more" hidden></b></button></div></div>`;
    pins[d.id] = L.marker(d.ll, { keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html }) }).addTo(map);
    if (!shown.has(d.id)) pin(d.id).style.display = 'none';
  });
  /* ---- pins that would cover each other ---- */
  /** Draws one pin for the homes that are close together at this zoom. Grouping follows the list's order, so it stays put while
   *  the pointer moves; the home being looked at, or else the group's first, lends the group its pin. */
  const group = () => {
    const z = map.getZoom(), cells = new Map(), made = [];
    for (const id of order) {
      const p = map.project(home(id).ll, z), cx = Math.floor(p.x / NEAR), cy = Math.floor(p.y / NEAR);
      let into = null;
      for (let x = cx - 1; x <= cx + 1 && !into; x++) for (let y = cy - 1; y <= cy + 1 && !into; y++) into = cells.get(x + ':' + y)?.find(g => g.p.distanceTo(p) < NEAR);
      if (into) { into.ids.push(id); continue; }
      const g = { p, ids: [id] }, key = cx + ':' + cy;
      if (cells.has(key)) cells.get(key).push(g); else cells.set(key, [g]);
      made.push(g);
    }
    groups.clear();
    const hidden = new Set();
    made.forEach(g => {
      const face = [lifted, focus].find(id => g.ids.includes(id)) ?? g.ids[0];
      groups.set(face, g.ids);
      g.ids.forEach(id => { if (id !== face) hidden.add(id); });
    });
    ITEMS.forEach(({ id }) => {
      const mk = pin(id), n = groups.get(id)?.length || 1, badge = mk.querySelector('.more');
      mk.style.visibility = hidden.has(id) ? 'hidden' : '';
      badge.hidden = n < 2; badge.textContent = n;
    });
  };
  // zooming in helps only if some of them would come apart at the closest zoom
  const splits = list => { const z = map.getMaxZoom(), first = map.project(home(list[0]).ll, z); return list.some(id => map.project(home(id).ll, z).distanceTo(first) >= NEAR); };
  const choose = list => {
    const box = document.createElement('div');
    box.className = 'stack'; box.setAttribute('aria-label', list.length + ' chỗ ở tại đây');
    list.forEach(id => {
      const d = home(id), b = document.createElement('button'), name = document.createElement('span'), price = document.createElement('b');
      b.type = 'button'; name.textContent = d.name; price.textContent = d.price; b.append(name, price);
      b.addEventListener('click', () => { map.closePopup(); focus = id; group(); onChoose(id); });
      box.append(b);
    });
    popup = L.popup({ closeButton: false, offset: [0, -36], minWidth: 240, maxWidth: 260, autoPanPaddingTopLeft: [room()[0], room()[1]], autoPanPaddingBottomRight: [room()[2], room()[3]] })
      .setLatLng(home(list[0]).ll).setContent(box).openOn(map);
  };
  const openGroup = list => {
    if (!splits(list)) { choose(list); return; }
    const [l, t, r, b] = room(), box = L.latLngBounds(list.map(id => home(id).ll));
    const zoom = Math.min(map.getMaxZoom(), Math.max(map.getZoom() + 1, map.getBoundsZoom(box, false, L.point(l + r, t + b))));
    const mid = map.project(box.getCenter(), zoom).add([(r - l) / 2, (b - t) / 2]);
    map.setView(map.unproject(mid, zoom), zoom, { animate: !reduce, ...GLIDE });
  };
  map.on('zoomend', group);

  const click = e => {
    const s = e.target.closest('.pl-pin'); if (s) { onSpotOpen(+s.parentNode.dataset.i); return; }
    const m = e.target.closest('.mk'); if (!m || e.target.closest('.tagp')) return;
    const list = groups.get(m.dataset.id);
    if (list?.length > 1) openGroup(list); else onPin(m.dataset.id);
  };
  // a marker and the card on it count as one thing under the pointer
  const over = e => { const m = e.pointerType !== 'touch' && e.target.closest('.mk,.pl'); if (!m || m.contains(e.relatedTarget)) return; if (m.matches('.pl')) { onSpot(+m.dataset.i); return; } if (e.target.closest('.pp')) { if (!(groups.get(m.dataset.id)?.length > 1)) onHover(m.dataset.id); } else if (e.target.closest('.tagp')) onStay(); };
  const out = e => { const m = e.pointerType !== 'touch' && e.target.closest('.mk,.pl'); if (m && !m.contains(e.relatedTarget)) onLeave(); };
  el.addEventListener('click', click); el.addEventListener('pointerover', over); el.addEventListener('pointerout', out);
  map.on('movestart zoomstart', () => onMove?.());
  map.on('click', e => onEmpty(!e.originalEvent.target.closest('.leaflet-marker-icon')));   // true: the bare map, no marker

  const drop = (id, delay = 0) => play(pp(id), [
    { transform: 'translateY(-46px) scale(.92,1.12)', opacity: 0, easing: CSS.heavy }, { transform: 'translateY(-12px) scale(.92,1.12)', opacity: 1, offset: .26, easing: 'linear' },
    { transform: 'translateY(4px) scale(1.2,.78)', offset: .4 }, { transform: 'translateY(-12px) scale(.9,1.12)', offset: .66, easing: CSS.out }, { transform: 'translateY(2px) scale(1.05,.96)', offset: .85 }, { transform: 'none' }
  ], { duration: 640, delay, fill: 'backwards' });
  const away = (id, delay = 0) => play(pp(id), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(.94,1.08)', opacity: 1, offset: .35 }, { transform: 'scale(.2)', opacity: 0 }], { duration: 260, delay, easing: CSS.heavy, fill: 'forwards' });

  group();

  return {
    map, pin, fit, drop,
    spot: i => spot(places[i]),
    /** Puts one home above the rest while its card shows beside an open one. */
    over: id => { lifted = id ?? null; group(); ITEMS.forEach(d => pins[d.id].setZIndexOffset(d.id === id ? 3000 : pin(d.id).classList.contains('on') ? 1000 : 0)); },
    /** Puts one place above everything while its card is open. */
    raise: i => places.forEach((m, k) => m.setZIndexOffset(k === i ? 2000 : -1000)),
    hop: id => play(pp(id), [{ transform: 'none' }, { transform: 'translateY(2px) scale(1.14,.88)', offset: .22 }, { transform: 'translateY(-12px) scale(.92,1.1)', offset: .55, easing: CSS.heavy }, { transform: 'translateY(1px) scale(1.06,.95)', offset: .82 }, { transform: 'none' }], { duration: 440, easing: CSS.out }),
    look: id => { focus = id; group(); ITEMS.forEach(d => { pin(d.id).classList.toggle('on', d.id === id); pins[d.id].setZIndexOffset(d.id === id ? 1000 : 0); }); },
    show(list) {
      const now = new Set(list);
      ITEMS.forEach(({ id }) => {
        if (now.has(id) === shown.has(id)) return;
        const p = pin(id);
        if (now.has(id)) { p.style.display = ''; drop(id, 60); return; }
        const a = away(id), hide = () => { if (!shown.has(id)) p.style.display = 'none'; a?.cancel(); };
        if (a) a.onfinish = hide; else p.style.display = 'none';
      });
      shown = now; order = list; if (popup) map.closePopup(popup); group();
    },
    /** Brings one home to the middle of the free part of the map. */
    center(id) { const [l, t, r, b] = room(), s = map.getSize(), p = map.latLngToContainerPoint(pins[id].getLatLng()); map.panBy([p.x - (l + (s.x - l - r) / 2), p.y - 20 - (t + (s.y - t - b) / 2)], { animate: !reduce, ...GLIDE }); },

    /* ---- arriving from the front page ---- */
    /** Its marker becomes ours, in the same frame and the same colour. */
    take(id) { focus = id; group(); const p = pin(id); p.classList.add('on', 'now'); p.offsetWidth; requestAnimationFrame(() => p.classList.remove('now')); },
    /** The map slides over with the cards that come in, until every home is in the open. The zoom is already right, so this is one calm move. */
    glide(list, ms) {
      const z = map.getZoom(), by = map.project(frame(list).center, z).subtract(map.project(map.getCenter(), z));
      map.panBy(by, { animate: !reduce, duration: ms / 1000, easeLinearity: .2 });
    },
    /** The other homes fade in, the nearest to `id` first. */
    spread(id, delay) {
      const c = map.latLngToContainerPoint(pins[id].getLatLng());
      places.forEach(m => { const p = map.latLngToContainerPoint(m.getLatLng()); play(spot(m), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: delay + Math.min(900, Math.hypot(p.x - c.x, p.y - c.y) * 1.5), easing: 'ease-out', fill: 'backwards' }); });
      shown.forEach(k => { if (k === id) return; const p = map.latLngToContainerPoint(pins[k].getLatLng()); play(pin(k), [{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: delay + Math.min(900, Math.hypot(p.x - c.x, p.y - c.y) * 1.5), easing: 'ease-out', fill: 'backwards' }); });
    },
    leave() { places.forEach(m => play(spot(m), [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' })); let i = 0; shown.forEach(id => away(id, Math.min(i++, 12) * 22)); },
    resize(list) { map.invalidateSize({ pan: false }); fit(list, false); },
    destroy() { alive = false; clearTimeout(slow); el.removeEventListener('click', click); el.removeEventListener('pointerover', over); el.removeEventListener('pointerout', out); map.remove(); }
  };
}
