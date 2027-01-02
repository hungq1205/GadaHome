/** The owner's list, on a made-up one. */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { listed } from "./listed.ts";
import { addPlace, load, places } from "./places.ts";

const HOURS = JSON.stringify(Object.fromEntries(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((d) => [d, ["8 AM–9 PM"]])));
const row = (cid: string, name: string, categories: string, address: string, lat = 21.01, rating = "") =>
  [name, address, lat, 105.8, cid, categories, rating, rating && "12", HOURS].map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",");

async function made(t: { after: (f: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), "listed-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "hanoi_places.csv"), ["name,address,lat,lng,cid,categories,rating,reviews,hours",
    row("1", "Nhà thuốc Mẫu", "Pharmacy; Drug store", "10 P. Ví Dụ, Ba Đình, Hà Nội 10000, Vietnam", 21.035, "4.5"),
    row("2", "Nhà thuốc Mẫu", "Pharmacy", "10 P. Ví Dụ, Ba Đình, Hà Nội", 21.0351),
    row("3", "Văn phòng Thử", "Corporate office; Cafe", "20 P. Ví Dụ, Ba Đình, Hà Nội", 21.036)].join("\n"));
  await load(dir, "crawl", false);
  return dir;
}

test("DSH-67 A renter's places are taken from the owner's list: other kinds are left out, and one listed twice is one", async (t) => {
  const dir = await made(t);
  assert.deepEqual(places(dir).map((p) => [p.source, p.source_id, p.kind, p.address, p.facts.hours, p.facts.rating]),
    [["crawl", "1", "pharmacy", "10 P. Ví Dụ, Ba Đình, Hà Nội", "Daily 8 AM–9 PM", "4.5 (12)"]]);
});

test("DSH-68 A home with no more than a district gets a point from the list: marked by how close it is", async (t) => {
  const dir = await made(t), { better } = listed(dir);
  const none = { lat: null, lon: null, match: "none" as const, name: null }, district = { lat: 21.036, lon: 105.82, match: "district" as const, name: "Ba Đình" };
  const got = (address: string, spot: Parameters<typeof better>[0] = none) => { const s = better(spot, address, "Ba Đình"); return [s.match, s.lat]; };
  assert.deepEqual(got("20 phố Ví Dụ"), ["building", 21.036]);                  // an office's address counts too
  assert.deepEqual(got("24 vi du", district), ["street", 21.036]);              // an estimate, not the place
  assert.deepEqual(got("5 Không Có", district), ["district", 21.036]);
  assert.deepEqual(got("20 phố Ví Dụ", { ...district, match: "street" }), ["street", 21.036]);   // a closer answer stays
  addPlace(dir, { kind: "gym", name: "Phòng tập Mẫu", address: "9 phố Mới", lat: 21.032, lon: 105.82 });
  assert.deepEqual(got("9 phố Mới"), ["building", 21.032]);                     // what was added by hand is searched at once
});
