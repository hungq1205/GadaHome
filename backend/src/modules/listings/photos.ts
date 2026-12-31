// Photo links only: nothing is downloaded. The only code that writes the media table.
import type pg from 'pg';

export interface Photo { page?: string | null; image?: string | null }

/** Facebook photo links carry their end of life in `oe`, as hexadecimal seconds. */
export const expiresAt = (url: string) => {
  const oe = url.match(/[?&]oe=([0-9a-f]{8})/i)?.[1];
  return oe ? new Date(parseInt(oe, 16) * 1000).toISOString() : null;
};

export async function addPhotos(db: pg.ClientBase, rawPostId: string, photos: Photo[]) {
  for (const [i, photo] of photos.entries()) {
    if (!photo.image) continue;
    await db.query('INSERT INTO media (raw_post_id, position, url, page_url, expires_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
      [rawPostId, i, photo.image, photo.page ?? null, expiresAt(photo.image)]);
  }
}

/** An update brings its own photos. With none, the old ones stay. */
export async function replacePhotos(db: pg.ClientBase, rawPostId: string, photos: Photo[]) {
  if (!photos.some(p => p.image)) return;
  await db.query('DELETE FROM media WHERE raw_post_id = $1', [rawPostId]);
  await addPhotos(db, rawPostId, photos);
}

/** SQL for the links that still work, for a query where the listing is `l`. Newest post first, at most 8. */
export const LIVE_LINKS = `ARRAY(SELECT m.url FROM listing_sources s JOIN media m USING (raw_post_id) JOIN raw_posts r ON r.id = s.raw_post_id
  WHERE s.listing_id = l.id AND (m.expires_at IS NULL OR m.expires_at > now())
  ORDER BY r.posted_at DESC NULLS LAST, r.id DESC, m.position LIMIT 8)`;
