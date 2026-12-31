/**
 * Which version of each module does the work. A version is listed only when it exists, and can be chosen only when it can run.
 * To add one, write it and put it here.
 */
import { change, db } from "./data.ts";
import { ask, type Detail, detail } from "./errors.ts";
import { EXPORTERS } from "./export.ts";

export type Version = { id: string; label: string; ready: boolean; /** Why it cannot be chosen. */ why?: string; /** The log behind `why`. */ detail?: Detail };
export type Module = { id: string; label: string; versions: Version[] };
const SAVED = "gada-modules";

/** In the order a post passes through them. */
export const MODULES: Module[] = [
  { id: "extraction", label: "Extraction", versions: [
    { id: "labels", label: "Saved labels", ready: true },
    { id: "lfm3", label: "LFM3 1.7B", ready: false, why: "Not connected" },
  ] },
  { id: "locator", label: "Address to map", versions: [
    { id: "map-names", label: "Map names", ready: true },
    { id: "map-engine", label: "Local map engine", ready: false, why: "Not running" },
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

/** What the owner chose, or the first that can run when that one cannot. */
export function chosen(id: string) {
  const { versions } = MODULES.find((m) => m.id === id)!;
  return (versions.find((v) => v.id === db.modules[id] && v.ready) ?? versions.find((v) => v.ready)!).id;
}
/** The version the owner chose, when it cannot run now. */
export const missing = (m: Module) => m.versions.find((v) => v.id === db.modules[m.id] && !v.ready);

export function choose(id: string, version: string) {
  if (!MODULES.find((m) => m.id === id)?.versions.some((v) => v.id === version && v.ready)) return false;
  change(() => { db.modules = { ...db.modules, [id]: version }; });
  try { localStorage.setItem(SAVED, JSON.stringify(db.modules)); } catch { /* chosen until the page is closed */ }
  return true;
}

/** Asks the local server which versions can run. Without a server only the built-in ones can. */
export async function checkModules() {
  const r = await ask<Record<string, Detail | null>>("/collected/modules", detail("Address to map", "Local map engine", "Checking that it runs", ""));
  const engine = MODULES.flatMap((m) => m.versions).find((v) => v.id === "map-engine")!;
  const wrong = r.ok ? r.ok["map-engine"] : r.detail;
  change(() => { engine.ready = wrong === null; engine.detail = wrong ?? undefined; });
}
export async function startModules() {
  try { db.modules = JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Record<string, string>; } catch { db.modules = {}; }
  await checkModules();
}
