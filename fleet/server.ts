/**
 * What workers talk to: join, report, deliver, and the files of the worker package. It answers this computer only until the
 * owner opens it. Plain HTTP: between computers it is meant for a private network such as Tailscale, which encrypts.
 */
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import type { Coordinator } from "./coordinator.ts";
import { type Delivery, PORT, type Report } from "./protocol.ts";
import type { Listen } from "./view.ts";

/** The files a worker is made of. Only these are ever read out. */
export const PACKAGE = ["package.json", "protocol.ts", "jobs.ts", "buffer.ts", "worker.ts", "cli.ts"];
const SCRIPTS = ["install.sh", "install.ps1"];
const MOST = 2_000_000, GUESSES = 10;

const body = (req: IncomingMessage) => new Promise<unknown>((done, fail) => {
  let text = "";
  req.setEncoding("utf8").on("data", (d: string) => { text += d; if (text.length > MOST) { fail(new Error("Too large")); req.destroy(); } })
    .on("end", () => { try { done(JSON.parse(text)); } catch { fail(new Error("Not JSON")); } }).on("error", fail);
});
const isReport = (r: any): r is Report => !!r && (r.job === null || typeof r.job === "string") && Array.isArray(r.unsent) && typeof r.buffer?.bytes === "number" && typeof r.buffer?.limit === "number";
const isDelivery = (d: any): d is Delivery => !!d && typeof d.job === "string" && Array.isArray(d.items) && d.items.every((i: any) => typeof i?.id === "string" && i.id.length <= 200);

export function handler(fleet: Coordinator, now: () => number = Date.now, from = import.meta.dirname) {
  let wrong = 0, since = 0;
  // Git on Windows may give the files Windows line endings, which a shell on Ubuntu cannot run
  const read = (name: string) => readFileSync(join(from, name), "utf8").replaceAll("\r\n", "\n");
  return async (req: IncomingMessage, res: ServerResponse) => {
    const send = (code: number, value: unknown, type = "application/json") => { res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" }); res.end(typeof value === "string" ? value : JSON.stringify(value)); };
    try {
      const path = (req.url ?? "/").split("?")[0];
      if (req.method === "GET") {
        const name = path.slice(1);
        // the script is told the address it was fetched from, and nothing else that could be in that header
        const host = /^[\w.\-]+(:\d+)?$|^\[[0-9a-f:]+\](:\d+)?$/i.test(req.headers.host ?? "") ? req.headers.host! : "localhost";
        if (SCRIPTS.includes(name)) return send(200, read(name).replaceAll("__COORDINATOR__", `http://${host}`).replaceAll("__FILES__", PACKAGE.join(" ")), "text/plain; charset=utf-8");
        const file = path.startsWith("/files/") ? path.slice("/files/".length) : "";
        if (PACKAGE.includes(file)) return send(200, read(file), "text/plain; charset=utf-8");
        return send(404, {});
      }
      if (req.method !== "POST") return send(405, {});
      if (path === "/join") {
        if (now() - since > 60_000) { since = now(); wrong = 0; }
        if (wrong >= GUESSES) return send(429, { why: "Too many wrong codes. Wait a minute" });
        const b = (await body(req)) as { code?: unknown; name?: unknown; os?: unknown };
        const joined = typeof b?.code === "string" ? fleet.join(b.code, String(b.name ?? ""), String(b.os ?? "")) : null;
        if (!joined) { wrong++; return send(403, { why: "That code was used, is too old, or was never made" }); }
        return send(200, joined);
      }
      const machine = fleet.who(req.headers.authorization?.replace(/^Bearer /, "") ?? "");
      if (!machine) return send(401, { why: "This machine is not joined" });
      if (path === "/sync") { const r = await body(req); return isReport(r) ? send(200, fleet.sync(machine, r)) : send(400, {}); }
      if (path === "/results") { const d = await body(req); return isDelivery(d) ? send(200, { saved: fleet.deliver(machine, d) }) : send(400, {}); }
      send(404, {});
    } catch (e) { console.error("The coordinator could not answer:", (e as Error).message); if (!res.headersSent) send(500, {}); }
  };
}

const inRange = (ip: string, a: number, from: number, to: number) => { const [x, y] = ip.split(".").map(Number); return x === a && y >= from && y <= to; };
/** This computer's addresses on a private network (Tailscale's range) and at home. */
export function addresses(all = networkInterfaces()) {
  const ips = Object.values(all).flat().filter((n) => n && n.family === "IPv4" && !n.internal).map((n) => n!.address);
  return { private: ips.filter((ip) => inRange(ip, 100, 64, 127)), home: ips.filter((ip) => inRange(ip, 10, 0, 255) || inRange(ip, 172, 16, 31) || inRange(ip, 192, 168, 168)) };
}
/** Which addresses to listen on. "private" keeps this computer's own, and answers the private network too. */
export const hostsFor = (mode: Listen, mine = addresses()) => (mode === "home" ? ["0.0.0.0"] : mode === "private" ? ["127.0.0.1", ...mine.private] : ["127.0.0.1"]);

export function fleetServer(fleet: Coordinator, port = Number(process.env.GADA_FLEET_PORT ?? PORT)) {
  let servers: Server[] = [], problem: string | null = null, wanted = "";
  const close = () => { for (const s of servers) { s.close(); s.closeAllConnections(); } servers = []; };
  return {
    /** Listens as the owner last chose. Called again when that changes or an address appears, such as when Tailscale starts. */
    open() {
      const hosts = hostsFor(fleet.listen());
      if (hosts.join() === wanted && !problem) return Promise.resolve();
      wanted = hosts.join(); problem = null;
      close();
      const handle = handler(fleet);
      return Promise.all(hosts.map((host) => new Promise<void>((done) => {
        const s = createServer(handle);
        s.headersTimeout = 10_000; s.requestTimeout = 60_000; s.maxConnections = 200;
        s.once("error", (e) => { problem = `Not listening on ${host}:${port}: ${e.message}`; console.error(problem); done(); });
        s.listen(port, host, () => done());
        servers.push(s);
      }))).then(() => {});
    },
    close() { close(); wanted = ""; },
    port: () => (servers[0]?.address() as { port: number } | null)?.port ?? port,
    problem: () => problem,
  };
}
