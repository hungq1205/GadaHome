// Real listings from the backend, used when VITE_API_URL is set (npm run dev -- --mode real). Without it the site shows the samples.
// Cards carry no phone number or post text. Those are asked for only when a listing is opened.
import { useEffect, useState } from 'react';
import { bedsOf, priceText } from './rooms.js';

export const API = import.meta.env?.VITE_API_URL || '';
export const REAL = !!API;

const get = async path => { const res = await fetch(API + path); if (!res.ok) throw new Error(res.status); return res.json(); };
const day = iso => (iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'chưa rõ');

/** One card from the backend, under the names the site already uses. null = the post did not say. */
export function toItem(c) {
  const d = c.details || {}, name = c.address || c.district || 'Chưa rõ địa chỉ', photos = c.photos || [];
  const item = {
    id: c.id, type: c.kind, ll: [c.lat, c.lon], name, street: name, addr: c.district || 'Hà Nội', district: c.district || 'Chưa rõ quận', match: c.place_match,
    price_from: c.price_from, price_to: c.price_to, negotiable: c.negotiable, ask: c.price_from == null,
    price: priceText(c),
    area_m2: c.area_m2, m2: c.area_m2, bedrooms: c.bedrooms, layout: c.layout, bathrooms: c.bathrooms, floors: c.floors, floor: c.on_floor,
    furnishing: c.furnishing, building: c.building, car_access: c.car_access, motorbike_parking: c.motorbike_parking, elevator: c.elevator,
    private_bathroom: c.private_bathroom, landlord_free: c.landlord_free, pets: c.pets, yard: c.balcony_or_yard,
    washer: c.washer == null ? null : true, washer_shared: c.washer === 'shared', loft: c.layout === 'loft' ? true : null,
    private_kitchen: c.private_kitchen ?? null, parking_fee: c.parking_fee ?? null, contract_months: c.contract_months ?? null,
    lease_takeover: c.lease_takeover ?? null, short_stay: c.short_stay ?? null,
    max_people: d.max_people ?? null, electricity: d.electricity ?? null, water: d.water ?? null, water_per: d.water_per ?? null, internet: d.internet ?? null,
    posted: day(c.posted_at), images: photos, img: photos[0] || null,
  };
  item.n = bedsOf(item)?.n ?? null;
  return item;
}

/** The kinds the site can show. */
export const loadCards = async () => (await get('/cards')).cards.filter(c => c.kind === 'house' || c.kind === 'room').map(toItem);

/** The places around homes the backend shows, in the shape of the places data file. */
export const loadPlaceFile = () => get('/places');

/** Tells the owner something is wrong with a listing. Nothing changes until the owner has looked. */
export const report = async (id, reason) => {
  const res = await fetch(API + '/listings/' + id + '/report', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reason }) });
  if (!res.ok) throw new Error(res.status);
};

const opened = new Map();
/** The listing with its contact and original post. `state` is 'loading', 'ready' or 'failed' (then `retry` asks again). */
export function useListing(r) {
  const [, redraw] = useState(0), [tries, setTries] = useState(0);
  const id = REAL && r ? r.id : null, got = id ? opened.get(id) : null;
  useEffect(() => {
    if (!id || opened.get(id)?.state === 'ready') return;
    let alive = true;
    const done = value => { opened.set(id, value); if (alive) redraw(n => n + 1); };
    opened.delete(id);
    get('/listings/' + id).then(
      l => done({ state: 'ready', phones: l.contact.phones, contactUrl: l.contact.posterUrl || l.contact.postUrl, text: l.text }),
      () => done({ state: 'failed' }));
    return () => { alive = false; };
  }, [id, tries]);
  if (!id) return r && { ...r, state: 'ready' };
  return { ...r, state: 'loading', ...got, phone: got?.phones?.[0] ?? null, retry: () => { opened.delete(id); setTries(n => n + 1); } };
}
