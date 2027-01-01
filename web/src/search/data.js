// Listings (houses from houses.js, rooms from rooms.js). Coordinates are approximate.
import { HOUSES } from './houses.js';
import { ROOMS } from './rooms.js';
import { RANGE, rangeOf } from '../lib/ranges.js';
import { holds, plain } from '../lib/plain.js';
export { RANGE, rangeOf };
export const DATA = HOUSES;
export const ITEMS = [...DATA, ...ROOMS];
let swapped = false;
/** True once real homes stand in place of the samples. */
export const isReal = () => swapped;
/** Swaps the samples for real listings. Called once, before the first drawing. */
export function useReal(items) {
  swapped = true;
  DATA.splice(0, DATA.length, ...items.filter(d => d.type === 'house'));
  ITEMS.splice(0, ITEMS.length, ...items);
}
const FEATS = { a: { pet: 1, yard: 1 }, b: { yard: 1 }, c: { pet: 1, yard: 1 }, e: { yard: 1 } };
const furnished = d => d.furnishing === 'full' || d.furnishing === 'basic';
const parks = d => !!d.motorbike_parking || (!!d.car_access && d.car_access !== 'none');

export const img = h => (!h ? 'none' : h.startsWith('http') ? `url("${h}")` : `url(./assets/${h}.jpg)`);

export const DEFAULT_FILTERS = { types: ['house'], room: null, am: {}, lo: RANGE.house.lo, hi: RANGE.house.hi, places: [], q: '' };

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

// `places` (a street, a district) must stand as whole words. `q`, words that were not understood, may still be half typed.
function found({ places, q }, d) {
  const text = d.name + ' ' + d.addr;
  return places.every(p => holds(text, p)) && plain(q).split(/\s+/).every(w => plain(text).includes(w));
}
const beds = (f, d) => f.room === null || (f.room === '4+' ? d.n >= 4 : d.n === Number(f.room));
// A home with no price only shows while no price is asked for. A slider pushed to its end sets no limit on that side.
function priced(f, d) {
  const { min, max } = rangeOf(f.types), low = f.lo <= min, high = f.hi >= max;
  return d.price_from == null ? low && high : (low || (d.price_to || d.price_from) / 1e6 >= f.lo) && (high || d.price_from / 1e6 <= f.hi);
}
export const matches = (f, d) => (!f.types.length || f.types.includes(d.type)) && beds(f, d) && fits(spread(f.am), d) && priced(f, d) && found(f, d);
