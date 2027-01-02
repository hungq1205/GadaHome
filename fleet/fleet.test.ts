// The requirements of openspec/changes/add-crawler-fleet. Each test runs a real coordinator on a port of this computer.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { coordinator } from "./coordinator.ts";
import { awsTest, type Deps } from "./aws-test.ts";
import type { Kinds } from "./jobs.ts";
import { openWindows } from "./schedule.ts";
import { handler, hostsFor, PACKAGE } from "./server.ts";
import { Removed, worker } from "./worker.ts";

const dirs: string[] = [], servers: Server[] = [];
const folder = () => { const d = mkdtempSync(join(tmpdir(), "fleet-")); dirs.push(d); return d; };
after(() => { for (const s of servers) { s.closeAllConnections(); s.close(); } for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

/** Two jobs of three items, made at once. */
const kinds: Kinds = {
  quick: {
    label: "Quick", crawls: false, split: () => [{ n: 0 }, { n: 1 }],
    async *run({ n }, job, signal) { for (let i = 0; i < 3; i++) { await wait(5, undefined, { signal }); yield { id: `quick:${job}:${i}`, n }; } },
  },
  endless: {
    label: "Endless", crawls: false, split: () => [{}],
    async *run(_, job, signal) { for (let i = 0; ; i++) { await wait(10, undefined, { signal }); yield { id: `endless:${job}:${i}` }; } },
  },
};

/** As `endless`, but it counts as crawling. It still only makes up records. */
kinds.crawl = { ...kinds.endless, label: "Crawl", crawls: true };

/** A Monday in Hanoi, at the given time. */
const monday = (time: string) => Date.parse(`2027-01-04T${time}:00+07:00`);

async function setup(at = monday("10:00"), linked: (machine: string) => boolean = () => false, accountOf: (machine: string) => number | undefined = () => undefined) {
  let time = at;
  const dir = folder(), clock = { now: () => time, pass: (ms: number) => { time += ms; }, set: (t: number) => { time = t; } };
  let fleet = coordinator(dir, clock.now, kinds, linked, accountOf), server: Server, port = 0;
  const up = async () => {
    server = createServer(handler(fleet, clock.now));
    servers.push(server);
    await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
    port = (server.address() as { port: number }).port;
  };
  await up();
  const url = `http://127.0.0.1:${port}`;
  const join_ = async (name: string, limit = 1, dir = folder(), now = clock.now) => {
    const { code } = fleet.invite(), got = fleet.join(code, name, "test")!;
    return worker(dir, { url, ...got, limitMb: limit, spareMb: 0 }, { kinds, log: () => {}, retryMs: 5, now });
  };
  return {
    clock, url, dir, join: join_,
    get fleet() { return fleet; },
    down() { server.closeAllConnections(); server.close(); },
    async restart() { fleet = coordinator(dir, clock.now, kinds, linked, accountOf); await up(); },
  };
}
const kept = (dir: string, kind = "quick") => { try { return readFileSync(join(dir, "items", `${kind}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { id: string }); } catch { return []; } };
const empty = { job: null, unsent: [], buffer: { bytes: 0, limit: 100, full: false } };

test("FLT-01 A machine joins with a one-time code: used twice, or late, it is refused", async () => {
  const { fleet, clock, url } = await setup();
  const { code } = fleet.invite();
  const join_ = (c: string) => fetch(`${url}/join`, { method: "POST", body: JSON.stringify({ code: c, name: "a", os: "x" }) }).then((r) => r.status);
  assert.equal(await join_(code.toLowerCase()), 200);
  assert.equal(await join_(code), 403);
  const late = fleet.invite().code;
  clock.pass(16 * 60_000);
  assert.equal(await join_(late), 403);
  for (let i = 0; i < 10; i++) await join_("WRONG");
  assert.equal(await join_(fleet.invite().code), 429, "guessing is slowed");
});

test("FLT-02 Only joined machines are answered: a made-up key saves nothing", async () => {
  const { url, dir } = await setup();
  for (const path of ["/sync", "/results"]) {
    const res = await fetch(url + path, { method: "POST", headers: { authorization: "Bearer made-up" }, body: JSON.stringify({ job: "x", items: [{ id: "quick:x:0" }] }) });
    assert.equal(res.status, 401);
  }
  assert.deepEqual(kept(dir), []);
  assert.equal((await fetch(`${url}/files/coordinator.ts`)).status, 404, "only the worker's files are read out");
  assert.equal((await fetch(`${url}/files/../fleet.json`)).status, 404);
});

test("FLT-03 A removed machine is shut out: and its job goes to another", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  const a = await s.join("a"), b = await s.join("b");
  await a.tick();
  assert.ok(a.current());
  s.fleet.remove(s.fleet.view().machines[0].id);
  await b.tick();
  assert.ok(b.current());
  await assert.rejects(() => a.tick(), Removed);
  b.current()!.stop.abort();
});

test("FLT-04 The coordinator is closed until opened: it listens on this computer only", async () => {
  const { fleet } = await setup();
  assert.equal(fleet.listen(), "local");
  const mine = { private: ["100.64.0.5"], home: ["192.168.1.5"] };
  assert.deepEqual(hostsFor("local", mine), ["127.0.0.1"]);
  assert.deepEqual(hostsFor("private", mine), ["127.0.0.1", "100.64.0.5"]);
  assert.deepEqual(hostsFor("home", mine), ["0.0.0.0"]);
});

test("FLT-05 The owner sees every machine: a quiet one is offline, and no key is shown", async () => {
  const s = await setup();
  const a = await s.join("laptop");
  await a.tick();
  assert.equal(s.fleet.view().machines[0].online, true);
  assert.equal(s.fleet.view().machines[0].buffer!.limit, 1e6);
  s.clock.pass(61_000);
  const [m] = s.fleet.view().machines;
  assert.equal(m.online, false);
  assert.equal(s.clock.now() - m.seen, 61_000);
  assert.ok(!("keyHash" in m));
});

test("FLT-06 A paused machine gets no job: until it is resumed", async () => {
  const s = await setup();
  s.fleet.runNow("quick", 1);
  const a = await s.join("a"), id = s.fleet.view().machines[0].id;
  s.fleet.pause(id, true);
  await a.tick();
  assert.equal(a.current(), null);
  s.fleet.pause(id, false);
  await a.tick();
  assert.ok(a.current());
  await a.current()!.done;
});

test("FLT-07 Schedule cards say when work runs: in Hanoi time, also over midnight", () => {
  const card = (start: string, end: string, days = [1]) => openWindows([{ id: "c", days, start, end, kind: "quick", on: true }], [], 0);
  assert.deepEqual(card("20:00", "22:00"), []);
  const at = (start: string, end: string, now: number) => openWindows([{ id: "c", days: [1], start, end, kind: "quick", on: true }], [], now).map((w) => w.run);
  assert.deepEqual(at("20:00", "22:00", monday("21:30")), ["card:c:2027-01-04"]);
  assert.deepEqual(at("20:00", "22:00", monday("00:30") + 86400_000), []);
  assert.deepEqual(at("23:00", "01:00", monday("21:30")), []);
  assert.deepEqual(at("23:00", "01:00", monday("00:30") + 86400_000), ["card:c:2027-01-04"]);
  assert.deepEqual(at("23:00", "01:00", monday("00:30")), [], "Sunday is not on the card");
});

test("FLT-07 Schedule cards say when work runs: added, changed, switched off and removed", async () => {
  const s = await setup();
  assert.match(s.fleet.card({ days: [], start: "09:00", end: "11:00", kind: "quick", on: true })!, /day/);
  assert.match(s.fleet.card({ days: [1], start: "9", end: "11:00", kind: "quick", on: true })!, /start/);
  assert.match(s.fleet.card({ days: [1], start: "09:00", end: "11:00", kind: "facebook", on: true })!, /no such job/);
  assert.equal(s.fleet.card({ days: [1], start: "09:00", end: "11:00", kind: "quick", on: true }), null);
  assert.deepEqual(s.fleet.view().jobs.map((j) => j.state), ["waiting", "waiting"]);
  const [card] = s.fleet.view().cards;
  assert.equal(card.open, true);
  s.fleet.card({ ...card, on: false });
  assert.deepEqual(s.fleet.view().jobs.map((j) => j.state), ["closed", "closed"]);
  s.fleet.card({ ...card, on: true });
  assert.equal(s.fleet.view().jobs.length, 2, "the same opening does not make its jobs again");
  s.fleet.dropCard(card.id);
  assert.deepEqual(s.fleet.view().cards, []);
});

test("FLT-19 A target picks the machines: one aimed at an account goes only to its machine", async () => {
  const links = new Map<string, number>(), { fleet } = await setup(monday("10:00"), undefined, (m) => links.get(m));
  const one = fleet.join(fleet.invite().code, "one", "test")!.id, two = fleet.join(fleet.invite().code, "two", "test")!.id;
  links.set(two, 7);
  assert.equal(fleet.runNow("endless", 1, [7]), null);
  assert.equal(fleet.sync(one, empty).job, undefined);
  const { job } = fleet.sync(two, empty);
  assert.ok(job);
  assert.doesNotMatch(JSON.stringify(job), /account/);
  links.delete(two);
  assert.deepEqual(fleet.sync(two, { ...empty, job: job.id }), { stop: true });
});
test("FLT-08 Work can be run now: for the hours given and no longer", async () => {
  const s = await setup();
  assert.equal(s.fleet.runNow("quick", 2), null);
  assert.match(s.fleet.runNow("quick", 25)!, /24 hours/);
  s.clock.pass(2 * 3600_000 - 1000);
  assert.equal(s.fleet.view().manual.length, 1);
  s.clock.pass(2000);
  assert.deepEqual(s.fleet.view().jobs.map((j) => j.state), ["closed", "closed"]);
  s.fleet.runNow("quick", 2);
  s.fleet.stopNow(s.fleet.view().manual[0].id);
  assert.ok(s.fleet.view().jobs.every((j) => j.state === "closed"));
});

test("FLT-09 Work stops outside its hours: also with the coordinator off", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  const a = await s.join("a");
  await a.tick();
  s.down();
  await wait(60);
  s.clock.pass(3600_000);
  await a.current()!.done;
  assert.equal(a.current(), null);
  assert.ok(a.out.bytes() > 0, "what it made is kept");
});

test("FLT-09 Work stops outside its hours: a card switched off stops the worker at its next report", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  const a = await s.join("a");
  await a.tick();
  const done = a.current()!.done;
  s.fleet.stopNow(s.fleet.view().manual[0].id);
  await a.tick();
  await done;
  assert.equal(a.current(), null);
});

test("FLT-10 A job goes to one machine at a time: and the next one to the next", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  s.fleet.join(s.fleet.invite().code, "a", "x"); s.fleet.join(s.fleet.invite().code, "b", "x");
  const [a, b] = s.fleet.view().machines.map((m) => m.id);
  assert.ok(s.fleet.sync(a, empty).job);
  assert.equal(s.fleet.sync(b, empty).job, undefined);
  // a machine that restarted is given its own job again, not a second one
  assert.equal(s.fleet.sync(a, empty).job?.id, s.fleet.view().jobs[0].id);
});

test("FLT-11 A quiet machine's job is lent again: and given up after 3 losses", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  const ids = ["a", "b", "c", "d"].map((n) => (s.fleet.join(s.fleet.invite().code, n, "x"), s.fleet.view().machines.at(-1)!.id));
  const job = s.fleet.sync(ids[0], empty).job!;
  s.clock.pass(61_000);
  assert.equal(s.fleet.sync(ids[1], empty).job?.id, job.id);
  assert.equal(s.fleet.sync(ids[0], { ...empty, job: job.id }).stop, true, "the first is told to stop");
  s.clock.pass(61_000);
  assert.equal(s.fleet.sync(ids[2], empty).job?.id, job.id);
  s.clock.pass(61_000);
  assert.equal(s.fleet.sync(ids[3], empty).job, undefined);
  assert.equal(s.fleet.view().jobs[0].state, "failed");
});

test("FLT-12 An item is kept once: however often it arrives, also after a restart", async () => {
  const s = await setup();
  s.fleet.runNow("quick", 1);
  s.fleet.join(s.fleet.invite().code, "a", "x"); s.fleet.join(s.fleet.invite().code, "b", "x");
  const [a, b] = s.fleet.view().machines.map((m) => m.id);
  const job = s.fleet.sync(a, empty).job!, send = { job: job.id, items: [{ id: `quick:${job.id}:0` }, { id: `quick:${job.id}:1` }], done: true };
  assert.equal(s.fleet.deliver(a, send).length, 2);
  assert.equal(s.fleet.deliver(b, send).length, 2, "the second is told it is saved too");
  s.down(); await s.restart();
  s.fleet.deliver(a, send);
  assert.equal(kept(s.dir).length, 2);
  assert.equal(s.fleet.view().total.quick, 2);
});

test("FLT-13 Results wait on disk until the coordinator has them: through a coordinator off and a worker restart", async () => {
  const s = await setup();
  s.fleet.runNow("quick", 1);
  const dir = folder(), a = await s.join("a", 1, dir);
  await a.tick();
  s.down();
  await a.current()!.done;
  await a.tick();                                                   // cannot reach it: nothing is lost, nothing thrown
  assert.deepEqual(kept(s.dir), []);
  const again = worker(dir, { url: s.url, id: "", key: "", limitMb: 1, spareMb: 0 }, { kinds, log: () => {} });
  assert.equal(again.out.unsent().length, 1, "still on the disk after a restart");
  await s.restart();
  await a.tick();
  assert.equal(kept(s.dir).length, 3);
  assert.equal(a.out.bytes(), 0);
  assert.equal(s.fleet.view().jobs[0].state, "done");
  await a.current()?.done;
});

test("FLT-13 Results wait on disk until the coordinator has them: a restarted coordinator waits before taking a job back", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  const a = await s.join("a");
  await a.tick();
  s.down(); s.clock.pass(10 * 60_000); await s.restart();
  assert.equal(s.fleet.view().jobs[0].state, "lent");
  await a.tick();
  assert.ok(a.current(), "the machine carries on with its job");
  a.current()!.stop.abort();
});

test("FLT-14 A nearly full buffer pauses work: and goes on once sent", async () => {
  const s = await setup();
  s.fleet.runNow("endless", 1);
  // a limit of 300 bytes, which two items nearly fill
  const a = await s.join("a", 0.0003);
  await a.tick();
  s.down();
  await wait(150);
  const held = a.out.bytes();
  await wait(100);
  assert.equal(a.out.bytes(), held, "it waits");
  assert.ok(a.out.full() && held < 240 + 120, "it stops at 80%, at most one item past it");
  await s.restart();
  await a.tick();
  await wait(100);
  assert.ok(kept(s.dir, "endless").length > 0);
  assert.ok(a.out.bytes() > 0, "it went on");
  a.current()!.stop.abort();
});

test("FLT-14 A nearly full buffer pauses work: a full disk takes no new job", async () => {
  const s = await setup();
  s.fleet.runNow("quick", 1);
  const got = s.fleet.join(s.fleet.invite().code, "a", "x")!;
  const a = worker(folder(), { url: s.url, ...got, limitMb: 1, spareMb: 1e12 }, { kinds, log: () => {} });
  await a.tick();
  assert.equal(a.current(), null);
  assert.equal(s.fleet.view().machines[0].buffer!.full, true);
});

test("FLT-15 A worker runs only built-in job kinds: an unknown one is reported, not run", async () => {
  const s = await setup();
  s.fleet.runNow("quick", 1);
  const got = s.fleet.join(s.fleet.invite().code, "old", "x")!;
  const old = worker(folder(), { url: s.url, ...got, limitMb: 1, spareMb: 0 }, { kinds: {}, log: () => {} });
  await old.tick();
  await old.current()?.done;
  await old.tick();
  assert.match(s.fleet.view().jobs[0].note!, /no job of the kind "quick"/);
  assert.deepEqual(kept(s.dir), []);
  await old.current()?.done;
});

/** AWS and SSH that only write down what they were asked. `broken` names a step that fails. */
function cloud(broken = "") {
  const asked: string[] = [], lines: string[] = [], allowed: string[] = [];
  const answers: Record<string, unknown> = {
    "sts get-caller-identity": { Account: "000000000000" }, "ssm get-parameter": { Parameter: { Value: "ami-made-up" } }, "ec2 create-security-group": { GroupId: "sg-made-up" },
    "ec2 run-instances": { Instances: [{ InstanceId: "i-made-up" }] }, "ec2 describe-instances": { Reservations: [{ Instances: [{ PublicIpAddress: "203.0.113.5" }] }] },
  };
  const deps: Deps = {
    async run(command, args) {
      const what = command === "aws" ? `${args[0]} ${args[1]}` : command === "ssh" ? `ssh ${args.at(-1)}` : command;
      asked.push(what);
      if (args[1] === "authorize-security-group-ingress") allowed.push(args[args.indexOf("--cidr") + 1]);
      if (broken && what.includes(broken)) throw new Error("made-up failure");
      return JSON.stringify(answers[what] ?? {});
    },
    ips: async () => ["198.51.100.7", "203.0.113.9"],
    coordinator: async () => ({ code: "CODE", drive: async () => ({ items: 30, done: 6, jobs: 6 }), close: () => asked.push("tunnel closed") }),
    pause: async () => {},
    log: (l) => lines.push(l),
  };
  return { asked, lines, allowed, run: (more = {}) => awsTest({ region: "ap-southeast-1", account: "000000000000", dir: folder(), name: "made-up", ...more }, deps) };
}

test("FLT-16 A test machine is shut down: after a run that worked", async () => {
  const c = cloud();
  assert.deepEqual(await c.run(), { ok: true, created: true });
  assert.ok(c.asked.includes("ec2 stop-instances"));
  assert.match(c.lines.join("\n"), /30 items reached[\s\S]*stopped machine i-made-up/);
  const gone = cloud();
  await gone.run({ terminate: true });
  assert.ok(["ec2 terminate-instances", "ec2 delete-security-group", "ec2 delete-key-pair"].every((a) => gone.asked.includes(a)));
  assert.match(gone.lines.at(-1)!, /Nothing is left/);
});

test("FLT-16 A test machine is shut down: also when installing on it fails", async () => {
  const c = cloud("install.sh");
  assert.deepEqual(await c.run(), { ok: false, created: true });
  assert.ok(c.asked.includes("ec2 stop-instances"));
  const early = cloud("run-instances");
  assert.deepEqual(await early.run(), { ok: false, created: false });
  assert.ok(early.asked.includes("ec2 delete-security-group") && !early.asked.includes("ec2 stop-instances"));
  const stuck = cloud("stop-instances");
  await stuck.run();
  assert.match(stuck.lines.at(-1)!, /CHECK THE AWS CONSOLE[\s\S]*i-made-up/);
});

test("FLT-16 A test machine is shut down: none is created before the account is named", async () => {
  for (const account of [undefined, "111111111111"]) {
    const c = cloud();
    assert.equal((await c.run({ account })).created, false);
    assert.deepEqual(c.asked, ["sts get-caller-identity"]);
  }
});

test("the install script puts a whole worker on a machine", { skip: process.platform === "win32" }, async () => {
  const s = await setup(), home = folder();
  const { code } = s.fleet.invite();
  const out = await new Promise<string>((done, fail) => execFile("sh", ["-c", `curl -fsS ${s.url}/install.sh | sh -s -- ${code}`], { env: { PATH: `${dirname(process.execPath)}:${process.env.PATH}`, HOME: home, GADA_NO_SERVICE: "1" } }, (e, o, err) => (e ? fail(new Error(err)) : done(o))));
  assert.match(out, /Joined/);
  assert.deepEqual(readdirSync(join(home, ".gada-worker", "app")).sort(), [...PACKAGE].sort());
  assert.equal(s.fleet.view().machines.length, 1);
});

test("every fleet requirement is tested or listed as not tested", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  const wanted = [...read("openspec/changes/add-crawler-fleet/specs/fleet/spec.md").matchAll(/^### Requirement: (.+)$/gm)].map((m) => m[1]);
  const tested = new Set([...read("fleet/fleet.test.ts").matchAll(/^test\("(FLT-[^":]+):/gm)].map((m) => m[1]));
  const listed = [...(read("docs/fleet.md").split("\n## Not tested\n")[1] ?? "").matchAll(/^- (FLT-[^:\n]+)/gm)].map((m) => m[1]);
  assert.deepEqual([...tested].filter((n) => !wanted.includes(n)), []);
  assert.deepEqual(wanted.filter((n) => tested.has(n) === listed.includes(n)), []);
});

test("the machine is let in from every address of this computer", async () => {
  const c = cloud();
  await c.run({ allow: ["192.0.2.1", "203.0.113.9"] });
  assert.deepEqual(c.allowed, ["198.51.100.7/32", "203.0.113.9/32", "192.0.2.1/32"]);
  const bad = cloud();
  assert.equal((await bad.run({ allow: ["0.0.0.0/0"] })).ok, false);
  assert.deepEqual(bad.allowed, []);
});

test("files with Windows line endings are handed out with Unix ones", async () => {
  const from = folder();
  writeFileSync(join(from, "install.sh"), "set -eu\r\necho __COORDINATOR__\r\n");
  writeFileSync(join(from, "cli.ts"), "a\r\nb\r\n");
  const server = createServer(handler(coordinator(folder()), Date.now, from));
  servers.push(server);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  for (const path of ["/install.sh", "/files/cli.ts"]) assert.doesNotMatch(await (await fetch(url + path)).text(), /\r/);
});

test("FLT-17 A linked machine gets no crawling job: others do, and it still gets other work", async () => {
  const tied = new Set<string>(), s = await setup(monday("10:00"), (m) => tied.has(m));
  for (const name of ["a", "b"]) s.fleet.join(s.fleet.invite().code, name, "x");
  const [a, b] = s.fleet.view().machines.map((m) => m.id);
  tied.add(a);
  s.fleet.runNow("crawl", 1);
  assert.equal(s.fleet.sync(a, empty).job, undefined);
  const job = s.fleet.sync(b, empty).job!;
  assert.equal(job.kind, "crawl");
  // linked while it crawls: told to stop, and the job goes back
  tied.add(b);
  assert.equal(s.fleet.sync(b, { ...empty, job: job.id }).stop, true);
  assert.equal(s.fleet.view().jobs[0].state, "waiting");
  assert.equal(s.fleet.sync(b, empty).job, undefined);
  s.fleet.runNow("quick", 1);
  assert.equal(s.fleet.sync(a, empty).job?.kind, "quick");
  tied.delete(b);
  assert.equal(s.fleet.sync(b, empty).job?.kind, "crawl");
});

test("FLT-18 The coordinator's computer is a machine: off until switched on, never removed, the same after a restart", async () => {
  const s = await setup();
  const first = s.fleet.self("desk", "linux");
  s.fleet.runNow("quick", 1);
  const a = worker(folder(), { url: s.url, ...first, limitMb: 1, spareMb: 0 }, { kinds, log: () => {} });
  await a.tick();
  assert.equal(a.current(), null, "off at first");
  s.fleet.pause(first.id, false);
  await a.tick();
  assert.ok(a.current());
  await a.current()!.done;
  s.fleet.remove(first.id);
  s.down(); await s.restart();
  const again = s.fleet.self("desk", "linux");
  assert.equal(again.id, first.id);
  assert.equal(s.fleet.who(first.key), undefined, "the old key is no more");
  assert.deepEqual(s.fleet.view().machines.map((m) => [m.self, m.paused]), [[true, false]]);
});
