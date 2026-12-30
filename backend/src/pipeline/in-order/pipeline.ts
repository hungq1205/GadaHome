// The order of the steps for one post: keep it, record what was read, join a repost, else find each home a point,
// decide whether it shows, and store it. All of one post happens, or none of it.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { createLocator, type NameMap } from '../../locator/index.ts';
import { publishStatus } from '../../publish-rule/index.ts';
import { addListing, listingId, RENTAL_KINDS, seenAgain, type Unit } from '../../listing-store/index.ts';
import { addPhotos, type Photo } from '../../photos/index.ts';
import { isBlocked } from '../../reports/index.ts';

export interface Post {
  source: string; sourceId: string; url: string | null; group: string | null; poster: string | null; posterUrl: string | null;
  text: string; postedAt: string | null; photos: Photo[];
  kind: string; units: Unit[]; extractor: string;                  // what the extractor read from it
}
export interface Outcome { skipped: boolean; repost: boolean; published: number; review: number; blocked: number }

export const textHash = (s: string) => createHash('sha256').update(s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex');

export function createPipeline(db: pg.Pool, map: NameMap) {
  const locate = createLocator(map);
  return async function take(post: Post): Promise<Outcome> {
    const out = { skipped: false, repost: false, published: 0, review: 0, blocked: 0 };
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const hash = textHash(post.text);
      const first = (await client.query('SELECT id FROM raw_posts WHERE text_hash = $1 AND duplicate_of IS NULL ORDER BY id LIMIT 1', [hash])).rows[0]?.id ?? null;
      const inserted = await client.query(
        `INSERT INTO raw_posts (source, source_post_id, url, group_name, poster, poster_url, body, text_hash, posted_at, duplicate_of)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (source, source_post_id) DO NOTHING RETURNING id`,
        [post.source, post.sourceId, post.url, post.group, post.poster, post.posterUrl, post.text, hash, post.postedAt, first]);
      if (!inserted.rowCount) { await client.query('ROLLBACK'); return { ...out, skipped: true }; }
      const rawId = inserted.rows[0].id;
      await client.query('INSERT INTO extractions (raw_post_id, extractor, kind, output) VALUES ($1,$2,$3,$4)',
        [rawId, post.extractor, post.kind, JSON.stringify(post.units)]);
      await addPhotos(client, rawId, post.photos);
      if (first) {
        out.repost = true;
        for (const s of (await client.query('SELECT listing_id, unit FROM listing_sources WHERE raw_post_id = $1', [first])).rows) {
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [s.listing_id, rawId, s.unit]);
          await seenAgain(client, s.listing_id, post.postedAt);
        }
      } else {
        for (const [i, unit] of post.units.entries()) {
          if (!RENTAL_KINDS.has(String(unit.type))) continue;
          const spot = locate((unit.address as string) ?? null, (unit.district as string) ?? null);
          const phones = Array.isArray(unit.phones) ? unit.phones.map(String) : [];
          const blocked = await isBlocked(client, phones);
          const status = blocked ? 'hidden' : publishStatus({ pinned: spot.lat !== null, phones, posterUrl: post.posterUrl, postUrl: post.url });
          const id = listingId(post.source, post.sourceId, i);
          await addListing(client, id, unit, spot, status, post.postedAt);
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [id, rawId, i]);
          out[status === 'hidden' ? 'blocked' : status]++;
        }
      }
      await client.query('COMMIT');
      return out;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  };
}
