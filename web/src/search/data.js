// Listings (houses from houses.js, rooms from rooms.js). Coordinates are approximate.
import { HOUSES } from './houses.js';
import { ROOMS } from './rooms.js';
export const DATA = HOUSES;
export const ITEMS = [...DATA, ...ROOMS];
/** Swaps the samples for real listings. Called once, before the first drawing. */
export function useReal(items) {
  DATA.splice(0, DATA.length, ...items.filter(d => d.type === 'house'));
  ITEMS.splice(0, ITEMS.length, ...items);
}
const FEATS = { a: { pet: 1, yard: 1 }, b: { yard: 1 }, c: { pet: 1, yard: 1 }, e: { yard: 1 } };
const furnished = d => d.furnishing === 'full' || d.furnishing === 'basic';
const parks = d => !!d.motorbike_parking || (!!d.car_access && d.car_access !== 'none');

export const img = h => (!h ? 'none' : h.startsWith('http') ? `url("${h}")` : `url(./assets/${h}.jpg)`);
export const cost = d => parseFloat(d.price.replace(',', '.'));
export const money = n => String(n).replace('.', ',') + ' triệu';
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// the price slider of each kind of home, in triệu: how far it goes, and where it starts
export const RANGE = { house: { min: 10, max: 40, lo: 10, hi: 25 }, room: { min: 1, max: 15, lo: 1, hi: 15 } };
/** The range for the kinds ticked (none ticked means all). Two kinds share one wide open range, so neither hides the other. */
export function rangeOf(types = []) {
  const of = (types.length ? types : Object.keys(RANGE)).map(t => RANGE[t]).filter(Boolean);
  if (of.length < 2) return of[0] || RANGE.house;
  const min = Math.min(...of.map(r => r.min)), max = Math.max(...of.map(r => r.max));
  return { min, max, lo: min, hi: max };
}
export const DEFAULT_FILTERS = { types: ['house'], room: null, am: {}, lo: RANGE.house.lo, hi: RANGE.house.hi, q: '' };

// Amenities are ticked per kind of home ("room:washer"), so a tick only narrows its own kind.
// The plain words of the text boxes ("thú cưng", "sân vườn") stand for every kind that has them.
const WORDS = { pet: ['house', 'room'], furn: ['house', 'room'], yard: ['house'], park: ['house'] };
export const spread = am => Object.fromEntries(Object.entries(am).flatMap(([k, v]) => (WORDS[k] ? WORDS[k].map(t => [t + ':' + k, v]) : [[k, v]])));
const HAS = {
  house: { car: d => !!d.car_access && d.car_access !== 'none', moto: d => d.motorbike_parking === true, lift: d => d.elevator === true, furn: furnished,
    park: parks, pet: d => d.pets === true || !!FEATS[d.id]?.pet, yard: d => d.yard === true || !!FEATS[d.id]?.yard },
  room: { bath: r => r.private_bathroom === true, loft: r => r.loft === true, washer: r => r.washer === true, key: r => r.landlord_free === true,
    pet: r => r.pets === true, furn: furnished }
};
const fits = (am, d) => Object.entries(HAS[d.type]).every(([k, has]) => !am[d.type + ':' + k] || has(d));

const found = (q, d) => plain(q).split(/\s+/).every(w => plain(d.name + ' ' + d.addr).includes(w));
const beds = (f, d) => f.room === null || (f.room === '4+' ? d.n >= 4 : d.n === Number(f.room));
// A home with no price only shows while no price is asked for. A slider pushed to its end sets no limit on that side.
function priced(f, d) {
  const { min, max } = rangeOf(f.types), low = f.lo <= min, high = f.hi >= max;
  return d.price_from == null ? low && high : (low || (d.price_to || d.price_from) / 1e6 >= f.lo) && (high || d.price_from / 1e6 <= f.hi);
}
export const matches = (f, d) => (!f.types.length || f.types.includes(d.type)) && beds(f, d) && fits(spread(f.am), d) && priced(f, d) && found(f.q, d);
