/**
 * Which version of each module does the work. A version is listed only when it exists, and can be chosen only when it can run.
 * To add one, write it and put it here.
 */
import { change, db } from "./data.ts";
import { ask, type Detail, detail } from "./errors.ts";
import { EXPORTERS } from "./export.ts";

export type Version = { id: string; label: string; ready: boolean; /** Why it cannot be chosen. */ why?: string; /** The log behind `why`. */ detail?: Detail; /** It runs as a program of its own, which can be started and stopped. */ program?: boolean; /** What the program is called, when more than one version runs on it. */ programName?: string; /** The program it shares with another version. */ runs?: string; state?: ProgramState };
export type ProgramState = "not installed" | "stopped" | "starting" | "running" | "failed" | "unknown";
export type Module = { id: string; label: string; versions: Version[] };
const SAVED = "gada-modules";

/** In the order a post passes through them. */
export const MODULES: Module[] = [
  { id: "extraction", label: "Extraction", versions: [
    { id: "labels", label: "Saved labels", ready: true },
    { id: "lfm3", label: "LFM3 1.7B", ready: false, why: "Not installed", program: true, state: "not installed" },
  ] },
  { id: "locator", label: "Address to map", versions: [
    { id: "map-names", label: "Map names", ready: true },
    { id: "list", label: "Your list", ready: true },
    // one program, three choices of the map data it reads
    { id: "map-engine", label: "Both maps", programName: "Local map engine", ready: false, why: "Not checked yet", program: true, state: "unknown" },
    { id: "map-engine-osm", label: "OpenStreetMap", ready: false, why: "Not checked yet", program: true, runs: "map-engine", state: "unknown" },
    { id: "map-engine-overture", label: "Overture", ready: false, why: "Not checked yet", program: true, runs: "map-engine", state: "unknown" },
  ] },
  { id: "duplicates", label: "Duplicates", versions: [
    { id: "exact", label: "Exact copies", ready: true },
    { id: "similar", label: "Similar words", ready: false, why: "Not connected" },
  ] },
  { id: "pipeline", label: "Pipeline", versions: [
    { id: "files", label: "Collected files", ready: true },
    { id: "backend", label: "Backend", ready: false, why: "Database is off" },
  ] },
  { id: "exporter", label: "Exporter", versions: EXPORTERS.map((e) => ({ id: e.id, label: e.label, ready: e.ready, why: e.ready ? undefined : "Switched off" })) },
];

/** A stopped program can be chosen: another does the work until it runs. */
export const canChoose = (v: Version) => v.ready || (!!v.program && !!v.state && !["not installed", "unknown"].includes(v.state));

/** What the owner chose, or the first that can run when that one cannot. */
export function chosen(id: string) {
  const { versions } = MODULES.find((m) => m.id === id)!;
  return (versions.find((v) => v.id === db.modules[id] && v.ready) ?? versions.find((v) => v.ready)!).id;
}
/** The version the owner chose, when it cannot run now. */
export const missing = (m: Module) => m.versions.find((v) => v.id === db.modules[m.id] && !v.ready);

export function choose(id: string, version: string) {
  if (!MODULES.find((m) => m.id === id)?.versions.some((v) => v.id === version && canChoose(v))) return false;
  change(() => { db.modules = { ...db.modules, [id]: version }; });
  try { localStorage.setItem(SAVED, JSON.stringify(db.modules)); } catch { /* chosen until the page is closed */ }
  return true;
}

/** Asks the local server how each program is. A check that fails says so, never that the program is stopped. */
export async function checkModules() {
  const r = await ask<{ id: string; state: ProgramState; detail?: Detail }[]>("/collected/programs", detail("Modules", "programs", "Checking what runs", ""));
  const programs = MODULES.flatMap((m) => m.versions).filter((v) => v.program);
  let moved = false;
  for (const v of programs) {
    const found = r.ok?.find((p) => p.id === (v.runs ?? v.id));
    const state = found?.state ?? "unknown", why = state === "running" ? undefined : state === "unknown" ? "Cannot be checked" : state[0].toUpperCase() + state.slice(1);
    // the extractor has nothing that reads with it yet, running or not
    const ready = state === "running" && v.id !== "lfm3", was = v.detail?.why;
    if (v.state !== state || v.ready !== ready || was !== (found?.detail ?? r.detail)?.why) { Object.assign(v, { state, ready, why, detail: found?.detail ?? r.detail }); moved = true; }
  }
  if (moved) change(() => {});
}
export async function startModules() {
  try { db.modules = JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Record<string, string>; } catch { db.modules = {}; }
  await checkModules();
}
