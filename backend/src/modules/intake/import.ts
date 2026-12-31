// Turns already collected and already read posts into what the Pipeline takes. Safe to run again: posts with the same words are skipped.
import type pg from 'pg';
import type { NameMap } from '../locator/index.ts';
import type { Unit } from '../listings/index.ts';
import { createPipeline } from './pipeline.ts';

export interface Extraction { source: string; source_row: number; posted_at?: string | null; kind: string; listings?: Unit[]; text: string }
export interface Collected {
  source: string; source_row: number; group?: string; group_id?: string; poster?: string; poster_id?: string; id?: string; url?: string;
  posted_at?: string; collected_at?: string; photos?: { page?: string; image?: string }[];
}

const date = (s?: string | null) => (s && !Number.isNaN(Date.parse(s)) ? s : null);

export async function importPosts(db: pg.Pool, extractions: Extraction[], collected: Collected[], map: NameMap, extractor = 'label') {
  const take = createPipeline(db, map);
  const extra = new Map(collected.map(p => [`${p.source}:${p.source_row}`, p]));
  const count = { posts: 0, skipped: 0, reposts: 0, updates: 0, published: 0, review: 0, blocked: 0 };
  // oldest first, so the first post of a repeated text owns the listing
  const when = (p: Extraction) => Date.parse(date(p.posted_at ?? extra.get(`${p.source}:${p.source_row}`)?.posted_at) ?? '') || 0;   // undated counts as oldest
  const ordered = [...extractions].sort((a, b) => when(a) - when(b));
  for (const post of ordered) {
    const more = extra.get(`${post.source}:${post.source_row}`);
    const done = await take({
      source: more?.id ? 'facebook' : post.source,
      sourceId: more?.id ?? String(post.source_row),
      url: more?.url ?? null, group: more?.group ?? null, groupId: more?.group_id ?? null, seenAt: date(more?.collected_at), poster: more?.poster ?? null,
      posterUrl: more?.poster_id ? `https://www.facebook.com/profile.php?id=${more.poster_id}` : null,
      text: post.text, postedAt: date(post.posted_at ?? more?.posted_at), photos: more?.photos ?? [],
      kind: post.kind, units: post.listings ?? [], extractor,
    });
    if (done.skipped) { count.skipped++; continue; }
    count.posts++;
    if (done.repost) count.reposts++;
    if (done.updated) count.updates++;
    count.published += done.published;
    count.review += done.review;
    count.blocked += done.blocked;
  }
  return count;
}
