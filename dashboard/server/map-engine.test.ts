/** The locator that asks the local map engine, on made-up answers in the engine's own form. */
import assert from "node:assert/strict";
import test from "node:test";
import { createEngineLocator, engineProblem } from "./map-engine.ts";

const f = (name: string, type: string, lat: number, lon: number, more = {}) => ({ geometry: { coordinates: [lon, lat] as [number, number] }, properties: { name, type, ...more } });
const PLACES: Record<string, ReturnType<typeof f>[]> = {
  "hoa bang": [f("Quán Hoa Bằng Lăng", "cafe", 21.0, 105.8), f("Phố Hoa Bằng", "street", 21.03, 105.79)],
  "5 hoa bang": [f("5 Phố Hoa Bằng", "house", 21.031, 105.791, { housenumber: "5", street: "Phố Hoa Bằng" })],
  "nguyen trai": [f("Đường Nguyễn Trãi", "street", 21.3, 105.6), f("Đường Nguyễn Trãi", "street", 20.995, 105.81)],
  "dinh cong": [f("Định Công", "suburb", 20.98, 105.83)],
};
const asked: string[] = [];
const locate = createEngineLocator("", async q => { asked.push(q); return PLACES[q] ?? []; });

test("a house number finds the house, and an alley number does not", async () => {
  assert.deepEqual(await locate("Số 5 Hoa Bằng, Cầu Giấy", null), { lat: 21.031, lon: 105.791, match: "building", name: "5 Phố Hoa Bằng" });
  asked.length = 0;
  assert.equal((await locate("Ngõ 5 Hoa Bằng", null)).match, "street");
  assert.deepEqual(asked, ["ngo 5 hoa bang", "hoa bang"]);
});
test("a name that only starts the same is not taken", async () => assert.equal((await locate("Phố Hoa Bằng", null)).name, "Phố Hoa Bằng"));
test("with a district, the same name in another part of the city is passed over", async () => assert.equal((await locate("Nguyễn Trãi", "Thanh Xuân")).lat, 20.995));
test("it goes from small to large, then to the district, then to nothing", async () => {
  assert.equal((await locate("Phố Không Có, Định Công", null)).match, "area");
  assert.equal((await locate("Phố Không Có", "Thanh Xuân")).match, "district");
  assert.deepEqual(await locate("Phố Không Có, Hà Nội", null), { lat: null, lon: null, match: "none", name: null });
  assert.equal((await locate(null, null)).match, "none");
});
test("an engine that does not answer is an error, not a missing place", async () => {
  await assert.rejects(createEngineLocator("", async () => { throw new Error("off"); })("Hoa Bằng", null));
});
test("DSH-24 Addresses stay on this computer: an address is never sent to another computer", async () => {
  await assert.rejects(createEngineLocator("http://maps.example")("Hoa Bằng", null), /this computer/);
  assert.match((await engineProblem("http://maps.example"))!.raw!, /this computer/);
});
test("DSH-35 The most exact point there is: else the district, a loose name counts when it can be one place only", async () => {
  const places: Record<string, ReturnType<typeof f>[]> = {
    "ba dinh": [f("Ba Đình", "suburb", 21.04, 105.83)],
    "bach khoa": [f("Bách Khoa Sport", "sports", 21.003, 105.847), f("Đại học Bách khoa Hà Nội", "university", 21.0056, 105.8433)],
    "my dinh": [f("Chợ Mỹ Đình", "marketplace", 21.03, 105.77), f("Bến xe Mỹ Đình", "transportation", 21.01, 105.78)],
    "nha xanh": [f("Nhà Xanh", "marketplace", 21.037, 105.783)],
  };
  const find = createEngineLocator("", async (q) => places[q] ?? []);
  assert.equal((await find("Ba Đình", null)).match, "district");
  assert.equal((await find("Số 1 ngõ lạ, Ba Đình", null)).name, "Ba Đình");
  assert.equal((await find("Phố Không Có", null)).match, "none");
  assert.equal((await find("Bách Khoa", null)).name, "Đại học Bách khoa Hà Nội");
  assert.equal((await find("Mỹ Đình", null)).match, "none");       // two places far apart: left to choose
  assert.equal((await find("đối diện chợ Nhà Xanh", null)).name, "Nhà Xanh");
});
test("an alley is found before its street, and a street in the city before a far place of the same name", async () => {
  const places: Record<string, ReturnType<typeof f>[]> = {
    "ngo 218 tay son": [f("Ngõ 218 Phố Tây Sơn", "street", 21.009, 105.8232)],
    "tay son": [f("Tây Sơn", "park", 20.92, 105.564), f("Vườn hoa Tây Sơn", "park", 21.027, 105.85), f("Tây Sơn", "street", 21.003, 105.82)],
  };
  const find = createEngineLocator("", async (q) => places[q] ?? []);
  assert.equal((await find("Ngõ 218 Phố Tây Sơn", null)).name, "Ngõ 218 Phố Tây Sơn");
  assert.equal((await find("Ngõ 999 Tây Sơn", null)).lat, 21.003);
  assert.equal((await find("Tây Sơn", null)).lat, 21.003);
});
