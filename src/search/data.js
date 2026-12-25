// Listings (houses from houses.js, rooms from rooms.js). Coordinates are approximate.
import { HOUSES } from './houses.js';
import { ROOMS } from './rooms.js';
export const DATA = HOUSES;
export const ITEMS = [...DATA, ...ROOMS];
const FEATS = { a: { pet: 1, yard: 1 }, b: { yard: 1 }, c: { pet: 1, yard: 1 }, e: { yard: 1 } };
const furnished = d => d.furnishing === 'full' || d.furnishing === 'basic';
const parks = d => !!d.motorbike_parking || (!!d.car_access && d.car_access !== 'none');

export const img = h => (h ? `url(./assets/${h}.jpg)` : 'none');
export const cost = d => parseFloat(d.price.replace(',', '.'));
export const money = n => String(n).replace('.', ',') + ' triệu';
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// the price slider of each kind of home, in triệu: how far it goes, and where it starts
export const RANGE = { house: { min: 10, max: 40, lo: 10, hi: 25 }, room: { min: 1, max: 15, lo: 1, hi: 15 } };
export const rangeOf = type => RANGE[type] || RANGE.house;
export const DEFAULT_FILTERS = { type: 'house', room: null, am: {}, lo: RANGE.house.lo, hi: RANGE.house.hi, q: '' };
const found = (q, d) => plain(q).split(/\s+/).every(w => plain(d.name + ' ' + d.addr).includes(w));
const beds = (f, d) => f.room === null || (f.room === '4+' ? d.n >= 4 : d.n === Number(f.room));
function roomMatches(f, r) {
  const { min, max } = RANGE.room, any = f.lo <= min && f.hi >= max;   // a room with no price only shows while no price is asked for
  return beds(f, r) && (!f.am.pet || r.pets === true) && (!f.am.furn || furnished(r))
    && (r.price_from == null ? any : (r.price_to || r.price_from) / 1e6 >= f.lo && r.price_from / 1e6 <= f.hi) && found(f.q, r);
}
export const matches = (f, d) => d.type === 'room' ? f.type === 'room' && roomMatches(f, d) : f.type === 'house'
  && beds(f, d)
  && (!f.am.park || parks(d)) && (!f.am.furn || furnished(d))
  && ['pet', 'yard'].every(k => !f.am[k] || !!(FEATS[d.id] || {})[k])
  && cost(d) >= f.lo && cost(d) <= f.hi
  && found(f.q, d);
