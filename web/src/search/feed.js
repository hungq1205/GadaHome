// Homes and places from the data files beside the site (docs/data-files.md), until it reads the database.
// Makeshift: one file holds every phone number and post text, so a site built with it must not be published.
import { PLACE_FACTS, checkHomes, checkPlaces } from '../../../backend/src/shared/feed.ts';
import { toItem } from './api.js';

/** The kinds the site can show. */
const SHOWN = new Set(['house', 'room']);

/** One home of the file as the site uses it. A home with no map point or no way to reach someone is left out. */
export function homeItems(file) {
  return checkHomes(file).items.flatMap(h => {
    const contactUrl = h.poster_url || h.post_url;
    if (!SHOWN.has(h.kind) || h.lat === null || !(h.phones.length || contactUrl)) return [];
    // the id goes into the page address, so it holds letters, digits, _ and - only
    const id = `${h.source}-${h.source_id}-${h.unit}`.replace(/[^\w-]/g, '-');
    return [{ ...toItem({ ...h, id, details: h }), phones: h.phones, phone: h.phones[0] ?? null, contactUrl, text: h.text }];
  });
}

/** One place of the file as the map uses it. Facts stand in the order its kind lists them; null = not known. */
export const placeItems = file => checkPlaces(file).items.filter(p => p.shown)
  .map(p => ({ kind: p.kind, ll: [p.lat, p.lon], name: p.name, area: p.district || p.address || '', facts: PLACE_FACTS[p.kind].map(k => p.facts[k] ?? null) }));

/** null when there is no such file. A file that is there and cannot be read throws. */
async function read(get, url) {
  const res = await get(url, { cache: 'no-store' });
  // a server without the file answers 404, or the site's own page
  if (res.status === 404 || res.headers.get('content-type')?.includes('text/html')) return null;
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

/**
 * What the files hold: `homes` and `places`, each null when the samples should stay.
 * Real homes are never shown beside sample places.
 */
export async function loadFiles(get = fetch) {
  const [h, p] = await Promise.all([read(get, './data/homes.json'), read(get, './data/places.json')]);
  const homes = h && homeItems(h);
  return { homes, places: p ? placeItems(p) : homes ? [] : null };
}
