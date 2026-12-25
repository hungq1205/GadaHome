// The map behind the search page: OpenStreetMap, the homes on it, and how the view moves. React owns everything that floats on top.
import L from 'leaflet';
import { CSS, play, reduce } from '../lib/motion.js';
import { homeIcon } from '../lib/homeIcons.js';
import { DATA, ITEMS } from './data.js';
import { KINDS, PLACES } from './places.js';

const CLOSE = 14.5;                 // the closest the map goes by itself
const GLIDE = { duration: .7, easeLinearity: .15 };
const PIN = type => `<span class="hs-pin"><span class="hs-pin-shadow"></span><span class="hs-pin-head"></span><span class="hs-pin-icon">${homeIcon(type)}</span></span>`;
const home = id => ITEMS.find(d => d.id === id);

/**
 * `ids`   the homes that match when the page starts
 * `room`  () => [left, top, right, bottom], how much of the map is covered on each side
 * `at`    { x, y } where the front page's marker lands; the first home is put exactly there. Without it the map frames all homes.
 */
export function createMap(el, { ids, room, at, onReady, onPin, onHover, onStay, onLeave, onEmpty, onSpot, onSpotOpen, onMove }) {
  let alive = true, shown = new Set(ids);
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
    const html = `<div class="mk" data-id="${d.id}"><div class="pw"><button class="pp" aria-label="Xem ${d.name} trên bản đồ">${PIN(d.type)}</button></div></div>`;
    pins[d.id] = L.marker(d.ll, { keyboard: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html }) }).addTo(map);
    if (!shown.has(d.id)) pin(d.id).style.display = 'none';
  });
  const click = e => { const s = e.target.closest('.pl-pin'); if (s) { onSpotOpen(+s.parentNode.dataset.i); return; } const m = e.target.closest('.mk'); if (m && !e.target.closest('.tagp')) onPin(m.dataset.id); };
  // a marker and the card on it count as one thing under the pointer
  const over = e => { const m = e.pointerType !== 'touch' && e.target.closest('.mk,.pl'); if (!m || m.contains(e.relatedTarget)) return; if (m.matches('.pl')) { onSpot(+m.dataset.i); return; } if (e.target.closest('.pp')) onHover(m.dataset.id); else if (e.target.closest('.tagp')) onStay(); };
  const out = e => { const m = e.pointerType !== 'touch' && e.target.closest('.mk,.pl'); if (m && !m.contains(e.relatedTarget)) onLeave(); };
  el.addEventListener('click', click); el.addEventListener('pointerover', over); el.addEventListener('pointerout', out);
  map.on('movestart zoomstart', () => onMove?.());
  map.on('click', e => onEmpty(!e.originalEvent.target.closest('.leaflet-marker-icon')));   // true: the bare map, no marker

  const drop = (id, delay = 0) => play(pp(id), [
    { transform: 'translateY(-46px) scale(.92,1.12)', opacity: 0, easing: CSS.heavy }, { transform: 'translateY(-12px) scale(.92,1.12)', opacity: 1, offset: .26, easing: 'linear' },
    { transform: 'translateY(4px) scale(1.2,.78)', offset: .4 }, { transform: 'translateY(-12px) scale(.9,1.12)', offset: .66, easing: CSS.out }, { transform: 'translateY(2px) scale(1.05,.96)', offset: .85 }, { transform: 'none' }
  ], { duration: 640, delay, fill: 'backwards' });
  const away = (id, delay = 0) => play(pp(id), [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(.94,1.08)', opacity: 1, offset: .35 }, { transform: 'scale(.2)', opacity: 0 }], { duration: 260, delay, easing: CSS.heavy, fill: 'forwards' });

  return {
    map, pin, fit, drop,
    spot: i => spot(places[i]),
    /** Puts one home above the rest while its card shows beside an open one. */
    over: id => ITEMS.forEach(d => pins[d.id].setZIndexOffset(d.id === id ? 3000 : pin(d.id).classList.contains('on') ? 1000 : 0)),
    /** Puts one place above everything while its card is open. */
    raise: i => places.forEach((m, k) => m.setZIndexOffset(k === i ? 2000 : -1000)),
    hop: id => play(pp(id), [{ transform: 'none' }, { transform: 'translateY(2px) scale(1.14,.88)', offset: .22 }, { transform: 'translateY(-12px) scale(.92,1.1)', offset: .55, easing: CSS.heavy }, { transform: 'translateY(1px) scale(1.06,.95)', offset: .82 }, { transform: 'none' }], { duration: 440, easing: CSS.out }),
    look: id => ITEMS.forEach(d => { pin(d.id).classList.toggle('on', d.id === id); pins[d.id].setZIndexOffset(d.id === id ? 1000 : 0); }),
    show(list) {
      const now = new Set(list);
      ITEMS.forEach(({ id }) => {
        if (now.has(id) === shown.has(id)) return;
        const p = pin(id);
        if (now.has(id)) { p.style.display = ''; drop(id, 60); return; }
        const a = away(id), hide = () => { if (!shown.has(id)) p.style.display = 'none'; a?.cancel(); };
        if (a) a.onfinish = hide; else p.style.display = 'none';
      });
      shown = now;
    },
    /** Brings one home to the middle of the free part of the map. */
    center(id) { const [l, t, r, b] = room(), s = map.getSize(), p = map.latLngToContainerPoint(pins[id].getLatLng()); map.panBy([p.x - (l + (s.x - l - r) / 2), p.y - 20 - (t + (s.y - t - b) / 2)], { animate: !reduce, ...GLIDE }); },

    /* ---- arriving from the front page ---- */
    /** Its marker becomes ours, in the same frame and the same colour. */
    take(id) { const p = pin(id); p.classList.add('on', 'now'); p.offsetWidth; requestAnimationFrame(() => p.classList.remove('now')); },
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
    leave() { places.forEach(m => play(spot(m), [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' })); let i = 0; shown.forEach(id => away(id, i++ * 22)); },
    resize(list) { map.invalidateSize({ pan: false }); fit(list, false); },
    destroy() { alive = false; clearTimeout(slow); el.removeEventListener('click', click); el.removeEventListener('pointerover', over); el.removeEventListener('pointerout', out); map.remove(); }
  };
}
