/** The Schedule section of the Machines page: cards and "run now", each for all machines or those of some accounts. They give jobs to machines only, never to the collector. */
import { useState } from "react";
import { Button as AriaButton, type Key, Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { RiAddLine, RiArrowDownSLine, RiCheckLine, RiDeleteBinLine, RiPlayLine, RiStopLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { cx } from "@/utils/cx";
import type { Card } from "../../fleet/schedule.ts";
import { db } from "./data";
import { Hint } from "./marks";
import { Panel, Shell } from "./ui";
import { type Act, type Fleet } from "./useFleet";

const box = "h-9 min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-2 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";
const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;

const named = (ids: number[] = []) => ids.map((id) => db.accounts.find((a) => a.id === id)?.name ?? "Removed account").join(", ") || "All";
const hasMachine = (fleet: Fleet, id: number) => { const at = db.accounts.find((a) => a.id === id)?.machine; return fleet.machines.some((m) => m.id === at); };
const row = "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-body-regular text-text-primary outline-none data-[focused]:bg-background-secondary-hover";

/** "All", or one or more accounts: a job then goes only to the machines they are linked to. */
function Target({ fleet, value = [], onChange }: { fleet: Fleet; value?: number[]; onChange: (ids: number[]) => void }) {
  const said = named(value);
  // "All" and accounts exclude each other
  const pick = (keys: "all" | Set<Key>) => { const got = [...keys].map(String); onChange(value.length && got.includes("all") ? [] : got.filter((k) => k !== "all").map(Number)); };
  const item = (id: string, name: string, note?: string) => (
    <MenuItem key={id} id={id} textValue={name} className={row}>
      {({ isSelected }) => <><RiCheckLine className={cx("size-4 shrink-0", !isSelected && "invisible")} aria-hidden /><span className="me-auto truncate">{name}</span>{note && <span className="text-body-2-regular whitespace-nowrap text-text-secondary">{note}</span>}</>}
    </MenuItem>
  );
  return (
    <MenuTrigger>
      <AriaButton aria-label={`For: ${said}`} className={cx(box, "flex w-36 cursor-pointer items-center gap-1")}>
        <span className="me-auto truncate">{said}</span><RiArrowDownSLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
      </AriaButton>
      <Popover className="min-w-52 rounded-2xl border border-border-button-default bg-background-primary-default p-1 shadow-xl shadow-black/15 outline-none dark:shadow-black/50">
        <Menu aria-label="For" selectionMode="multiple" disallowEmptySelection selectedKeys={value.length ? value.map(String) : ["all"]} onSelectionChange={pick} className="outline-none">
          {[item("all", "All"), ...db.accounts.map((a) => item(String(a.id), a.name, hasMachine(fleet, a.id) ? undefined : "no machine"))]}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function ScheduleCard({ fleet, card, act }: { fleet: Fleet; card: Card & { open: boolean }; act: Act }) {
  const { open, ...mine } = card;
  // what is typed is kept here until it is a whole time, and the reading every few seconds does not undo it
  const [times, setTimes] = useState({ start: card.start, end: card.end });
  const save = (change: Partial<Card>) => void act("card", { ...mine, ...change });
  const [shown, setShown] = useState(false);
  const limited = DAYS.filter(([day]) => card.days.includes(day)).map(([, name]) => name).join(", ") || "No day";
  const nowhere = !!card.accounts?.length && !card.accounts.some((id) => hasMachine(fleet, id));
  return (
    <div className={cx("flex min-w-0 flex-col gap-3 rounded-2xl border p-3", open ? "border-accent-500" : "border-border-button-default")}>
      <div className="flex flex-wrap items-center gap-2">
        <Target fleet={fleet} value={card.accounts} onChange={(accounts) => save({ accounts })} />
        <Switch aria-label="Card on" isSelected={card.on} onChange={(on) => save({ on })} />
        <div className="flex min-w-60 flex-1 items-center gap-2">
          {(["start", "end"] as const).map((k) => <input key={k} type="time" aria-label={k === "start" ? "From" : "To"} value={times[k]} onChange={(e) => setTimes({ ...times, [k]: e.target.value })} onBlur={() => { if (times[k] && times[k] !== card[k]) save({ [k]: times[k] }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cx(box, "w-0 flex-1 sm:max-w-36 max-sm:px-1 max-sm:[&::-webkit-calendar-picker-indicator]:hidden")} />)}
          <button type="button" aria-label="Days" aria-expanded={shown} onClick={() => setShown(!shown)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
            <RiArrowDownSLine className={cx("size-5 transition-transform", shown && "rotate-180")} aria-hidden />
          </button>
          <span className="ms-auto flex"><Hint label="Remove this card"><Button size="small" variant="secondary" iconOnly aria-label="Remove this card" leadingIcon={RiDeleteBinLine} onClick={() => void act("drop-card", { id: card.id })} /></Hint></span>
        </div>
      </div>
      {shown && <div className="flex gap-1" role="group" aria-label="Days">
        {DAYS.map(([day, name]) => {
          const on = card.days.includes(day);
          return <button key={day} type="button" aria-pressed={on} onClick={() => save({ days: on ? card.days.filter((d) => d !== day) : [...card.days, day] })} className={cx("h-8 min-w-0 flex-1 cursor-pointer rounded-lg text-body-2-regular outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring", on ? "bg-accent-500 text-text-white" : "bg-background-secondary-default text-text-secondary")}>{name}</button>;
        })}
      </div>}
      {((!shown && card.days.length < DAYS.length) || card.open || nowhere) && <p className="flex min-w-0 flex-wrap gap-x-3 text-body-2-regular">
        {!shown && card.days.length < DAYS.length && <span className="min-w-0 truncate text-text-primary">{limited}</span>}
        {nowhere ? <span className="text-text-secondary">No machine, so it will not run</span> : card.open && <span className="text-accent-500">Running now</span>}
      </p>}
    </div>
  );
}

/** There is one kind of job, so none is picked. */
export function Schedule({ fleet, act }: { fleet: Fleet; act: Act }) {
  const [hours, setHours] = useState("1"), [accounts, setAccounts] = useState<number[]>([]);
  const kind = fleet.kinds[0]?.kind;
  // one removed since it was ticked is no longer aimed at
  const to = accounts.filter((id) => db.accounts.some((a) => a.id === id));
  const add = () => void act("card", { days: [0, 1, 2, 3, 4, 5, 6], start: "20:00", end: "22:00", kind, on: true });
  return (
    <Shell title="Schedule" side={<Button size="small" leadingIcon={RiAddLine} onClick={add}>Add card</Button>}>
      <Panel className="flex flex-col gap-3 p-3">
        {fleet.cards.length > 0 && <div className="flex flex-col gap-3">{fleet.cards.map((c) => <ScheduleCard key={`${c.id} ${c.start} ${c.end}`} fleet={fleet} card={c} act={act} />)}</div>}
        {!fleet.cards.length && <p className="px-1 text-body-regular text-text-secondary">No card, so no machine job starts by itself.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-medium text-text-primary">Run now</span>
          <Target fleet={fleet} value={to} onChange={setAccounts} />
          <Select aria-label="For how long" size="sm" className="w-32" selectedKey={hours} onSelectionChange={(k) => setHours(String(k))}>
            {["1", "2", "4", "8"].map((h) => <SelectItem key={h} id={h}>{h === "1" ? "1 hour" : `${h} hours`}</SelectItem>)}
          </Select>
          <Button size="small" variant="secondary" leadingIcon={RiPlayLine} isDisabled={!!to.length && !to.some((id) => hasMachine(fleet, id))} onClick={() => void act("run-now", { kind, hours: Number(hours), accounts: to })}>Start</Button>
          {fleet.manual.map((m) => <Button key={m.id} size="small" variant="secondary" leadingIcon={RiStopLine} onClick={() => void act("stop-now", { id: m.id })}>Stop {named(m.accounts)}, {Math.ceil((m.until - fleet.now) / 60_000)} min left</Button>)}
        </div>
      </Panel>
    </Shell>
  );
}
