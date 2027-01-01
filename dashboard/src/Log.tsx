import { useState } from "react";
import { RiArrowRightSLine, RiCheckLine, RiErrorWarningFill, RiLoader4Line, RiPlayLine, RiSkipForwardLine, RiStopLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { db, type LogEntry } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { detail, showDetail } from "./errors";
import { Hint } from "./marks";
import { Head, Panel, Seg, Shell } from "./ui";
import { ago } from "./when";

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

const Icon = ({ icon: I, say, tone }: { icon: typeof RiPlayLine; say: string; tone: string }) => (
  <Hint label={say}><I role="img" aria-label={say} className={cx("size-4.5 shrink-0", tone)} /></Hint>
);
const Count = ({ n }: { n: number }) => <Hint label="New posts"><span className="w-12 shrink-0 text-end text-body-2-medium text-text-primary tabular-nums">+{n}</span></Hint>;
const Time = ({ at }: { at: number }) => <span className="w-18 shrink-0 text-end text-body-2-regular text-text-secondary tabular-nums max-sm:w-auto">{clock(at)}</span>;
const Problem = ({ e }: { e: LogEntry }) => (
  <div className="flex items-center gap-2">
    <p className="min-w-0 flex-1 text-body-regular break-words text-text-error-primary">{e.text}</p>
    {e.raw && <DetailsButton onPress={() => open(e)} />}
  </div>
);

/** One thing that happened outside a visit: a switch, a check. */
function One({ e }: { e: LogEntry }) {
  const k = KIND[e.type];
  return (
    <div className="flex items-start gap-3 px-4 py-2.5 ps-11.5">
      <span className="mt-0.5"><Icon {...k} /></span>
      <div className="min-w-0 flex-1">
        {e.account && <p className="truncate text-body-medium text-text-primary">{e.account}</p>}
        {e.type === "error" ? <Problem e={e} /> : <p className={cx("text-body-regular break-words", e.account ? "text-text-secondary" : "text-text-primary")}>{e.text}</p>}
        {e.more?.map((m) => <p key={m} className="text-body-2-regular break-words text-text-secondary" lang="vi">{m}</p>)}
      </div>
      <Time at={e.at} />
    </div>
  );
}

/** One visit: who read and how many posts it brought. Opened, each account and each of its groups. */
function Session({ entries, startOpen }: { entries: LogEntry[]; startOpen: boolean }) {
  const [shown, setShown] = useState(startOpen);
  const began = entries[0].session!, end = entries.find((e) => e.type === "end"), errors = entries.filter((e) => e.type === "error");
  const groups = entries.filter((e) => e.type === "group"), held = [...(entries.find((e) => e.type === "start")?.more ?? []), ...entries.filter((e) => e.type === "held").map((e) => `${e.group}: ${e.text}`)];
  const names = [...new Set(groups.map((e) => e.account ?? ""))];
  const sum = (of: LogEntry[]) => of.reduce((n, e) => n + (e.added ?? 0), 0);
  const state = errors.length ? { icon: RiErrorWarningFill, say: "Ended with an error", tone: "text-red-500" }
    : !end ? { icon: RiLoader4Line, say: "Running", tone: "animate-spin text-accent-500" }
    : end.text.startsWith("Visit finished") ? { icon: RiCheckLine, say: "Finished", tone: "text-foreground-icon-secondary" }
    : { icon: RiStopLine, say: end.text, tone: "text-foreground-icon-secondary" };
  return (
    <div>
      <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">
        <RiArrowRightSLine className={cx("size-4.5 shrink-0 text-foreground-icon-tertiary transition-transform", shown && "rotate-90")} aria-hidden />
        <Icon {...state} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-medium text-text-primary">{names.filter(Boolean).join(", ") || "Visit"}</span>
          <span className="block truncate text-body-2-regular text-text-secondary">{groups.length} {groups.length === 1 ? "group" : "groups"} · {ago(began, end?.at ?? Date.now())}</span>
        </span>
        <Count n={end?.added ?? sum(groups)} />
        <Time at={began} />
      </button>
      {shown && <div className="flex flex-col gap-3 bg-background-secondary-default px-4 py-3 ps-11.5">
        {names.map((name) => {
          const mine = groups.filter((e) => (e.account ?? "") === name);
          return (
            <div key={name} className="flex flex-col gap-1">
              <div className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">{name}</span><Count n={sum(mine)} /></div>
              {mine.map((e, i) => (
                <div key={i} className="flex items-center gap-3 ps-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-regular text-text-primary" lang="vi">{e.group}</span>
                    <span className="block text-body-2-regular break-words text-text-secondary">{e.text}</span>
                  </span>
                  {e.running && <Icon icon={RiLoader4Line} say="Reading now" tone="animate-spin text-accent-500" />}
                  <Count n={e.added ?? 0} />
                </div>
              ))}
            </div>
          );
        })}
        {errors.map((e, i) => <Problem key={i} e={e} />)}
        {end && !end.text.startsWith("Visit finished") && !errors.length && <p className="text-body-2-regular text-text-secondary">{end.text}</p>}
        {held.map((h) => <p key={h} className="text-body-2-regular break-words text-text-secondary" lang="vi">{h}</p>)}
      </div>}
    </div>
  );
}

/** What collecting did, newest first: each visit with its accounts and groups, and what happened between them. */
export function Log() {
  const [show, setShow] = useState<"All" | "Errors">("All"), [n, setN] = useState(50);
  const rows: { at: number; one?: LogEntry; visit?: LogEntry[] }[] = [], visits = new Map<number, LogEntry[]>();
  for (const e of db.log) {
    if (!e.session) rows.push({ at: e.at, one: e });
    else if (visits.has(e.session)) visits.get(e.session)!.push(e);
    else { const of = [e]; visits.set(e.session, of); rows.push({ at: e.session, visit: of }); }
  }
  const all = rows.sort((a, b) => b.at - a.at).filter((r) => show === "All" || (r.one ? r.one.type === "error" : r.visit!.some((e) => e.type === "error")));
  return (
    <>
      <Head title="Log" />
      <Shell title="Crawls" side={<Seg label="Show" value={show} options={["All", "Errors"]} onChange={(x) => { setShow(x); setN(50); }} />}>
        <Panel className="divide-y divide-border-button-default overflow-hidden">
          {all.slice(0, n).map((r) => (r.one ? <One key={`${r.at}-${r.one.type}-${r.one.account}`} e={r.one} /> : <Session key={`${r.at}-${show}`} entries={r.visit!} startOpen={show === "Errors"} />))}
          {!all.length && <p className="p-4 text-body-regular text-text-secondary">Nothing yet</p>}
        </Panel>
        {all.length > n && <div className="flex justify-center p-2"><Button size="small" variant="secondary" onClick={() => setN(n + 50)}>More</Button></div>}
      </Shell>
    </>
  );
}
