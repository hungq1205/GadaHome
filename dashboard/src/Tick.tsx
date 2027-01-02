import { CheckboxGlyph } from "@/components/base/checkbox/checkbox-glyph";

export function Tick({ label, state, onPick }: { label: string; state: boolean | "some"; onPick: (shift: boolean) => void }) {
  return (
    <button type="button" role="checkbox" aria-label={label} aria-checked={state === "some" ? "mixed" : state} onClick={(e) => onPick(e.shiftKey)} className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
      <CheckboxGlyph size="md" state={{ isSelected: state === true, isIndeterminate: state === "some" } as Parameters<typeof CheckboxGlyph>[0]["state"]} />
    </button>
  );
}
