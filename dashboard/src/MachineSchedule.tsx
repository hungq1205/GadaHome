/** The Schedule section: the machines' cards and "run now", and how long listings last. The cards give jobs to machines only, never to the collector. */
import { useState } from "react";
import { RiAddLine, RiArrowDownSLine, RiDeleteBinLine, RiPlayLine, RiStopLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { cx } from "@/utils/cx";
import type { Card } from "../../fleet/schedule.ts";
import { Hint } from "./marks";
import { Panel, Shell } from "./ui";
import { type Act, type Fleet, useFleet } from "./useFleet";

const box = "h-9 min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-2 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";
const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]] as const;

function ScheduleCard({ card, act }: { card: Card & { open: boolean }; act: Act }) {
  const { open, ...mine } = card;
  // what is typed is kept here until it is a whole time, and the reading every few seconds does not undo it
  const [times, setTimes] = useState({ start: card.start, end: card.end });
  const save = (change: Partial<Card>) => void act("card", { ...mine, ...change });
  const [shown, setShown] = useState(false);
  const limited = DAYS.filter(([day]) => card.days.includes(day)).map(([, name]) => name).join(", ") || "No day";
  return (
    <div className={cx("flex min-w-0 flex-col gap-3 rounded-2xl border p-3", open ? "border-accent-500" : "border-border-button-default")}>
      <div className="flex items-center gap-2">
        {(["start", "end"] as const).map((k) => <input key={k} type="time" aria-label={k === "start" ? "From" : "To"} value={times[k]} onChange={(e) => setTimes({ ...times, [k]: e.target.value })} onBlur={() => { if (times[k] && times[k] !== card[k]) save({ [k]: times[k] }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cx(box, "w-0 flex-1 max-sm:px-1")} />)}
        <Switch aria-label="Card on" isSelected={card.on} onChange={(on) => save({ on })} />
        <button type="button" aria-label="Days" aria-expanded={shown} onClick={() => setShown(!shown)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
          <RiArrowDownSLine className={cx("size-5 transition-transform", shown && "rotate-180")} aria-hidden />
        </button>
      </div>
      {shown && <div className="flex gap-1" role="group" aria-label="Days">
        {DAYS.map(([day, name]) => {
          const on = card.days.includes(day);
          return <button key={day} type="button" aria-pressed={on} onClick={() => save({ days: on ? card.days.filter((d) => d !== day) : [...card.days, day] })} className={cx("h-8 min-w-0 flex-1 cursor-pointer rounded-lg text-body-2-regular outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring", on ? "bg-accent-500 text-text-white" : "bg-background-secondary-default text-text-secondary")}>{name}</button>;
        })}
      </div>}
      <div className="flex items-center gap-2">
        <span className="me-auto flex min-w-0 flex-wrap gap-x-3 text-body-2-regular">
          {!shown && card.days.length < DAYS.length && <span className="min-w-0 truncate text-text-primary">{limited}</span>}
          {open && <span className="text-accent-500">Running now</span>}
        </span>
        <Hint label="Remove this card"><Button size="small" variant="secondary" iconOnly aria-label="Remove this card" leadingIcon={RiDeleteBinLine} onClick={() => void act("drop-card", { id: card.id })} /></Hint>
      </div>
    </div>
  );
}

/** There is one kind of job, so none is picked. */
function MachineJobs({ fleet, act }: { fleet: Fleet; act: Act }) {
  const [hours, setHours] = useState("1");
  const kind = fleet.kinds[0]?.kind;
  return (
    <div className="flex flex-col gap-3 p-3">
      {fleet.cards.length > 0 && <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{fleet.cards.map((c) => <ScheduleCard key={`${c.id} ${c.start} ${c.end}`} card={c} act={act} />)}</div>}
      {!fleet.cards.length && <p className="px-1 text-body-regular text-text-secondary">No card, so no machine job starts by itself.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-body-medium text-text-primary">Run now</span>
        <Select aria-label="For how long" size="sm" className="w-32" selectedKey={hours} onSelectionChange={(k) => setHours(String(k))}>
          {["1", "2", "4", "8"].map((h) => <SelectItem key={h} id={h}>{h === "1" ? "1 hour" : `${h} hours`}</SelectItem>)}
        </Select>
        <Button size="small" variant="secondary" leadingIcon={RiPlayLine} onClick={() => void act("run-now", { kind, hours: Number(hours) })}>Start</Button>
        {fleet.manual.map((m) => <Button key={m.id} size="small" variant="secondary" leadingIcon={RiStopLine} onClick={() => void act("stop-now", { id: m.id })}>Stop, {Math.ceil((m.until - fleet.now) / 60_000)} min left</Button>)}
      </div>
    </div>
  );
}

/** `children` are the settings below the cards. Where the page is served without machines, they are all there is. */
export function Schedule({ children }: { children: React.ReactNode }) {
  const { fleet, act } = useFleet();
  const add = () => void act("card", { days: [0, 1, 2, 3, 4, 5, 6], start: "20:00", end: "22:00", kind: fleet!.kinds[0]?.kind, on: true });
  return (
    <Shell title="Schedule" side={fleet && <Button size="small" leadingIcon={RiAddLine} onClick={add}>Add card</Button>}>
      <Panel className="divide-y divide-border-button-default">
        {fleet && <MachineJobs fleet={fleet} act={act} />}
        {children}
      </Panel>
    </Shell>
  );
}
