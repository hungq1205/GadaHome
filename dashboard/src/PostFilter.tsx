import { RiFilter3Line } from "@remixicon/react";
import { Button as AriaButton, Dialog, DialogTrigger, Popover, ToggleButton, ToggleButtonGroup, type Key } from "react-aria-components";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { DISTRICTS, KINDS, type Kind } from "./data";
import { asked, BEDS, type Filter, NONE, type Range, TRAITS, type Trait } from "./filter";

const chip = ({ isSelected, isFocusVisible }: { isSelected: boolean; isFocusVisible: boolean }) =>
  cx("h-8 cursor-pointer rounded-lg border px-2.5 text-body-2-medium outline-none", isSelected ? "border-accent-500 bg-accent-500/10 text-text-primary" : "border-border-button-default text-text-secondary hover:bg-background-primary-hover", isFocusVisible && "ring-2 ring-border-focus-ring");
const Title = ({ children }: { children: string }) => <h3 className="text-body-2-medium text-text-primary">{children}</h3>;

function Chips({ label, options, value, onChange }: { label: string; options: [string, string][]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Title>{label}</Title>
      <ToggleButtonGroup aria-label={label} selectionMode="multiple" selectedKeys={value} onSelectionChange={(k: Set<Key>) => onChange([...k].map(String))} className="flex flex-wrap gap-1.5">
        {options.map(([id, name]) => <ToggleButton key={id} id={id} className={chip}>{name}</ToggleButton>)}
      </ToggleButtonGroup>
    </div>
  );
}

function Span({ label, value, onChange }: { label: string; value: Range; onChange: (v: Range) => void }) {
  const box = (i: 0 | 1, name: string) => (
    <input inputMode="decimal" aria-label={`${label}, ${name}`} placeholder={name} value={value[i]} onChange={(e) => onChange(i ? [value[0], e.target.value] : [e.target.value, value[1]])}
      className="h-8 w-full min-w-0 rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 text-body-regular text-text-primary tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" />
  );
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Title>{label}</Title>
      <div className="flex items-center gap-1.5">{box(0, "Min")}<span className="text-text-tertiary" aria-hidden>–</span>{box(1, "Max")}</div>
    </div>
  );
}

/** A button that opens the filters beneath it. */
export function PostFilter({ value, onChange }: { value: Filter; onChange: (v: Filter) => void }) {
  const n = asked(value), set = (more: Partial<Filter>) => onChange({ ...value, ...more });
  return (
    <DialogTrigger>
      <AriaButton className={cx("flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-2lg border bg-background-primary-default px-3 text-body-medium text-text-primary shadow-card outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring", n ? "border-accent-500 ring-1 ring-accent-500" : "border-border-button-default")}>
        <RiFilter3Line className="size-4.5 text-foreground-icon-secondary" aria-hidden />Filter{n > 0 && <span className="tabular-nums text-text-secondary">{n}</span>}
      </AriaButton>
      <Popover placement="bottom end" className="flex w-[min(28rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-card outline-none">
        <Dialog aria-label="Filter posts" className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 outline-none">
          <Chips label="Kind" options={Object.entries(KINDS)} value={value.kinds} onChange={(v) => set({ kinds: v as Kind[] })} />
          <div className="grid grid-cols-2 gap-3">
            <Span label="Price (million ₫)" value={value.price} onChange={(v) => set({ price: v })} />
            <Span label="Area (m²)" value={value.area} onChange={(v) => set({ area: v })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Chips label="Bedrooms" options={BEDS.map((b) => [b, b])} value={value.beds} onChange={(v) => set({ beds: v })} />
            <Span label="Contract (months)" value={value.contract} onChange={(v) => set({ contract: v })} />
          </div>
          <Chips label="Has" options={Object.entries(TRAITS).map(([id, [name]]) => [id, name])} value={value.traits} onChange={(v) => set({ traits: v as Trait[] })} />
          <Chips label="District" options={DISTRICTS.map((d) => [d, d])} value={value.districts} onChange={(v) => set({ districts: v })} />
          <div className="flex justify-end"><Button size="small" variant="secondary" onClick={() => onChange(NONE)} disabled={!n}>Reset</Button></div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
