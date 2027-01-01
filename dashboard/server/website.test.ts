/** The files the website reads, on made-up posts. */
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { putCollected } from "../src/collected.ts";
import { db } from "../src/data.ts";
import { websiteHomes } from "../src/export.ts";
import { website, writeWebsite, written } from "./website.ts";

test("DSH-63 The website's files are made from the published homes: the newest copy of a post, phones only in a home's own file", (t) => {
  const spot = { lat: 21, lon: 105.8, match: "street" as const, name: "x" };
  const given = (key: string, kind: string, price: number | null, posted: string) => ({ key, kind, text: "same words", group: "g", group_name: "", group_id: "", url: "https://f.example/1", poster: null, photos: 0,
    collected: ["2027-01-01", ""] as [string, string], posted: [posted, "10:00"] as [string, string], units: [{ address: "x", price_from: price, phones: ["0900000000"], private_kitchen: true, spot }] });
  putCollected({ posts: [given("s:1", "room", 2_000_000, "2026-12-30"), given("s:2", "room", 2_000_000, "2027-01-01"), given("s:3", "room", null, "2027-01-01"), given("s:4", "wanted", 1, "2027-01-01")] }, ["2027-01-01", "15:00"]);
  const homes = websiteHomes(db.posts);                                       // not the one with no price, nor the wanted one
  assert.deepEqual(homes.map((h) => h.key).sort(), ["s:1", "s:2"]);
  const listings = website(homes, () => ({ text: "same words", url: "https://f.example/1", photos: ["https://a.fbcdn.net/1.jpg", "http://elsewhere/2.jpg"] }), (l): l is string => String(l).startsWith("https://a."));
  const dir = mkdtempSync(join(tmpdir(), "web-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeWebsite(dir, listings);
  const read = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"));
  const [card] = read("cards.json").cards, detail = read(`listings/${card.id}.json`);
  assert.deepEqual([read("cards.json").cards.length, card.price_from, card.posted_at, card.details.private_kitchen, card.photos, "phones" in card, card.bedrooms], [1, 2_000_000, "2027-01-01T10:00:00+07:00", true, ["https://a.fbcdn.net/1.jpg"], false, null]);
  assert.deepEqual([detail.text, detail.contact.phones, detail.contact.postUrl], ["same words", ["0900000000"], "https://f.example/1"]);
  assert.equal(JSON.stringify(read("cards.json")).includes("0900000000"), false);
  writeWebsite(dir, []);                                                      // no home left: no file of one stays behind
  assert.deepEqual([written(dir).homes, readdirSync(join(dir, "listings")), existsSync(join(dir, "listings.new"))], [0, [], false]);
});
