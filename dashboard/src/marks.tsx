import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  RiAlarmWarningFill, RiCalendarCloseLine, RiCheckboxCircleFill, RiCheckDoubleLine, RiDoorOpenLine, RiErrorWarningFill, RiEyeOffLine, RiFlagFill, RiHome4Line, RiHotelBedLine,
  RiHourglassLine, RiMapPinLine, RiMoreLine, RiPriceTag3Line, RiProhibitedLine, RiQuestionFill, RiStore2Line, RiSubtractLine, RiSparklingLine, RiRefreshLine, RiFileCopyLine, RiUserSearchLine, RiGroupLine,
} from "@remixicon/react";
import { cx } from "@/utils/cx";
import { doubts, KINDS, type Kind, type Listing, type Post, queueOf, unsure, whyOf } from "./data";

/** Says what an icon means on hover, on keyboard focus of the control around it, and on a tap. */
export function Hint({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null), [at, setAt] = useState<{ x: number; y: number; below: boolean } | null>(null);
  const show = () => { const r = ref.current?.getBoundingClientRect(); if (r) setAt({ x: Math.min(Math.max(r.left + r.width / 2, 70), innerWidth - 70), y: r.top < 48 ? r.bottom + 8 : r.top - 8, below: r.top < 48 }); };
  useEffect(() => {
    const box = ref.current?.closest<HTMLElement>("button,a") ?? ref.current?.querySelector<HTMLElement>("button,input");
    const focus = () => { if (box?.matches(":focus-visible")) show(); }, hide = () => setAt(null);
    box?.addEventListener("focus", focus); box?.addEventListener("blur", hide);
    return () => { box?.removeEventListener("focus", focus); box?.removeEventListener("blur", hide); };
  }, []);
  useEffect(() => {
    if (!at) return;
    const hide = () => setAt(null), t = setTimeout(hide, 4000);
    // Focus may scroll the page, so a hint shown by focus follows its icon. Any other scroll closes it.
    const moved = () => ((ref.current?.closest("button,a") ?? ref.current?.querySelector("button,input"))?.matches(":focus-visible") ? show() : hide());
    addEventListener("scroll", moved, true); addEventListener("pointerdown", hide);
    return () => { clearTimeout(t); removeEventListener("scroll", moved, true); removeEventListener("pointerdown", hide); };
  }, [at]);
  return (
    <span ref={ref} className={cx("inline-flex shrink-0 items-center", className)}
      onPointerEnter={(e) => { if (e.pointerType !== "touch") show(); }} onPointerLeave={(e) => { if (e.pointerType !== "touch") setAt(null); }}
      onPointerUp={(e) => { if (e.pointerType === "touch") show(); }}>
      {children}
      {at && createPortal(<span role="tooltip" style={{ left: at.x, top: at.y }} className={cx("pointer-events-none fixed z-[100] -translate-x-1/2 rounded-lg bg-text-primary px-2 py-1 text-body-2-medium whitespace-nowrap text-background-primary-default shadow-card", !at.below && "-translate-y-full")}>{label}</span>, document.body)}
    </span>
  );
}

type Icon = typeof RiFlagFill;
export type Mark = { label: string; icon: Icon; tone: string };
const good = "text-stock-rise", warn = "text-chart-8", bad = "text-text-error-primary", calm = "text-foreground-icon-tertiary";
const mark = (label: string, icon: Icon, tone: string): Mark => ({ label, icon, tone });
/** Each meaning has its own shape as well as its own colour. */
export const MARKS: Record<string, Mark> = {
  Published: mark("Published", RiCheckboxCircleFill, good),
  Review: mark("Needs review", RiQuestionFill, warn),
  Doubtful: mark("Doubtful", RiQuestionFill, warn),
  "No price": mark("No price", RiPriceTag3Line, warn),
  Unclear: mark("Unclear", RiQuestionFill, warn),
  "No location": mark("No location", RiMapPinLine, warn),
  Fixed: mark("Fixed, not published yet", RiCheckDoubleLine, "text-accent-500"),
  Reported: mark("Reported", RiFlagFill, bad),
  "Removal request": mark("Removal request", RiAlarmWarningFill, bad),
  Hidden: mark("Hidden", RiEyeOffLine, calm),
  "Blocked number": mark("Blocked number", RiProhibitedLine, calm),
  Expired: mark("Expired", RiCalendarCloseLine, calm),
  Waiting: mark("Waiting to be processed", RiHourglassLine, calm),
  Failed: mark("Processing failed", RiErrorWarningFill, bad),
  New: mark("New", RiSparklingLine, "text-accent-500"),
  Updated: mark("Updated, something changed", RiRefreshLine, "text-chart-5"),
  Duplicate: mark("Duplicate, nothing new", RiFileCopyLine, calm),
  "No listing": mark("No listing in this post", RiSubtractLine, calm),
};
const named = (label: string): Mark => MARKS[label] ?? { ...MARKS.Reported, label };
export const listingMarks = (l: Listing): Mark[] => {
  const d = queueOf(l) === "Doubtful" ? doubts(l) : [];
  // the labeller's own words say more than "Unclear"
  return d.length ? d.map((c) => (c.field === "doubt" ? { ...MARKS.Unclear, label: l.doubt! } : named(c.reason))) : [named(whyOf(l))];
};
/** What still needs a person comes first. Otherwise the state of the first listing. */
export const postMarks = (p: Post): Mark[] => {
  if (p.waiting) return [MARKS.Waiting];
  if (p.failed) return [MARKS.Failed];
  if (!p.listings.length) return [unsure(p) ? { ...MARKS.Unclear, label: p.doubt! } : MARKS["No listing"]];
  const open = p.listings.filter((l) => ["Doubtful", "Reported"].includes(queueOf(l) ?? ""));
  return [...new Map((open.length ? open : p.listings.slice(0, 1)).flatMap(listingMarks).map((m) => [m.label, m])).values()];
};
export const MarkIcon = ({ m, className = "size-5" }: { m: Mark; className?: string }) => (
  <Hint label={m.label}><m.icon role="img" aria-label={m.label} className={cx(className, m.tone)} /></Hint>
);
export const Marks = ({ marks, className }: { marks: Mark[]; className?: string }) => <span className="inline-flex items-center gap-1">{marks.map((m) => <MarkIcon key={m.label} m={m} className={className} />)}</span>;

const KIND_ICON: Record<Kind, Icon> = { room: RiDoorOpenLine, house: RiHome4Line, shared_bed: RiHotelBedLine, business: RiStore2Line, wanted: RiUserSearchLine, roommate: RiGroupLine, other: RiMoreLine };
export const KindIcon = ({ kind }: { kind: Kind }) => <MarkIcon m={{ label: KINDS[kind], icon: KIND_ICON[kind], tone: "text-foreground-icon-secondary" }} />;
