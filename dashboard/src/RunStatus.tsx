import { useEffect, useState } from "react";
import { RiArrowRightSLine, RiErrorWarningFill, RiForbidLine, RiLoader4Line, RiRefreshLine, RiStopCircleLine, RiZzzLine } from "@remixicon/react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { Avatar } from "@/components/base/avatar/avatar";
import { cx } from "@/utils/cx";
import { loadCollected } from "./collected";
import { db } from "./data";
import { Hint } from "./marks";
import { ago, latestOf, runState } from "./when";

type Status = { busy: boolean; running: { user: string; group: string } | null; runs: Record<string, { at: number; added: number }>; last: number | null; now: number };

const REFRESHED = "gada-refreshed";
const bare = "cursor-pointer rounded-2lg outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring";
/** Reads the posts and the settings again now, without waiting for the page to notice a change. */
export function Refresh() {
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    await loadCollected();
    dispatchEvent(new Event(REFRESHED));
    setBusy(false);
  };
  return (
    <Hint label="Refresh"><Button aria-label="Refresh" isDisabled={busy} onPress={() => void again()} className={cx(bare, "grid size-9 place-items-center text-foreground-icon-secondary")}>
      <RiRefreshLine className={cx("size-4.5", busy && "animate-spin")} aria-hidden />
    </Button></Hint>
  );
}

/** At the top right of every page: whether collecting is running, resting or stopped, and when it last ran. Opened, the same for each account. */
export function RunStatus() {
  const [s, setS] = useState<Status | null>(null), [shown, setShown] = useState(false);
  useEffect(() => {
    let live = true;
    const look = () => { if (!document.hidden) void fetch("/collected/status").then(async (r) => { if (r.ok && live) setS(await r.json()); }).catch(() => {}); };
    look();
    const every = setInterval(look, 15_000);
    document.addEventListener("visibilitychange", look);
    addEventListener(REFRESHED, look);
    return () => { live = false; clearInterval(every); removeEventListener(REFRESHED, look); document.removeEventListener("visibilitychange", look); };
  }, []);
  if (!s) return null;
  // the overall status speaks for the accounts switched on, and no other
  const enabled = db.accounts.filter((a) => a.on).map((a) => a.user), busy = s.busy && (!s.running || enabled.includes(s.running.user));
  const on = db.collecting, marked = db.accounts.filter((a) => a.on && db.refused[a.user]);
  // an account switched off is dealt with: nothing about it is warned of
  const error = db.accounts.some((a) => !a.on && a.name === db.visit?.error?.input.account) ? undefined : db.visit?.error;
  const trouble = !!error || marked.length > 0;
  // which accounts are refused, and what Facebook said of each
  const wrong = marked.map((a) => `${a.name}: ${db.refused[a.user].why}`).join(". ") || error?.why;
  const state = runState(busy, on);
  const Icon = busy ? RiLoader4Line : trouble ? RiErrorWarningFill : on ? RiZzzLine : RiStopCircleLine;
  const tone = busy ? "animate-spin text-accent-500" : trouble ? "text-red-500" : on ? "text-accent-500" : "text-foreground-icon-tertiary";
  const at = latestOf(s.runs, enabled, s.last), last = !busy && at ? ago(at, s.now) : "";
  return (
    <DialogTrigger isOpen={shown} onOpenChange={setShown}>
      <Hint label={trouble && !busy ? wrong ?? state : state}>
        <Button aria-label={`Collecting: ${state}${last && `, last ran ${last} ago`}`} className={cx(bare, "flex h-9 items-center gap-1.5 px-2 text-body-2-medium text-text-secondary tabular-nums")}>
          {last}<Icon className={cx("size-4.5", tone)} aria-hidden />
        </Button>
      </Hint>
      <Popover placement="bottom end" className="w-[min(19rem,calc(100vw-2rem))] rounded-3xl border border-border-button-default bg-background-primary-default p-1.5 shadow-xl shadow-black/15 outline-none dark:shadow-black/50">
        <Dialog aria-label="Accounts now" className="outline-none"><Accounts s={s} onPick={(id) => { setShown(false); location.hash = `configuration/account/${id}`; }} /></Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/** Each account that is on, and those switched off folded away under their own heading. */
function Accounts({ s, onPick }: { s: Status; onPick: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const off = db.accounts.filter((a) => !a.on);
  const row = (a: (typeof db.accounts)[number]) => {
    const blocked = db.refused[a.user], reading = s.running?.user === a.user, run = s.runs[a.user];
    const rest = runState(false, db.collecting);
    const [Mark, colour, say] = reading ? [RiLoader4Line, "animate-spin text-accent-500", `Reading ${s.running!.group}`] as const
      : blocked ? [RiForbidLine, "text-red-500", blocked.why] as const
      : a.machine ? [RiForbidLine, "text-foreground-icon-tertiary", "Linked to a machine, so it does not crawl"] as const
      : [rest === "Resting" ? RiZzzLine : RiStopCircleLine, "text-foreground-icon-tertiary", rest] as const;
    return (
      <button key={a.id} type="button" onClick={() => onPick(a.id)} className={cx(bare, "flex min-h-12 w-full items-center gap-3 px-2 text-start", !a.on && "opacity-45 grayscale")}>
        <Avatar size="sm" initials={a.name[0].toUpperCase()} />
        <span className="me-auto flex min-w-0 flex-col py-1">
          <span className="truncate text-body-medium text-text-primary">{a.name}</span>
          {reading && <span className="truncate text-body-2-regular text-text-secondary" lang="vi">{s.running!.group}</span>}
        </span>
        {/* posts new to us in the visit under way, or in the account's last one */}
        {run && <Hint label="New posts"><span className="shrink-0 text-body-2-medium text-text-primary tabular-nums">+{run.added}</span></Hint>}
        <span className="shrink-0 text-body-2-regular text-text-secondary tabular-nums">{!reading && run ? ago(run.at, s.now) : ""}</span>
        {(a.on || blocked) && <Hint label={say}><Mark role="img" aria-label={say} className={cx("size-4.5", colour)} /></Hint>}
      </button>
    );
  };
  return (
    <>
      {db.accounts.filter((a) => a.on).map(row)}
      {off.length > 0 && <>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cx(bare, "flex h-9 w-full items-center gap-1.5 px-2 text-body-2-regular text-text-secondary")}>
          <RiArrowRightSLine className={cx("size-4.5 transition-transform", open && "rotate-90")} aria-hidden />Disabled<span className="ms-auto tabular-nums">{off.length}</span>
        </button>
        {open && off.map(row)}
      </>}
      {!db.accounts.length && <p className="p-3 text-body-regular text-text-secondary">No accounts</p>}
    </>
  );
}
