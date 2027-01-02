import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { coordinator } from "../../fleet/index.ts";
import { fleetApi, linkedTo } from "./fleet.ts";
import { stateFile } from "./state.ts";

test("the Machines page's requests reach the coordinator and show no key", async () => {
  const dir = mkdtempSync(join(tmpdir(), "fleet-api-"));
  try {
    let opened = 0;
    const fleet = coordinator(dir), api = fleetApi(fleet, { open: async () => { opened++; }, port: () => 3001, problem: () => null }, () => ({ private: [], home: [] }));
    const post = async (what: string, body: object) => api(`/collected/fleet/${what}`, "POST", async () => JSON.stringify(body));
    const [, invite] = await post("invite", {});
    fleet.join((invite as { code: string }).code, "laptop", "test");
    assert.equal((await post("card", { days: [1], start: "20:00", end: "22:00", kind: "sample", on: true }))[0], 200);
    assert.deepEqual(await post("run-now", { kind: "nothing", hours: 1 }), [400, { why: "There is no such job" }]);
    assert.equal((await post("listen", { mode: "everyone" }))[0], 400);
    assert.equal((await post("listen", { mode: "home" }))[0], 200);
    assert.equal(opened, 1);
    const [code, shown] = await api("/collected/fleet", "GET", async () => "");
    assert.equal(code, 200);
    assert.equal((shown as { listen: string }).listen, "home");
    assert.equal((shown as { machines: unknown[] }).machines.length, 1);
    assert.doesNotMatch(JSON.stringify(shown), /keyHash|codes/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("the coordinator is told which machines the Accounts panel links", () => {
  const dir = mkdtempSync(join(tmpdir(), "fleet-link-"));
  try {
    const state = stateFile(join(dir, "state.json")), linked = linkedTo(state);
    assert.equal(linked("m1"), false);
    state.patch({ set: { accounts: [{ id: 1, name: "một", machine: "m1" }] } });
    assert.equal(linked("m1"), true);
    assert.equal(linked("m2"), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
