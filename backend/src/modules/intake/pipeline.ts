// The order of the steps for one post: keep it, record what was read, join a repost, else find each home a point,
// decide whether it shows, and store it. A post seen before changes something only when its words changed.
// All of one post happens, or none of it.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { createLocator, type NameMap } from '../locator/index.ts';
import { addListing, addPhotos, listingId, publishStatus, RENTAL_KINDS, replacePhotos, rereadListing, restatus, seenAgain, type Photo, type Unit } from '../listings/index.ts';
import { isBlocked } from '../moderation/index.ts';

export interface Post {
  source: string; sourceId: string; url: string | null; group: string | null; poster: string | null; posterUrl: string | null;
  text: string; postedAt: string | null; photos: Photo[];
  kind: string; units: Unit[]; extractor: string;                  // what the extractor read from it
  groupId?: string | null;                                         // the source's own number for the group
  seenAt?: string | null;                                          // when it was crawled; now, when not given
}
export interface Outcome { skipped: boolean; repost: boolean; updated: boolean; published: number; review: number; blocked: number }

export const textHash = (s: string) => createHash('sha256').update(s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex');

export function createPipeline(db: pg.Pool, map: NameMap) {
  const locate = createLocator(map);
  return async function take(post: Post): Promise<Outcome> {
    const out = { skipped: false, repost: false, updated: false, published: 0, review: 0, blocked: 0 };
    const client = await db.connect();
    const known = { posterUrl: post.posterUrl, postUrl: post.url };
    const read = (unit: Unit) => ({
      spot: locate((unit.address as string) ?? null, (unit.district as string) ?? null),
      phones: Array.isArray(unit.phones) ? unit.phones.map(String) : [],
      priced: [unit.price_from, unit.price_to].some(p => typeof p === 'number' && p > 0),
    });
    const count = (status: string) => { out[status === 'hidden' ? 'blocked' : status as 'published' | 'review']++; };

    /** Gives the sighting's number, or null when this very crawl was taken before. */
    const sighting = async (rawId: string, kind: 'new' | 'update' | 'duplicate') => {
      const row = (await client.query(
        `INSERT INTO sightings (raw_post_id, group_id, group_name, seen_at, kind) VALUES ($1, $2, $3, coalesce($4::timestamptz, clock_timestamp()), $5)
         ON CONFLICT DO NOTHING RETURNING id, seen_at`, [rawId, post.groupId ?? null, post.group, post.seenAt ?? null, kind])).rows[0];
      if (row) await client.query('UPDATE raw_posts SET last_seen_at = greatest(last_seen_at, $2) WHERE id = $1 OR id = (SELECT duplicate_of FROM raw_posts WHERE id = $1)', [rawId, row.seen_at]);
      return row?.id ?? null;
    };
    const add = async (rawId: string, unit: Unit, i: number) => {
      const { spot, phones, priced } = read(unit);
      const status = (await isBlocked(client, phones)) ? 'hidden' : publishStatus({ pinned: spot.lat !== null, priced, phones, ...known });
      const id = listingId(post.source, post.sourceId, i);
      await addListing(client, id, unit, spot, status, post.postedAt);
      await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [id, rawId, i]);
      count(status);
    };

    const update = async (was: { id: string; body: string; kind: string; output: Unit[] }, hash: string) => {
      const seen = await sighting(was.id, 'update');
      if (!seen) return void (out.skipped = true);
      out.updated = true;
      await client.query('INSERT INTO post_versions (sighting_id, body, kind, output) VALUES ($1,$2,$3,$4)', [seen, was.body, was.kind, JSON.stringify(was.output)]);
      await client.query(
        `UPDATE raw_posts SET body = $2, text_hash = $3, changed_at = now(), url = coalesce($4, url), poster = coalesce($5, poster), poster_url = coalesce($6, poster_url),
           group_name = coalesce($7, group_name), group_id = coalesce($8, group_id), posted_at = greatest(posted_at, $9::timestamptz) WHERE id = $1`,
        [was.id, post.text, hash, post.url, post.poster, post.posterUrl, post.group, post.groupId ?? null, post.postedAt]);
      await client.query('DELETE FROM extractions WHERE raw_post_id = $1', [was.id]);
      await client.query('INSERT INTO extractions (raw_post_id, extractor, kind, output) VALUES ($1,$2,$3,$4)', [was.id, post.extractor, post.kind, JSON.stringify(post.units)]);
      await replacePhotos(client, was.id, post.photos);

      const link = (await client.query('SELECT url, poster_url FROM raw_posts WHERE id = $1', [was.id])).rows[0];
      const mine = new Map((await client.query('SELECT unit, listing_id::text FROM listing_sources WHERE raw_post_id = $1', [was.id])).rows.map(r => [r.unit, r.listing_id]));
      for (const [i, unit] of post.units.entries()) {
        if (!RENTAL_KINDS.has(String(unit.type))) continue;
        const id = mine.get(i);
        mine.delete(i);
        const back = id ?? listingId(post.source, post.sourceId, i);
        if (!id && !(await client.query('SELECT 1 FROM listings WHERE id = $1', [back])).rowCount) { await add(was.id, unit, i); continue; }
        if (!id) await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [back, was.id, i]);   // offered again
        const { before, after } = await rereadListing(client, back, unit, read(unit).spot, post.postedAt);
        const by = publishStatus({ ...after, posterUrl: link.poster_url, postUrl: link.url });
        // the owner may have published it without a price: that stays, as long as nothing more went missing
        const stays = before.status === 'published' && !before.priced && !after.priced && publishStatus({ ...after, priced: true, posterUrl: link.poster_url, postUrl: link.url }) === 'published';
        const status = before.status === 'hidden' || (await isBlocked(client, after.phones)) ? 'hidden' : stays ? 'published' : by;
        if (status !== before.status) await restatus(client, back, status);
        count(status);
      }
      // homes the post no longer offers, unless another post still does
      for (const [unit, id] of mine) {
        await client.query('DELETE FROM listing_sources WHERE raw_post_id = $1 AND unit = $2', [was.id, unit]);
        const left = await client.query("SELECT 1 FROM listings l WHERE l.id = $1 AND (l.status = 'hidden' OR EXISTS (SELECT 1 FROM listing_sources s WHERE s.listing_id = l.id))", [id]);
        if (!left.rowCount) await restatus(client, id, 'expired');
      }
    };

    try {
      await client.query('BEGIN');
      const hash = textHash(post.text);
      const was = (await client.query(
        `SELECT r.id, r.body, r.text_hash, e.kind, e.output, (SELECT max(seen_at) FROM sightings WHERE raw_post_id = r.id) >= $3::timestamptz AS newer
         FROM raw_posts r LEFT JOIN LATERAL (SELECT kind, output FROM extractions WHERE raw_post_id = r.id ORDER BY created_at DESC LIMIT 1) e ON true
         WHERE r.source = $1 AND r.source_post_id = $2 FOR UPDATE OF r`, [post.source, post.sourceId, post.seenAt ?? null])).rows[0];
      if (was) {
        // an older crawl taken in late never brings old words back
        if (was.text_hash === hash || was.newer) { await sighting(was.id, 'duplicate'); out.skipped = true; }
        else await update(was, hash);
        await client.query('COMMIT');
        return out;
      }
      const first = (await client.query('SELECT id FROM raw_posts WHERE text_hash = $1 AND duplicate_of IS NULL ORDER BY id LIMIT 1', [hash])).rows[0]?.id ?? null;
      const inserted = await client.query(
        `INSERT INTO raw_posts (source, source_post_id, url, group_name, group_id, poster, poster_url, body, text_hash, posted_at, duplicate_of, first_seen_at, last_seen_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, coalesce($12::timestamptz, now()), coalesce($12::timestamptz, now()))
         ON CONFLICT (source, source_post_id) DO NOTHING RETURNING id`,
        [post.source, post.sourceId, post.url, post.group, post.groupId ?? null, post.poster, post.posterUrl, post.text, hash, post.postedAt, first, post.seenAt ?? null]);
      if (!inserted.rowCount) { await client.query('ROLLBACK'); return { ...out, skipped: true }; }   // taken by someone else at this very moment
      const rawId = inserted.rows[0].id;
      await sighting(rawId, first ? 'duplicate' : 'new');
      await client.query('INSERT INTO extractions (raw_post_id, extractor, kind, output) VALUES ($1,$2,$3,$4)',
        [rawId, post.extractor, post.kind, JSON.stringify(post.units)]);
      await addPhotos(client, rawId, post.photos);
      if (first) {
        out.repost = true;
        for (const s of (await client.query('SELECT listing_id, unit FROM listing_sources WHERE raw_post_id = $1', [first])).rows) {
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [s.listing_id, rawId, s.unit]);
          await seenAgain(client, s.listing_id, post.postedAt);
        }
      } else for (const [i, unit] of post.units.entries()) if (RENTAL_KINDS.has(String(unit.type))) await add(rawId, unit, i);
      await client.query('COMMIT');
      return out;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  };
}
