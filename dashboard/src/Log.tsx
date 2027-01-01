import { useRef, useState } from "react";
import { RiArrowRightSLine, RiCalendarLine, RiCheckDoubleLine, RiCheckLine, RiDeleteBinLine, RiErrorWarningFill, RiLoader4Line, RiPlayLine, RiSkipForwardLine, RiStackLine, RiStopLine, RiTimerLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { between, change, db, type LogEntry } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { detail, showDetail } from "./errors";
import { Hint } from "./marks";
import { send } from "./shared";
import { Tick } from "./Tick";
import { Head, Panel, Seg, Shell } from "./ui";
import { ago } from "./when";

type Glyph = typeof RiPlayLine;
type Row = { key: string; at: number; entries: LogEntry[] };

const GREY = "text-foreground-icon-secondary", RED = "text-red-500", SPIN = "animate-spin text-accent-500";
const Icon = ({ icon: I, say, tone = GREY }: { icon: Glyph; say: string; tone?: string }) => (
  <Hint label={say}><I role="img" aria-label={say} className={cx("size-4.5 shrink-0", tone)} /></Hint>
);
const clock = (at: number) => {
  const d = new Date(at), today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("en-GB", { ...(!today && { day: "numeric", month: "short" }), hour: "2-digit", minute: "2-digit" });
};
const Count = ({ n }: { n: number }) => <Hint label="New posts"><span className="w-12 shrink-0 text-end text-body-2-medium text-text-primary tabular-nums">+{n}</span></Hint>;
const Time = ({ at, say }: { at: number; say?: string }) => {
  const time = <span className="w-14 shrink-0 text-end text-body-2-regular text-text-secondary tabular-nums max-sm:w-auto">{clock(at)}</span>;
  return say ? <Hint label={say}>{time}</Hint> : time;
};
const open = (e: LogEntry) => showDetail(detail("Pipeline", "Facebook reader", "Collecting posts", e.text, {
  time: new Date(e.at).toISOString(), raw: e.raw, input: { ...(e.account && { account: e.account }), ...(e.group && { group: e.group }) },
}));
const Problem = ({ e }: { e: LogEntry }) => (
  <span className="flex min-w-0 flex-1 items-center gap-2">
    <span className="min-w-0 flex-1 text-body-regular break-words text-text-error-primary">{e.text.replace(/\. Collecting was turned off$|, so collecting was turned off$/, "").replace(/^Account /, "")}</span>
    {e.raw && <DetailsButton onPress={() => open(e)} />}
  </span>
);

/** Why a group ended, as an icon and at most a number. The words are behind the icon. */
function Why({ e }: { e: LogEntry }) {
  if (e.running) return <Icon icon={RiLoader4Line} say="Reading now" tone={SPIN} />;
  const say = e.text.replace(/^Stopped: /, "");
  const known: [RegExp, Glyph, string?][] = [[/older than (\d+) days/, RiCalendarLine, "d"], [/(\d+) known posts/, RiCheckDoubleLine, ""], [/reached (\d+) new/, RiStackLine, ""], [/reached (\d+) minutes/, RiTimerLine, "m"],
    [/time was up/, RiTimerLine], [/no more posts/, RiCheckLine], [/most requests/, RiStackLine], [/by the error/, RiErrorWarningFill]];
  const [rule, glyph, unit] = known.find(([r]) => r.test(say)) ?? [null, RiStopLine, undefined];
  const n = unit !== undefined && rule ? `${rule.exec(say)![1]}${unit}` : "";
  return (
    <span className="flex shrink-0 items-center justify-end gap-1 text-body-2-regular text-text-secondary tabular-nums">
      {n}<Icon icon={glyph} say={say} tone={glyph === RiErrorWarningFill ? RED : "text-foreground-icon-tertiary"} />
    </span>
  );
}

/** One thing that happened between visits: a switch, a check. */
function One({ e }: { e: LogEntry }) {
  const on = e.type === "start";
  const mark = e.type === "error" ? <Icon icon={RiErrorWarningFill} say="Error" tone={RED} /> : e.type === "held" ? <Icon icon={RiSkipForwardLine} say={e.text} /> : <Icon icon={on ? RiPlayLine : RiStopLine} say={e.text} tone={on ? "text-accent-500" : GREY} />;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pe-4">
      <span className="size-4.5 shrink-0" />{mark}
      {e.type === "error" ? <Problem e={e} /> : <span className="min-w-0 flex-1 truncate text-body-regular text-text-primary">{e.account ?? (e.type === "held" ? "Nothing to read" : "Collecting")}</span>}
      <Time at={e.at} />
    </span>
  );
}

const ended = (r: Row) => r.entries.find((e) => e.type === "end");
const running = (r: Row) => !!r.entries[0].session && !ended(r);

/** One visit: who read and how many posts it brought. Opened, each group. */
function Visit({ row, shown, onShow }: { row: Row; shown: boolean; onShow: () => void }) {
  const end = ended(row), errors = row.entries.filter((e) => e.type === "error"), groups = row.entries.filter((e) => e.type === "group");
  const names = [...new Set(groups.map((e) => e.account ?? ""))], sum = (of: LogEntry[]) => of.reduce((n, e) => n + (e.added ?? 0), 0);
  const state: [Glyph, string, string] = errors.length ? [RiErrorWarningFill, "Ended with an error", RED] : !end ? [RiLoader4Line, "Running", SPIN]
    : end.text.startsWith("Visit finished") ? [RiCheckLine, "Finished", GREY] : [RiStopLine, end.text.replace(/^Visit /, ""), GREY];
  return (
    <button type="button" aria-expanded={shown} onClick={onShow} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pe-4 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">
      <RiArrowRightSLine className={cx("size-4.5 shrink-0 text-foreground-icon-tertiary transition-transform", shown && "rotate-90")} aria-hidden />
      <Icon icon={state[0]} say={state[1]} tone={state[2]} />
      <span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">{names.filter(Boolean).join(", ")}</span>
      <Count n={end?.added ?? sum(groups)} />
      <Time at={row.at} say={`Took ${ago(row.at, end?.at ?? Date.now())}`} />
    </button>
  );
}

function Groups({ row }: { row: Row }) {
  const groups = row.entries.filter((e) => e.type === "group"), names = [...new Set(groups.map((e) => e.account ?? ""))];
  const line = (text: string) => ({ group: text.slice(0, text.lastIndexOf(": ")), why: text.slice(text.lastIndexOf(": ") + 2) });
  const held = [...(row.entries.find((e) => e.type === "start")?.more ?? []).map(line), ...row.entries.filter((e) => e.type === "held").map((e) => ({ group: e.group ?? "", why: e.text.replace(/^Not read: /, "") }))];
  return (
    <div className="flex flex-col gap-2 bg-background-secondary-default py-2.5 ps-19 pe-4 max-sm:ps-12">
      {names.map((name) => (
        <div key={name} className="flex flex-col gap-1.5">
          {/* one account is named on the row above already */}
          {names.length > 1 && <span className="text-body-medium text-text-primary">{name}</span>}
          {groups.filter((e) => (e.account ?? "") === name).map((e, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-body-regular text-text-primary" lang="vi">{e.group}</span>
              <Why e={e} /><Count n={e.added ?? 0} />
              <span className="w-14 shrink-0 max-sm:hidden" />
            </div>
          ))}
        </div>
      ))}
      {held.map((h, i) => (
        <div key={i} className="flex items-center gap-2 text-body-regular text-text-secondary"><Icon icon={RiSkipForwardLine} say={`Not read: ${h.why}`} tone="text-foreground-icon-tertiary" /><span className="min-w-0 truncate" lang="vi">{h.group}</span></div>
      ))}
      {row.entries.filter((e) => e.type === "error").map((e, i) => <div key={i} className="flex"><Problem e={e} /></div>)}
    </div>
  );
}

/** The rows, newest first. A visit's own start says nothing its row does not. */
function rowsOf(log: LogEntry[]) {
  const rows = new Map<string, Row>();
  for (const e of log) {
    // written before the log had visits: their lines are told by the switches and errors already
    if (!e.session && (e.type === "group" || e.text.startsWith("Visit "))) continue;
    const key = e.session ? `v:${e.session}` : `e:${e.at}`, row = rows.get(key);
    if (row) row.entries.push(e); else rows.set(key, { key, at: e.session ?? e.at, entries: [e] });
  }
  return [...rows.values()].sort((a, b) => b.at - a.at);
}

const saved = (d: ReturnType<typeof detail>) => { showDetail(d); };
function drop(keys: string[]) {
  const gone = new Set(keys), of = (e: LogEntry) => (e.session ? `v:${e.session}` : `e:${e.at}`), taken = db.log.filter((e) => gone.has(of(e)));
  change(() => { db.log = db.log.filter((e) => !gone.has(of(e))); });
  void send({ unlog: keys }, saved);
  const undo = () => { change(() => { db.log = [...db.log, ...taken].sort((a, b) => a.at - b.at); }); void send({ relog: taken }, saved); };
  toast(keys.length > 1 ? `${keys.length} rows deleted` : "Deleted", { status: "success", actions: [{ label: "Undo", onClick: undo }] });
}

/** What collecting did, newest first: each visit, and the switches between them. */
export function Log() {
  const [show, setShow] = useState<"All" | "Errors">("All"), [n, setN] = useState(50);
  const [sel, setSel] = useState<Set<string>>(new Set()), [shut, setShut] = useState<Record<string, boolean>>({}), last = useRef<string | null>(null);
  const all = rowsOf(db.log).filter((r) => show === "All" || r.entries.some((e) => e.type === "error"));
  // a visit under way is still being written, so it cannot be ticked
  const shown = all.slice(0, n), can = shown.filter((r) => !running(r)), chosen = all.filter((r) => sel.has(r.key) && !running(r)).map((r) => r.key);
  const pageTicked = can.length > 0 && can.every((r) => sel.has(r.key));
  const pick = (key: string, shift: boolean) => {
    const some = shift && last.current ? between(can.map((r, i) => ({ key: r.key, ids: [i] })), last.current, key).map((i) => can[i].key) : [key], on = shift || !sel.has(key);
    setSel((s) => { const next = new Set(s); some.forEach((k) => (on ? next.add(k) : next.delete(k))); return next; });
    last.current = key;
  };
  const reset = () => { setSel(new Set()); last.current = null; };
  return (
    <>
      <Head title="Log">
        {chosen.length > 0 && <Button size="small" variant="secondary" leadingIcon={RiDeleteBinLine} onClick={() => { drop(chosen); reset(); }}>Delete {chosen.length}</Button>}
        <Seg label="Show" value={show} options={["All", "Errors"]} onChange={(x) => { setShow(x); setN(50); reset(); }} />
      </Head>
      <Shell>
        <Panel className="divide-y divide-border-button-default overflow-hidden">
          {can.length > 0 && <div className="flex min-h-10 items-center gap-2 px-3">
            <Tick label="Select all shown" state={pageTicked ? true : chosen.length ? "some" : false} onPick={() => { setSel(new Set(pageTicked ? [] : can.map((r) => r.key))); last.current = null; }} />
            {pageTicked && chosen.length < all.filter((r) => !running(r)).length && <Button size="small" variant="secondary" onClick={() => setSel(new Set(all.map((r) => r.key)))}>Select all {all.filter((r) => !running(r)).length}</Button>}
          </div>}
          {shown.map((r) => {
            const visit = !!r.entries[0].session, opened = shut[r.key] ?? show === "Errors";
            return (
              <div key={r.key}>
                <div className="flex items-center gap-2 ps-3" onMouseDown={(e) => { if (e.shiftKey) e.preventDefault(); }}>
                  {running(r) ? <span className="size-8 shrink-0" /> : <Tick label="Select row" state={sel.has(r.key)} onPick={(shift) => pick(r.key, shift)} />}
                  {visit ? <Visit row={r} shown={opened} onShow={() => setShut((s) => ({ ...s, [r.key]: !opened }))} /> : <One e={r.entries[0]} />}
                </div>
                {visit && opened && <Groups row={r} />}
              </div>
            );
          })}
          {!all.length && <p className="p-4 text-body-regular text-text-secondary">Nothing yet</p>}
        </Panel>
        {all.length > n && <div className="flex justify-center p-2"><Button size="small" variant="secondary" onClick={() => setN(n + 50)}>More</Button></div>}
      </Shell>
    </>
  );
}
