import { RiCheckLine, RiCloseLine, RiFolderFill } from "@remixicon/react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { type Mark, MarkIcon } from "./marks";
import { Refresh, RunStatus } from "./RunStatus";
import { change, db, liveGroups, scopeIds, undoable } from "./data";

/** Makes the change and offers to take it back. */
export function actWithUndo(msg: string, f: () => void) {
  let undo = () => {};
  change(() => { undo = undoable(f); });
  toast(msg, { status: "success", actions: [{ label: "Undo", onClick: () => change(undo) }] });
}

export const Shell = ({ title, side, children, className }: { title?: string; side?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={cx("flex min-w-0 flex-col rounded-3xl bg-background-secondary-default p-1.5", className)}>
    {title && <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-3 py-1.5"><h2 className="text-body-medium text-text-primary">{title}</h2>{side}</header>}
    {children}
  </section>
);
export const Panel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cx("min-w-0 flex-1 overflow-hidden rounded-[18px] border border-border-button-default bg-background-primary-default shadow-card", className)}>{children}</div>
);
export const Head = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <header className="flex min-h-10 flex-wrap items-center gap-3"><h1 className="me-auto text-title-1-medium text-text-primary">{title}</h1>{db.real && <Refresh />}{children}{db.real && <RunStatus />}</header>
);
export function Seg<T extends string>({ label, value, options, onChange, count, marks, off }: { label: string; /** Greyed out, with nothing chosen unless `value` still holds. */ off?: boolean; marks?: Partial<Record<T, Mark>>; value: T | null; options: readonly T[]; onChange: (v: T) => void; count?: (v: T) => number }) {
  return (
    <div className="max-w-full overflow-x-auto [scrollbar-width:none]">
      <SegmentedControl aria-label={label} isDisabled={off} selectedKeys={value === null ? [] : [value]} onSelectionChange={(k) => onChange([...k][0] as T)}>
        {options.map((o) => <SegmentedControlItem key={o} id={o}>{marks?.[o] ? <MarkIcon m={marks[o]!} className="size-4.5" /> : o}{count && <span className="ms-1.5 text-text-secondary tabular-nums">{count(o)}</span>}</SegmentedControlItem>)}
      </SegmentedControl>
    </div>
  );
}
export const Empty = () => <div className="grid min-h-40 place-items-center"><RiCheckLine className="size-8 text-foreground-icon-tertiary" aria-label="Nothing left" /></div>;

/** Narrows every page to a folder or a group. The choice is shared, so it stays when the page changes. */
export function ScopeSelect({ className = "w-52" }: { className?: string }) {
  const groups = liveGroups(), folders = db.folders.filter((f) => groups.some((g) => g.folder === f.id)), on = !!scopeIds();
  if (groups.length < 2) return null;
  const item = (g: (typeof groups)[number], inside = false) => <SelectItem key={g.id} id={`g:${g.id}`} textValue={g.name} className={inside ? "ps-8" : undefined}><span className="truncate">{g.name}</span></SelectItem>;
  return (
    <span className={cx("relative flex min-w-0 items-center gap-1", className)}>
      <Select aria-label="Show groups" className="min-w-0 flex-1" triggerClassName={on ? "ring-2 ring-accent-500" : undefined} selectedKey={on ? db.scope : "all"} onSelectionChange={(k) => change(() => { db.scope = String(k); })}>
        {[
          <SelectItem key="all" id="all">All groups</SelectItem>,
          ...folders.flatMap((f) => [
            <SelectItem key={`f${f.id}`} id={`f:${f.id}`} textValue={f.name}><span className="flex min-w-0 items-center gap-1.5"><RiFolderFill className="size-4 shrink-0 text-accent-500" aria-hidden /><span className="truncate">{f.name}</span></span></SelectItem>,
            ...groups.filter((g) => g.folder === f.id).map((g) => item(g, true)),
          ]),
          ...groups.filter((g) => !folders.some((f) => f.id === g.folder)).map((g) => item(g)),
        ]}
      </Select>
      {on && <button type="button" aria-label="Show all groups" onClick={() => change(() => { db.scope = "all"; })} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiCloseLine className="size-4.5" /></button>}
    </span>
  );
}
