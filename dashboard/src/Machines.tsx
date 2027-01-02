/** The computers that take jobs, the account each is linked to, when they work, and what came back. The coordinator in `fleet/` decides; this shows and asks. */
import { useState } from "react";
import { RiAddLine, RiCheckLine, RiDeleteBinLine, RiFileCopyLine, RiForbidLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { cx } from "@/utils/cx";
import type { Listen } from "../../fleet/view.ts";
import { db, linkMachine } from "./data";
import { Schedule } from "./MachineSchedule";
import { Hint } from "./marks";
import { actWithUndo, Panel, Seg, Shell } from "./ui";
import { type Act, type Fleet, useFleet } from "./useFleet";
import { ago } from "./when";

const REACH: Record<Listen, string> = { local: "This computer", private: "Private network", home: "Home network" };
const size = (bytes: number) => (bytes < 1000 ? `${bytes} B` : bytes < 1e6 ? `${Math.round(bytes / 1000)} kB` : `${(bytes / 1e6).toFixed(1)} MB`);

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

/** The one account a machine is tied to, changed from the machine's side. A tied account does not crawl. */
function AccountOfMachine({ machine, name, machines }: { machine: string; name: string; machines: Fleet["machines"] }) {
  const mine = db.accounts.find((a) => a.machine === machine);
  // an account whose machine was removed can be moved here
  const offered = db.accounts.filter((a) => !a.machine || a.machine === machine || !machines.some((m) => m.id === a.machine));
  const pick = (id: number | null) => {
    if (id === (mine?.id ?? null)) return;
    const next = db.accounts.find((a) => a.id === id);
    const said = [next && `${next.name} linked, it does not crawl`, mine && `${mine.name} unlinked, it can crawl again`].filter(Boolean).join(". ");
    actWithUndo(said, () => { if (mine) linkMachine(mine.id, null); if (next) linkMachine(next.id, machine); });
  };
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Select aria-label={`Account of ${name}`} size="sm" className="w-44 max-w-full" selectedKey={mine ? String(mine.id) : "none"} onSelectionChange={(k) => { if (k !== null) pick(k === "none" ? null : Number(k)); }}>
        {[<SelectItem key="none" id="none">No account</SelectItem>, ...offered.map((a) => <SelectItem key={a.id} id={String(a.id)}>{a.name}</SelectItem>)]}
      </Select>
      {mine && <span className="flex items-center gap-1 text-body-2-regular whitespace-nowrap text-text-secondary"><RiForbidLine className="size-4 shrink-0" aria-hidden />No crawling</span>}
    </span>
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
          const state = !m.online ? `Offline, last heard ${ago(m.seen, fleet.now)} ago` : m.buffer?.full ? "Buffer full, waiting to send" : job ? "Running a job" : m.paused ? (m.self ? "Off" : "Paused") : "Idle";
          return (
            <div key={m.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
              <span aria-hidden className={cx("size-2.5 shrink-0 rounded-full", m.online ? "bg-green-500" : "bg-foreground-icon-tertiary")} />
              <span className="flex min-w-0 flex-col"><span className="truncate text-body-medium text-text-primary">{m.self ? `This computer, ${m.name}` : m.name}</span><span className="truncate text-body-2-regular text-text-secondary">{m.os}</span></span>
              <span className="me-auto ms-2 text-body-regular text-text-primary">{state}{m.paused && job ? ", paused after it" : ""}</span>
              <AccountOfMachine machine={m.id} name={m.name} machines={fleet.machines} />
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
        {failed.map((j) => <p key={j.id} className="px-4 py-2 text-body-2-regular break-words text-text-error-primary">{j.note}</p>)}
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
