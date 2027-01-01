/** The files the website reads, on made-up posts. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkHomes } from "../../backend/src/shared/feed.ts";
import { putCollected } from "../src/collected.ts";
import { db } from "../src/data.ts";
import { websiteHomes } from "../src/export.ts";
import { website, writeWebsite, written } from "./website.ts";

test("DSH-63 The website's files are made from the published homes: the newest copy of a post, in the agreed shape", (t) => {
  const spot = { lat: 21, lon: 105.8, match: "street" as const, name: "x" };
  const given = (key: string, kind: string, price: number | null, posted: string) => ({ key, kind, text: "same words", group: "g", group_name: "", group_id: "", url: "https://f.example/1", poster: null, photos: 0,
    collected: ["2027-01-01", ""] as [string, string], posted: [posted, "10:00"] as [string, string], units: [{ address: "x", price_from: price, phones: ["0900000000"], private_kitchen: true, spot }] });
  putCollected({ posts: [given("s:1", "room", 2_000_000, "2026-12-30"), given("s:2", "room", 2_000_000, "2027-01-01"), given("s:3", "room", null, "2027-01-01"), given("s:4", "wanted", 1, "2027-01-01")] }, ["2027-01-01", "15:00"]);
  const homes = websiteHomes(db.posts);                                       // not the one with no price, nor the wanted one
  assert.deepEqual(homes.map((h) => h.key).sort(), ["s:1", "s:2"]);
  const made = website(homes, () => ({ text: "same words", url: "https://www.facebook.com/groups/1/posts/77", photos: ["https://a.fbcdn.net/1.jpg", "https://elsewhere/2.jpg"] }), (l): l is string => String(l).startsWith("https://a."));
  const dir = mkdtempSync(join(tmpdir(), "web-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeWebsite(dir, made.homes);
  const file = JSON.parse(readFileSync(join(dir, "homes.json"), "utf8")), [h] = file.homes;
  assert.deepEqual([file.format, file.version, file.homes.length, made.rejected], ["gada-homes", 1, 1, []]);
  assert.deepEqual([h.source, h.source_id, h.unit, h.price_from, h.posted_at, h.private_kitchen, h.phones, h.photos], ["facebook", "77", 0, 2_000_000, "2027-01-01T10:00:00+07:00", true, ["0900000000"], ["https://a.fbcdn.net/1.jpg"]]);
  assert.deepEqual(checkHomes(file).rejected, []);
  assert.equal(websiteHomes(db.posts, new Set(["0900000000"])).length, 0);      // a blocked number never reaches the file
  writeWebsite(dir, []);
  assert.equal(written(dir).homes, 0);
});
