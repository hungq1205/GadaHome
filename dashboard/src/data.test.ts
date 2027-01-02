/** The dashboard's rules, checked without the page: node --test src/data.test.ts */
import assert from "node:assert/strict";
import test from "node:test";
import { before, byDay, type Post, crawlMinutes, inRange, reviewedPosts, accountProblem, addFolder, between, groupProblem, heldBack, lookUp, readLines, saveAccount, saveGroup, slugOf, inScope, liveGroups, reader, removeAccount, removeFolder, scopeIds, undoable, addListing, age, all, canPublish, collected, db, doubts, isListing, parseMoney, plain, queueOf, recheck, setKind } from "./data.ts";

test("a missing price or location waits for review, nothing else does", () => {
  for (const { l } of all()) {
    const missing = l.f.price_from?.v == null || !l.at;
    if (l.status === "Published") assert.ok(!missing, l.id);
    if (l.status === "Review") assert.ok(missing, l.id);
  }
  assert.ok(all().some(({ l }) => l.status === "Published" && !l.f.area_m2 && !l.f.district && !l.f.phone));
});
test("one post gives several rooms, each with its own status", () => {
  const p = db.posts.find((x) => x.listings.length === 3)!;
  assert.deepEqual(p.listings.map((l) => l.status), ["Published", "Review", "Review"]);
  assert.deepEqual(p.listings.map((l) => doubts(l).map((d) => d.reason).join()), ["", "No price", "No location"]);
  assert.ok(p.listings.every((l) => l.f.phone && l.f.furnishing));
});
test("a price hidden in the post keeps its words and no number", () => {
  const l = all().find(({ l }) => l.f.price_from?.raw)!.l;
  assert.equal(l.f.price_from.v, null); assert.equal(l.f.price_from.raw, "5x"); assert.equal(queueOf(l), "Doubtful");
});
test("no location blocks publishing, no price does not", () => {
  const of = (r: string) => all().map((x) => x.l).find((l) => doubts(l).length === 1 && doubts(l)[0].reason === r)!;
  assert.equal(canPublish(of("No location")), false); assert.equal(canPublish(of("No price")), true);
});
test("exact copies join the first post", () => {
  const texts = db.posts.map((p) => plain(p.text)); assert.equal(new Set(texts).size, texts.length);
  const p = db.posts.find((x) => x.seen.length === 3)!; assert.equal(p.kind, "house"); assert.equal(p.day, 0);
});
test("expiry counts from the newest post, and hidden never returns", () => {
  for (const { post, l } of all()) if (l.status === "Expired") assert.ok(post.day > 30);
  assert.ok(db.posts.some((p) => p.seen.length > 1 && p.seen.at(-1)!.day > 30 && p.day <= 30 && p.listings.every((l) => l.status === "Published")), "a repost revives");
  const hidden = all().filter(({ l }) => l.status === "Hidden").length;
  db.expire = 5; age(); assert.ok(all().every(({ post, l }) => l.status !== "Published" || post.day <= 5));
  db.expire = 30; age(); assert.equal(all().filter(({ l }) => l.status === "Hidden").length, hidden);
});
test("only rooms, houses and beds become listings", () => { for (const p of db.posts) assert.equal(p.listings.length > 0, isListing(p.kind)); });
test("changing the kind and adding a room", () => {
  const p = db.posts.find((x) => x.kind === "wanted")!;
  setKind(p, "room"); assert.equal(queueOf(p.listings[0]), "Doubtful"); addListing(p); assert.equal(p.listings.length, 2);
  setKind(p, "wanted"); assert.equal(p.listings.length, 0);
});
test("removing the price of a published listing sends it back", () => {
  const l = all().find((x) => x.l.status === "Published")!.l, f = l.f.price_from; delete l.f.price_from; recheck(l);
  assert.equal(l.status, "Review"); l.f.price_from = f; l.status = "Published";
});
test("typed values", () => {
  assert.deepEqual(["4tr5", "4.5", "4,500,000", "16tr", "3k8", "0", ""].map(parseMoney), [4500000, 4500000, 4500000, 16000000, 3800, 0, null]);
  });
test("the sample misses prices as often as real posts, near 16% of rooms and 7% of houses", () => {
  const share = (k: string) => { const ls = all().filter((x) => x.post.kind === k); return ls.filter((x) => x.l.f.price_from?.v == null).length / ls.length; };
  assert.ok(share("room") > 0.1 && share("room") < 0.22, `rooms ${share("room")}`); assert.ok(share("house") > 0.02 && share("house") < 0.14, `houses ${share("house")}`);
});
test("collected is new plus duplicates", () => {
  const c = collected(14); assert.equal(c.total, c.fresh + c.updates + c.copies); assert.ok(c.updates > 0);
  assert.equal(c.total, db.posts.flatMap((p) => p.seen).filter((s) => s.day < 14).length); assert.ok(c.copies > 0);
});
test("a group needs a link, gets its name and ID, and comes back if it was removed", () => {
  const n = db.groups.length, x = (link: string, name = "", fid = "") => ({ link, name, fid });
  const [a, b] = readLines("https://www.facebook.com/groups/vi.du.moi/?ref=share  Phòng trọ mẫu\n\n1234567890");
  assert.equal(a.name, "Phòng trọ mẫu"); assert.equal(slugOf(a.link), "vi.du.moi"); assert.equal(lookUp("1234567890").fid, "1234567890"); assert.match(lookUp("vi.du.moi").fid, /^\d{15}$/);
  const id = saveGroup({ ...a, fid: "555000111" })!, id2 = saveGroup(b)!;
  assert.equal(db.groups.length, n + 2); assert.equal(db.groups.at(-1)!.fid, "1234567890"); assert.equal(db.groups.at(-1)!.name, "1234567890");
  assert.equal(groupProblem(x("không phải link")), "Not a group link"); assert.equal(groupProblem(x("fb.com/groups/VI.DU.MOI")), "Already in the list"); assert.equal(groupProblem(x("fb.com/groups/khac", "", "555000111")), "Already in the list"); assert.equal(groupProblem(x("fb.com/groups/khac", "", "12a")), "ID is numbers only");
  assert.equal(groupProblem(x("fb.com/groups/vi.du.moi"), id), ""); saveGroup(x("fb.com/groups/vi.du.moi", "Tên mới"), id); assert.equal(db.groups.find((g) => g.id === id)!.name, "Tên mới"); assert.equal(heldBack(db.groups.find((g) => g.id === id)!), "Skipped, no ID"); assert.equal(heldBack(db.groups.find((g) => g.id === id2)!), "");
  db.groups[0].gone = true; assert.equal(saveGroup(x("facebook.com/groups/sample-1", db.groups[0].name, db.groups[0].fid)), 0); assert.ok(!db.groups[0].gone);
  db.groups = db.groups.slice(0, n);
});
test("an account needs a name and a cookie with c_user and xs, and only its number is kept", () => {
  const good = "'datr=MADEUP; c_user=100000000000009; xs=MADEUP%3A1; wd=1x1'";
  assert.equal(accountProblem("ba", "datr=x"), "c_user and xs missing"); assert.equal(accountProblem("ba", "c_user=1; xs="), "xs missing"); assert.equal(accountProblem("ba", ""), "c_user and xs missing"); assert.equal(accountProblem("ONE", good), "Name already used"); assert.equal(accountProblem("ba", "c_user=100000000000001; xs=a"), "Same login as one");
  assert.equal(accountProblem("ba", `Cookie: ${good.slice(1, -1)}`), ""); assert.ok(saveAccount("ba", good)); assert.ok(!JSON.stringify(db).includes("MADEUP")); assert.equal(db.accounts.at(-1)!.user, "100000000000009");
  assert.ok(saveAccount("ba 2", "", 3)); assert.equal(db.accounts.at(-1)!.user, "100000000000009"); removeAccount(3);
});
test("shift picks everything between, through closed folders", () => {
  const rows = [{ key: "f1", ids: [] }, { key: "g0", ids: [0] }, { key: "g1", ids: [1] }, { key: "f2", ids: [2, 3] }, { key: "g6", ids: [6] }];
  assert.deepEqual(between(rows, "g1", "g6"), [1, 2, 3, 6]); assert.deepEqual(between(rows, "g6", "g1"), [1, 2, 3, 6]); assert.deepEqual(between(rows, "gone", "g0"), [0]);
});
test("undo puts back only what that change touched", () => {
  const undo = undoable(() => removeAccount(2));
  assert.equal(db.accounts.length, 1); assert.ok(db.groups.filter((g) => g.owner === null).length === 4); assert.equal(reader(db.groups[2]), null);
  db.groups[0].name = "đổi tên"; undo();
  assert.deepEqual(db.accounts.map((a) => a.id), [1, 2]); assert.equal(db.groups[2].owner, 2); assert.equal(db.groups[0].name, "đổi tên");
  const back = undoable(() => { const id = addFolder(); db.groups[6].folder = id; }); assert.equal(db.folders.length, 3); back(); assert.equal(db.folders.length, 2); assert.equal(db.groups[6].folder, null);
});
test("removing a folder keeps its groups, removing a group keeps its posts", () => {
  const n = db.posts.length, undo = undoable(() => { removeFolder(1); db.groups[2].gone = true; });
  assert.equal(liveGroups().length, 6); assert.equal(db.groups[0].folder, null); assert.equal(db.posts.length, n); assert.ok(db.posts.some((p) => p.group === 2)); undo(); assert.equal(liveGroups().length, 7);
});
test("filters add up over groups, and a lost filter shows all", () => {
  const all14 = collected(14), parts = db.groups.map((g) => collected(14, new Set([g.id])));
  for (const k of ["total", "fresh", "updates", "copies"] as const) assert.equal(parts.reduce((s, p) => s + p[k], 0), all14[k]);
  assert.deepEqual([...scopeIds("f:2")!], [2, 3, 5]); assert.equal(scopeIds("f:99"), null); assert.equal(scopeIds("all"), null);
  const p = db.posts.find((x) => x.seen.length === 3)!; assert.ok(p.seen.every((s) => inScope(p, new Set([s.group]))));
});
test("an update keeps the old value, a duplicate has none", () => {
  const p = db.posts.find((x) => x.seen[0].changed)!, c = p.seen[0].changed![0];
  assert.equal(p.listings[0].f.price_from.v, c.to); assert.notEqual(c.from, c.to); assert.equal(before(p, "price_from"), c.from); assert.equal(before(p, "address"), undefined);
  assert.ok(db.posts.every((x) => !x.seen.at(-1)!.changed));
});
test("time ranges sit inside each other, and minutes are crawling time", () => {
  const n = ([0, 1, 7, 14] as const).map((r) => collected(r).total); assert.deepEqual([...n].sort((a, b) => a - b), n); assert.ok(n[0] > 0 && n[0] < n[1]);
  assert.ok(inRange({ day: 0, time: "12:00" }, 0) && !inRange({ day: 0, time: "11:59" }, 0) && !inRange({ day: 1, time: "14:00" }, 0));
  assert.ok(crawlMinutes(1) < 24 * 60 && crawlMinutes(0) < crawlMinutes(1)); assert.equal(crawlMinutes(14), db.groups.reduce((s, g) => s + crawlMinutes(14, new Set([g.id])), 0));
  assert.ok(reviewedPosts() > 0);
});

test("DSH-46 The chart by day counts posts not processed: each under the day it was collected, beside the listings", () => {
  const post = (day: number, waiting: boolean, ...status: string[]) => ({ day, waiting, listings: status.map((s) => ({ status: s })) }) as unknown as Post;
  const days = byDay([post(0, true), post(0, true), post(0, false, "Published", "Review"), post(1, false, "Hidden")], 2);
  assert.deepEqual(days.map((d) => [d.d, d.waiting, d.live, d.held, d.hidden]), [[1, 0, 0, 0, 1], [0, 2, 1, 1, 0]]);
});
