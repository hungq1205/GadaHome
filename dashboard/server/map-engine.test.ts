/** The locator that asks the local map engine, on made-up answers in the engine's own form. */
import assert from "node:assert/strict";
import test from "node:test";
import type { Candidate } from "../../backend/src/modules/locator/index.ts";
import { createEngineLocator, engineProblem } from "./map-engine.ts";

const f = (name: string, type: string, lat: number, lon: number, more = {}) => ({ geometry: { coordinates: [lon, lat] as [number, number] }, properties: { name, type, ...more } });
const asked: string[] = [];
const engine = (...places: ReturnType<typeof f>[]) => createEngineLocator("", "both", async (q) => { asked.push(q); return places; });

test("the whole address is asked for, as written", async () => {
  asked.length = 0;
  await engine()("Số 5 ngõ 72 Hoa Bằng, gần chợ, Cầu Giấy", null);
  assert.deepEqual(asked, ["Số 5 ngõ 72 Hoa Bằng, gần chợ, Cầu Giấy"]);
});
test("the longest name written in the address wins, and a place said to be near it does not", async () => {
  const find = engine(f("Chợ Cầu Giấy", "marketplace", 21.035, 105.79), f("Ngõ 72 Phố Hoa Bằng", "street", 21.03, 105.795), f("Hoa Bằng", "street", 21.029, 105.79));
  assert.equal((await find("ngõ 72 Hoa Bằng, gần chợ Cầu Giấy", null)).name, "Ngõ 72 Phố Hoa Bằng");
});
test("a house number and its street find the house", async () => {
  const find = engine(f("5 Phố Hoa Bằng", "house", 21.031, 105.791, { housenumber: "5", street: "Phố Hoa Bằng" }));
  assert.equal((await find("Số 5 Hoa Bằng, Cầu Giấy", null)).match, "building");
});
test("with a district, the same name in another part of the city is passed over", async () => {
  const find = engine(f("Đường Nguyễn Trãi", "street", 21.3, 105.6), f("Đường Nguyễn Trãi", "street", 20.995, 105.81));
  assert.equal((await find("Nguyễn Trãi", "Thanh Xuân")).lat, 20.995);
  assert.equal((await find("Nguyễn Trãi", null)).lat, 20.995);
});
test("an engine that does not answer is an error, not a missing place", async () => {
  await assert.rejects(createEngineLocator("", "both", async () => { throw new Error("off"); })("Hoa Bằng", null));
});
test("DSH-24 Addresses stay on this computer: an address is never sent to another computer", async () => {
  await assert.rejects(createEngineLocator("http://maps.example")("Hoa Bằng", null), /this computer/);
  assert.match((await engineProblem("http://maps.example"))!.raw!, /this computer/);
});
test("DSH-35 The most exact point there is: else the district, and a part of a name only when it can be one place", async () => {
  assert.equal((await engine(f("Ba Đình", "suburb", 21.04, 105.83))("Ba Đình", null)).match, "district");
  assert.equal((await engine()("Số 1 ngõ lạ, Ba Đình", null)).name, "Ba Đình");
  assert.equal((await engine()("Phố Không Có", null)).match, "none");
  assert.equal((await engine()("Phố Không Có", "Thanh Xuân")).match, "district");
  assert.equal((await engine(f("Bách Khoa Sport", "sports", 21.003, 105.847), f("Đại học Bách khoa Hà Nội", "university", 21.0056, 105.8433))("Bách Khoa", null)).name, "Đại học Bách khoa Hà Nội");
  assert.equal((await engine(f("Chợ Mỹ Đình", "marketplace", 21.03, 105.77), f("Bến xe Mỹ Đình", "transportation", 21.01, 105.78))("Mỹ Đình", null)).match, "none");
});
test("a house number is not read as the name of a numbered street", async () => {
  const find = engine(f("Đường số 10", "street", 21.1, 105.8), f("Đường Láng", "street", 21.02, 105.81));
  assert.equal((await find("số 10 đường Láng", null)).name, "Đường Láng");
  assert.equal((await find("đường số 10", null)).name, "Đường số 10");
});
test("a house number the map lacks takes the engine's estimate on that street", async () => {
  const find = engine(f("Đường Thụy Khuê", "street", 21.044, 105.819), f("Gần số 207 Đường Thụy Khuê", "house", 21.0435, 105.82, { near: true }));
  assert.equal((await find("số 211 Thuỵ Khuê", null)).name, "Gần số 207 Đường Thụy Khuê");
});

test("DSH-29 The address search can be tried: the chosen result comes first and each other says why it lost", async () => {
  const find = engine(f("Đường số 9", "street", 21.08, 105.89), f("Chợ Ví Dụ", "marketplace", 21.03, 105.8), f("Cầu Đuống", "street", 21.07, 105.9), f("Phố Ví Dụ", "street", 21.031, 105.8));
  const all: Candidate[] = [];
  assert.equal((await find("đường Ví Dụ", null, undefined, all)).name, "Phố Ví Dụ");
  assert.deepEqual(all.map((c) => [c.name, c.taken, c.why]), [
    ["Phố Ví Dụ", true, "The whole address is this name"],
    ["Chợ Ví Dụ", false, "Phố Ví Dụ matches the address better"],
    ["Đường số 9", false, "Its name is not in the address"],
    ["Cầu Đuống", false, "Its name is not in the address"],                // "Đuống" is not "đường"
  ]);
});
