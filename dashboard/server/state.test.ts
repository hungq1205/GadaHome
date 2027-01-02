import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { changes } from "../src/shared.ts";
import { programs } from "./programs.ts";
import { dashboard } from "./serve.ts";
import { serveCollected } from "./collected.ts";
import { merge, stateFile } from "./state.ts";

test("DSH-31 Every device sees the same: two devices do not wipe each other, and an old copy only fills gaps", () => {
  const dir = mkdtempSync(join(tmpdir(), "state-")), file = stateFile(join(dir, "state.json"));
  try {
    file.patch(changes({}, { posts: { a: 1 }, blocked: ["1"], accounts: [{ id: 1 }] })!);
    file.patch(changes({}, { posts: { b: 2 } })!);                       // a second device that has not seen the first
    file.patch({ ...changes({}, { posts: { a: 9, c: 3 }, accounts: [] })!, fill: true });
    assert.deepEqual(file.read().data, { posts: { a: 1, b: 2, c: 3 }, blocked: ["1"], accounts: [{ id: 1 }] });
    file.patch(changes({ posts: { a: 1 }, blocked: ["1"] }, { posts: {}, blocked: [] })!);
    assert.deepEqual([file.read().data.posts, file.read().data.blocked, file.read().rev], [{ b: 2, c: 3 }, [], 4]);
    assert.equal(statSync(join(dir, "state.json")).mode & 0o777, 0o600);
    writeFileSync(join(dir, "state.json"), "{half");
    assert.throws(() => file.patch(changes({}, { posts: { z: 1 } })!));   // never written over
  } finally { rmSync(dir, { recursive: true }); }
});

test("DSH-32 Programs start and stop from the page: only the listed one, and only from the signed-in page itself", async () => {
  const ran: string[] = [], dir = mkdtempSync(join(tmpdir(), "programs-"));
  const run = programs("http://127.0.0.1:1", dir, async (c, a) => { ran.push(`${c} ${a.join(" ")}`); return "inactive\n"; });
  const open = dashboard(async (p) => p === "right one", () => "page", serveCollected(undefined, undefined, true, { state: stateFile(join(dir, "s.json")), programs: run }));
  const server = createServer(open);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const post = (path: string, headers: Record<string, string>) => fetch(at + path, { method: "POST", headers }).then((r) => r.status);
    const login = await fetch(`${at}/login`, { method: "POST", body: "password=right+one", redirect: "manual" });
    const cookie = login.headers.get("set-cookie")!.split(";")[0], stop = "/collected/programs/map-engine/stop";
    assert.equal(await post(stop, { "x-gada": "1" }), 401);
    assert.equal(await post(stop, { cookie }), 405);
    assert.equal(await post(stop, { cookie, "x-gada": "1", origin: "http://elsewhere.example" }), 405);
    assert.deepEqual(ran, []);
    assert.equal(await post(stop, { cookie, "x-gada": "1", origin: at }), 200);
    assert.deepEqual(ran, ["systemctl --user stop gada-map-engine"]);
    assert.equal(await post("/collected/programs/sshd/stop", { cookie, "x-gada": "1" }), 500);
    assert.equal(await post("/collected/programs/map-engine/start", { cookie, "x-gada": "1" }), 500);   // not installed here
    assert.equal(ran.filter((c) => c.includes("sshd") || c.startsWith("systemd-run")).length, 0);
  } finally { server.close(); rmSync(dir, { recursive: true }); }
});

test("DSH-33 Deleted posts wait a week in the trash: the day is this computer's, restore keeps the changes, then only the id stays", () => {
  const dir = mkdtempSync(join(tmpdir(), "trash-"));
  let now = 1_000_000;
  const file = stateFile(join(dir, "s.json"), () => now), day = 86400_000;
  try {
    file.patch(changes({}, { posts: { "a:1": { note: "edited" }, "a:2": {} }, trash: { "a:1": { at: 0, url: "https://example.test/1" }, "a:2": { at: 0 } } })!);
    assert.equal(file.read().data.trash!["a:1"].at, now);
    file.patch(changes({ trash: { "a:2": {} } }, {})!);                       // restored
    now += 7 * day - 1;
    assert.deepEqual(Object.keys(file.read().data.trash!), ["a:1"]);
    now += 1;
    const { data } = file.read();
    assert.deepEqual([data.trash, data.posts, data.gone], [{}, { "a:2": {} }, ["a:1", "https://example.test/1"]]);
    file.patch(changes({}, { posts: { "a:1": {} }, trash: { "a:1": { at: 0 } } })!);
    assert.deepEqual([file.read().data.trash, Object.keys(file.read().data.posts!)], [undefined, ["a:2"]]);
  } finally { rmSync(dir, { recursive: true }); }
});

test("DSH-76 An account can be linked to one machine: a second account cannot take it", () => {
  const a = { id: 1, name: "một", machine: "m1" }, b = { id: 2, name: "hai" };
  const got = merge({ accounts: [b, a] }, { set: { accounts: [{ ...b, machine: "m1" }, a] } });
  assert.deepEqual(got.accounts, [b, a]);
  const moved = merge(got, { set: { accounts: [{ ...b, machine: "m1" }, { id: 1, name: "một" }] } });
  assert.deepEqual(moved.accounts, [{ ...b, machine: "m1" }, { id: 1, name: "một" }], "free once the first lets it go");
});
