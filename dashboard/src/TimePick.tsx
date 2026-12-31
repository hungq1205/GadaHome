import { Select, SelectItem } from "@/components/base/select/select";
import { Hint } from "./marks";
import { Seg } from "./ui";
import { type TimeFilter, WHENS } from "./when";

const box = "h-9 min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-2 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";

export function TimePick({ value, onChange }: { value: TimeFilter; onChange: (v: TimeFilter) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Time" size="sm" className="w-44" selectedKey={value.when} onSelectionChange={(k) => onChange({ ...value, when: k as TimeFilter["when"] })}>
        {Object.entries(WHENS).map(([id, label]) => <SelectItem key={id} id={id}>{label}</SelectItem>)}
      </Select>
      {value.when === "range" && (["from", "to"] as const).map((k) => (
        <Hint key={k} label={k === "from" ? "From" : "To"}><input type="datetime-local" aria-label={k === "from" ? "From" : "To"} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} className={box} /></Hint>
      ))}
      {value.when !== "all" && <Seg label="Which time" value={value.by === "posted" ? "Posted" : "Collected"} options={["Collected", "Posted"] as const} onChange={(v) => onChange({ ...value, by: v === "Posted" ? "posted" : "collected" })} />}
    </div>
  );
}
