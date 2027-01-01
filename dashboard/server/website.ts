/**
 * The homes file the website reads for now, until it reads the database. Its shape and check are the project's own, in
 * `backend/src/shared/feed.ts` and docs/data-files.md. It holds phone numbers and post text, so it stays out of the repository.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkHomes, HOMES_FORMAT, VERSION } from "../../backend/src/shared/feed.ts";
import type { WebHome } from "../src/export.ts";

/** What the server knows of a crawled post, by `source:row`. */
export type Source = { text: string; url?: string | null; photos?: unknown[] };

/** A post's own id when its link has one, so a home keeps it however it is crawled again. Otherwise where it was collected to. */
function idOf(key: string, url?: string | null) {
  const id = url?.match(/facebook\.com\/groups\/[^/]+\/(?:posts|permalink)\/(\d+)/)?.[1], at = key.lastIndexOf(":");
  return id ? { source: "facebook", source_id: id } : { source: key.slice(0, at).replace(/[^\w.-]/g, "-").slice(0, 40), source_id: key.slice(at + 1) };
}

/** A post with the same words as another is the same home posted again: only the newest is kept. */
export function website(homes: WebHome[], of: (key: string) => Source | undefined, photo: (link: unknown) => link is string) {
  const newest = new Map<string, { home: WebHome; post: Source }>();
  for (const home of homes) {
    const post = of(home.key);
    if (!post) continue;
    const same = `${home.unit}:${post.text.trim() || home.key}`, kept = newest.get(same);
    if (!kept || (home.posted ?? "") > (kept.home.posted ?? "")) newest.set(same, { home, post });
  }
  const entries = [...newest.values()].map(({ home, post }) => {
    const { phone, ...facts } = home.fields;
    return {
      ...facts, ...idOf(home.key, post.url), unit: home.unit, kind: home.kind, lat: home.lat, lon: home.lon, place_match: home.match, posted_at: home.posted,
      post_url: post.url ?? null, poster_url: null, group: home.group, poster: home.poster, text: post.text,
      phones: phone ? String(phone).split(",").map((p) => p.trim()).filter(Boolean) : [], photos: (post.photos ?? []).filter(photo),
    };
  });
  const { items, rejected } = checkHomes({ format: HOMES_FORMAT, version: VERSION, homes: entries });
  return {
    homes: items.sort((a, b) => (b.posted_at ?? "").localeCompare(a.posted_at ?? "")),
    rejected: rejected.map((r) => ({ home: `${entries[r.at].source} ${entries[r.at].source_id}, home ${entries[r.at].unit + 1}`, why: r.why })),
  };
}

const FILE = "homes.json";
/** The whole set, every time: the website shows what the file holds. */
export function writeWebsite(folder: string, homes: ReturnType<typeof website>["homes"]) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${FILE}.new`), JSON.stringify({ format: HOMES_FORMAT, version: VERSION, homes }) + "\n", { mode: 0o600 });
  renameSync(join(folder, `${FILE}.new`), join(folder, FILE));
}

/** What was last written there. */
export function written(folder: string) {
  const file = join(folder, FILE);
  if (!existsSync(file)) return { homes: 0, at: null, file };
  return { homes: (JSON.parse(readFileSync(file, "utf8")) as { homes: unknown[] }).homes.length, at: statSync(file).mtimeMs, file };
}
