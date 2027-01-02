/** The computers that take jobs, the times they work, and what came back. The coordinator in `fleet/` decides; this shows and asks. */
import { useCallback, useEffect, useState } from "react";
import { RiAddLine, RiCheckLine, RiDeleteBinLine, RiFileCopyLine, RiPlayLine, RiStopLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import type { Card } from "../../fleet/schedule.ts";
import type { Listen, View } from "../../fleet/view.ts";
import { db } from "./data";
import { Hint } from "./marks";
import { Panel, Seg, Shell } from "./ui";
import { ago } from "./when";

type Fleet = View & { listen: Listen; port: number; addresses: { private: string[]; home: string[] }; problem: string | null };
type Act = (what: string, body: object) => Promise<boolean>;

const box = "h-9 min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-2 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";
const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;
const REACH: Record<Listen, string> = { local: "This computer", private: "Private network", home: "Home network" };
const size = (bytes: number) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);

/** What the page shows is read again every few seconds, as machines come and go on their own. */
function useFleet() {
  const [fleet, setFleet] = useState<Fleet | null>(null), [off, setOff] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch("/collected/fleet");
      if (r.status === 401) return location.reload();
      if (!r.ok) return setOff(r.status === 404 ? "Machines need the dashboard started with npm start" : `The dashboard answered ${r.status}`);
      setFleet((await r.json()) as Fleet); setOff("");
    } catch { setOff("The dashboard cannot be reached"); }
  }, []);
  useEffect(() => { void load(); const t = setInterval(() => void load(), 3000); return () => clearInterval(t); }, [load]);
  const post = async (what: string, body: object) => {
    const r = await fetch(`/collected/fleet/${what}`, { method: "POST", headers: { "content-type": "application/json", "x-gada": "1" }, body: JSON.stringify(body) }).catch(() => null);
    const got = await r?.json().catch(() => null);
    if (!r?.ok) { toast(got?.why ?? got?.detail?.why ?? "The change did not reach the computer", { status: "error" }); return null; }
    if (got.machines) setFleet(got as Fleet);
    return got;
  };
  const act: Act = async (what, body) => !!(await post(what, body));
  return { fleet, off, act, post };
}

const Command = ({ label, text }: { label: string; text: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-body-2-regular text-text-secondary">{label}</span>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-2lg bg-background-secondary-default px-2 py-2 text-body-2-regular whitespace-nowrap text-text-primary select-all">{text}</code>
        <Button size="small" variant="secondary" iconOnly aria-label={`Copy the ${label} line`} leadingIcon={copied ? RiCheckLine : RiFileCopyLine} onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }} />
      </div>
    </div>
  );
};

/** The two lines that install a worker, with a code that works once. */
function Invite({ fleet, code, until, onClose }: { fleet: Fleet; code: string; until: number; onClose: () => void }) {
  const [host, setHost] = useState("");
  const hosts = [...(fleet.listen === "private" ? fleet.addresses.private : fleet.listen === "home" ? [...fleet.addresses.home, ...fleet.addresses.private] : []), "localhost"];
  const at = `http://${hosts.includes(host) ? host : hosts[0]}:${fleet.port}`, left = Math.max(0, Math.min(15, Math.ceil((until - fleet.now) / 60_000)));
  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-auto text-body-medium text-text-primary">Run one of these on the new machine</span>
        {hosts.length > 1 && <Seg label="Address" value={hosts.includes(host) ? host : hosts[0]} options={hosts} onChange={setHost} />}
      </div>
      {fleet.listen === "local" && <p className="text-body-2-regular text-text-error-primary">Only this computer can reach the coordinator now. To add another machine, change “Reachable from” first.</p>}
      <Command label="Ubuntu" text={`curl -fsSL ${at}/install.sh | sh -s -- ${code}`} />
      <Command label="Windows PowerShell" text={`$env:GADA_CODE='${code}'; irm ${at}/install.ps1 | iex`} />
      <div className="flex items-center justify-between gap-2"><span className="text-body-2-regular text-text-secondary">{left ? `The code works once, for ${left} more minutes. The machine needs Node 22.18 or newer.` : "The code is too old now."}</span><Button size="small" variant="secondary" onClick={onClose}>Close</Button></div>
    </div>
  );
}

function List({ fleet, act, post }: { fleet: Fleet; act: Act; post: (what: string, body: object) => Promise<any> }) {
  const [invite, setInvite] = useState<{ code: string; until: number } | null>(null), [asked, setAsked] = useState<string | null>(null);
  const add = async () => { const got = await post("invite", {}); if (got) setInvite(got); };
  return (
    <Shell title="Machines" side={<span className="flex max-w-full min-w-0 flex-wrap items-center gap-2"><span className="text-body-2-regular text-text-secondary">Reachable from</span><Seg label="Reachable from" value={REACH[fleet.listen]} options={Object.values(REACH)} onChange={(v) => void act("listen", { mode: (Object.keys(REACH) as Listen[]).find((k) => REACH[k] === v) })} /><Button size="small" leadingIcon={RiAddLine} onClick={() => void add()}>Add</Button></span>}>
      <Panel className="divide-y divide-border-button-default">
        {fleet.listen === "private" && !fleet.addresses.private.length && <p className="p-4 text-body-2-regular text-text-error-primary">No private network address on this computer. Start Tailscale, or choose another.</p>}
        {fleet.listen === "home" && <p className="p-4 text-body-2-regular text-text-secondary">Plain HTTP: anyone on this network could read what is sent. A private network such as Tailscale is safer.</p>}
        {fleet.problem && <p className="p-4 text-body-2-regular text-text-error-primary">{fleet.problem}</p>}
        {invite && <Invite fleet={fleet} {...invite} onClose={() => setInvite(null)} />}
        {fleet.machines.map((m) => {
          const job = fleet.jobs.find((j) => j.state === "lent" && j.machine === m.id);
          const account = db.accounts.find((a) => a.machine === m.id);
          const state = !m.online ? `Offline, last heard ${ago(m.seen, fleet.now)} ago` : m.buffer?.full ? "Buffer full, waiting to send" : job ? `Running ${job.kind}` : m.paused ? (m.self ? "Off" : "Paused") : "Idle";
          return (
            <div key={m.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", m.online ? "bg-green-500" : "bg-foreground-icon-tertiary")} />
              <span className="flex min-w-0 flex-col"><span className="truncate text-body-medium text-text-primary">{m.self ? `This computer, ${m.name}` : m.name}</span><span className="truncate text-body-2-regular text-text-secondary">{m.os}</span></span>
              <span className="me-auto ms-2 text-body-regular text-text-primary">{state}{m.paused && job ? ", paused after it" : ""}</span>
              {account && <a href={`#configuration/account/${account.id}`} className="text-body-2-regular text-text-secondary underline-offset-2 hover:underline">{account.name}, no crawling</a>}
              {!!m.buffer?.bytes && <Hint label="Waiting on its disk to be sent"><span className="text-body-2-regular text-text-secondary tabular-nums">{size(m.buffer.bytes)} of {size(m.buffer.limit)}</span></Hint>}
              {m.self ? null : asked === m.id
                ? <span className="flex items-center gap-2"><Button size="small" onClick={() => { setAsked(null); void act("remove", { id: m.id }); }}>Remove</Button><Button size="small" variant="secondary" onClick={() => setAsked(null)}>Keep</Button></span>
                : <Hint label="Remove. It has to join again"><Button size="small" variant="secondary" iconOnly aria-label={`Remove ${m.name}`} leadingIcon={RiDeleteBinLine} onClick={() => setAsked(m.id)} /></Hint>}
              <Switch aria-label={m.self ? "Use this computer" : `Give ${m.name} jobs`} isSelected={!m.paused} onChange={(on) => void act("pause", { id: m.id, paused: !on })} />
            </div>
          );
        })}
        {!fleet.machines.some((m) => !m.self) && !invite && <p className="p-4 text-body-regular text-text-secondary">No other machine has joined.</p>}
      </Panel>
    </Shell>
  );
}

function Kind({ fleet, value, onPick }: { fleet: Fleet; value: string; onPick: (kind: string) => void }) {
  return (
    <Select aria-label="Job" size="sm" className="w-56" selectedKey={value} onSelectionChange={(k) => onPick(String(k))}>
      {fleet.kinds.map((k) => <SelectItem key={k.kind} id={k.kind}>{k.label}</SelectItem>)}
    </Select>
  );
}

function ScheduleCard({ fleet, card, act }: { fleet: Fleet; card: Card & { open: boolean }; act: Act }) {
  const { open, ...mine } = card;
  // what is typed is kept here until it is a whole time, and the reading every few seconds does not undo it
  const [times, setTimes] = useState({ start: card.start, end: card.end });
  const save = (change: Partial<Card>) => void act("card", { ...mine, ...change });
  return (
    <div className={cx("flex min-w-0 flex-col gap-3 rounded-2xl border p-3", open ? "border-accent-500" : "border-border-button-default")}>
      <div className="flex items-center gap-2">
        {(["start", "end"] as const).map((k) => <input key={k} type="time" aria-label={k === "start" ? "From" : "To"} value={times[k]} onChange={(e) => setTimes({ ...times, [k]: e.target.value })} onBlur={() => { if (times[k] && times[k] !== card[k]) save({ [k]: times[k] }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cx(box, "w-0 flex-1 max-sm:px-1")} />)}
        <Switch aria-label="Card on" isSelected={card.on} onChange={(on) => save({ on })} />
      </div>
      <div className="flex gap-1" role="group" aria-label="Days">
        {DAYS.map(([day, name]) => {
          const on = card.days.includes(day);
          return <button key={day} type="button" aria-pressed={on} onClick={() => save({ days: on ? card.days.filter((d) => d !== day) : [...card.days, day] })} className={cx("h-8 min-w-0 flex-1 cursor-pointer rounded-lg text-body-2-regular outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring", on ? "bg-accent-500 text-text-white" : "bg-background-secondary-default text-text-secondary")}>{name}</button>;
        })}
      </div>
      <div className="flex items-center gap-2">
        <Kind fleet={fleet} value={card.kind} onPick={(kind) => save({ kind })} />
        <span className="me-auto min-w-0 text-body-2-regular text-accent-500">{open ? "Running now" : ""}</span>
        <Hint label="Remove this card"><Button size="small" variant="secondary" iconOnly aria-label="Remove this card" leadingIcon={RiDeleteBinLine} onClick={() => void act("drop-card", { id: card.id })} /></Hint>
      </div>
    </div>
  );
}

function Schedule({ fleet, act }: { fleet: Fleet; act: Act }) {
  const [hours, setHours] = useState("1"), [kind, setKind] = useState("");
  const chosen = kind || fleet.kinds[0]?.kind;
  return (
    <Shell title="Schedule, Hanoi time" side={<Button size="small" leadingIcon={RiAddLine} onClick={() => void act("card", { days: [0, 1, 2, 3, 4, 5, 6], start: "20:00", end: "22:00", kind: chosen, on: true })}>Add card</Button>}>
      <Panel className="flex flex-col gap-3 p-3">
        {fleet.cards.length > 0 && <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{fleet.cards.map((c) => <ScheduleCard key={`${c.id} ${c.start} ${c.end}`} fleet={fleet} card={c} act={act} />)}</div>}
        {!fleet.cards.length && <p className="px-1 text-body-regular text-text-secondary">No card, so nothing runs by itself.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-medium text-text-primary">Run now</span>
          <Kind fleet={fleet} value={chosen} onPick={setKind} />
          <Select aria-label="For how long" size="sm" className="w-32" selectedKey={hours} onSelectionChange={(k) => setHours(String(k))}>
            {["1", "2", "4", "8"].map((h) => <SelectItem key={h} id={h}>{h === "1" ? "1 hour" : `${h} hours`}</SelectItem>)}
          </Select>
          <Button size="small" variant="secondary" leadingIcon={RiPlayLine} onClick={() => void act("run-now", { kind: chosen, hours: Number(hours) })}>Start</Button>
          {fleet.manual.map((m) => <Button key={m.id} size="small" variant="secondary" leadingIcon={RiStopLine} onClick={() => void act("stop-now", { id: m.id })}>Stop {m.kind}, {Math.ceil((m.until - fleet.now) / 60_000)} min left</Button>)}
        </div>
      </Panel>
    </Shell>
  );
}

function Jobs({ fleet }: { fleet: Fleet }) {
  const count = (state: string) => fleet.jobs.filter((j) => j.state === state).length;
  const kept = Object.values(fleet.total).reduce((a, b) => a + b, 0);
  const failed = fleet.jobs.filter((j) => j.state === "failed");
  return (
    <Shell title="Jobs">
      <Panel className="divide-y divide-border-button-default">
        <dl className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-6">
          {([["Waiting", count("waiting")], ["Running", count("lent")], ["Done", count("done")], ["Failed", failed.length], ["Stopped", count("closed")], ["Items kept", kept]] as const).map(([label, n]) => (
            <div key={label}><dt className="text-body-2-regular text-text-secondary">{label}</dt><dd className="text-title-2-medium text-text-primary tabular-nums">{n}</dd></div>
          ))}
        </dl>
        {failed.map((j) => <p key={j.id} className="px-4 py-2 text-body-2-regular break-words text-text-error-primary">{j.kind}: {j.note}</p>)}
      </Panel>
    </Shell>
  );
}

export function Machines() {
  const { fleet, off, act, post } = useFleet();
  return (
    <>
      <header className="flex min-h-10 items-center gap-3"><h1 className="me-auto text-title-1-medium text-text-primary">Machines</h1></header>
      {off && <Shell><Panel><p className="p-4 text-body-regular text-text-secondary">{off}</p></Panel></Shell>}
      {fleet && (
        <>
          <List fleet={fleet} act={act} post={post} />
          <Schedule fleet={fleet} act={act} />
          <Jobs fleet={fleet} />
        </>
      )}
    </>
  );
}
