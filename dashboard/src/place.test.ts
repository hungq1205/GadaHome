/** Placing a listing, and choosing versions, on made-up ones. */
import assert from "node:assert/strict";
import test from "node:test";
import { canPublish, db, type Listing } from "./data.ts";
import { toExport } from "./export.ts";
import { choose, chosen, missing, MODULES } from "./modules.ts";
import { find, pick } from "./place.ts";

const home = (): Listing => ({ id: "x", f: { address: { v: "Phố Mẫu" }, price_from: { v: 3e6 } }, at: [21, 105.8], match: "Street", status: "Published" });
const why = { module: "", version: "", step: "", why: "", input: {}, tried: [], time: "" };
const none = async () => ({ none: "none" as const, detail: why }), there = async () => ({ at: [21.05, 105.85] as [number, number], match: "Building" as const });

test("the button moves the point when the address is found", async () => {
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
test("an edited address that is not found keeps the point but waits for a person", async () => {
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
test("a version that cannot run cannot be chosen, and one that stops gives way to one that runs", () => {
  assert.ok(MODULES.every((m) => m.versions.some((v) => v.ready) && m.versions.every((v) => v.ready || v.why)));
  assert.equal(choose("locator", "map-engine"), false); assert.equal(choose("exporter", "database"), false);
  const locator = MODULES.find((m) => m.id === "locator")!, engine = locator.versions.find((v) => v.id === "map-engine")!;
  engine.ready = true; assert.equal(choose("locator", "map-engine"), true); assert.equal(chosen("locator"), "map-engine"); assert.equal(missing(locator), undefined);
  engine.ready = false; assert.equal(chosen("locator"), "map-names"); assert.equal(missing(locator), engine);
});
