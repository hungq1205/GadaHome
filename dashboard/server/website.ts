/**
 * The files the website reads for now, until the homes are in the database. Their shape is here and nowhere else: it is
 * what the backend answers, `cards.json` like GET /cards and `listings/<id>.json` like GET /listings/:id, so the site
 * can move to the backend without a change of names. They hold phone numbers, so they stay outside the repository.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listingId, toRecord } from "../../backend/src/modules/listings/store.ts";
import type { WebHome } from "../src/export.ts";

/** What the server knows of a crawled post, by `source:row`. */
export type Source = { text: string; url?: string | null; photos?: unknown[] };

const COLUMNS = ["address", "district", "price_from", "price_to", "negotiable", "area_m2", "bedrooms", "bathrooms", "floors", "on_floor", "furnishing",
  "private_bathroom", "washer", "elevator", "balcony_or_yard", "car_access", "motorbike_parking", "landlord_free", "pets", "layout", "building"];
const PHOTOS = 8;

/** A post with the same words as another is the same home posted again: only the newest is kept. */
export function website(homes: WebHome[], of: (key: string) => Source | undefined, photo: (link: unknown) => link is string) {
  const newest = new Map<string, { home: WebHome; post: Source }>();
  for (const home of homes) {
    const post = of(home.key);
    if (!post) continue;
    const same = `${home.unit}:${post.text.trim() || home.key}`, kept = newest.get(same);
    if (!kept || (home.posted ?? "") > (kept.home.posted ?? "")) newest.set(same, { home, post });
  }
  const listings = [...newest.values()].map(({ home, post }) => {
    const { phone, ...fields } = home.fields, split = home.key.lastIndexOf(":");
    const { columns, details, phones } = toRecord({ ...fields, type: home.kind, phones: phone ? String(phone).split(",").map((p) => p.trim()).filter(Boolean) : [] });
    const card = {
      id: listingId(home.key.slice(0, split), home.key.slice(split + 1), home.unit), kind: home.kind,
      ...Object.fromEntries(COLUMNS.map((c) => [c, columns[c] ?? null])), details, place_match: home.match, posted_at: home.posted,
      lat: home.lat, lon: home.lon, photos: (post.photos ?? []).filter(photo).slice(0, PHOTOS),
    };
    return { card, detail: { ...card, text: post.text, contact: { phones, posterUrl: null, postUrl: post.url ?? null } } };
  });
  return listings.sort((a, b) => (b.card.posted_at ?? "").localeCompare(a.card.posted_at ?? "") || a.card.id.localeCompare(b.card.id));
}

/** Replaces the files of the last time, so a home that is no longer published leaves no file behind. */
export function writeWebsite(folder: string, listings: ReturnType<typeof website>) {
  const own = { mode: 0o600 }, next = join(folder, "listings.new"), dir = join(folder, "listings");
  rmSync(next, { recursive: true, force: true });
  mkdirSync(next, { recursive: true, mode: 0o700 });
  for (const l of listings) writeFileSync(join(next, `${l.card.id}.json`), JSON.stringify(l.detail) + "\n", own);
  rmSync(dir, { recursive: true, force: true });
  renameSync(next, dir);
  writeFileSync(join(folder, "cards.json.new"), JSON.stringify({ cards: listings.map((l) => l.card) }) + "\n", own);
  renameSync(join(folder, "cards.json.new"), join(folder, "cards.json"));
}

/** What was last written there. */
export function written(folder: string) {
  const cards = join(folder, "cards.json");
  if (!existsSync(cards)) return { homes: 0, at: null, folder };
  return { homes: (JSON.parse(readFileSync(cards, "utf8")) as { cards: unknown[] }).cards.length, at: statSync(cards).mtimeMs, folder };
}
