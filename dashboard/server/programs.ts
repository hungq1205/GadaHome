/** The modules that run as programs of their own. The list is fixed: the page names one and says start or stop. */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { type Detail, rawError } from "../../backend/src/shared/detail.ts";
import { engineProblem } from "./map-engine.ts";

export type State = "not installed" | "stopped" | "starting" | "running" | "failed";
export interface Program { id: string; state: State; detail?: Detail }
export type Run = (command: string, args: string[]) => Promise<string>;

const run: Run = (command, args) => new Promise((done, fail) => execFile(command, args, { timeout: 15_000 }, (e, out, err) => (e && !out ? fail(new Error(`${command} ${args.join(" ")}: ${err || e.message}`)) : done(out))));
const UNIT = "gada-map-engine";
const FOLDER = resolve(import.meta.dirname, "../../../map-engine-local");

export function programs(engine: string, folder = process.env.GADA_MAP_ENGINE_DIR ?? FOLDER, exec: Run = run) {
  const python = join(folder, "venv/bin/python"), code = join(folder, "code/map-engine/python_server");
  const installed = () => existsSync(python) && existsSync(code);
  const active = async () => (await exec("systemctl", ["--user", "is-active", UNIT]).catch(() => "inactive")).trim();
  const log = () => exec("journalctl", ["--user", "-u", UNIT, "-n", "30", "--no-pager"]).catch((e) => rawError(e));
  const say = async (step: string, why: string, raw?: string): Promise<Detail> => ({ module: "Address to map", version: "Local map engine", step, input: { program: UNIT }, tried: [], why, time: new Date().toISOString(), raw: raw ?? (await log()) });

  async function mapEngine(): Promise<Program> {
    const id = "map-engine", problem = await engineProblem(engine);
    if (!problem) return { id, state: "running" };
    if (!installed()) return { id, state: "not installed", detail: problem };
    const s = await active();
    if (s === "failed") return { id, state: "failed", detail: await say("Running", "The program stopped with an error") };
    return { id, state: s === "active" || s === "activating" ? "starting" : "stopped", detail: { ...problem, raw: [problem.raw, await log()].filter(Boolean).join("\n") } };
  }
  return {
    list: async (): Promise<Program[]> => [await mapEngine(), { id: "extractor", state: "not installed" }],
    /** Returns the detail when it could not be done. */
    async act(id: string, action: string): Promise<Detail | null> {
      const step = action === "start" ? "Starting" : "Stopping";
      if (id !== "map-engine" || !["start", "stop"].includes(action)) return say(step, "There is no such program", `${id} ${action}`);
      try {
        if (action === "stop") await exec("systemctl", ["--user", "stop", UNIT]);
        else {
          if (!installed()) return say(step, "It is not installed on this computer", folder);
          await exec("systemctl", ["--user", "reset-failed", UNIT]).catch(() => "");
          if ((await active()) !== "active") await exec("systemd-run", ["--user", `--unit=${UNIT}`, `--working-directory=${code}`, python, "-m", "uvicorn", "server:app", "--host", "127.0.0.1", "--port", new URL(engine).port || "8080"]);
        }
        return null;
      } catch (e) { return say(step, `It could not be done: ${(e as Error).message}`); }
    },
  };
}
