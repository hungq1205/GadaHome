import { useEffect, useState } from "react";
import { RiAddLine, RiMapPin2Line, RiExternalLinkLine } from "@remixicon/react";
import { InputBase, TextField } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { Hint, listingMarks, MarkIcon, Marks, MARKS, postMarks } from "./marks";
import { Photos } from "./Photos";
import { findSpot } from "./collected";
import { before, change, dayName, db, money, type Def, doubts, FIELDS, groupName, KINDS, type Listing, locate, parseMoney, parsePoint, recheck, setKind, addListing, type Kind, type Post, type Value, when } from "./data";

export const fieldClass = "bg-background-secondary-default";

function setField(l: Listing, d: Def, v: Value) {
  change(() => {
    if (v === null) delete l.f[d.key];
    else l.f[d.key] = { v, by: true };
    if (d.key === "address" && !db.real) { l.at = v ? locate(String(v)) : undefined; l.match = l.at ? "Street" : "None"; }
    if (!db.real || !["address", "district"].includes(d.key)) recheck(l);
  });
  // A corrected place moves the point. The newest answer wins, and with none the listing is not on the map.
  if (db.real && (d.key === "address" || d.key === "district")) {
    const of = () => [l.f.address?.v ?? null, l.f.district?.v ?? null] as [string | null, string | null], asked = String(of());
    void findSpot(...of()).then((s) => {
      if (asked !== String(of())) return;
      if (!s) return void toast("The address could not be looked up", { status: "error" });
      change(() => { l.at = s.lat !== null && s.lon !== null ? [s.lat, s.lon] : undefined; l.match = (s.match[0].toUpperCase() + s.match.slice(1)) as Listing["match"]; recheck(l); });
    });
  }
}

function Row({ d, l, old, doubt, hot, setHot }: { d: Def; old?: Value; l: Listing; doubt: boolean; hot: boolean; setHot: (k: string | null) => void }) {
  const f = l.f[d.key];
  const show = f?.v == null ? "" : d.type === "money" ? (f.v as number).toLocaleString("en") : String(f.v);
  const [text, setText] = useState(show);
  useEffect(() => setText(show), [show]);
  const save = () => {
    if (text === show) return;
    const v = d.type === "money" ? (d.unit === "₫/kWh" && /^\d+$/.test(text) ? +text : parseMoney(text)) : d.type === "num" ? (text.trim() && !isNaN(+text) ? +text : null) : text.trim() || null;
    if (d.type !== "text" && text.trim() && v === null) return setText(show);
    setField(l, d, v);
  };
  return (
    <div
      data-field={d.key}
      onPointerEnter={() => setHot(d.key)} onPointerLeave={() => setHot(null)} onFocus={() => setHot(d.key)} onBlur={() => setHot(null)}
      className={cx("flex min-h-11 items-center gap-3 rounded-2lg ps-3 pe-1 transition-colors", hot && "bg-background-primary-hover", doubt && "bg-status-yellow-background/50 ring-1 ring-inset ring-chart-8")}
    >
      <span className="w-32 shrink-0 text-body-regular text-text-secondary @max-sm:w-22">{d.label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        {old !== undefined && !f?.by && <Hint label="Before the update"><s className="text-body-regular text-text-tertiary tabular-nums">{shown(d.key, old)}</s></Hint>}
        {f?.raw && f.v === null && <span className="text-body-regular text-text-secondary">“{f.raw}”</span>}
        {d.type === "pick" ? (
          <Select aria-label={d.label} className="w-40 min-w-0" selectedKey={String(f?.v ?? "")} onSelectionChange={(k) => setField(l, d, d.options!.find((o) => String(o[0]) === k)?.[0] ?? null)}>
            {[...d.options!.map(([v, t]) => <SelectItem key={String(v)} id={String(v)}>{t}</SelectItem>), <SelectItem key="" id="">–</SelectItem>]}
          </Select>
        ) : (
          <TextField aria-label={d.label} size="small" className={cx("min-w-0", d.type === "text" ? "w-full max-w-60" : "w-40")} fieldClassName={fieldClass} value={text} onChange={setText} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter" && text !== show) save(); else e.continuePropagation(); }}>
            <InputBase placeholder="–" trailingAddon={d.unit ? <span className="pe-2.5 text-body-2-regular text-text-tertiary">{d.unit}</span> : undefined} />
          </TextField>
        )}
      </div>
    </div>
  );
}

/** A field value as people read it. */
const shown = (key: string, v: Value) => (key.startsWith("price") && typeof v === "number" ? money(v) : String(v ?? "–"));

export function PostText({ post, i, l, hot, setHot }: { post: Post; i: number; l?: Listing; hot: string | null; setHot: (k: string | null) => void }) {
  return (
    <div className={cx("flex flex-col gap-3 sm:overflow-y-auto", post.photos > 0 && "sm:max-h-1/2 sm:shrink-0")}>
      <p className="text-headline-regular leading-7 whitespace-pre-line text-text-primary" lang="vi">
        {post.segs.map((s, n) => {
          const mine = s.key && l && (s.i === -1 || s.i === i);
          if (!mine) return <span key={n} className={cx(s.key && l && "text-text-tertiary")}>{s.t}</span>;
          return (
            <mark key={n} onPointerEnter={() => setHot(s.key!)} onPointerLeave={() => setHot(null)}
              onClick={() => document.querySelector<HTMLElement>(`[data-field="${s.key}"] :is(input,button)`)?.focus()}
              className={cx("cursor-pointer rounded-sm bg-accent-500/10 px-0.5 text-text-primary transition-colors", hot === s.key && "bg-accent-500/30")}>
              {s.t}
            </mark>
          );
        })}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-2-regular text-text-secondary">
        <span>{when(post)}{post.day && post.time ? `, ${post.time}` : ""}</span><span>{groupName(post.group)}</span>
        {post.posted && <span>Posted {dayName(post.posted.day)}, {post.posted.time}</span>}
        {post.url && <Hint label="Open the post"><a href={post.url} target="_blank" rel="noreferrer" aria-label="Open the post" className="rounded-sm text-foreground-icon-secondary outline-none hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiExternalLinkLine className="size-4" /></a></Hint>}
      </div>
      {post.seen.length > 1 && <ul className="flex flex-col gap-1.5 border-t border-separator-border pt-3 text-body-2-regular text-text-secondary">
        {post.seen.map((s, n) => (
          <li key={n} className="flex flex-wrap items-center gap-x-2">
            <MarkIcon m={n === post.seen.length - 1 ? MARKS.New : s.changed ? MARKS.Updated : MARKS.Duplicate} className="size-4" />
            <span>{dayName(s.day)}, {s.time}</span><span>{groupName(s.group)}</span>
            {s.changed?.map((c) => <span key={c.key} className="text-text-primary tabular-nums"><s className="text-text-tertiary">{shown(c.key, c.from)}</s> {shown(c.key, c.to)}</span>)}
          </li>
        ))}
      </ul>}
    </div>
  );
}

function PointRow({ l, doubt }: { l: Listing; doubt: boolean }) {
  const show = l.at ? l.at.join(", ") : "";
  const address = l.f.address?.v as string | undefined;
  const [text, setText] = useState(show), [bad, setBad] = useState(false);
  const note = bad ? "Not in Hanoi" : !l.at && address && (db.real || !locate(address)) ? "Address not found" : "";
  const save = () => {
    if (text === show) return setBad(false);
    const at = parsePoint(text);
    if (text.trim() && !at) return setBad(true);
    change(() => { l.at = at ?? undefined; l.match = at ? "Building" : "None"; recheck(l); });
  };
  return (
    <div data-field="match" className={cx("rounded-2lg ps-3 pe-1", doubt && "bg-status-yellow-background/50 ring-1 ring-inset ring-chart-8")}>
      <div className="flex min-h-11 items-center gap-3">
      <span className="flex w-32 shrink-0 items-center gap-1.5 text-body-regular text-text-secondary @max-sm:w-22"><RiMapPin2Line className="size-4 @max-sm:hidden" />Map point</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        {l.at && <span className="text-body-2-regular text-text-secondary @max-sm:hidden">{l.match}</span>}
        {l.at && <a href={`https://www.google.com/maps?q=${l.at.join(",")}`} target="_blank" rel="noreferrer" aria-label="Open map" className="rounded-sm text-foreground-icon-secondary outline-none hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiExternalLinkLine className="size-4.5" /></a>}
        <TextField aria-label="Map point" size="small" className="w-40 min-w-0" fieldClassName={fieldClass} value={text} onChange={setText} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter" && text !== show) save(); else e.continuePropagation(); }}><InputBase placeholder="Lat, long" /></TextField>
      </div>
      </div>
      {note && <p role="alert" className="pe-2 pb-2 text-end text-body-2-regular text-text-error-primary">{note}</p>}
    </div>
  );
}

function RoomTab({ l, name, on, onPick }: { l: Listing; name: string; on: boolean; onPick: () => void }) {
  return (
    <button type="button" role="tab" aria-selected={on} onClick={onPick}
      className={cx("inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-body-medium outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring max-sm:h-10", on ? "bg-background-secondary-default text-text-primary ring-1 ring-border-button-default ring-inset" : "text-text-secondary hover:bg-background-primary-hover")}>
      <Marks marks={listingMarks(l)} className="size-4.5" />{name && <span>{name}</span>}
    </button>
  );
}

/**
 * The post with its photos, and what was read from it, side by side in the height it is given.
 * Each side scrolls by itself. Only a phone stacks them.
 */
export function Detail({ post, listing, onListing, actions }: { post: Post; listing: number; onListing: (i: number) => void; actions?: React.ReactNode }) {
  const [hot, setHot] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const l = post.waiting || post.failed ? undefined : post.listings[listing];
  useEffect(() => setAdded([]), [l?.id]);
  const defs = FIELDS[post.kind], bad = l ? doubts(l).map((c) => c.field) : [], many = post.listings.length > 1;
  const main = ["price_from", "address", "phone"];
  const shown = l ? defs.filter((d) => l.f[d.key] || main.includes(d.key) || added.includes(d.key)) : [];
  const rest = l ? defs.filter((d) => !shown.includes(d) && d.key !== "price_to") : [];
  const move = (k: Kind) => {
    const was = { kind: post.kind, listings: post.listings.map((x) => ({ ...x, f: { ...x.f } })) };
    change(() => setKind(post, k));
    toast(`Changed to ${KINDS[k].toLowerCase()}`, { status: "success", actions: [{ label: "Undo", onClick: () => change(() => Object.assign(post, was)) }] });
  };
  return (
    <div className="grid gap-1.5 sm:h-full sm:min-h-0 sm:grid-cols-2 sm:grid-rows-[minmax(0,1fr)]">
      <div className="flex min-h-0 min-w-0 flex-col gap-3 p-2 sm:pe-3">
        <PostText post={post} i={listing} l={l} hot={hot} setHot={setHot} />
        <Photos post={post} />
      </div>
      <div className="@container flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default shadow-card">
        <div className="flex shrink-0 items-start gap-2 border-b border-separator-border p-2">
          {!l && <span className="grid size-8 place-items-center"><Marks marks={postMarks(post)} /></span>}
          {l && <div role="tablist" aria-label="Listings" className="flex min-w-0 flex-wrap gap-1">
            {post.listings.map((x, i) => <RoomTab key={x.id} l={x} name={many ? String(i + 1) : ""} on={i === listing} onPick={() => onListing(i)} />)}
            <button type="button" title={`Add ${KINDS[post.kind].toLowerCase()}`} aria-label={`Add ${KINDS[post.kind].toLowerCase()}`} className="grid size-8 cursor-pointer place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring max-sm:size-10" onClick={() => { change(() => addListing(post)); onListing(post.listings.length - 1); }}><RiAddLine className="size-4.5" /></button>
          </div>}
          {!post.waiting && !post.failed && (
            <Select aria-label="Kind" size="sm" className="ms-auto w-28 shrink-0" selectedKey={post.kind} onSelectionChange={(k) => { if (k !== post.kind) move(k as Kind); }}>
              {(Object.keys(KINDS) as Kind[]).map((k) => <SelectItem key={k} id={k}>{KINDS[k]}</SelectItem>)}
            </Select>
          )}
        </div>
        {l ? (
          <div key={l.id} data-fields className="flex min-h-0 flex-1 flex-col gap-3 p-2 sm:overflow-y-auto">
            <div className="flex flex-col gap-0.5">
              {shown.map((d) => <Row key={d.key} d={d} l={l} old={many ? undefined : before(post, d.key)} doubt={bad.includes(d.key)} hot={hot === d.key} setHot={setHot} />)}
              <PointRow key={`${l.at}`} l={l} doubt={bad.includes("match")} />
            </div>
            {rest.length > 0 && (
              <Hint label="Add a field" className="self-end pe-1">
                <Select aria-label="Add a field" className="w-14" selectedKey={null} renderValue={<RiAddLine className="size-4.5" aria-hidden />} popoverClassName="min-w-48" onSelectionChange={(k) => { if (k !== null) setAdded((x) => [...x, String(k)]); }}>
                  {rest.map((d) => <SelectItem key={d.key} id={d.key}>{d.label}</SelectItem>)}
                </Select>
              </Hint>
            )}
          </div>
        ) : <div className="flex-1" />}
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-separator-border bg-background-primary-default p-2.5">{actions}</div>}
      </div>
    </div>
  );
}
