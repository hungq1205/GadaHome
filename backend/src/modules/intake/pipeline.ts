// The order of the steps for one post: keep it, record what was read, join a repost, else find each home a point,
// decide whether it shows, and store it. All of one post happens, or none of it.
import { createHash } from 'node:crypto';
import type pg from 'pg';
import { createLocator, type NameMap, type Spot } from '../locator/index.ts';
import { addListing, addPhotos, forgetCorrections, listingId, publishStatus, removeListing, removePhotos, RENTAL_KINDS, saveListing, seenAgain, type Photo, type Unit } from '../listings/index.ts';
import { isBlocked } from '../moderation/index.ts';

export interface Post {
  source: string; sourceId: string; url: string | null; group: string | null; poster: string | null; posterUrl: string | null;
  text: string; postedAt: string | null; photos: Photo[];
  kind: string; units: Unit[]; extractor: string;                  // what the extractor read from it
  /** For each unit, when already known: its position in the post and its map point. Else its place in the list, and located here. */
  at?: { unit: number; spot: Spot }[];
  /** Written by the person on this site: never joined to another post with the same words, and a later version replaces its words, photos and the owner's corrections. */
  own?: boolean;
  /** Wait for the owner, even when the publish rule would show it. */
  hold?: boolean;
}
export interface Outcome { skipped: boolean; repost: boolean; updated: boolean; published: number; review: number; blocked: number }

export const textHash = (s: string) => createHash('sha256').update(s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex');

/** Takes a post back: its homes, words and photo links are deleted. */
export async function withdraw(db: pg.Pool, source: string, sourceId: string) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const raw = (await client.query('SELECT id FROM raw_posts WHERE source = $1 AND source_post_id = $2', [source, sourceId])).rows[0];
    if (raw) {
      for (const s of (await client.query('SELECT listing_id FROM listing_sources WHERE raw_post_id = $1', [raw.id])).rows) await removeListing(client, s.listing_id);
      await client.query('DELETE FROM raw_posts WHERE id = $1', [raw.id]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export function createPipeline(db: pg.Pool, map: NameMap) {
  const locate = createLocator(map);
  /** `update`: a post already taken gets its homes written again from what is given, instead of being left alone. */
  return async function take(post: Post, { update = false } = {}): Promise<Outcome> {
    const out = { skipped: false, repost: false, updated: false, published: 0, review: 0, blocked: 0 };
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      // an own post's words are no one else's repost, so its mark comes from where it is from
      const hash = textHash(post.own ? `${post.source}\n${post.sourceId}` : post.text);
      const first = (await client.query('SELECT id FROM raw_posts WHERE text_hash = $1 AND duplicate_of IS NULL ORDER BY id LIMIT 1', [hash])).rows[0]?.id ?? null;
      const inserted = await client.query(
        `INSERT INTO raw_posts (source, source_post_id, url, group_name, poster, poster_url, body, text_hash, posted_at, duplicate_of)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (source, source_post_id) DO NOTHING RETURNING id`,
        [post.source, post.sourceId, post.url, post.group, post.poster, post.posterUrl, post.text, hash, post.postedAt, first]);
      let rawId: string = inserted.rows[0]?.id, joins: string | null = first;
      if (!inserted.rowCount) {
        const kept = update && (await client.query('SELECT id, duplicate_of FROM raw_posts WHERE source = $1 AND source_post_id = $2', [post.source, post.sourceId])).rows[0];
        if (!kept) { await client.query('ROLLBACK'); return { ...out, skipped: true }; }
        rawId = kept.id;
        joins = kept.duplicate_of;
        out.updated = true;
        // the words stay as they were first collected
        await client.query(`UPDATE raw_posts SET last_seen_at = now(), url = coalesce($2, url), poster_url = coalesce($3, poster_url),
          posted_at = coalesce($4::timestamptz, posted_at) WHERE id = $1`, [rawId, post.url, post.posterUrl, post.postedAt]);
        if (post.own) {                                                // the writer's new words and photos take the old ones' place
          await client.query('UPDATE raw_posts SET body = $2 WHERE id = $1', [rawId, post.text]);
          await removePhotos(client, rawId);
          for (const s of (await client.query('SELECT listing_id FROM listing_sources WHERE raw_post_id = $1', [rawId])).rows) await forgetCorrections(client, s.listing_id);
        }
      }
      await client.query(`INSERT INTO extractions (raw_post_id, extractor, kind, output) VALUES ($1,$2,$3,$4)
        ON CONFLICT (raw_post_id, extractor) DO UPDATE SET kind = excluded.kind, output = excluded.output`,
        [rawId, post.extractor, post.kind, JSON.stringify(post.units)]);
      await addPhotos(client, rawId, post.photos);
      if (joins && !out.updated) {
        out.repost = true;
        for (const s of (await client.query('SELECT listing_id, unit FROM listing_sources WHERE raw_post_id = $1', [joins])).rows) {
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [s.listing_id, rawId, s.unit]);
          await seenAgain(client, s.listing_id, post.postedAt);
        }
      }
      // a repost only renews the first post's homes, unless what is given is to be written: then it is the newer word on them
      if (!joins || update) {
        for (const [i, unit] of post.units.entries()) {
          if (!RENTAL_KINDS.has(String(unit.type))) continue;
          const number = post.at?.[i].unit ?? i;
          const spot = post.at?.[i].spot ?? locate((unit.address as string) ?? null, (unit.district as string) ?? null);
          const phones = Array.isArray(unit.phones) ? unit.phones.map(String) : [];
          const blocked = await isBlocked(client, phones);
          const status = blocked ? 'hidden' : post.hold ? 'review' : publishStatus({ pinned: spot.lat !== null, phones, posterUrl: post.posterUrl, postUrl: post.url });
          const id: string | undefined = joins
            ? (await client.query('SELECT listing_id FROM listing_sources WHERE raw_post_id = $1 AND unit = $2', [rawId, number])).rows[0]?.listing_id
            : listingId(post.source, post.sourceId, number);
          if (!id) continue;                                          // the first post had no home in this place
          if (joins || out.updated) await saveListing(client, id, unit, spot, status, post.postedAt);
          else await addListing(client, id, unit, spot, status, post.postedAt);
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [id, rawId, number]);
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
