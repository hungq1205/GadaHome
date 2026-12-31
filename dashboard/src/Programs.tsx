/** Start and stop for a module that runs as a program, with its real state. */
import { useCallback, useEffect, useState } from "react";
import { RiPlayLine, RiStopLine } from "@remixicon/react";
import { cx } from "@/utils/cx";
import { db } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { type Detail, detail, showDetail } from "./errors";
import { Hint } from "./marks";
import { checkModules } from "./modules";
import { problem } from "./problem";

type Program = { id: string; state: "not installed" | "stopped" | "starting" | "running" | "failed"; detail?: Detail };
const OF: Record<string, [string, string]> = { locator: ["map-engine", "Map engine"], extraction: ["extractor", "LFM3 extractor"] };
const DOT = { "not installed": "bg-foreground-icon-tertiary", stopped: "bg-foreground-icon-tertiary", starting: "bg-chart-8 animate-pulse", running: "bg-green-500", failed: "bg-red-500" };

export function Programs({ module }: { module: string }) {
  const of = OF[module], [p, setP] = useState<Program | null>(null), [busy, setBusy] = useState(false);
  const look = useCallback(async () => {
    try {
      const all = (await (await fetch("/collected/programs")).json()) as Program[], mine = all.find((x) => x.id === of?.[0]) ?? null;
      setP((was) => { if (was && was.state !== mine?.state) void checkModules(); return mine; });
    } catch { setP(null); }
  }, [of]);
  useEffect(() => {
    if (!of || !db.real) return;
    void look();
    const t = setInterval(() => void look(), 3000);
    return () => clearInterval(t);
  }, [of, look]);
  if (!of || !p) return null;
  const on = p.state === "running" || p.state === "starting", action = on ? "stop" : "start", label = `${on ? "Stop" : "Start"} ${of[1]}`;
  const act = async () => {
    setBusy(true);
    const what = detail("Modules", of[1], on ? "Stopping" : "Starting", "The server did not answer");
    try {
      const r = await fetch(`/collected/programs/${p.id}/${action}`, { method: "POST", headers: { "x-gada": "1" } });
      if (!r.ok) problem(`${of[1]} did not ${action}`, ((await r.json().catch(() => ({}))) as { detail?: Detail }).detail ?? what);
    } catch { problem(`${of[1]} did not ${action}`, what); }
    await look();
    setBusy(false);
  };
  return (
    <span className="flex items-center gap-1">
      <Hint label={`${of[1]}: ${p.state}`}><span role="status" aria-label={`${of[1]}: ${p.state}`} className="flex items-center gap-1.5 text-body-2-regular text-text-secondary"><span className={cx("size-2.5 rounded-full", DOT[p.state])} />{p.state}</span></Hint>
      <Hint label={label}><button type="button" aria-label={label} disabled={busy || p.state === "not installed"} onClick={act} className="grid size-8 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-default disabled:opacity-35">{on ? <RiStopLine className="size-4.5" /> : <RiPlayLine className="size-4.5" />}</button></Hint>
      {p.detail && p.state !== "running" && <DetailsButton onPress={() => showDetail(p.detail!)} />}
    </span>
  );
}
