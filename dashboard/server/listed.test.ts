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
    row("3", "Văn phòng Thử", "Corporate office; Cafe", "20 P. Ví Dụ, Ba Đình, Hà Nội", 21.036),
    // a street is placed by five addresses or more
    ...[2, 4, 6].map((n) => row(`v${n}`, `Văn phòng ${n}`, "Corporate office", `${n} P. Ví Dụ, Ba Đình, Hà Nội`, 21.0353))].join("\n"));
  await load(dir, "crawl", false);
  return dir;
}

test("DSH-67 A renter's places are taken from the owner's list: other kinds are left out, and one listed twice is one", async (t) => {
  const dir = await made(t);
  assert.deepEqual(places(dir).map((p) => [p.source, p.source_id, p.kind, p.address, p.facts.hours, p.facts.rating]),
    [["crawl", "1", "pharmacy", "10 P. Ví Dụ, Ba Đình, Hà Nội", "Daily 8 AM–9 PM", "4.5 (12)"]]);
});

test("DSH-68 The map search and the list answer as one: the list's numbers, the map's areas and streets", async (t) => {
  const dir = await made(t);
  const lanes = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Ngõ ${i} Đường Làng Mẫu`, [[21.06 + i / 10000, 105.78]] as [number, number][]]));
  const { better } = listed(dir, () => ({ streets: lanes, buildings: {}, places: {} }));
  const none = { lat: null, lon: null, match: "none" as const, name: null }, district = { lat: 21.036, lon: 105.82, match: "district" as const, name: "Ba Đình" };
  const got = (address: string, spot: Parameters<typeof better>[0] = none, where: string | null = "Ba Đình") => { const s = better(spot, address, where); return [s.match, s.lat]; };
  assert.deepEqual(got("20 phố Ví Dụ"), ["building", 21.036]);                  // an office's address counts too
  assert.deepEqual(got("24 vi du", district), ["street", 21.036]);              // an estimate, not the place
  assert.deepEqual(got("5 Không Có", district), ["district", 21.036]);
  const street = { lat: 21.0355, lon: 105.8, match: "street" as const, name: "Phố Ví Dụ" };
  assert.deepEqual(got("20 phố Ví Dụ", street), ["building", 21.036]);          // the map's street, the list's number
  assert.deepEqual(got("phố Ví Dụ", street), ["street", 21.0355]);              // without a number the map's answer stays
  assert.deepEqual(got("20 phố Ví Dụ", { ...street, match: "building" }), ["building", 21.0355]);
  assert.equal(got("Làng_Mẫu", none, null)[0], "area");                         // a neighbourhood the list does not cover
  addPlace(dir, { kind: "gym", name: "Phòng tập Mẫu", address: "9 phố Mới", lat: 21.032, lon: 105.82 });
  assert.deepEqual(got("9 phố Mới"), ["building", 21.032]);                     // what was added by hand is searched at once
});

test("DSH-69 A typed search forgives spelling: the closest names are offered, and a home is not placed by a guess", async (t) => {
  const dir = await made(t);
  const { better } = listed(dir, () => ({ streets: { "Phố Ví Dụ": [[21.0355, 105.8]] }, buildings: {}, places: {} }));
  const none = { lat: null, lon: null, match: "none" as const, name: null };
  const typed = (address: string) => {
    const all: { name: string; taken: boolean }[] = [];
    const s = better(none, address, null, undefined, all as Parameters<typeof better>[4], true);
    return [s.name, all.filter((c) => !c.taken).map((c) => c.name)];
  };
  assert.equal(typed("pho vii du")[0], "Phố Ví Dụ");                           // a letter too many
  assert.equal(typed("phovidu")[0], "Phố Ví Dụ");                              // run together
  assert.equal(typed("nha thuo ma")[0], "Nhà thuốc Mẫu");                      // half typed
  assert.equal(better(none, "nha thuo ma", null).match, "none");                // not asked in the search box
});

test("DSH-70 A numbered address is placed by its parts: the ngõ off the street first, and an estimate is not exact", async (t) => {
  const dir = await made(t);
  const roads = { "Phố Ví Dụ": [[21.0353, 105.8], [21.05, 105.8]], "Ngõ 132 Phố Ví Dụ": [[21.05, 105.801]] } as Record<string, [number, number][]>;
  const { better } = listed(dir, () => ({ streets: roads, buildings: {}, places: {} }));
  const street = { lat: 21.0355, lon: 105.8, match: "street" as const, name: "Phố Ví Dụ" };
  const s = better(street, "số 3 132/72 phố Ví Dụ", "Ba Đình");
  assert.deepEqual([s.match, s.name, s.lat], ["street", "Ngõ 132 Phố Ví Dụ", 21.05]);
});

test("DSH-71 An address Google Maps was asked about lands where it answered: not off a lane known on the street", async (t) => {
  const dir = await made(t);
  const said = (asked: string, name: string, lat: number) => ({ asked, district: "", name, address: name, lat, lon: 105.8 });
  writeFileSync(join(dir, "google.json"), JSON.stringify([said("5 Không Có", "5 P. Không Có", 21.07), said("số 3 132/72 phố Ví Dụ", "74 P. Ví Dụ", 21.08)]));
  const roads = { "Phố Ví Dụ": [[21.0353, 105.8], [21.05, 105.8]], "Ngõ 132 Phố Ví Dụ": [[21.05, 105.801]] } as Record<string, [number, number][]>;
  const { better } = listed(dir, () => ({ streets: roads, buildings: {}, places: {} }));
  const none = { lat: null, lon: null, match: "none" as const, name: null };
  assert.deepEqual([better(none, "5 Không Có", null).lat, better(none, "5 không có", "").match], [21.07, "building"]);
  assert.equal(better(none, "số 3 132/72 phố Ví Dụ", null).name, "Ngõ 132 Phố Ví Dụ");      // the lane wins
});

test("DSH-72 A place's name alone lands on the place: not when a number or a road is said", async (t) => {
  const { better } = listed(await made(t));
  const district = { lat: 21.036, lon: 105.82, match: "district" as const, name: "Ba Đình" };
  const got = (address: string) => { const s = better(district, address, "Ba Đình"); return [s.match, s.name]; };
  assert.deepEqual(got("NHÀ THUỐC MẪU - Ba Đình, Hà Nội"), ["building", "Nhà thuốc Mẫu"]);
  assert.notEqual(got("5 nhà thuốc mẫu")[1], "Nhà thuốc Mẫu");
  assert.notEqual(got("phố nhà thuốc mẫu")[1], "Nhà thuốc Mẫu");
});

test("DSH-73 An alley without its street is never matched: not by Google's answer, the list or the map", async (t) => {
  const dir = await made(t);
  const said = (asked: string, name: string, address: string) => ({ asked, district: "", name, address, lat: 21.07, lon: 105.8 });
  writeFileSync(join(dir, "google.json"), JSON.stringify([said("Ngõ 110", "Ng. 110 Đ. Khác", "Hà Nội"), said("Ngõ 59 Làng Mẫu", "Ngõ 59", "Hà Nội"), said("ngách 35 ngõ Mẫu Thử", "ngách 35", "Ng. Mẫu Thử, Hà Nội")]));
  addPlace(dir, { kind: "gym", name: "Phòng tập Mẫu", address: "9 phố Mới", lat: 21.032, lon: 105.82 });
  const { better } = listed(dir, () => ({ streets: { "Ngõ 110": [[21.05, 105.8]] }, buildings: {}, places: {} }));
  const none = { lat: null, lon: null, match: "none" as const, name: null }, street = { lat: 21.05, lon: 105.8, match: "street" as const, name: "Ngõ 110" };
  assert.equal(better(none, "Ngõ 110", null).match, "none");
  assert.deepEqual([better(street, "Ngõ 110", "Ba Đình").match, better(street, "Ngõ 110 quận Ba Đình", null).name], ["district", "Ba Đình"]);
  const all: { name: string }[] = [];
  assert.deepEqual([better(none, "ngõ 110", null, undefined, all as Parameters<typeof better>[4], true).match, all.length], ["none", 0]);
  assert.equal(better(none, "Ngõ 59 Làng Mẫu", null).match, "none");             // Google's answer does not say the street
  assert.equal(better(none, "ngách 35 ngõ Mẫu Thử", null).name, "ngách 35, Ng. Mẫu Thử");
});

// also: DSH-74 An alley alone is no name for a place
test("a nearby place called only an alley is left out, and such an address is left empty", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "listed-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const place = (source_id: string, name: string, address: string) => ({ source: "osm", source_id, kind: "coffee", name, lat: 21 + Number(source_id) / 100, lon: 105.8, address, district: null, facts: {} });
  writeFileSync(join(dir, "osm.json"), JSON.stringify([place("1", "Ngõ 77", "34 Ng. 77 P. Ví Dụ"), place("2", "Quán Mẫu", "1 Ngõ 48"), place("3", "50", "5 P. Ví Dụ")]));
  assert.deepEqual(places(dir).map((p) => [p.name, p.address]), [["Quán Mẫu", null], ["50", "5 P. Ví Dụ"]]);
});
