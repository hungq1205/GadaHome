// What the owner's dashboard reads: the posts, and how many were crawled. It changes nothing.
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { missing, type Unit } from '../listings/index.ts';
import { ownerOnly } from '../../shared/owner.ts';

const PAGE = 50;
export const STATUSES = ['all', 'published', 'review', 'expired', 'hidden', 'none'] as const;
type Status = (typeof STATUSES)[number];
// a group goes by its number, and by its name only while the number is not known
const KEY = "coalesce(s.group_id, s.group_name, '')";
// a post is shown once, with its copies: `p` is the first one
const COPIES = '(c.id = p.id OR c.duplicate_of = p.id)';
const REPORTED = 'EXISTS (SELECT 1 FROM reports o WHERE o.listing_id = l.id AND o.open)';
const LISTINGS = `FROM raw_posts c JOIN listing_sources ls ON ls.raw_post_id = c.id JOIN listings l ON l.id = ls.listing_id WHERE ${COPIES}`;
const IN: Record<Exclude<Status, 'all'>, string> = {
  published: `EXISTS (SELECT 1 ${LISTINGS} AND l.status = 'published')`,
  review: `EXISTS (SELECT 1 ${LISTINGS} AND (l.status = 'review' OR ${REPORTED}))`,
  expired: `EXISTS (SELECT 1 ${LISTINGS} AND l.status = 'expired')`,
  hidden: `EXISTS (SELECT 1 ${LISTINGS} AND l.status = 'hidden')`,
  none: `NOT EXISTS (SELECT 1 ${LISTINGS})`,
};
const plain = (sql: string) => `unaccent(lower(normalize(${sql})))`;

interface Filter { group?: string[]; q?: string }
function where({ group, q }: Filter, values: unknown[]) {
  const parts = ['p.duplicate_of IS NULL'];
  if (group?.length) parts.push(`EXISTS (SELECT 1 FROM raw_posts c JOIN sightings s ON s.raw_post_id = c.id WHERE ${COPIES} AND ${KEY} = ANY($${values.push(group)}))`);
  if (q?.trim()) parts.push(`${plain('p.body')} LIKE '%' || ${plain(`$${values.push(q.trim().replace(/[\\%_]/g, '\\$&'))}::text`)} || '%'`);
  return parts.join(' AND ');
}

/** What an update changed in the homes of a post. */
export function changes(from: Unit[], to: Unit[]) {
  const found: { unit: number; key: string; from: unknown; to: unknown }[] = [];
  for (let unit = 0; unit < Math.max(from.length, to.length); unit++) {
    const a = from[unit] ?? {}, b = to[unit] ?? {};
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) found.push({ unit, key, from: a[key] ?? null, to: b[key] ?? null });
  }
  return found;
}

export async function listPosts(db: pg.Pool, { status = 'all', before, ...filter }: Filter & { status?: Status; before?: string }) {
  const values: unknown[] = [], base = where(filter, values);
  const only = status === 'all' ? '' : ` AND ${IN[status]}`;
  let after = '';
  if (before) {
    const [at, id] = before.split('_');
    after = ` AND (p.last_seen_at, p.id) < (to_timestamp($${values.push(at)}::numeric / 1000000), $${values.push(id)}::bigint)`;
  }
  // the words shown are the newest: those of the copy that was updated last, else of the first post
  const { rows } = await db.query(
    `SELECT p.id::text, (extract(epoch FROM p.last_seen_at) * 1000000)::bigint::text || '_' || p.id AS mark, t.id AS shown, t.body AS text, t.url, t.posted_at, e.kind, e.output
     FROM raw_posts p
     JOIN LATERAL (SELECT c.* FROM raw_posts c WHERE ${COPIES} ORDER BY c.changed_at DESC NULLS LAST, c.id LIMIT 1) t ON true
     LEFT JOIN LATERAL (SELECT kind, output FROM extractions WHERE raw_post_id = t.id ORDER BY created_at DESC LIMIT 1) e ON true
     WHERE ${base}${only}${after} ORDER BY p.last_seen_at DESC, p.id DESC LIMIT ${PAGE + 1}`, values);
  const page = rows.slice(0, PAGE), ids = page.map(p => p.id);
  const [seen, listings, photos] = await Promise.all([
    db.query(
      `SELECT coalesce(c.duplicate_of, c.id)::text AS post, c.id AS raw, ${KEY} AS "group", s.seen_at AS at, s.kind, v.output AS was
       FROM raw_posts c JOIN sightings s ON s.raw_post_id = c.id LEFT JOIN post_versions v ON v.sighting_id = s.id
       WHERE coalesce(c.duplicate_of, c.id) = ANY($1::bigint[]) ORDER BY s.seen_at DESC, s.id DESC`, [ids]),
    db.query(
      `SELECT DISTINCT ON (post, min(ls.unit), l.id) coalesce(c.duplicate_of, c.id)::text AS post, min(ls.unit) AS unit, l.id::text, l.kind, l.status, l.phones, l.place_match,
         ST_Y(l.geom) AS lat, ST_X(l.geom) AS lon, l.details,
         to_jsonb(l) - '{id,kind,status,phones,place_match,geom,details,posted_at,created_at,updated_at}'::text[] AS fields,
         bool_or(c.poster_url IS NOT NULL OR c.url IS NOT NULL) AS linked,
         (SELECT array_agg(k) FROM overrides o, jsonb_object_keys(o.change) k WHERE o.listing_id = l.id) AS "byHand",
         (SELECT o.reason FROM reports o WHERE o.listing_id = l.id AND o.open ORDER BY (o.reason = 'remove') DESC, o.created_at LIMIT 1) AS report
       FROM raw_posts c JOIN listing_sources ls ON ls.raw_post_id = c.id JOIN listings l ON l.id = ls.listing_id
       WHERE coalesce(c.duplicate_of, c.id) = ANY($1::bigint[]) GROUP BY coalesce(c.duplicate_of, c.id), l.id ORDER BY post, min(ls.unit), l.id`, [ids]),
    db.query(
      `SELECT raw_post_id AS raw, url FROM media WHERE raw_post_id = ANY($1::bigint[]) AND (expires_at IS NULL OR expires_at > now()) ORDER BY raw_post_id, position`, [page.map(p => p.shown)]),
  ]);
  return {
    posts: page.map(({ mark: _, shown, output, ...p }) => {
      const next = new Map<string, Unit[]>([[shown, output ?? []]]);              // walking back in time: what each copy said after the sighting at hand
      return {
        ...p, kind: p.kind ?? 'other',
        photos: photos.rows.filter(m => m.raw === shown).map(m => m.url),
        seen: seen.rows.filter(s => s.post === p.id).map(({ post: _p, raw, was, ...s }) => {
          if (!was) return s;
          const to = next.get(raw);
          next.set(raw, was);
          return { ...s, changed: to ? changes(was, to) : [] };
        }),
        listings: listings.rows.filter(l => l.post === p.id).map(({ post: _p, linked, fields, details, ...l }) => ({
          ...l, byHand: l.byHand ?? [], fields: Object.fromEntries(Object.entries({ ...details, ...fields }).filter(([, v]) => v !== null)),
          missing: missing({ pinned: l.lat !== null, priced: (fields.price_from ?? fields.price_to) !== null, phones: l.phones, posterUrl: linked ? 'x' : null, postUrl: null }),
        })),
      };
    }),
    next: rows.length > PAGE ? page.at(-1)!.mark : null,
  };
}

/** How many posts each status holds, under the same groups and words. */
export async function countStatuses(db: pg.Pool, filter: Filter) {
  const values: unknown[] = [], base = where(filter, values);
  return (await db.query(
    `SELECT count(*)::int AS "all", ${Object.entries(IN).map(([k, sql]) => `(count(*) FILTER (WHERE ${sql}))::int AS "${k}"`).join(', ')} FROM raw_posts p WHERE ${base}`, values)).rows[0] as Record<Status, number>;
}

/** For each group: its newest name, what was crawled from `since` on, and how its listings stand now. A listing seen in two groups counts in both. */
export async function countSightings(db: pg.Pool, { since, until }: { since?: string; until?: string }) {
  const { rows } = await db.query(
    `WITH g AS (SELECT DISTINCT ON (${KEY}) ${KEY} AS "group", s.group_name AS name FROM sightings s ORDER BY ${KEY}, s.seen_at DESC),
       n AS (SELECT ${KEY} AS "group", ${['new', 'update', 'duplicate'].map(k => `count(*) FILTER (WHERE s.kind = '${k}')::int AS "${k}"`).join(', ')}
             FROM sightings s WHERE s.seen_at >= coalesce($1::timestamptz, '-infinity') AND s.seen_at < coalesce($2::timestamptz, 'infinity') GROUP BY 1),
       l AS (SELECT s."group", count(*) FILTER (WHERE l.status = 'published')::int AS published, count(*) FILTER (WHERE l.status = 'review' OR ${REPORTED})::int AS review
             FROM (SELECT DISTINCT ${KEY} AS "group", ls.listing_id FROM sightings s JOIN listing_sources ls USING (raw_post_id)) s JOIN listings l ON l.id = s.listing_id GROUP BY 1)
     SELECT g."group", g.name, ${['n.new', 'n.update', 'n.duplicate', 'l.published', 'l.review'].map(c => `coalesce(${c}, 0) AS "${c.slice(2)}"`).join(', ')}
     FROM g LEFT JOIN n USING ("group") LEFT JOIN l USING ("group") ORDER BY g.name NULLS LAST, g."group"`, [since ?? null, until ?? null]);
  return rows.map(r => ({ ...r, crawled: r.new + r.update + r.duplicate }));
}

/** The last days by the date in Hanoi, for the chosen groups: listings by how they stand now, posts by kind, and why listings wait. */
export async function overview(db: pg.Pool, group: string[] | undefined, days: number) {
  const values: unknown[] = [days], base = where({ group }, values);
  const day = "(p.last_seen_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date", first = "(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - $1::int + 1";
  const [byDay, kinds, waiting] = await Promise.all([
    db.query(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day, ${['published', 'review', 'hidden'].map(s => `coalesce(x.${s}, 0) AS ${s}`).join(', ')}
       FROM (SELECT ${first} + n AS day FROM generate_series(0, $1::int - 1) n) d LEFT JOIN (
         SELECT ${day} AS day, ${['published', 'review', 'hidden'].map(s => `count(DISTINCT l.id) FILTER (WHERE l.status = '${s}')::int AS ${s}`).join(', ')}
         FROM raw_posts p JOIN raw_posts c ON ${COPIES} JOIN listing_sources ls ON ls.raw_post_id = c.id JOIN listings l ON l.id = ls.listing_id
         WHERE ${base} AND ${day} >= ${first} GROUP BY 1) x USING (day) ORDER BY d.day`, values),
    db.query(
      `SELECT e.kind, count(*)::int AS posts FROM raw_posts p JOIN extractions e ON e.raw_post_id = p.id WHERE ${base} AND ${day} >= ${first} GROUP BY 1 ORDER BY 2 DESC`, values),
    db.query(
      `SELECT count(*)::int AS listings,
         count(*) FILTER (WHERE report IS NULL AND NOT pinned)::int AS location, count(*) FILTER (WHERE report IS NULL AND NOT priced)::int AS price,
         count(*) FILTER (WHERE report IS NULL AND NOT reachable)::int AS contact,
         ${['rented', 'wrong', 'scam', 'remove'].map(r => `count(*) FILTER (WHERE report = '${r}')::int AS ${r}`).join(', ')}
       FROM (SELECT l.id, l.geom IS NOT NULL AS pinned, coalesce(l.price_from, l.price_to) IS NOT NULL AS priced,
               cardinality(l.phones) > 0 OR bool_or(c.url IS NOT NULL OR c.poster_url IS NOT NULL) AS reachable,
               (SELECT o.reason FROM reports o WHERE o.listing_id = l.id AND o.open ORDER BY (o.reason = 'remove') DESC, o.created_at LIMIT 1) AS report, l.status
             FROM raw_posts p JOIN raw_posts c ON ${COPIES} JOIN listing_sources ls ON ls.raw_post_id = c.id JOIN listings l ON l.id = ls.listing_id
             WHERE $1::int > 0 AND ${base} GROUP BY l.id) x WHERE status = 'review' OR report IS NOT NULL`, values),
  ]);
  return { days: byDay.rows, kinds: kinds.rows, waiting: waiting.rows[0] };
}

export function postRoutes(app: FastifyInstance, db: pg.Pool, { token }: { token?: string }) {
  const guard = ownerOnly(app, token);
  if (!guard) return false;
  const group = { type: 'array', maxItems: 500, items: { type: 'string', maxLength: 300 } }, time = { type: 'string', format: 'date-time' };
  const query = (properties: object) => ({ preHandler: guard, schema: { querystring: { type: 'object', additionalProperties: false, properties } } });
  app.get('/owner/posts', query({ group, q: { type: 'string', maxLength: 100 }, status: { type: 'string', enum: [...STATUSES] }, before: { type: 'string', pattern: '^\\d{1,17}_\\d{1,18}$' } }),
    async request => {
      const filter = request.query as Filter & { status?: Status; before?: string };
      const [page, counts] = await Promise.all([listPosts(db, filter), filter.before ? undefined : countStatuses(db, filter)]);
      return { ...page, counts };
    });
  app.get('/owner/counts', query({ since: time, until: time }), async request => ({ groups: await countSightings(db, request.query as { since?: string; until?: string }) }));
  app.get('/owner/overview', query({ group, days: { type: 'integer', minimum: 1, maximum: 90 } }), async request => {
    const { group, days = 14 } = request.query as { group?: string[]; days?: number };
    return overview(db, group, days);
  });
  return true;
}
