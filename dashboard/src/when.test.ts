import assert from "node:assert/strict";
import test from "node:test";
import type { Post } from "./data.ts";
import { byTime } from "./when.ts";

const post = (id: number, day: number, time: string, posted?: [number, string]) => ({ id, day, time, ...(posted && { posted: { day: posted[0], time: posted[1] } }) }) as Post;

test("DSH-43 Posts are listed by time: by when they were posted, and the other way round when asked", () => {
  const posts = [post(1, 0, "17:20", [1, "23:00"]), post(2, 0, "17:14", [0, "09:05"]), post(3, 0, "08:00"), post(4, 0, "17:19", [0, "17:18"])];
  assert.deepEqual([...posts].sort(byTime(true)).map((p) => p.id), [4, 2, 3, 1]);
  assert.deepEqual([...posts].sort(byTime(false)).map((p) => p.id), [1, 3, 2, 4]);
});
