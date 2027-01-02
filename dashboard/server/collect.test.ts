/** When the reader runs and what is done with what it says, with made-up posts and no Facebook. */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { collector, due, type Job, NEW_POSTS, plan, type Line, type Reader, refusal } from "./collect.ts";
import { joined } from "./collected.ts";
import { ago, latest, runState } from "../src/when.ts";
import { stateFile } from "./state.ts";

const group = (id: number, link: string, more = {}) => ({ id, name: `Nhóm mẫu ${id}`, link, fid: /^\d+$/.test(link) ? link : "", on: true, owner: 1, ...more });
const set = { collecting: true, accounts: [{ id: 1, name: "một", on: true, user: "100000000000001" }], setup: { groups: [group(0, "123456789")], folders: [] } };
const noon = Date.parse("2026-12-31T05:00:00Z");                    // 12:00 in Hanoi
const post = { post_id: "555", text: "Phòng mẫu mới", permalink: "https://www.facebook.com/groups/123456789/posts/555/", image_urls: ["https://a.fbcdn.net/one", "https://example.com/other"] };
function made(read: Reader) {
  const dir = mkdtempSync(join(tmpdir(), "collect-")), state = stateFile(join(dir, "state.json"), () => noon);
  writeFileSync(join(dir, "facebook-posts-merged.json"), JSON.stringify([{ source: "s", source_row: 1, group: "123456789", text: "Phòng cũ", url: "https://www.facebook.com/groups/123456789/posts/9/" }]));
  state.patch({ set });
  return { dir, state, it: collector(dir, state, read, () => noon, true), posts: () => JSON.parse(readFileSync(join(dir, NEW_POSTS), "utf8")) };
}

test("DSH-38 Nothing is read by itself: a switch saved on starts no visit", async () => {
  let asked = 0;
  const read = async () => { asked++; return { code: 0, log: "" }; };
  const { dir, state } = made(read);
  await collector(dir, state, read, () => noon).tick();
  assert.deepEqual([state.read().data.collecting, asked], [true, 0]);
});
test("where visits are timed: within the hours, once in the minutes set", () => {
  const on = { collecting: true, rules: { every: 30, from: 6, to: 24 } };
  assert.equal(due(on, noon), true);
  assert.equal(due({ ...on, collecting: false }, noon), false);
  assert.equal(due({ ...on, visit: { at: noon - 29 * 60_000 } }, noon), false);
  assert.equal(due({ ...on, visit: { at: noon - 30 * 60_000 } }, noon), true);
  assert.equal(due(on, Date.parse("2026-12-30T21:00:00Z")), false, "04:00 in Hanoi");
});
test("DSH-39 A group is read by its account: off and unread groups are left, and a made-up number is not sent", () => {
  const { accounts, held } = plan({ ...set, setup: { groups: [group(0, "123456789"), group(1, "nhom.mau", { fid: "900000000000001" }), group(2, "2222222", { on: false }), group(3, "3333333", { owner: null })] } }, []);
  assert.deepEqual(accounts.map((a) => [a.user, a.groups.map((g) => g.link)]), [["100000000000001", ["123456789", "nhom.mau"]]]);
  assert.equal(held.length, 1);
});
// also: DSH-42 Photos of new posts are shown from their links
test("DSH-40 New posts are added beside the collected ones: they wait to be read, and the first files stay", async () => {
  let job!: Job;
  const x = made(async (j, line) => { job = j; line({ post, group: "123456789", at: "2026-12-31T05:00:00Z" }); return { code: 0, log: "" }; });
  const before = readFileSync(join(x.dir, "facebook-posts-merged.json"), "utf8");
  await x.it.tick();
  assert.deepEqual(job.known_ids, ["9"]);
  assert.equal(readFileSync(join(x.dir, "facebook-posts-merged.json"), "utf8"), before);
  assert.deepEqual([x.posts().length, x.posts()[0].url, x.posts()[0].photo_count], [1, post.permalink, 2]);
  const given = joined([], [], () => ({ lat: null, lon: null, match: "none", name: null }), [], x.posts());
  assert.deepEqual([given.posts[0].waiting, given.posts[0].photos, given.posts[0].units], [true, 2, []]);
  assert.deepEqual(given.posts[0].pics, ["https://a.fbcdn.net/one"], "only a photo server's link is shown");
  assert.equal((x.state.read().data.visit as { added: number }).added, 1);
  assert.equal(x.it.tick(), undefined, "not again before its time");
});
test("DSH-41 A refusal turns collecting off: what was read is kept and the reason can be opened", async () => {
  const x = made(async (_, line) => { line({ post, group: "123456789" }); line({ stop: "HTTP 302, redirect to /checkpoint/", network: false }); return { code: 1, log: "" }; });
  await x.it.tick();
  const data = x.state.read().data, error = (data.visit as { error: { why: string; raw: string } }).error;
  assert.equal(data.collecting, undefined);
  assert.match(error.raw, /checkpoint/);
  assert.equal(x.posts().length, 1);
});
test("DSH-41 A refusal turns collecting off: a network that is down does not, and a reader that cannot run does", async () => {
  const down = made(async (_, line) => { line({ stop: "request failed: ConnectionError", network: true }); return { code: 1, log: "" }; });
  await down.it.tick();
  assert.equal(down.state.read().data.collecting, true);
  const broken = made(async () => { throw new Error("no python"); });
  await broken.it.tick();
  assert.equal(broken.state.read().data.collecting, undefined);
});
test("where visits are timed: switching off ends a visit", async () => {
  let ended = false;
  const x = made((_, __, off) => new Promise((done) => off.addEventListener("abort", () => { ended = true; done({ code: null, log: "" }); })));
  const running = x.it.tick();
  x.state.patch({ set: { collecting: null } });
  x.it.tick();
  await running;
  assert.deepEqual([ended, (x.state.read().data.visit as { running: boolean }).running], [true, false]);
});

test("DSH-47 A refused account is marked and left alone: only an answer about the account marks it", () => {
  assert.equal(refusal("HTTP 302, redirect to https://www.facebook.com/checkpoint/"), "Facebook asks it to prove who it is");
  assert.equal(refusal("token page: HTTP 302, redirect to https://www.facebook.com/login/"), "It is signed out");
  assert.equal(refusal("errors: 1675004  Rate limit exceeded"), "Facebook is limiting it");
  assert.equal(refusal("error 1357053: Please review your account Your account is currently restricted from performing this action"), "Facebook has restricted it");
  assert.equal(refusal("feed answer without posts"), null);
  assert.equal(refusal("request failed: ConnectionError"), null);
});
test("DSH-47 A refused account is marked and left alone: its groups wait, and no other account reads them", async () => {
  const x = made(async (_, line) => { line({ stop: "HTTP 302, redirect to /checkpoint/", network: false, account: "100000000000001" }); return { code: 1, log: "" }; });
  await x.it.tick();
  const data = x.state.read().data, two = { id: 2, name: "hai", on: true, user: "100000000000002" };
  assert.equal((data.refused as Record<string, { why: string }>)["100000000000001"].why, "Facebook asks it to prove who it is");
  const { why, input } = (data.visit as { error: { why: string; input: unknown } }).error;
  assert.deepEqual([why, input], [`Account ${set.accounts[0].name}: Facebook asks it to prove who it is. Collecting was turned off`, { account: set.accounts[0].name }]);
  const next = plan({ ...data, strategy: "Round robin", accounts: [...set.accounts, two], setup: { groups: [group(0, "123456789"), group(1, "222222222")] } }, []);
  assert.deepEqual(next.accounts.map((a) => [a.user, a.groups.map((g) => g.link)]), [["100000000000002", ["222222222"]]]);
  assert.equal(next.held.length, 1);
});
test("DSH-48 A marked account can be checked: the mark goes only when it reads again", async () => {
  const user = "100000000000001";
  let answer: Line = { stop: "HTTP 302, redirect to /checkpoint/", network: false }, job!: Job;
  const x = made(async (j, line) => { job = j; line(answer); return { code: 0, log: "" }; });
  x.state.patch({ set: { collecting: null, refused: { [user]: { at: 1, why: "It is signed out" } } } });
  const marked = () => (x.state.read().data.refused as Record<string, unknown> | undefined)?.[user];
  assert.equal((await x.it.check(user)).ok, false);
  assert.equal(job.check, true);
  assert.deepEqual(marked(), { at: noon, why: "Facebook asks it to prove who it is" });
  answer = { stop: "request failed: ConnectionError", network: true };
  assert.equal((await x.it.check(user)).ok, false);
  assert.ok(marked());
  answer = { ok: true };
  assert.equal((await x.it.check(user)).ok, true);
  assert.equal(marked(), undefined);
  assert.equal((await x.it.check("999")).ok, false);
});

test("DSH-50 Whether collecting runs is shown: which account reads now, and when each last did", async () => {
  const user = "100000000000001";
  let during: unknown;
  const x = made(async (_, line) => {
    line({ reading: "Nhóm mẫu 0", account: user });
    line({ post, group: "123456789" });
    during = x.it.status();
    line({ read: "Nhóm mẫu 0" });
    return { code: 0, log: "" };
  });
  await x.it.tick();
  assert.deepEqual(during, { busy: true, running: { user, group: "Nhóm mẫu 0" }, runs: { [user]: { at: noon, added: 1 } }, last: noon, now: noon, stamp: statSync(join(x.dir, NEW_POSTS)).mtimeMs });
  assert.deepEqual(x.it.status(), { busy: false, running: null, runs: { [user]: { at: noon, added: 1 } }, last: noon, now: noon, stamp: statSync(join(x.dir, NEW_POSTS)).mtimeMs });
  assert.deepEqual([0, 59_000, 5 * 60_000, 3 * 3600_000, 3 * 86400_000].map((ms) => ago(noon - ms, noon)), ["<1m", "<1m", "5m", "3h", "3d"]);
  assert.deepEqual([runState(true, true), runState(false, true), runState(false, false)], ["Running", "Resting", "Stopped"]);
  assert.deepEqual([latest({ a: { at: noon - 4 * 60_000 }, b: { at: noon - 3 * 60_000 } }, noon - 9 * 60_000), latest({}, noon), latest({}, null)], [noon - 3 * 60_000, noon, null], "the latest run of any account speaks for all");
});

test("DSH-52 An account can be given a time limit: none unless set, and the longest unread group goes first", () => {
  const groups = [group(0, "123456789"), group(1, "222222222"), group(2, "333333333")];
  const job = (timeout?: number, reads?: Record<string, number>) => plan({ ...set, reads, accounts: [{ ...set.accounts[0], timeout }], setup: { groups } }, []).accounts[0];
  assert.deepEqual([job().timeout, job(0).timeout, job(20).timeout], [-1, -1, 20]);
  assert.deepEqual(job(20, { "123456789": 5, "222222222": 2 }).groups.map((g) => g.key), ["333333333", "222222222", "123456789"]);
});

test("DSH-54 Switching an account or group off takes effect at once: the visit starts over without it", async () => {
  const jobs: Job[] = [];
  const x = made((job, _, off) => { jobs.push(job); return new Promise((done) => { if (jobs.length > 1) return done({ code: 0, log: "" }); off.addEventListener("abort", () => done({ code: null, log: "" })); }); });
  const two = { id: 2, name: "hai", on: true, user: "100000000000002" };
  x.state.patch({ set: { accounts: [...set.accounts, two], setup: { groups: [group(0, "123456789"), group(1, "222222222", { owner: 2 })] } } });
  const first = x.it.tick();
  x.it.tick();
  assert.equal(jobs.length, 1, "nothing changed, so it goes on");
  x.state.patch({ set: { accounts: [...set.accounts, { ...two, on: false }] } });
  x.it.tick();
  await first;
  await x.it.tick();
  assert.deepEqual(jobs.map((j) => j.accounts.map((a) => a.user)), [["100000000000001", "100000000000002"], ["100000000000001"]]);
  assert.equal(x.state.read().data.collecting, true);
});

test("where visits are timed, a gap is kept: none unless set, counted from when the last one ended", () => {
  const now = Date.parse("2027-01-01T12:00:00+07:00");
  const at = (gap: number | undefined, ago: number) => due({ collecting: true, rules: { every: 1, from: 0, to: 24, gap }, visit: { at: now - 3600_000, ended: now - ago * 1000 } }, now);
  assert.deepEqual([at(undefined, 0), at(0, 0), at(10, 9), at(10, 10)], [true, true, false, true]);
});

test("DSH-58 Collecting keeps a log: starts, why each group ended, errors and switches", async () => {
  const log = (x: ReturnType<typeof made>) => (x.state.read().data.log as { type: string; session?: number; account?: string; text: string; raw?: string; added?: number; running?: boolean }[]);
  const x = made(async (_, line) => {
    line({ reading: "123456789", account: "100000000000001" });
    line({ post, group: "123456789" });
    line({ read: "123456789", account: "mot", new: 1, why: "posts older than 3 days" });
    line({ reading: "123456789", account: "100000000000001" });
    line({ stop: "HTTP 302, redirect to /checkpoint/", network: false, account: "100000000000001" });
    return { code: 1, log: "" };
  });
  await x.it.tick();
  assert.deepEqual(log(x).map((e) => e.type), ["start", "group", "group", "error", "end"]);
  assert.deepEqual(log(x).slice(1, 3).map((e) => [e.added, e.running, e.text]), [[1, false, "Stopped: posts older than 3 days"], [0, false, "Cut short by the error"]]);
  assert.equal(new Set(log(x).map((e) => e.session)).size, 1);
  assert.match(log(x)[3].raw!, /checkpoint/);
  x.state.patch({ set: { accounts: [{ ...set.accounts[0], on: false }] } });
  x.it.tick();
  assert.deepEqual([log(x).at(-1)!.account, log(x).at(-1)!.text], [set.accounts[0].name, "Switched off"]);
});

test("DSH-59 Log rows can be deleted: a visit goes whole, and can be put back", () => {
  const x = made(async () => ({ code: 0, log: "" }));
  const log = [{ at: 1, type: "end", text: "Switched off" }, { at: 2, session: 2, type: "start", text: "a" }, { at: 3, session: 2, type: "end", text: "b" }, { at: 4, type: "end", text: "c" }];
  const texts = () => (x.state.read().data.log as { text: string }[]).map((e) => e.text);
  x.state.patch({ set: { log } });
  x.state.patch({ unlog: ["v:2", "e:4"] });
  assert.deepEqual(texts(), ["Switched off"]);
  x.state.patch({ relog: [log[2], log[1], log[1], { at: "no" }] });
  assert.deepEqual(texts(), ["Switched off", "a", "b"]);
});

test("DSH-77 A linked account does not crawl: its groups wait, and it is not checked either", async () => {
  const accounts = [{ id: 1, name: "một", on: true, user: "100000000000001", machine: "m1" }, { id: 2, name: "hai", on: true, user: "100000000000002" }];
  const groups = [group(0, "123456789"), group(1, "223456789", { owner: 2 })];
  const got = plan({ accounts, setup: { groups, folders: [] } }, []);
  assert.deepEqual(got.accounts.map((a) => a.name), ["hai"]);
  assert.match(got.held[0], /linked to a machine/);
  const turns = plan({ accounts, strategy: "Round robin", setup: { groups, folders: [] } }, []);
  assert.deepEqual(turns.accounts.flatMap((a) => a.groups.map((g) => g.name)), ["Nhóm mẫu 1"], "no other account takes its groups");
  let asked = 0;
  const { it: collect, state } = made(async () => { asked++; return { code: 0, log: "" }; });
  state.patch({ set: { accounts: [accounts[0]], setup: { groups: [groups[0]], folders: [] }, collecting: true } });
  assert.match((await collect.check("100000000000001")).why, /does not crawl/);
  await collect.tick();
  assert.equal(asked, 0, "the reader is not run");
});
