/** Nearby places, on made-up ones. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { keyOf } from "../src/places.ts";
import { addPlace, changePlace, load, places, placesApi, publishable, writePlaces } from "./places.ts";

const place = (source: string, id: string, name: string, more: object = {}) => ({ source, source_id: id, kind: "coffee", name, lat: 21.02, lon: 105.8, address: null, district: null, facts: {}, ...more });
function folder(t: { after: (f: () => void) => void }) {
  const dir = mkdtempSync(join(tmpdir(), "places-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const put = (dir: string, from: string, list: object[]) => writeFileSync(join(dir, `${from}.json`), JSON.stringify(list));

test("DSH-65 Nearby places can be corrected by hand: the corrections outlive an update", (t) => {
  const dir = folder(t), names = () => places(dir).map((p) => p.name).sort();
  put(dir, "osm", [place("osm", "node/1", "Cà phê Một"), place("osm", "node/2", "Hai", { lat: 21.03 })]);
  put(dir, "overture", [place("overture", "a", "Ca phe Mot", { address: "1 Ngõ Ví Dụ" }), place("overture", "b", "Ba", { lat: 21.04 })]);
  assert.deepEqual(names(), ["Ba", "Cà phê Một", "Hai"]);                       // the same café twice is taken once
  changePlace(dir, "osm:node/1", { name: "Một mới" });
  changePlace(dir, "osm:node/2", { shown: false });
  changePlace(dir, "overture:b", { into: "osm:node/1", district: "Cầu Giấy" } as never);
  const own = addPlace(dir, { kind: "gym", name: "Phòng tập", lat: 21.01, lon: 105.81 });
  assert.throws(() => changePlace(dir, "osm:node/1", { lat: 1 }), /point/);
  assert.throws(() => changePlace(dir, "osm:node/1", { into: "overture:b" }), /merged/);
  assert.throws(() => addPlace(dir, { kind: "gym", name: "", lat: 21, lon: 105.8 }), /name/);
  put(dir, "osm", [place("osm", "node/1", "Cà phê Một", { address: "2 Ngõ Ví Dụ" })]);     // an update, without the second one
  put(dir, "overture", []);
  const now = places(dir), one = now.find((p) => keyOf(p) === "osm:node/1")!;
  assert.deepEqual([one.name, one.address, one.edited], ["Một mới", "2 Ngõ Ví Dụ", true]);   // the change stays, the rest is new
  assert.equal(now.find((p) => keyOf(p) === "osm:node/2")!.shown, false);
  assert.deepEqual(publishable(dir).items.map((p) => keyOf(p)).sort(), ["osm:node/1", keyOf(own)].sort());    // not the hidden one, nor the merged one
});

test("DSH-66 The places file is written for the website: reading a map never loses the places", async (t) => {
  const dir = folder(t), web = folder(t), engine = folder(t);
  assert.equal(writePlaces(dir, web), null);                                    // nothing read: the website keeps what it had
  put(dir, "osm", [place("osm", "node/1", "Một")]);
  assert.equal(writePlaces(dir, web), 1);
  const file = JSON.parse(readFileSync(join(web, "places.json"), "utf8"));
  assert.deepEqual([file.format, file.version, file.places[0].source_id, file.places[0].shown], ["gada-places", 1, "node/1", true]);
  writeFileSync(join(dir, "places.parquet"), "x");
  const empty = async (_: string, args: string[]) => { writeFileSync(args.at(-1)!, "[]"); return "0"; };
  await assert.rejects(load(dir, "overture", false, engine, empty), /No place/);
  const api = placesApi(dir, async () => { throw new Error("The map is broken"); });
  await api("/collected/places/load", new URLSearchParams("source=osm"), "POST", async () => "");
  await new Promise((done) => setImmediate(done));
  const [, body] = await api("/collected/places", new URLSearchParams(), "GET", async () => "");
  const got = body as { places: unknown[]; sources: { osm: { busy: boolean; failed?: { why: string } } } };
  assert.deepEqual([got.places.length, got.sources.osm.busy, got.sources.osm.failed?.why], [1, false, "The map is broken"]);
});
