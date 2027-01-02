/**
 * The worker, on any computer with Node:
 *   node cli.ts join <coordinator address> <code> [--name n] [--limit-mb 500]
 *   node cli.ts run
 * Its key and the results waiting to be sent are in ~/.gada-worker, or the folder given with --dir.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir, hostname, platform, release } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { type Config, Removed, worker } from "./worker.ts";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { dir: { type: "string" }, name: { type: "string" }, "limit-mb": { type: "string" }, "spare-mb": { type: "string" } } });
const dir = values.dir ?? process.env.GADA_WORKER_DIR ?? join(homedir(), ".gada-worker"), file = join(dir, "config.json");
const [command, url, code] = positionals;
const end = (why: string): never => { console.error(why); process.exit(1); };

if (command === "join") {
  if (!url || !code) end("Usage: node cli.ts join <coordinator address> <code>");
  const limitMb = Number(values["limit-mb"] ?? 500), spareMb = Number(values["spare-mb"] ?? 500);
  if (!(limitMb > 0) || !(spareMb >= 0)) end("The limit must be a number of MB");
  const base = url.replace(/\/+$/, "");
  const res = await fetch(`${base}/join`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, name: values.name ?? hostname(), os: `${platform()} ${release()}` }) })
    .catch((e) => end(`${base} cannot be reached: ${e.cause?.message ?? e.message}`));
  const got = (await res.json().catch(() => ({}))) as { id: string; key: string; why?: string };
  if (!res.ok) end(got.why ?? `The coordinator answered ${res.status}`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(`${file}.new`, JSON.stringify({ url: base, id: got.id, key: got.key, limitMb, spareMb } satisfies Config), { mode: 0o600 });
  renameSync(`${file}.new`, file);
  console.log("Joined.");
} else if (command === "run") {
  if (!existsSync(file)) end("Join first: node cli.ts join <coordinator address> <code>");
  const stop = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => stop.abort());
  try { await worker(dir, JSON.parse(readFileSync(file, "utf8"))).loop(undefined, stop.signal); }
  // an end that is not a failure, so the computer does not start it again
  catch (e) { if (e instanceof Removed) console.log(e.message); else throw e; }
} else end("Usage: node cli.ts join <coordinator address> <code>, or node cli.ts run");
