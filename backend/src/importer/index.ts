// Puts already collected and already read posts into the database. Safe to run again: posts it has seen are skipped.
//   node src/importer/index.ts [extractions.json] [collected-posts.json] [map-names.json]
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import type pg from 'pg';
import { connect } from '../shared/db.ts';
import { createLocator, type NameMap } from '../locator/index.ts';
import { publishStatus } from '../publish-rule/index.ts';
import { addListing, listingId, RENTAL_KINDS, seenAgain, type Unit } from '../listing-store/index.ts';

export interface Extraction { source: string; source_row: number; posted_at?: string | null; kind: string; listings?: Unit[]; text: string }
export interface Collected {
  source: string; source_row: number; group?: string; poster?: string; poster_id?: string; id?: string; url?: string;
  posted_at?: string; collected_at?: string; photos?: { page?: string; image?: string }[];
}

export const textHash = (s: string) => createHash('sha256').update(s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()).digest('hex');
/** Facebook photo links carry their end of life in `oe`, as hexadecimal seconds. */
export const expiresAt = (url: string) => {
  const oe = url.match(/[?&]oe=([0-9a-f]{8})/i)?.[1];
  return oe ? new Date(parseInt(oe, 16) * 1000).toISOString() : null;
};
const date = (s?: string | null) => (s && !Number.isNaN(Date.parse(s)) ? s : null);

export async function importPosts(db: pg.Pool, extractions: Extraction[], collected: Collected[], map: NameMap, extractor = 'label') {
  const locate = createLocator(map);
  const extra = new Map(collected.map(p => [`${p.source}:${p.source_row}`, p]));
  const count = { posts: 0, skipped: 0, reposts: 0, published: 0, review: 0 };
  // oldest first, so the first post of a repeated text owns the listing
  const ordered = [...extractions].sort((a, b) => Date.parse(date(a.posted_at) ?? '') - Date.parse(date(b.posted_at) ?? '') || 0);
  for (const post of ordered) {
    const more = extra.get(`${post.source}:${post.source_row}`);
    const source = more?.id ? 'facebook' : post.source;
    const sourceId = more?.id ?? String(post.source_row);
    const posterUrl = more?.poster_id ? `https://www.facebook.com/profile.php?id=${more.poster_id}` : null;
    const postedAt = date(post.posted_at ?? more?.posted_at);
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const hash = textHash(post.text);
      const first = (await client.query('SELECT id FROM raw_posts WHERE text_hash = $1 AND duplicate_of IS NULL ORDER BY id LIMIT 1', [hash])).rows[0]?.id ?? null;
      const inserted = await client.query(
        `INSERT INTO raw_posts (source, source_post_id, url, group_name, poster, poster_url, body, text_hash, posted_at, duplicate_of)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (source, source_post_id) DO NOTHING RETURNING id`,
        [source, sourceId, more?.url ?? null, more?.group ?? null, more?.poster ?? null, posterUrl, post.text, hash, postedAt, first]);
      if (!inserted.rowCount) { await client.query('ROLLBACK'); count.skipped++; continue; }
      const rawId = inserted.rows[0].id;
      count.posts++;
      await client.query('INSERT INTO extractions (raw_post_id, extractor, kind, output) VALUES ($1,$2,$3,$4)',
        [rawId, extractor, post.kind, JSON.stringify(post.listings ?? [])]);
      for (const [i, photo] of (more?.photos ?? []).entries()) {
        if (photo.image) await client.query('INSERT INTO media (raw_post_id, position, url, page_url, expires_at) VALUES ($1,$2,$3,$4,$5)',
          [rawId, i, photo.image, photo.page ?? null, expiresAt(photo.image)]);
      }
      if (first) {
        count.reposts++;
        const same = (await client.query('SELECT listing_id, unit FROM listing_sources WHERE raw_post_id = $1', [first])).rows;
        for (const s of same) {
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [s.listing_id, rawId, s.unit]);
          await seenAgain(client, s.listing_id, postedAt);
        }
      } else {
        for (const [i, unit] of (post.listings ?? []).entries()) {
          if (!RENTAL_KINDS.has(String(unit.type))) continue;
          const spot = locate((unit.address as string) ?? null, (unit.district as string) ?? null);
          const phones = Array.isArray(unit.phones) ? unit.phones.map(String) : [];
          const status = publishStatus({ pinned: spot.lat !== null, phones, posterUrl, postUrl: more?.url ?? null });
          const id = listingId(source, sourceId, i);
          await addListing(client, id, unit, spot, status, postedAt);
          await client.query('INSERT INTO listing_sources (listing_id, raw_post_id, unit) VALUES ($1,$2,$3)', [id, rawId, i]);
          count[status]++;
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  return count;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const here = (p: string) => new URL(p, import.meta.url);
  const [a, b, c] = process.argv.slice(2);
  const read = async (path: string | URL) => JSON.parse(await readFile(path, 'utf8'));
  const db = connect();
  const count = await importPosts(db,
    await read(a ?? here('../../../extractor/labels/extractions-621.json')),
    await read(b ?? here('../../../crawler/merged/facebook-posts-merged.json')),
    await read(c ?? here('../../../extractor/address-rules/geo.json')));
  console.log(count);
  await db.end();
}
