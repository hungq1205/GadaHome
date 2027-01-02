/**
 * Serves the built page and the collected posts, and nothing else: no path of a request is ever turned into a file name.
 * Without a password it answers this computer only. With one it answers other devices too, and everything needs the password.
 */
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { join } from "node:path";
import { coordinator, fleetServer } from "../../fleet/index.ts";
import { collector } from "./collect.ts";
import { COLLECTED, serveCollected } from "./collected.ts";
import { accountOf, fleetApi, linkedTo, selfWorker } from "./fleet.ts";
import { savedPassword, SESSIONS } from "./password.ts";
import { stateFile } from "./state.ts";

const DAYS = 7, COOKIE = "gada_session", TRIES = 5, MINUTE = 60_000;
type Check = ((password: string) => Promise<boolean>) | null;

const page = (note: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Gada</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:light-dark(#fff,#111);color:light-dark(#111,#eee)}
form{display:grid;gap:12px;width:min(18rem,calc(100vw - 3rem))}h1{font-size:20px;margin:0}input,button{font:inherit;padding:10px 12px;border-radius:10px;border:1px solid light-dark(#ddd,#333);background:light-dark(#f7f7f7,#222);color:inherit}
button{background:#2b7fff;border-color:#2b7fff;color:#fff;cursor:pointer}p{margin:0;color:light-dark(#c00,#f77);font-size:14px}</style>
<form method="post" action="/login"><h1>Gada</h1><input type="password" name="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required autofocus>${note && `<p role="alert">${note}</p>`}<button>Sign in</button></form></html>`;

const readSessions = (path: string): [string, number][] => { try { return path ? JSON.parse(readFileSync(path, "utf8")) : []; } catch { return []; } };

export function dashboard(check: Check, html: () => string | Buffer, collected = serveCollected(undefined, undefined, !!check), now = Date.now, kept = "") {
  const sessions = new Map<string, number>(readSessions(kept)), wrong = new Map<string, { n: number; until: number }>();
  let checking = 0, turn: Promise<unknown> = Promise.resolve();
  const id = (token: string) => createHash("sha256").update(token).digest("hex");
  const signedIn = (req: IncomingMessage) => {
    const token = req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    return !!token && (sessions.get(id(token)) ?? 0) > now();
  };
  const send = (res: ServerResponse, code: number, body: string | Buffer, more: Record<string, string> = {}) => {
    res.writeHead(code, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-frame-options": "DENY", ...more }); res.end(body);
  };
  const body = (req: IncomingMessage) => new Promise<string | null>((done) => {
    let text = "";
    req.setEncoding("utf8").on("data", (d: string) => { text += d; if (text.length > 4096) { done(null); req.destroy(); } }).on("end", () => done(text)).on("error", () => done(null));
  });
  /** One password is checked at a time, and an address that keeps guessing waits longer each time. */
  async function login(req: IncomingMessage, res: ServerResponse) {
    const from = req.socket.remoteAddress ?? "", text = await body(req);
    if (text === null) return;
    const w = wrong.get(from) ?? { n: 0, until: 0 };
    if (w.until > now()) return send(res, 429, page(`Too many tries. Wait ${Math.ceil((w.until - now()) / MINUTE)} min.`), { "retry-after": String(Math.ceil((w.until - now()) / 1000)) });
    if (checking >= 8) return send(res, 503, page("Busy. Try again."));
    // counted before the check, so many tries at once do not slip through
    w.n++; if (w.n >= TRIES) w.until = now() + Math.min(60, 2 ** (w.n - TRIES)) * MINUTE;
    wrong.delete(from); wrong.set(from, w);
    if (wrong.size > 10_000) wrong.delete(wrong.keys().next().value!);
    checking++;
    const mine = turn.then(() => check!(new URLSearchParams(text).get("password") ?? ""));
    turn = mine.catch(() => {});
    let ok = false;
    try { ok = await mine; } finally { checking--; }
    if (!ok) return send(res, 401, page("Wrong password"));
    wrong.delete(from);
    for (const [k, until] of sessions) if (until <= now()) sessions.delete(k);
    const token = randomBytes(32).toString("base64url");
    sessions.set(id(token), now() + DAYS * 86400_000);
    // only hashes are written, so the file signs nobody in
    if (kept) { try { writeFileSync(kept, JSON.stringify([...sessions]), { mode: 0o600 }); } catch (e) { console.error("The sign-in is forgotten at the next restart:", (e as Error).message); } }
    send(res, 303, "", { location: "/", "set-cookie": `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DAYS * 86400}` });
  }
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const path = (req.url ?? "/").split("?")[0];
      if (check && req.method === "POST" && path === "/login") return await login(req, res);
      // a change needs a header only the dashboard's own page can set, and must not come from another site
      const origin = req.headers.origin;
      const own = req.method === "POST" && path.startsWith("/collected/") && req.headers["x-gada"] === "1" && (!origin || origin === `http://${req.headers.host}`);
      if (req.method !== "GET" && req.method !== "HEAD" && !own) return send(res, 405, "");
      if (check && !signedIn(req)) return path === "/" ? send(res, 200, page("")) : send(res, 401, "");
      if (path === "/") return send(res, 200, html());
      await collected(req, res, () => send(res, 404, ""));
    } catch (e) { console.error("The dashboard could not answer:", (e as Error).message); if (!res.headersSent) send(res, 500, ""); }
  };
}

if (import.meta.main) {
  const check = savedPassword(), host = check ? "0.0.0.0" : "127.0.0.1", port = Number(process.env.PORT ?? 3000);
  const collect = collector(COLLECTED, stateFile());
  // the machines that take jobs, on a port of their own
  const fleetDir = process.env.GADA_FLEET_DIR ?? join(COLLECTED, "fleet");
  const fleet = coordinator(fleetDir, Date.now, undefined, linkedTo(stateFile()), accountOf(stateFile())), machines = fleetServer(fleet);
  const collected = serveCollected(undefined, undefined, !!check, { check: (user) => collect.check(user), status: () => collect.status(), fleet: fleetApi(fleet, machines) });
  // again every few seconds: a private network's address appears only once that network is up
  void machines.open().then(() => selfWorker(fleet, machines.port(), fleetDir)).catch((e) => console.error("This computer cannot take jobs:", (e as Error).message));
  setInterval(() => { try { void machines.open(); fleet.view(); } catch (e) { console.error("The machines could not be looked after:", (e as Error).message); } }, 10_000).unref();
  const server = createServer(dashboard(check, () => readFileSync(join(import.meta.dirname, "../dist/index.html")), collected, undefined, SESSIONS));
  server.headersTimeout = 10_000; server.requestTimeout = 60_000; server.maxConnections = 200;
  // the week in the trash passes whether or not a page is open
  setInterval(() => { try { stateFile().read(); } catch (e) { console.error("The trash could not be emptied:", (e as Error).message); } }, 3600_000).unref();
  // no visit starts by itself: this writes switch changes to the log
  const trouble = (e: unknown) => console.error("Collecting could not go on:", (e as Error).message);
  try { collect.settle(); } catch (e) { trouble(e); }
  setInterval(() => { try { void collect.tick()?.catch(trouble); } catch (e) { trouble(e); } }, 3000).unref();
  server.listen(port, host, () => console.log(`Dashboard on port ${port}, ${check ? "from any device, with the password" : "this computer only"}`));
}
