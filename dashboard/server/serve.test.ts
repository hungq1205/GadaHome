import { readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { rmSync } from "node:fs";
/** The password in front of the dashboard. */
import assert from "node:assert/strict";
import { mkdtempSync, statSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { serveCollected } from "./collected.ts";
import { savedPassword, setPassword } from "./password.ts";
import { dashboard } from "./serve.ts";

const dir = mkdtempSync(join(tmpdir(), "gada-")), file = join(dir, "password"), WORD = "made-up words for a test";
writeFileSync(join(dir, "facebook-posts-merged.json"), "[]"); writeFileSync(join(dir, "extractions-621.json"), "[]");
type Answer = { code: number; text: string; cookie: string };
async function open(check: Parameters<typeof dashboard>[0], now = Date.now) {
  const server = createServer(dashboard(check, () => "THE PAGE", serveCollected(dir, undefined, !!check), now)).listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  const ask = (path: string, { method = "GET", headers = {}, body = "" } = {}) => new Promise<Answer>((done, fail) => {
    const r = request({ host: "127.0.0.1", port: (server.address() as AddressInfo).port, path, method, headers }, (a) => { let text = ""; a.on("data", (d) => { text += d; }).on("end", () => done({ code: a.statusCode!, text, cookie: a.headers["set-cookie"]?.[0] ?? "" })); });
    r.on("error", fail).end(body);
  });
  const login = (password: string) => ask("/login", { method: "POST", body: new URLSearchParams({ password }).toString() });
  return { ask, login, close: () => { server.closeAllConnections(); server.close(); } };
}

test("only a hash of the password is kept, readable by the owner only", async () => {
  await assert.rejects(setPassword("short", file)); assert.equal(savedPassword(file), null);
  await setPassword(WORD, file);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  const check = savedPassword(file)!;
  assert.deepEqual([await check(WORD), await check(WORD + "x"), await check("")], [true, false, false]);
  writeFileSync(join(dir, "damaged"), "x"); assert.throws(() => savedPassword(join(dir, "damaged")));
});
test("DSH-25 Other devices need the password: nothing is given before the password, and everything after it, by any name of the computer", async () => {
  const d = await open(savedPassword(file));
  assert.match((await d.ask("/")).text, /type="password"/);
  for (const path of ["/collected/posts", "/collected/spot?address=x", "/collected/modules", "/index.html", "/package.json", "/../package.json", "/%2e%2e/package.json"]) assert.deepEqual([(await d.ask(path)).code, (await d.ask(path)).text], [401, ""], path);
  assert.equal((await d.ask("/", { headers: { cookie: "gada_session=guess" } })).text.includes("THE PAGE"), false);
  const { code, cookie } = await d.login(WORD);
  assert.equal(code, 303); assert.match(cookie, /HttpOnly; SameSite=Strict/);
  const headers = { cookie: cookie.split(";")[0], host: "192.0.2.7:3000" };
  assert.equal((await d.ask("/", { headers })).text, "THE PAGE");
  assert.equal((await d.ask("/collected/posts", { headers })).code, 200);
  assert.equal((await d.ask("/collected/posts", { headers: { ...headers, "sec-fetch-site": "cross-site" } })).code, 403);
  for (const path of ["/package.json", "/../package.json", "/src/main.tsx", "/server/serve.ts"]) assert.equal((await d.ask(path, { headers })).code, 404, path);
  d.close();
});
test("guessing is slowed down, also when the tries come at once", async () => {
  let time = 1e12;
  const d = await open(async (p) => p === WORD, () => time);
  const codes = (await Promise.all(Array.from({ length: 8 }, () => d.login("wrong")))).map((a) => a.code);
  assert.deepEqual([codes.filter((c) => c === 401).length, codes.filter((c) => c === 429).length], [5, 3]);
  assert.equal((await d.login(WORD)).code, 429, "the right one waits too");
  time += 61_000; assert.equal((await d.login("wrong")).code, 401); time += 61_000; assert.equal((await d.login(WORD)).code, 429, "the wait doubles");
  time += 60_000; assert.equal((await d.login(WORD)).code, 303);
  d.close();
});
test("a sign-in ends after a week", async () => {
  let time = 1e12;
  const d = await open(async () => true, () => time), headers = { cookie: (await d.login("x")).cookie.split(";")[0] };
  assert.equal((await d.ask("/", { headers })).text, "THE PAGE");
  time += 7 * 86400_000 + 1; assert.notEqual((await d.ask("/", { headers })).text, "THE PAGE");
  d.close();
});
test("without a password only this computer's own names work", async () => {
  const d = await open(null);
  assert.equal((await d.ask("/")).text, "THE PAGE");
  assert.equal((await d.ask("/collected/posts", { headers: { host: "192.0.2.7:3000" } })).code, 403);
  assert.equal((await d.ask("/login", { method: "POST" })).code, 405);
  d.close();
});

// also: DSH-25 Other devices need the password
test("a sign-in is still good after a restart, until the password changes, and the file holds no token", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sessions-")), kept = join(dir, "sessions.json");
  const open = async () => { const s = createServer(dashboard(async () => true, () => "page", undefined, Date.now, kept)); await new Promise<void>((r) => s.listen(0, "127.0.0.1", r)); return { s, at: `http://127.0.0.1:${(s.address() as AddressInfo).port}` }; };
  try {
    const a = await open();
    const cookie = (await fetch(`${a.at}/login`, { method: "POST", body: "password=x", redirect: "manual" })).headers.get("set-cookie")!.split(";")[0];
    a.s.close();
    const b = await open();
    assert.equal(await (await fetch(b.at, { headers: { cookie } })).text(), "page");
    b.s.close();
    assert.doesNotMatch(readFileSync(kept, "utf8"), new RegExp(cookie.split("=")[1]));
    await setPassword("another one", join(dir, "password"));
    assert.equal(existsSync(kept), false);
  } finally { rmSync(dir, { recursive: true }); }
});
