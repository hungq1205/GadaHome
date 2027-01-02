import assert from "node:assert/strict";
import test from "node:test";
import type { Post } from "./data.ts";
import { db } from "./data.ts";
import { dateOf } from "./export.ts";
import { byHour, byTime, latestOf, nextOrder } from "./when.ts";

const post = (id: number, day: number, time: string, posted?: [number, string]) => ({ id, day, time, ...(posted && { posted: { day: posted[0], time: posted[1] } }) }) as Post;

test("DSH-43 Posts are listed by time: by either time, either way, and a heading pressed goes on to the next", () => {
  const posts = [post(1, 0, "17:20", [1, "23:00"]), post(2, 0, "17:14", [0, "09:05"]), post(3, 0, "08:00"), post(4, 0, "17:19", [0, "17:18"])];
  const order = (by: "posted" | "crawled", newest: boolean) => [...posts].sort(byTime({ by, newest })).map((p) => p.id);
  assert.deepEqual(order("posted", true), [4, 2, 1, 3]);
  assert.deepEqual(order("posted", false), [1, 2, 4, 3]);
  assert.deepEqual(order("crawled", true), [1, 4, 2, 3]);
  const first = nextOrder(null, "posted"), second = nextOrder(first, "posted");
  assert.deepEqual([first, second, nextOrder(second, "posted"), nextOrder(second, "crawled")], [{ by: "posted", newest: true }, { by: "posted", newest: false }, null, { by: "crawled", newest: true }]);
});
test("DSH-49 The listings chart goes by day or by hour: the last 24 hours, each post under the hour it was collected", () => {
  db.skew = 0;
  const now = Date.parse(`${dateOf(0)}T17:30:00+07:00`);
  const bars = byHour([post(1, 0, "17:05"), post(2, 0, "16:59"), post(3, 1, "17:40"), post(4, 2, "17:05")].map((p) => ({ ...p, waiting: true, listings: [] })), now);
  assert.equal(bars.length, 24);
  assert.deepEqual(bars.filter((b) => b.waiting).map((b) => [b.hour, b.waiting]), [["16", 1], ["17", 1]]);
});

test("DSH-57 The overall status speaks only for enabled accounts: a switched off account's run does not count", () => {
  const runs = { a: { at: 5 }, b: { at: 9 } };
  assert.deepEqual([latestOf(runs, ["a", "b"], 11), latestOf(runs, ["a"], 11), latestOf(runs, ["c"], 11), latestOf({}, ["a"], 11)], [9, 5, null, 11]);
});
