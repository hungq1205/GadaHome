/** Start and stop for one version that runs as a program, with its real state. */
import { useEffect, useState } from "react";
import { RiPlayLine, RiStopLine } from "@remixicon/react";
import { cx } from "@/utils/cx";
import { loadCollected } from "./collected";
import { db } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { type Detail, detail, showDetail } from "./errors";
import { Hint } from "./marks";
import { checkModules, chosen, type Version } from "./modules";
import { problem } from "./problem";

const DOT = { "not installed": "bg-foreground-icon-tertiary", unknown: "bg-foreground-icon-tertiary", stopped: "bg-foreground-icon-tertiary", starting: "bg-chart-8 animate-pulse", running: "bg-green-500", failed: "bg-red-500" };

/** Keeps the states fresh while shown. When that changes who finds the addresses, they are looked up again. */
export function useProgramStates() {
  useEffect(() => {
    if (!db.real) return;
    const look = async () => { const was = chosen("locator"); await checkModules(); if (chosen("locator") !== was) await loadCollected(); };
    void look();
    const t = setInterval(() => void look(), 3000);
    addEventListener("focus", look);
    return () => { clearInterval(t); removeEventListener("focus", look); };
  }, []);
}

export function Program({ version: v }: { version: Version }) {
  const [busy, setBusy] = useState(false), state = v.state ?? "unknown";
  const on = state === "running" || state === "starting", action = on ? "stop" : "start", label = `${on ? "Stop" : "Start"} ${v.label}`;
  const act = async () => {
    setBusy(true);
    const what = detail("Modules", v.label, on ? "Stopping" : "Starting", "The server did not answer");
    try {
      const r = await fetch(`/collected/programs/${v.runs ?? v.id}/${action}`, { method: "POST", headers: { "x-gada": "1" } });
      if (r.status === 401) location.reload();
      else if (!r.ok) problem(`${v.label} did not ${action}`, ((await r.json().catch(() => ({}))) as { detail?: Detail }).detail ?? what);
    } catch { problem(`${v.label} did not ${action}`, what); }
    await checkModules();
    setBusy(false);
  };
  return (
    <span className="flex items-center gap-1">
      <span role="status" aria-label={`${v.label}: ${state}`} className="flex items-center gap-1.5 text-body-2-regular text-text-secondary"><span className={cx("size-2.5 rounded-full", DOT[state])} />{state}</span>
      <Hint label={label}><button type="button" aria-label={label} disabled={busy || state === "not installed" || state === "unknown"} onClick={act} className="grid size-8 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-default disabled:opacity-35">{on ? <RiStopLine className="size-4.5" /> : <RiPlayLine className="size-4.5" />}</button></Hint>
      {v.detail && state !== "running" && <DetailsButton onPress={() => showDetail(v.detail!)} />}
    </span>
  );
}
