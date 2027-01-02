/** When the machines work: schedule cards and "run now". These give jobs to machines only, never to the collector. */
import { useState } from "react";
import { RiAddLine, RiArrowRightSLine, RiDeleteBinLine, RiPlayLine, RiStopLine } from "@remixicon/react";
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
  const [advanced, setAdvanced] = useState(false);
  const limited = DAYS.filter(([day]) => card.days.includes(day)).map(([, name]) => name).join(", ") || "No day";
  return (
    <div className={cx("flex min-w-0 flex-col gap-3 rounded-2xl border p-3", open ? "border-accent-500" : "border-border-button-default")}>
      <div className="flex items-center gap-2">
        {(["start", "end"] as const).map((k) => <input key={k} type="time" aria-label={k === "start" ? "From" : "To"} value={times[k]} onChange={(e) => setTimes({ ...times, [k]: e.target.value })} onBlur={() => { if (times[k] && times[k] !== card[k]) save({ [k]: times[k] }); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cx(box, "w-0 flex-1 max-sm:px-1")} />)}
        <Switch aria-label="Card on" isSelected={card.on} onChange={(on) => save({ on })} />
      </div>
      <button type="button" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)} className="flex h-8 w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-lg text-body-2-regular text-text-secondary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        <RiArrowRightSLine className={cx("size-4.5 shrink-0 transition-transform", advanced && "rotate-90")} aria-hidden />Advanced
        {!advanced && card.days.length < DAYS.length && <span className="ms-auto min-w-0 truncate text-text-primary">{limited}</span>}
      </button>
      {advanced && <div className="flex gap-1" role="group" aria-label="Days">
        {DAYS.map(([day, name]) => {
          const on = card.days.includes(day);
          return <button key={day} type="button" aria-pressed={on} onClick={() => save({ days: on ? card.days.filter((d) => d !== day) : [...card.days, day] })} className={cx("h-8 min-w-0 flex-1 cursor-pointer rounded-lg text-body-2-regular outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring", on ? "bg-accent-500 text-text-white" : "bg-background-secondary-default text-text-secondary")}>{name}</button>;
        })}
      </div>}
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
    <Shell title="Machine job schedule, Hanoi time" side={<Button size="small" leadingIcon={RiAddLine} onClick={() => void act("card", { days: [0, 1, 2, 3, 4, 5, 6], start: "20:00", end: "22:00", kind: chosen, on: true })}>Add card</Button>}>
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

/** Nothing where the page is served without machines. */
export function MachineSchedule() {
  const { fleet, act } = useFleet();
  return fleet && <Schedule fleet={fleet} act={act} />;
}
