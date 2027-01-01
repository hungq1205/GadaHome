import { useEffect, useState } from "react";
import { RiCloudOffLine, RiDownloadCloud2Line, RiErrorWarningFill, RiForbidLine, RiLoader4Line, RiPauseCircleLine, RiRefreshLine } from "@remixicon/react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import { Avatar } from "@/components/base/avatar/avatar";
import { cx } from "@/utils/cx";
import { loadCollected } from "./collected";
import { db } from "./data";
import { Hint } from "./marks";
import { ago } from "./when";

type Status = { busy: boolean; running: { user: string; group: string } | null; runs: Record<string, { at: number; added: number }>; last: number | null; now: number };

const REFRESHED = "gada-refreshed";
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
    <Hint label="Refresh"><Button aria-label="Refresh" isDisabled={busy} onPress={() => void again()} className="grid size-9 cursor-pointer place-items-center rounded-2lg border border-border-button-default bg-background-primary-default text-foreground-icon-secondary outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
      <RiRefreshLine className={cx("size-4.5", busy && "animate-spin")} aria-hidden />
    </Button></Hint>
  );
}

/** At the top right of every page: whether collecting runs and when it last did. Opened, the same for each account. */
export function RunStatus() {
  const [s, setS] = useState<Status | null>(null);
  useEffect(() => {
    let live = true;
    const look = () => { if (!document.hidden) void fetch("/collected/status").then(async (r) => { if (r.ok && live) setS(await r.json()); }).catch(() => {}); };
    look();
    const every = setInterval(look, 5000);
    addEventListener(REFRESHED, look);
    return () => { live = false; clearInterval(every); removeEventListener(REFRESHED, look); };
  }, []);
  if (!s) return null;
  const on = db.collecting, trouble = !!db.visit?.error || db.accounts.some((a) => db.refused[a.user]);
  const Icon = s.busy ? RiLoader4Line : trouble ? RiErrorWarningFill : on ? RiDownloadCloud2Line : RiCloudOffLine;
  const tone = s.busy ? "animate-spin text-accent-500" : trouble ? "text-red-500" : on ? "text-accent-500" : "text-foreground-icon-tertiary";
  const when = s.busy ? "Running" : s.last ? ago(s.last, s.now) : "Never";
  return (
    <DialogTrigger>
      <Button aria-label={`Collecting: ${s.busy ? "running" : on ? "waiting" : "off"}, ${when}`} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-2lg border border-border-button-default bg-background-primary-default px-2.5 text-body-2-medium text-text-secondary tabular-nums outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        <Icon className={cx("size-4.5", tone)} aria-hidden />{when}
      </Button>
      <Popover placement="bottom end" className="w-[min(20rem,calc(100vw-2rem))] rounded-3xl border border-border-button-default bg-background-primary-default p-1.5 shadow-card outline-none">
        <Dialog aria-label="Accounts now" className="divide-y divide-border-button-default outline-none">
          {db.accounts.map((a) => {
            const blocked = db.refused[a.user], reading = s.running?.user === a.user, run = s.runs[a.user];
            const [Mark, colour, say] = reading ? [RiLoader4Line, "animate-spin text-accent-500", "Reading"] as const
              : blocked ? [RiForbidLine, "text-red-500", "Blocked"] as const
              : !a.on ? [RiPauseCircleLine, "text-foreground-icon-tertiary", "Off"] as const
              : [RiDownloadCloud2Line, "text-foreground-icon-tertiary", run ? ago(run.at, s.now) : "Not yet"] as const;
            return (
              <div key={a.id} className="flex min-h-14 items-center gap-3 px-2 py-2">
                <Avatar size="sm" initials={a.name[0].toUpperCase()} />
                <span className="me-auto flex min-w-0 flex-col">
                  <span className="truncate text-body-medium text-text-primary">{a.name}</span>
                  {(reading || blocked) && <span className="truncate text-body-2-regular text-text-secondary">{reading ? s.running!.group : blocked!.why}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-body-2-regular text-text-secondary tabular-nums">
                  {say}{!reading && !blocked && a.on && run ? `, ${run.added} new` : ""}
                  <Mark className={cx("size-4.5", colour)} aria-hidden />
                </span>
              </div>
            );
          })}
          {!db.accounts.length && <p className="p-3 text-body-regular text-text-secondary">No accounts</p>}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
