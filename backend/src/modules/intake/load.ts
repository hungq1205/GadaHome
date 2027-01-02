// Puts a homes data file into the database, through the same steps as any post. A newer file updates.
import type pg from 'pg';
import { checkHomes, type Home } from '../../shared/feed.ts';
import { createPipeline, type Post } from './pipeline.ts';

const NOT_FACTS = ['source', 'source_id', 'unit', 'kind', 'lat', 'lon', 'place_match', 'posted_at', 'post_url', 'poster_url', 'group', 'poster', 'text', 'photos'];

/** The homes of one post, as the pipeline takes a post. */
function toPost(homes: Home[]): Post {
  const [first] = homes;
  return {
    source: first.source, sourceId: first.source_id, url: first.post_url, group: first.group, poster: first.poster, posterUrl: first.poster_url,
    text: first.text, postedAt: first.posted_at, photos: first.photos.map(image => ({ image })), kind: first.kind, extractor: 'data-file',
    units: homes.map(home => ({ type: home.kind, ...Object.fromEntries(Object.entries(home).filter(([k]) => !NOT_FACTS.includes(k))) })),
    at: homes.map(h => ({ unit: h.unit, spot: { lat: h.lat, lon: h.lon, match: h.place_match, name: null } })),
  };
}

export async function loadHomes(db: pg.Pool, file: unknown) {
  const { items, rejected } = checkHomes(file);
  const take = createPipeline(db, { streets: {}, buildings: {}, places: {} });     // every point comes with the file
  const posts = new Map<string, Home[]>();
  for (const home of items) {
    const key = `${home.source}\n${home.source_id}`;
    posts.set(key, [...(posts.get(key) ?? []), home]);
  }
  // oldest first, so the first post of a repeated text owns the listing
  const ordered = [...posts.values()].sort((a, b) => (Date.parse(a[0].posted_at ?? '') || 0) - (Date.parse(b[0].posted_at ?? '') || 0));
  const count = { added: 0, updated: 0, skipped: 0, reposts: 0, published: 0, review: 0, blocked: 0, failed: [] as { source_id: string; why: string }[], rejected };
  for (const homes of ordered) {
    try {
      const done = await take(toPost(homes), { update: true });
      if (done.skipped) { count.skipped++; continue; }
      count[done.updated ? 'updated' : 'added']++;
      if (done.repost) count.reposts++;
      count.published += done.published;
      count.review += done.review;
      count.blocked += done.blocked;
    } catch (error) {
      count.failed.push({ source_id: homes[0].source_id, why: (error as Error).message });
    }
  }
  return count;
}
