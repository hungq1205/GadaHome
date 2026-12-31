/** Placing a listing, and choosing versions, on made-up ones. */
import assert from "node:assert/strict";
import test from "node:test";
import { canPublish, db, type Listing, changed, remember, revert, setToday, trashPosts } from "./data.ts";
import { ANY, inTime } from "./when.ts";
import { toExport } from "./export.ts";
import { choose, chosen, missing, MODULES } from "./modules.ts";
import { find, pick, unpick } from "./place.ts";

const home = (): Listing => ({ id: "x", f: { address: { v: "Phố Mẫu" }, price_from: { v: 3e6 } }, at: [21, 105.8], match: "Street", status: "Published" });
const why = { module: "", version: "", step: "", why: "", input: {}, tried: [], time: "" };
const none = async () => ({ none: "none" as const, detail: why }), there = async () => ({ at: [21.05, 105.85] as [number, number], match: "Building" as const });

test("DSH-21 Find the address: the button moves the point when the address is found", async () => {
  const l = { ...home(), picked: true };
  assert.equal(await find(l, false, there), "moved");
  assert.deepEqual([l.at, l.match, l.picked], [[21.05, 105.85], "Building", undefined]);
});
test("when it is not found the old point stays, also when there was none", async () => {
  const l = home(); assert.equal(await find(l, false, none), "none");
  assert.deepEqual([l.at, l.match, l.status], [[21, 105.8], "Street", "Published"]);
  const e: Listing = { ...home(), at: undefined, match: "None", status: "Review" }; await find(e, false, none);
  assert.deepEqual([e.at, e.match], [undefined, "None"]);
  assert.equal(await find(home(), false, async () => ({ none: "failed" as const, detail: why })), "failed");
});
test("DSH-22 An old point is not published for a new address: an edited address that is not found keeps the point but waits for a person", async () => {
  const l = home(); await find(l, true, none);
  assert.deepEqual([l.at, l.status, canPublish(l)], [[21, 105.8], "Review", false]);
  pick(l, [21.0123456789, 105.8]);
  assert.deepEqual([l.at, l.picked, canPublish(l)], [[21.012346, 105.8], true, true]);
  assert.equal(toExport({ ...db.posts[0], waiting: false, failed: false, listings: [l] }).rooms[0].place_match, "Picked");
});
test("an answer to an address that was changed meanwhile is dropped", async () => {
  const l = home();
  assert.equal(await find(l, true, async () => { l.f.address = { v: "Phố Khác" }; return there(); }), "old");
  assert.deepEqual(l.at, [21, 105.8]);
});
// also: DSH-23 The version of each module is chosen
test("a version that cannot run cannot be chosen, and one that stops gives way to one that runs", () => {
  assert.ok(MODULES.every((m) => m.versions.some((v) => v.ready) && m.versions.every((v) => v.ready || v.why)));
  assert.equal(choose("locator", "map-engine"), false); assert.equal(choose("exporter", "database"), false);
  const locator = MODULES.find((m) => m.id === "locator")!, engine = locator.versions.find((v) => v.id === "map-engine")!;
  engine.ready = true; assert.equal(choose("locator", "map-engine"), true); assert.equal(chosen("locator"), "map-engine"); assert.equal(missing(locator), undefined);
  engine.ready = false; assert.equal(chosen("locator"), "map-names"); assert.equal(missing(locator), engine);
  // a stopped program can be chosen, one that is not installed or could not be checked cannot
  choose("locator", "map-names");
  engine.state = "stopped"; assert.equal(choose("locator", "map-engine"), true); assert.equal(chosen("locator"), "map-names");
  for (const state of ["unknown", "not installed"] as const) { engine.state = state; assert.equal(choose("locator", "map-engine"), false); }
});

test("DSH-27 A point can be not detected: it has no point and waits for a person", () => {
  const l = db.posts.flatMap((p) => p.listings).find((x) => x.at && x.status === "Published")!;
  unpick(l);
  assert.deepEqual([l.at, l.match, l.status !== "Published"], [undefined, "None", true]);
});
test("DSH-28 A post can go back to its first reading: back to the first values, and undone", () => {
  const p = db.posts.find((x) => x.listings.length && x.listings[0].at)!;
  remember();
  const first = JSON.parse(JSON.stringify(p.listings));
  unpick(p.listings[0]);
  assert.ok(changed(p));
  const undo = revert(p);
  assert.deepEqual([p.listings, changed(p)], [first, false]);
  undo();
  assert.equal(p.listings[0].at, undefined);
});
// also: DSH-33 Deleted posts wait a week in the trash
test("a deleted post leaves every list and comes back where it was", () => {
  remember();
  const before = db.posts.map((p) => p.id), two = [before[0], before[2]];
  const undo = trashPosts(two);
  assert.deepEqual([db.posts.length, db.trash.length, db.posts.some((p) => two.includes(p.id))], [before.length - 2, 2, false]);
  undo();
  assert.deepEqual([db.posts.map((p) => p.id), db.trash], [before, []]);
});
test("DSH-34 Posts are found and deleted by time: by the minute, by any time it was collected, or by when it was posted", () => {
  const day = (d: number, time: string) => ({ group: 0, day: d, time }), now = Date.parse("2026-12-31T12:00:00+07:00");
  setToday("2026-12-31", "12:00");
  const p = { seen: [day(0, "11:30"), day(3, "08:00")], posted: { day: 9, time: "09:00" } } as never;
  const t = (more: object) => inTime(p, { ...ANY, ...more }, now);
  assert.deepEqual([t({}), t({ when: "hour" }), t({ when: "hour", by: "posted" }), t({ when: "week", by: "posted" })], [true, true, false, false]);
  assert.equal(t({ when: "range", from: "2026-12-28T08:00", to: "2026-12-28T08:00" }), true);
  assert.equal(t({ when: "range", from: "2026-12-28T08:01", to: "2026-12-31T11:29" }), false);
  assert.equal(t({ when: "range", from: "2026-12-22T00:00", to: "2026-12-22T23:59", by: "posted" }), true);
});
