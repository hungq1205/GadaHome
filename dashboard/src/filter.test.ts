import assert from "node:assert/strict";
import test from "node:test";
import type { Post } from "./data.ts";
import { asked, type Filter, NONE, passes } from "./filter.ts";

const home = (f: Record<string, unknown>) => ({ f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, { v }])) });
const post = (kind: string, ...homes: Record<string, unknown>[]) => ({ kind, listings: homes.map(home), read: [] }) as unknown as Post;
const ask = (more: Partial<Filter>): Filter => ({ ...NONE, ...more });

test("DSH-64 Posts can be filtered by what they offer: one home must have everything asked for", () => {
  const two = post("room", { price_from: 2_000_000, district: "Cầu Giấy" }, { price_from: 5_000_000, private_kitchen: true, layout: "2n1k" });
  assert.equal(passes(two, NONE), true);
  assert.deepEqual([passes(two, ask({ price: ["4", "6"] })), passes(two, ask({ price: ["", "1,5"] })), passes(two, ask({ traits: ["kitchen"], beds: ["2"] })), passes(two, ask({ traits: ["kitchen"], districts: ["Cầu Giấy"] }))], [true, false, true, false]);
  assert.deepEqual([passes(two, ask({ kinds: ["house"] })), passes(two, ask({ kinds: ["room"] }))], [false, true]);
  const wanted = { kind: "wanted", listings: [], read: [{ short_stay: true }] } as unknown as Post;
  assert.deepEqual([passes(wanted, ask({ traits: ["short"] })), passes(wanted, ask({ area: ["10", ""] }))], [true, false]);
  assert.equal(asked(ask({ kinds: ["room"], price: ["3", "x"], area: ["", ""] })), 2);
});
