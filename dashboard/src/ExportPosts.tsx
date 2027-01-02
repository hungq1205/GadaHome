import { useState } from "react";
import { RiCheckLine, RiDatabase2Line, RiDownload2Line, RiFileDownloadLine } from "@remixicon/react";
import { Button as AriaButton, Dialog, DialogTrigger, Popover, Radio, RadioGroup } from "react-aria-components";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { db, type Post } from "./data";
import { collectedIn, dateOf, EXPORTERS, type Format, toExport } from "./export";
import { Hint } from "./marks";
import { chosen as version } from "./modules";
import { detail, rawError } from "./errors";
import { problem } from "./problem";
import { Seg } from "./ui";

const ICONS: Record<string, typeof RiDatabase2Line> = { file: RiFileDownloadLine, database: RiDatabase2Line };
const SPANS = ["All time", "From – to"] as const;

/** Where to, when and in what form. */
export function ExportForm({ posts, ids, done }: { posts: Post[]; ids: Set<number> | null; done?: () => void }) {
  const [to, setTo] = useState(() => version("exporter")), [format, setFormat] = useState<Format>("CSV");
  const [when, setWhen] = useState<(typeof SPANS)[number]>("All time"), [from, setFrom] = useState(dateOf(db.real ? 13 : 6)), [until, setUntil] = useState(dateOf(0));
  const [busy, setBusy] = useState(false);
  const all = when === "All time", exporter = EXPORTERS.find((e) => e.id === to)!, valid = all || (!!from && !!until && from <= until);
  const chosen = valid ? collectedIn(posts, all ? null : { from, to: until }, ids) : [];
  const run = async () => {
    setBusy(true);
    try {
      await exporter.send(chosen.map(toExport), format);
      done?.();
      toast(`${chosen.length} ${chosen.length === 1 ? "post" : "posts"} exported`, { status: "success" });
    } catch (e) { problem("Export failed", detail("Exporter", exporter.label, "Exporting", (e as Error).message || "It stopped with an error", { input: { posts: chosen.length, format, from: all ? "all time" : from, to: all ? "all time" : until }, raw: rawError(e) })); }
    setBusy(false);
  };
  const date = (label: string, value: string, set: (v: string) => void, more: object) => (
    <input type="date" aria-label={label} value={value} disabled={all} onChange={(e) => set(e.target.value)} {...more}
      className={cx("h-9 min-w-0 flex-1 rounded-2lg border border-border-button-default bg-background-secondary-default px-2.5 text-body-regular text-text-primary tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:opacity-45", !valid && "ring-1 ring-chart-8")} />
  );
  return (
    <div className="flex flex-col gap-4">
    <RadioGroup aria-label="Export to" value={to} onChange={setTo} className="flex flex-col gap-1.5">
      {EXPORTERS.map((e) => {
        const Icon = ICONS[e.id] ?? RiDownload2Line;
        return (
          <Hint key={e.id} label={e.ready ? e.label : "Switched off for now"} className="w-full">
            <Radio value={e.id} isDisabled={!e.ready} className={({ isSelected, isDisabled, isFocusVisible }) => cx("flex h-11 w-full items-center gap-2.5 rounded-2lg border px-3 text-body-medium text-text-primary", isSelected ? "border-accent-500 bg-accent-500/10" : "border-border-button-default", isDisabled ? "cursor-not-allowed opacity-45" : "cursor-pointer", isFocusVisible && "ring-2 ring-border-focus-ring")}>
              <Icon className="size-5 text-foreground-icon-secondary" aria-hidden /><span className="flex-1">{e.label}</span>{e.id === to && <RiCheckLine className="size-4.5 text-accent-500" aria-hidden />}
            </Radio>
          </Hint>
        );
      })}
    </RadioGroup>
    <div className="flex flex-col gap-2">
      <Hint label="When the posts were collected"><Seg label="Time" value={when} options={SPANS} onChange={setWhen} /></Hint>
      <div className="flex items-center gap-2">{date("From", from, setFrom, { max: until })}<span className="text-text-tertiary" aria-hidden>–</span>{date("To", until, setUntil, { min: from })}</div>
    </div>
    <div className="flex items-center justify-between gap-3">
      {exporter.formats.length ? <Seg label="Format" value={format} options={exporter.formats} onChange={setFormat} /> : <span />}
      <Button size="small" onClick={run} disabled={!chosen.length || busy}>Export {chosen.length}</Button>
    </div>
    </div>
  );
}

/** Exports the posts the page is showing, narrowed by when they were collected. */
export function ExportPosts({ posts, ids }: { posts: Post[]; ids: Set<number> | null }) {
  const [open, setOpen] = useState(false);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <AriaButton className="flex h-9 cursor-pointer items-center gap-1.5 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-medium text-text-primary shadow-card outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiDownload2Line className="size-4.5 text-foreground-icon-secondary" aria-hidden />Export</AriaButton>
      <Popover placement="bottom end" className="w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-border-button-default bg-background-primary-default shadow-card outline-none">
        <Dialog aria-label="Export posts" className="p-4 outline-none">
          <ExportForm posts={posts} ids={ids} done={() => setOpen(false)} />
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
