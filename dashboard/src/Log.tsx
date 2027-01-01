import { useState } from "react";
import { RiCheckLine, RiErrorWarningFill, RiPlayLine, RiSkipForwardLine, RiStopLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { db, type LogEntry } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { detail, showDetail } from "./errors";
import { Hint } from "./marks";
import { Head, Panel, Seg, Shell } from "./ui";

const KIND = {
  start: { icon: RiPlayLine, say: "Started", tone: "text-accent-500" },
  group: { icon: RiCheckLine, say: "A group ended", tone: "text-foreground-icon-secondary" },
  held: { icon: RiSkipForwardLine, say: "Not read", tone: "text-foreground-icon-tertiary" },
  end: { icon: RiStopLine, say: "Stopped", tone: "text-foreground-icon-secondary" },
  error: { icon: RiErrorWarningFill, say: "Error", tone: "text-red-500" },
} as const;

const clock = (at: number) => {
  const d = new Date(at), today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("en-GB", { ...(!today && { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit", second: "2-digit" });
};
const open = (e: LogEntry) => showDetail(detail("Pipeline", "Facebook reader", "Collecting posts", e.text, {
  time: new Date(e.at).toISOString(), raw: e.raw, input: { ...(e.account && { account: e.account }), ...(e.group && { group: e.group }) },
}));

/** What collecting did: when it started and stopped, why each group ended, and what went wrong. Newest first. */
export function Log() {
  const [show, setShow] = useState<"All" | "Errors">("All"), [n, setN] = useState(100);
  const all = [...db.log].reverse().filter((e) => show === "All" || e.type === "error");
  return (
    <>
      <Head title="Log" />
      <Shell title="Collecting" side={<Seg label="Show" value={show} options={["All", "Errors"]} onChange={(x) => { setShow(x); setN(100); }} />}>
        <Panel className="divide-y divide-border-button-default">
          {all.slice(0, n).map((e, i) => {
            const k = KIND[e.type], Icon = k.icon;
            return (
              <div key={`${e.at}-${i}`} className="flex items-start gap-3 px-4 py-2.5">
                <Hint label={k.say}><Icon role="img" aria-label={k.say} className={cx("mt-0.5 size-4.5 shrink-0", k.tone)} /></Hint>
                <div className="min-w-0 flex-1">
                  {(e.account || e.group) && <p className="truncate text-body-medium text-text-primary" lang="vi">{[e.account, e.group].filter(Boolean).join(" · ")}</p>}
                  <p className={cx("text-body-regular break-words", e.type === "error" ? "text-text-error-primary" : e.account || e.group ? "text-text-secondary" : "text-text-primary")}>{e.text}</p>
                  {e.more?.map((m) => <p key={m} className="text-body-2-regular break-words text-text-secondary" lang="vi">{m}</p>)}
                </div>
                {e.raw && <DetailsButton onPress={() => open(e)} />}
                <span className="shrink-0 pt-0.5 text-body-2-regular text-text-secondary tabular-nums">{clock(e.at)}</span>
              </div>
            );
          })}
          {!all.length && <p className="p-4 text-body-regular text-text-secondary">Nothing yet</p>}
        </Panel>
        {all.length > n && <div className="flex justify-center p-2"><Button size="small" variant="secondary" onClick={() => setN(n + 100)}>More</Button></div>}
      </Shell>
    </>
  );
}
