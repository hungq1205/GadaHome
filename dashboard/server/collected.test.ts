/** Joining the collected posts with what was read from them, on made-up ones. */
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createLocator } from "../../backend/src/modules/locator/index.ts";
import { keepChanges, putCollected } from "../src/collected.ts";
import { asText, type Detail } from "../../backend/src/shared/detail.ts";
import { canPublish, collected, db, defsFor, doubts, FIELDS, queueOf, readRows, unsure } from "../src/data.ts";
import { collectedIn, toCSV, toExport } from "../src/export.ts";
import { changes } from "../src/shared.ts";
import { merge } from "./state.ts";
import { type Collected, corrected, expand, joined, type Label, labelFiles, serveCollected } from "./collected.ts";

const locate = createLocator({ streets: { "Phố Trần Vỹ": [[21.04, 105.775]] }, buildings: {}, places: {} });
const room = { type: "room", address: "Trần Vỹ", price_from: 3000000, phones: ["0900000001"] };
const posts: Collected[] = [
  { source: "crawl-2026-12-23-group1", source_row: 1, group: "Nhóm mẫu A", text: "a", photo_count: 3 },
  { source: "extension-2026-12-24", source_row: 1, group: "Nhóm mẫu B", poster: "Người Mẫu", url: "https://www.facebook.com/groups/123456/posts/9/", collected_at: "2026-12-24T03:21:53.642Z", photos: [{}, {}], more_photos: 1, text: "b" },
];
const labels: Label[] = [
  { source: "crawl-2026-12-23-group1", source_row: 1, kind: "room", posted_at: "2026-12-22T23:30:00+07:00", text: "Phòng ở Trần Vỹ, 0900000001", listings: [room, { ...room, price_from: "5x" }, { ...room, address: null }] },
  { source: "extension-2026-12-24", source_row: 1, kind: "wanted", text: "Cần tìm phòng", listings: [{ type: "wanted", budget: { to: 3000000 }, phones: [] }] },
  { source: "crawl-2026-12-24-group1", source_row: 7, kind: "house", posted_at: "2026-11-09T17:31:00+07:00", text: "Nhà cũ", listings: [{ ...room, type: "house", phones: [] }] },
];
const load = () => putCollected(joined(posts, labels, locate), ["2026-12-31", "15:00"]);
const by = (text: string) => db.posts.find((p) => p.text.startsWith(text))!;

test("DSH-18 Collected posts stay on the computer: each post gets its readings, its group, its days and a place on the map", () => {
  load();
  assert.equal(db.posts.length, 3);
  const p = by("Phòng");
  assert.deepEqual([p.day, p.time, p.posted, p.photos], [8, "", { day: 9, time: "23:30" }, 3]);
  assert.deepEqual(p.listings.map((l) => [l.status, l.match, l.f.price_from.raw]), [["Published", "Street", undefined], ["Review", "Street", "5x"], ["Review", "None", undefined]]);
  assert.deepEqual(p.listings[0].at, [21.04, 105.775]);
  assert.equal(p.segs.map((s) => s.t).join(""), p.text);
  assert.deepEqual(p.segs.filter((s) => s.key).map((s) => [s.key, s.t]), [["address", "Trần Vỹ"], ["phone", "0900000001"]]);
  const w = by("Cần");
  assert.deepEqual([w.day, w.time, w.photos, w.listings.length, w.read], [7, "10:21", 3, 0, [{ budget: { to: 3000000 }, phones: [] }]]);
  assert.equal(db.groups.find((g) => g.name === "Nhóm mẫu B")!.fid, "123456");
  assert.equal(db.accounts.length, 0);
  assert.equal(by("Nhà").listings[0].status, "Expired", "written more than 30 days ago");
  assert.equal(collected(14).total, 3);
});
test("they can be exported, by the day they were collected", () => {
  load();
  assert.equal(collectedIn(db.posts, { from: "2026-12-23", to: "2026-12-23" }).length, 1);
  const csv = toCSV(db.posts.map(toExport));
  assert.match(csv, /2026-12-22 23:30/); assert.match(csv, /0900 000 001/); assert.match(csv, /Người Mẫu/);
  assert.equal(csv.trim().split("\r\n").length, 1 + 3 + 1 + 1);
});
test("DSH-31 Every device sees the same: the schedule, in minutes, and the stop rules are kept and sent", () => {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  load();
  const save = keepChanges(store);
  assert.equal(db.every, 180);
  db.every = 45; db.stop.posts = 20; save();
  load(); assert.equal(db.every, 180);
  keepChanges(store);
  assert.deepEqual([db.every, db.stop.posts], [45, 20]);
  assert.equal(merge({}, changes({}, JSON.parse([...kept.values()][0]))!).rules !== undefined, true, "the computer that serves the page keeps them");
});
test("DSH-44 The list shows placeholders unless asked: the choice is off at first, kept and sent", () => {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  load();
  const save = keepChanges(store);
  assert.equal(db.thumbs, false);
  db.thumbs = true; save();
  load(); keepChanges(store);
  assert.equal(db.thumbs, true);
  assert.equal(merge({}, changes({}, JSON.parse([...kept.values()][0]))!).thumbs, true);
});
test("DSH-19 Changes outlive the page: what a person changed is there again after the page is closed", () => {
  const kept = new Map<string, string>(), store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  load();
  const save = keepChanges(store), l = by("Phòng").listings[1];
  l.f.price_from = { v: 5500000, by: true }; l.status = "Published"; db.blocked.add("0900000009"); save();
  assert.equal(Object.keys(JSON.parse([...kept.values()][0]).posts).length, 1, "only what was changed");
  load(); assert.equal(queueOf(by("Phòng").listings[1]), "Doubtful");
  keepChanges(store);
  assert.deepEqual([by("Phòng").listings[1].f.price_from.v, by("Phòng").listings[1].status, db.blocked.has("0900000009")], [5500000, "Published", true]);
  // the same for groups and folders, with which account reads each
  const g = db.groups.find((x) => x.key === "Nhóm mẫu B")!, again = keepChanges(store);
  Object.assign(g, { name: "Tên mới", folder: 1, owner: 5 }); db.folders = [{ id: 1, name: "Thư mục mẫu" }]; db.groups.push({ id: 9, name: "Thêm tay", link: "them.tay", fid: "", on: true, owner: null, folder: null }); again();
  load(); keepChanges(store);
  assert.deepEqual(db.groups.filter((x) => x.name === "Tên mới" || x.name === "Thêm tay").map((x) => [x.name, x.folder, x.owner]), [["Tên mới", 1, 5], ["Thêm tay", null, null]]);
  assert.equal(db.folders.length, 1); assert.equal(db.posts.filter((p) => p.group === g.id).length, 1);
  kept.set("gada-changes", "{broken"); load(); keepChanges(store); assert.equal(db.posts.length, 3);
});
test("DSH-17 Runs without the backend: only a page of this computer gets them, and without the files there are none", async () => {
  const dir = mkdtempSync(join(tmpdir(), "collected-"));
  const server = createServer((q, r) => serveCollected(dir)(q, r, () => { r.statusCode = 299; r.end(); })).listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  const port = (server.address() as AddressInfo).port;
  const ask = (path: string, headers = {}) => new Promise<number>((done) => { request({ host: "127.0.0.1", port, path, headers }, (r) => { r.resume(); done(r.statusCode!); }).end(); });
  assert.equal(await ask("/collected/posts"), 404);
  assert.equal(await ask("/collected/spot?address=x&by=something"), 400);
  assert.equal(await ask("/collected/spot?address=x", { "sec-fetch-site": "cross-site" }), 403);
  writeFileSync(join(dir, "facebook-posts-merged.json"), JSON.stringify(posts)); writeFileSync(join(dir, "extractions-621.json"), JSON.stringify(labels));
  assert.equal(await ask("/collected/posts"), 200);
  assert.equal(await ask("/collected/posts", { "sec-fetch-site": "cross-site" }), 403);
  assert.equal(await ask("/collected/posts", { host: "evil.example" }), 403);
  assert.equal(await ask("/collected/../package.json"), 299);
  server.close();
});
// also: DSH-26 Every error opens its details
test("DSH-23 The version of each module is chosen: with the map engine chosen every place comes from it, and without it running nothing is made up", async () => {
  const dir = mkdtempSync(join(tmpdir(), "collected-"));
  writeFileSync(join(dir, "facebook-posts-merged.json"), JSON.stringify(posts)); writeFileSync(join(dir, "extractions-621.json"), JSON.stringify(labels));
  const listen = async (f: Parameters<typeof createServer>[1]) => { const s = createServer(f).listen(0, "127.0.0.1"); await new Promise((done) => s.once("listening", done)); return { s, url: `http://127.0.0.1:${(s.address() as AddressInfo).port}` }; };
  const asked: string[] = [];
  const engine = await listen((q, r) => { asked.push(new URL(q.url!, "http://x").searchParams.get("q")!); r.end(JSON.stringify({ features: [{ geometry: { coordinates: [105.7, 21.01] }, properties: { name: "Phố Trần Vỹ", type: "street" } }] })); });
  const page = await listen((q, r) => { void serveCollected(dir, engine.url)(q, r, () => r.end()); });
  const get = async (path: string) => { const r = await fetch(page.url + path); return [r.status, await r.json()] as const; };
  assert.deepEqual(await get("/collected/modules"), [200, { "map-engine": null }]);
  const [, given] = await get("/collected/posts?by=map-engine") as [number, { posts: { units: { spot: object }[] }[] }];
  assert.deepEqual(given.posts[0].units.map((u) => u.spot), [{ lat: 21.01, lon: 105.7, match: "street", name: "Phố Trần Vỹ" }, { lat: 21.01, lon: 105.7, match: "street", name: "Phố Trần Vỹ" }, { lat: null, lon: null, match: "none", name: null }]);
  assert.equal(asked.length, new Set(asked).size, "the same address is asked once");
  await new Promise((done) => { engine.s.closeAllConnections(); engine.s.close(done); });
  const [, down] = await get("/collected/modules") as [number, Record<string, { why: string; raw: string }>];
  assert.match(down["map-engine"].why, /does not answer/); assert.match(down["map-engine"].raw, /ECONNREFUSED/);
  const [code, failed] = await get("/collected/spot?address=Tr%E1%BA%A7n%20V%E1%BB%B9&by=map-engine") as [number, { detail: Detail }];
  assert.equal(code, 500);
  assert.deepEqual([failed.detail.module, failed.detail.version, failed.detail.input.address, failed.detail.tried.at(-1)], ["Address to map", "Both maps", "Trần Vỹ", { what: "Trần Vỹ", result: "no answer from the map engine" }]);
  assert.match(asText(failed.detail), /ECONNREFUSED/);
  const [ok, spot] = await get("/collected/spot?address=Ph%E1%BB%91%20Kh%C3%B4ng") as [number, { match: string; detail: Detail }];
  assert.deepEqual([ok, spot.match], [200, "none"]);
  assert.match(asText(spot.detail), /address: Phố Không[^]*Words of the address: pho khong[^]*Map names in those words: none/);
  page.s.closeAllConnections(); page.s.close();
});
test("a login in an error is covered in its log", () => {
  const log = asText({ module: "m", version: "v", step: "s", why: "w", input: {}, tried: [], time: "t", raw: "GET x Cookie: c_user=100000000000001; xs=abc123secret\nAuthorization: Bearer made-up-token password=hunter2" });
  assert.doesNotMatch(log, /100000000000001|abc123secret|made-up-token|hunter2/);
});

test("DSH-36 The map data is chosen: each choice asks the engine for its own data", async () => {
  const asked: (string | null)[] = [];
  const listen = async (f: Parameters<typeof createServer>[1]) => { const s = createServer(f).listen(0, "127.0.0.1"); await new Promise((done) => s.once("listening", done)); return { s, url: `http://127.0.0.1:${(s.address() as { port: number }).port}` }; };
  const engine = await listen((q, r) => { asked.push(new URL(q.url!, "http://x").searchParams.get("source")); r.end(JSON.stringify({ features: [] })); });
  const dir = mkdtempSync(join(tmpdir(), "collected-"));
  const page = await listen((q, r) => { void serveCollected(dir, engine.url)(q, r, () => r.end()); });
  for (const by of ["map-engine", "map-engine-osm", "map-engine-overture"]) assert.equal((await fetch(`${page.url}/collected/spot?address=a&by=${by}`)).status, 200);
  assert.deepEqual(asked, [null, "osm", "overture"]);
  for (const x of [engine, page]) { x.s.closeAllConnections(); x.s.close(); }
});

test("DSH-37 Loading posts waits for the map engine: each address is asked once, also when pages load together", async () => {
  const asked: string[] = [];
  const listen = async (f: Parameters<typeof createServer>[1]) => { const s = createServer(f).listen(0, "127.0.0.1"); await new Promise((done) => s.once("listening", done)); return { s, url: `http://127.0.0.1:${(s.address() as { port: number }).port}` }; };
  const engine = await listen((q, r) => { asked.push(new URL(q.url!, "http://x").searchParams.get("q")!); setTimeout(() => r.end(JSON.stringify({ features: [] })), 20); });
  const dir = mkdtempSync(join(tmpdir(), "collected-"));
  writeFileSync(join(dir, "facebook-posts-merged.json"), JSON.stringify(posts)); writeFileSync(join(dir, "extractions-621.json"), JSON.stringify(labels));
  const page = await listen((q, r) => { void serveCollected(dir, engine.url)(q, r, () => r.end()); });
  const one = serveCollected(dir, engine.url), shared = await listen((q, r) => { void one(q, r, () => r.end()); });
  const load = () => fetch(`${shared.url}/collected/posts?by=map-engine`).then((r) => r.status);
  assert.deepEqual(await Promise.all([load(), load()]), [200, 200]);
  assert.equal(await load(), 200);
  assert.equal(asked.length, new Set(asked).size);
  for (const x of [engine, page, shared]) { x.s.closeAllConnections(); x.s.close(); }
});

test("DSH-60 The labels of newly crawled posts are read: shared fields with each home's own, and review", () => {
  const row = { source: "dashboard-2027-01-01", source_row: 1 };
  const label = expand({ ...row, type: "room", status: "review", review_reason: "two prices", text: "t", phones: ["0900000000"], price_from: 1, private_bathroom: false, extra: { a: 1 }, listings: [{ address: "x" }, { address: "y", price_from: 2, extra: { b: 2 } }] });
  assert.equal(label.review, "two prices");
  assert.deepEqual(label.listings!.map((u) => [u.address, u.price_from, u.private_bathroom, u.extra]), [["x", 1, false, { a: 1 }], ["y", 2, false, { a: 1, b: 2 }]]);
  assert.equal(expand({ ...row, type: "house", status: "labelled", text: "t", address: "z" }).listings!.length, 1);
  assert.deepEqual([expand({ ...row, status: "no_text", text: "" }).kind, expand({ ...row, type: "other", text: "t" }).listings], ["other", []]);
  const post = { ...row, group: "1", text: "t", photos: ["https://a.fbcdn.net/1.jpg"] }, place = () => ({ lat: null, lon: null, match: "none" as const, name: null });
  const [read, waits] = joined([], [], place, [], [post, { ...post, source_row: 2 }], [label]).posts;
  assert.deepEqual([read.waiting, read.kind, read.review, read.units.length, read.pics!.length, waits.waiting], [undefined, "room", "two prices", 2, 1, true]);
});

test("DSH-61 An unsure post asks for review: its homes wait in Review, and one with no home until it is checked", () => {
  const given = (key: string, kind: string, units: number) => ({ key, kind, text: "t", group: "g", group_name: "", group_id: "", url: null, poster: null, photos: 0, collected: ["2027-01-01", ""] as [string, string], posted: null, review: "two prices",
    units: Array.from({ length: units }, () => ({ address: "x", price_from: 1, spot: { lat: 21, lon: 105.8, match: "street" as const, name: "x" } })) });
  putCollected({ posts: [given("a", "room", 1), given("b", "other", 0)] }, ["2027-01-01", "15:00"]);
  const [room, other] = ["a", "b"].map((k) => db.posts.find((p) => p.key === k)!), l = room.listings[0];
  assert.deepEqual([queueOf(l), doubts(l).map((c) => c.reason), canPublish(l), unsure(other)], ["Doubtful", ["Unclear"], true, true]);
  l.reviewed = true; other.checked = true;
  assert.deepEqual([doubts(l).length, unsure(other)], [0, false]);
});

test("DSH-62 Every agreed field of a label is shown: a home's in its fields, and a post with no home lists them", () => {
  const added = ["private_kitchen", "parking_fee", "contract_months", "lease_takeover", "short_stay"];
  for (const k of added) assert.ok(FIELDS.room.some((d) => d.key === k), k);
  assert.ok(defsFor("house", { id: "1", f: { private_kitchen: { v: true } }, match: "None", status: "Review" }).some((d) => d.key === "private_kitchen"));
  assert.equal("copy_of" in expand({ source: "s", source_row: 2, type: "room", text: "t", copy_of: 1 }).listings![0], false);
  assert.deepEqual(readRows({ type: "wanted", budget: { to: 3_000_000 }, looking_for: "room", short_stay: true, parking_fee: 0, private_kitchen: false, phones: [], extra: { a: 1 } }).map(([k, v]) => [k, v.includes("3") ? "3" : v]),
    [["Budget", "3"], ["Looking for", "room"], ["Short stay", "Yes"], ["Parking fee", "0"], ["Private kitchen", "No"]]);
});

test("DSH-75 A corrected copy of the labels is used: the newest one, and the first file stays as it was", () => {
  const dir = mkdtempSync(join(tmpdir(), "labels-"));
  for (const f of ["labels-2027-01-01.json", "labels-2027-01-01-v2.json", "labels-2027-01-01-v10.json", "labels-2027-01-01-v2-changes.json", "labels-2027-01-02.json"]) writeFileSync(join(dir, f), "[]");
  assert.deepEqual(labelFiles(dir).map((f) => f.slice(dir.length + 1)), ["labels-2027-01-01-v10.json", "labels-2027-01-02.json"]);
  assert.equal(corrected(join(dir, "extractions-621.json")), join(dir, "extractions-621.json"));
});
