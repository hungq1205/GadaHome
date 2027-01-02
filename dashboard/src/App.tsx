import { RiFlaskLine } from "@remixicon/react";
import { ErrorDetail } from "./ErrorDetail";
import { Log } from "./Log";
import { Playground } from "./Playground";
import { RiDeleteBinLine, RiArrowDownLine, RiArrowUpLine } from "@remixicon/react";
import { between, byDay, trashPosts, unsure } from "./data";
import { Tick } from "./Tick";
import { Trash } from "./Trash";
import { TimePick } from "./TimePick";
import { ANY, byHour, byTime, describe, inTime, nextOrder, type Order, written } from "./when";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RiArrowDownSLine, RiArrowLeftSLine, RiArrowRightSLine, RiArticleLine, RiCheckLine, RiDashboardLine, RiMapLine, RiSettings3Line, RiUserFollowLine, RiInboxArchiveLine, RiFlashlightLine, RiEyeOffLine, RiProhibitedLine, RiFolderFill, RiFolderOpenFill, RiInboxLine, RiHistoryLine, RiDownload2Line, RiServerLine } from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Counter } from "@/components/base/badges/counter";
import { Button } from "@/components/base/buttons/button";
import { SearchField } from "@/components/base/search-field/search-field";
import { Switch } from "@/components/base/switch/switch";
import { Toaster, toast } from "@/components/base/toast/toast";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { Button as AriaButton } from "react-aria-components";
import { cx } from "@/utils/cx";
import { all, canPublish, change, CHECKS, collected, crawlMinutes, dayName, dayOf, db, doubts, type Group, groupName, has, inScope, isListing, KINDS, type Listing, liveGroups, plain, type Post, priceOf, process, QUALITY, type Queue, queueOf, reviewedPosts, scopeIds, snapshot, subscribe, when, whyOf } from "./data";
import { Configuration } from "./Configuration";
import { Empty, Head, Panel, ScopeSelect, Seg, Shell } from "./ui";
import { Thumb } from "./Photos";
import { Detail } from "./Detail";
import { ExportPosts } from "./ExportPosts";
import { ExportTab } from "./ExportTab";
import { MapTab } from "./MapTab";
import { Machines } from "./Machines";
import { asked as filtering, NONE, passes } from "./filter";
import { PostFilter } from "./PostFilter";
import { Hint, KindIcon, listingMarks, type Mark, MarkIcon, Marks, MARKS, postMarks } from "./marks";

const NAV = [
  { id: "overview", label: "Overview", icon: RiDashboardLine },
  { id: "posts", label: "Posts", icon: RiArticleLine },
  { id: "review", label: "Review", icon: RiInboxLine },
  { id: "playground", label: "Playground", icon: RiFlaskLine },
  { id: "log", label: "Log", icon: RiHistoryLine },
  { id: "map", label: "Map", icon: RiMapLine },
  { id: "export", label: "Export", icon: RiDownload2Line },
  { id: "machines", label: "Machines", icon: RiServerLine },
  { id: "configuration", label: "Configuration", icon: RiSettings3Line },
];
const QUEUES: Queue[] = ["Doubtful", "Reported", "Hidden"];
const queue = (q: Queue, ids: Set<number> | null = null) => all().filter((x) => queueOf(x.l) === q && inScope(x.post, ids)).sort((a, b) => +(b.l.report === "Remove") - +(a.l.report === "Remove"));
const todo = () => queue("Doubtful").length + queue("Reported").length;
/** Moves at once, so a change and the move that follows it draw together. The address bar catches up. */
let route: (to: string[]) => void = () => {};
const go = (page: string, sub = "") => { const to = page + (sub && `/${sub}`); route(to.split("/")); location.hash = to; };

/* --------------------------------------------------------------- Overview */

function Overview() {
  const [kind, setKind] = useState<"Room" | "House">("Room"), [by, setBy] = useState<"Days" | "Hours">("Hours");
  const ids = scopeIds();
  const recent = db.posts.filter((p) => p.day < 14 && inScope(p, ids)), ls = all().filter((x) => x.post.day < 14 && inScope(x.post, ids));
  const live = ls.filter((x) => x.l.status === "Published").length;
  const bars = by === "Days" ? byDay(recent).map((d) => ({ ...d, key: String(d.d), name: dayName(d.d), tick: String(dayOf(d.d).getDate()), thin: d.d % 2 === 1 }))
    : byHour(db.posts.filter((p) => inScope(p, ids))).map((h, i) => ({ ...h, key: h.at, name: `${h.hour}:00`, tick: h.hour, thin: i % 2 === 0 }));
  const top = Math.max(1, ...bars.map((d) => d.live + d.held + d.hidden + d.waiting));
  const count = collected(14, ids), today = collected(1, ids);
  const open = all().filter((x) => inScope(x.post, ids)).filter((x) => ["Doubtful", "Reported"].includes(queueOf(x.l) ?? ""));
  const why = [...new Set(open.flatMap((x) => (x.l.report ? [whyOf(x.l)] : doubts(x.l).map((c) => c.reason))))]
    .map((w) => { const mine = open.filter((x) => (x.l.report ? whyOf(x.l) === w : has(x.l, w))); return { w, n: mine.length, q: queueOf(mine[0].l)! }; }).sort((a, b) => b.n - a.n);
  const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => ({ k, n: recent.filter((p) => !p.waiting && p.kind === k).length }));
  const most = Math.max(1, ...kinds.map((k) => k.n));
  const review = queue("Doubtful", ids).length + queue("Reported", ids).length;
  const stat = (label: string, n: number, sub = "", on?: () => void) => {
    const T = on ? "button" : "div";
    return <T {...(on && { type: "button" as const, onClick: on })} className={cx("flex flex-col gap-1 p-5 text-start outline-none", on && "cursor-pointer hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring")}>
      <span className="text-body-medium text-text-secondary">{label}</span>
      <span className="flex items-baseline gap-2 text-display-4-medium text-text-primary tabular-nums">{n}{sub && <Hint label="Today"><span className="text-body-medium text-text-secondary">{sub}</span></Hint>}</span>
    </T>;
  };
  return (
    <>
      <Head title="Overview"><span className="text-body-regular text-text-secondary">{dayName(13)} – {dayName(0)}</span><ScopeSelect /></Head>
      <Shell>
        <Panel className="grid grid-cols-2 gap-px bg-border-button-default sm:grid-cols-3 xl:grid-cols-6 [&>*]:bg-background-primary-default">
          {stat("Crawled", count.total, `+${today.total}`)}
          {stat("New posts", count.fresh, `+${today.fresh}`)}
          {stat("Duplicates", count.copies)}
          {stat("Updates", count.updates)}
          {stat("Published", live)}
          {stat("To review", review, "", () => { db.why = ""; go("review"); })}
        </Panel>
      </Shell>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Shell title={by === "Days" ? "Listings by day" : "Listings by hour"} side={<Seg label="By" value={by} options={["Hours", "Days"] as const} onChange={setBy} />}>
          <Panel className="p-4 pt-6">
            <div className={cx("flex h-56 items-stretch", by === "Days" ? "gap-1 sm:gap-2" : "gap-0.5 sm:gap-1")}>
              {bars.map((d) => (
                <TooltipTrigger key={d.key}>
                  <AriaButton aria-label={`${d.name}: ${d.live} published, ${d.held} held, ${d.hidden} hidden, ${d.waiting} not processed`} className="group flex min-w-0 flex-1 cursor-default flex-col gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                    <span className="flex w-full flex-1 flex-col justify-end gap-0.5">
                      {([["waiting", "bg-accent-500/30"], ["hidden", "bg-foreground-icon-tertiary"], ["held", "bg-chart-8"], ["live", "bg-accent-500 group-hover:bg-accent-600"]] as const).map(([k, c]) => d[k] > 0 && <i key={k} className={cx("w-full rounded-sm first:rounded-t-lg last:rounded-b-lg", c)} style={{ height: `${(d[k] / top) * 100}%` }} />)}
                    </span>
                    <span className={cx("text-caption-1-regular text-text-secondary tabular-nums", d.thin && "max-sm:invisible")}>{d.tick}</span>
                  </AriaButton>
                  <Tooltip>{d.name}: {d.live} published, {d.held} to review{d.hidden > 0 && `, ${d.hidden} hidden`}{d.waiting > 0 && `, ${d.waiting} posts not processed`}</Tooltip>
                </TooltipTrigger>
              ))}
            </div>
          </Panel>
        </Shell>
        <Shell title="Needs you">
          <Panel className="divide-y divide-border-button-default">
            {why.length ? why.map(({ w, n, q }) => (
              <button key={w} type="button" onClick={() => { change(() => { db.why = w; }); go("review", q); }} className="flex h-14 w-full cursor-pointer items-center justify-between px-4 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">
                <span className="flex items-center gap-2.5 text-body-medium text-text-primary">{(() => { const M = MARKS[w] ?? MARKS.Reported; return <M.icon className={cx("size-5", M.tone)} aria-hidden />; })()}{w}</span><span className="text-headline-medium text-text-primary tabular-nums">{n}</span>
              </button>
            )) : <Empty />}
          </Panel>
        </Shell>
      </div>
      <Compare />
      <div className={cx("grid gap-4", !ids && "xl:grid-cols-2")}>
        {/* Measured once on the labelled posts, so it says nothing about a single group. */}
        {!ids && <Shell title="Reading accuracy" side={<Seg label="Kind" value={kind} options={["Room", "House"]} onChange={setKind} />}>
          <Panel className="px-4 py-2">
            <div className="grid grid-cols-[minmax(0,1fr)_4rem_minmax(0,1.2fr)_4rem] items-center gap-x-4 text-body-regular text-text-primary tabular-nums">
              {["", "Stated", "", "Right"].map((h, i) => <span key={i} className={cx("py-2 text-body-2-regular text-text-secondary", i % 2 === 1 && "text-end")}>{h}</span>)}
              {QUALITY[kind].map(([f, said, ok, of]) => (
                <div key={f} className="contents">
                  <span className="truncate py-2">{f}</span>
                  <span className="text-end text-text-secondary">{said}%</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-chart-track"><i className={cx("block h-full rounded-full", ok / of < 0.6 ? "bg-chart-8" : "bg-accent-500")} style={{ width: `${(ok / of) * 100}%` }} /></span>
                  <span className={cx("text-end", ok / of < 0.6 ? "text-text-error-primary" : "")}>{ok}/{of}</span>
                </div>
              ))}
            </div>
          </Panel>
        </Shell>}
        <Shell title="Kinds">
          <Panel className="grid auto-rows-fr divide-y divide-border-button-default">
            {kinds.map(({ k, n }) => (
              <div key={k} className="grid min-h-12 grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-4 px-4 text-body-regular text-text-primary">
                <span>{KINDS[k]}</span><span className="h-1.5 overflow-hidden rounded-full bg-chart-track"><i className="block h-full rounded-full bg-accent-500" style={{ width: `${(n / most) * 100}%` }} /></span><span className="text-end tabular-nums">{n}</span>
              </div>
            ))}
          </Panel>
        </Shell>
      </div>
    </>
  );
}


type Measure = "Crawled" | "Duplicates" | "Updates" | "Reviewed" | "Published" | "To review";
const MEASURES: Record<Measure, { title: string; mark: Mark; bar: string; share?: boolean; /** Counted from how things stand now. Dating it would need more to be stored. */ now?: boolean }> = {
  Crawled: { title: "Posts crawled", mark: { label: "Posts crawled", icon: RiInboxArchiveLine, tone: "text-accent-500" }, bar: "bg-accent-500" },
  Duplicates: { title: "Duplicates", mark: { ...MARKS.Duplicate, label: "Duplicates, nothing new" }, bar: "bg-text-tertiary", share: true },
  Updates: { title: "Updates", mark: { ...MARKS.Updated, label: "Updates, something changed" }, bar: "bg-chart-5", share: true },
  Reviewed: { title: "Posts reviewed", mark: { label: "Posts reviewed", icon: RiUserFollowLine, tone: "text-accent-500" }, bar: "bg-accent-500", now: true },
  Published: { title: "Published", mark: MARKS.Published, bar: "bg-stock-rise", now: true },
  "To review": { title: "To review", mark: MARKS.Review, bar: "bg-chart-8", now: true },
};
const RANGES = { "3 h": 0, Today: 1, "7 days": 7, "14 days": 14 } as const;
const MODES = ["Total", "/ min"] as const;
/**
 * One chart for the groups: what to count, over which time, as a total or for each minute of crawling.
 * Folders open to their groups. With one folder it is a plain list of groups, with one group it goes away.
 */
function Compare() {
  const [open, setOpen] = useState<number[]>([]), [what, setWhat] = useState<Measure>("Crawled"), [span, setSpan] = useState<keyof typeof RANGES>("14 days"), [mode, setMode] = useState<(typeof MODES)[number]>("Total");
  const ids = scopeIds(), groups = liveGroups().filter((g) => !ids || ids.has(g.id)), folders = db.folders.filter((f) => groups.some((g) => g.folder === f.id));
  if (groups.length < 2) return null;
  const tree = folders.length > 1, range = RANGES[span], m = MEASURES[what], timed = !db.real, rate = timed && !m.now && mode === "/ min", listings = all();
  const measure = (set: Set<number> | null) => {
    const c = collected(range, set), ls = () => listings.filter((x) => inScope(x.post, set));
    const n = what === "Crawled" ? c.total : what === "Duplicates" ? c.copies : what === "Updates" ? c.updates : what === "Reviewed" ? reviewedPosts(set)
      : what === "Published" ? ls().filter((x) => x.l.status === "Published").length : ls().filter((x) => ["Doubtful", "Reported"].includes(queueOf(x.l) ?? "")).length;
    const per = n / Math.max(1, crawlMinutes(range, set)), part = c.total ? n / c.total : 0;
    return { n, c, part, value: rate ? per : m.share ? part : n };
  };
  type Line = { key: string; name: string; scope: string; folder?: number; inside?: boolean } & ReturnType<typeof measure>;
  const down = (a: Line, b: Line) => b.value - a.value || b.n - a.n;
  const line = (g: Group, inside = false): Line => ({ key: `g${g.id}`, name: g.name, scope: `g:${g.id}`, inside, ...measure(new Set([g.id])) });
  const lines = !tree ? groups.map((g) => line(g)).sort(down) : [
    ...folders.map((f): Line => ({ key: `f${f.id}`, name: f.name, scope: `f:${f.id}`, folder: f.id, ...measure(scopeIds(`f:${f.id}`)!) })),
    ...groups.filter((g) => g.folder === null).map((g) => line(g)),
  ].sort(down).flatMap((f) => [f, ...(f.folder !== undefined && open.includes(f.folder) ? groups.filter((g) => g.folder === f.folder).map((g) => line(g, true)).sort(down) : [])]);
  const all14 = measure(ids), most = Math.max(...lines.map((l) => l.value)) || 1;
  const say = (l: { n: number; value: number; part: number }) => (rate ? l.value.toFixed(2) : m.share ? `${Math.round(l.part * 100)}%` : String(l.n));
  // A share fills its bar against all posts crawled. Anything else is measured against the longest bar.
  const width = (l: Line) => `${(m.share && !rate ? l.part : l.value / most) * 100}%`;
  return (
    <Shell>
      <header className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
        <h2 className="text-body-medium text-text-primary">{m.title}</h2>
        <span className="me-auto text-title-2-medium text-text-primary tabular-nums">{say(all14)}{m.share && !rate && <span className="ms-2 text-body-regular text-text-secondary">{all14.n} / {all14.c.total}</span>}</span>
        <Seg label="Count" value={what} options={Object.keys(MEASURES) as Measure[]} marks={Object.fromEntries(Object.entries(MEASURES).map(([k, v]) => [k, v.mark])) as Record<Measure, Mark>} onChange={setWhat} />
        <Hint label="Per minute of crawling"><Seg label="Total or per minute" off={m.now || !timed} value={m.now || !timed ? "Total" : mode} options={MODES} onChange={setMode} /></Hint>
        <Seg label="Time" off={m.now} value={m.now ? null : span} options={Object.keys(RANGES) as (keyof typeof RANGES)[]} onChange={setSpan} />
      </header>
      <Panel className="divide-y divide-border-button-default">
        {lines.map((l) => {
          const on = l.folder !== undefined && open.includes(l.folder);
          return (
            <div key={l.key} className={cx("grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-3 text-body-regular text-text-primary max-md:py-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)_6.5rem]", l.inside && "bg-background-secondary-default/60")}>
              <span className={cx("flex min-w-0 items-center gap-1", l.inside && "ps-9")}>
                {l.folder !== undefined && <button type="button" aria-expanded={on} aria-label={`${on ? "Close" : "Open"} ${l.name}`} onClick={() => setOpen((o) => (on ? o.filter((x) => x !== l.folder) : [...o, l.folder!]))} className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-1 text-foreground-icon-secondary outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiArrowRightSLine className={cx("size-4.5 transition-transform", on && "rotate-90")} />{on ? <RiFolderOpenFill className="size-5 text-accent-500" /> : <RiFolderFill className="size-5 text-accent-500" />}</button>}
                <button type="button" onClick={() => change(() => { db.scope = l.scope; })} className={cx("min-w-0 cursor-pointer truncate rounded-sm text-start outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring", l.folder !== undefined ? "text-body-medium" : tree && !l.inside && "ps-2")}>{l.name}</button>
              </span>
              <Hint className="h-9 w-full max-md:col-span-2 max-md:row-start-2 max-md:h-4" label={`${l.c.total} crawled: ${l.c.fresh} new, ${l.c.updates} updated, ${l.c.copies} duplicate`}>
                <span className="block h-3 w-full overflow-hidden rounded-full bg-chart-track">
                  <span className="flex h-full gap-px overflow-hidden rounded-full transition-[width] duration-300" style={{ width: width(l) }}>
                    {what === "Crawled" ? ([["fresh", "bg-accent-500"], ["updates", "bg-chart-5"], ["copies", "bg-text-tertiary"]] as const).map(([k, c]) => l.c[k] > 0 && <i key={k} className={c} style={{ flexGrow: l.c[k] }} />) : <i className={cx("flex-1", m.bar)} />}
                  </span>
                </span>
              </Hint>
              <span className="text-end tabular-nums"><span className="text-body-medium">{say(l)}</span>{m.share && !rate && <span className="ms-1.5 text-text-secondary">{l.n}</span>}</span>
            </div>
          );
        })}
      </Panel>
    </Shell>
  );
}

/* ------------------------------------------------------------------ Posts */

const FILTERS = ["All", "Published", "Review", "Expired", "No listing", "Waiting", "Failed"] as const;
const inFilter = (p: Post, f: (typeof FILTERS)[number]) =>
  f === "All" || (f === "Waiting" ? !!p.waiting : f === "Failed" ? !!p.failed : !p.waiting && !p.failed && (f === "No listing" ? !p.listings.length : f === "Review" && unsure(p) ? true : p.listings.some((l) => (f === "Review" ? ["Doubtful", "Reported"].includes(queueOf(l) ?? "") : l.status === f))));
const reveal = (e: HTMLElement | null) => { if (matchMedia("(min-width:40rem)").matches) e?.scrollIntoView({ block: "nearest" }); };
function Posts() {
  const [sel, setSel] = useState<Set<number>>(new Set()), last = useRef<string | null>(null);
  const [f, setF] = useState<(typeof FILTERS)[number]>("All"), [q, setQ] = useState(""), [open, setOpen] = useState<number | null>(null), [li, setLi] = useState(0), [n, setN] = useState(25);
  const [time, setTime] = useState(ANY), [has, setHas] = useState(NONE), [asked, setAsked] = useState<number[] | null>(null), [order, setOrder] = useState<Order | null>({ by: "posted", newest: true });
  const ids = scopeIds(), base = db.posts.filter((p) => inScope(p, ids) && plain(p.text).includes(plain(q)) && inTime(p, time) && passes(p, has));
  const found = base.filter((p) => inFilter(p, f)), list = order ? found.sort(byTime(order)) : found, waiting = db.posts.filter((p) => p.waiting).length;
  const cols = "sm:gap-x-3 sm:grid-cols-[minmax(0,1fr)_1.5rem_5rem_4.25rem_4.5rem_4rem_1.25rem] xl:grid-cols-[minmax(0,1.6fr)_1.5rem_7rem_minmax(0,0.8fr)_4.5rem_4.5rem_5rem_1.25rem]";
  /** A column's heading: no arrow while it does not order the list. */
  const heading = (by: Order["by"], label: string) => {
    const on = order?.by === by ? order : null, Arrow = on?.newest ? RiArrowDownLine : RiArrowUpLine;
    return (
      <button type="button" aria-label={`${label}: ${on ? (on.newest ? "newest first" : "oldest first") : "not ordered"}`} onClick={() => { setOrder(nextOrder(order, by)); setOpen(null); setN(25); }}
        className={cx("flex h-8 cursor-pointer items-center gap-0.5 rounded-md text-body-2-medium outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring", on ? "text-text-primary" : "text-text-secondary")}>
        {label}{on && <Arrow className="size-4" aria-hidden />}
      </button>
    );
  };
  // only what is on screen can be deleted, never a post a filter has since hidden
  const shown = list.slice(0, n), chosen = list.filter((p) => sel.has(p.id)).map((p) => p.id), pageTicked = shown.length > 0 && shown.every((p) => sel.has(p.id));
  const select = (id: number, shift: boolean) => {
    const some = shift && last.current ? between(shown.map((p) => ({ key: String(p.id), ids: [p.id] })), last.current, String(id)) : [id], on = shift || !sel.has(id);
    setSel((s) => { const next = new Set(s); some.forEach((i) => (on ? next.add(i) : next.delete(i))); return next; });
    last.current = String(id);
  };
  // what the selection was narrowed by, said before a large delete
  const covers = [f !== "All" && f, q && `"${q}"`, db.scope !== "all" && "the chosen groups", filtering(has) > 0 && "the filter", describe(time)].filter(Boolean).join(", ") || "all posts";
  // deletes exactly the posts counted when asked, whatever the filters match by then
  const drop = (these = chosen) => {
    if (these.length > 25 && !asked) return setAsked(these);
    const undo = trashPosts(these), many = these.length;
    setAsked(null); setSel(new Set()); last.current = null;
    toast(many > 1 ? `${many} posts moved to the trash` : "Moved to the trash", { status: "success", actions: [{ label: "Undo", onClick: undo }] });
  };
  return (
    <>
      <Head title="Posts">
        {sel.size > 0 && <Button size="small" variant="secondary" leadingIcon={RiDeleteBinLine} onClick={() => drop()}>Delete {chosen.length}</Button>}
        <Hint label="Trash"><Button size="small" variant="secondary" aria-label="Trash" leadingIcon={RiDeleteBinLine} onClick={() => go("posts", "Trash")}>{db.trash.length}</Button></Hint>
        <ExportPosts posts={list} ids={ids} />
        {!db.auto && !db.real && waiting > 0 && <Button size="small" onClick={process}>Process {waiting}</Button>}
        <Hint label={db.auto ? "New posts are processed by themselves" : "New posts wait for you"} className="gap-2"><RiFlashlightLine className="size-5 text-foreground-icon-secondary" aria-hidden /><Switch aria-label="Process new posts by themselves" isSelected={db.auto} onChange={(v) => change(() => { db.auto = v; })} /></Hint>
      </Head>
      <div className="flex flex-wrap items-center gap-3">
        <Seg label="Status" marks={MARKS} value={f} options={FILTERS} onChange={(v) => { setF(v); setOpen(null); setN(25); }} count={(x) => base.filter((p) => inFilter(p, x)).length} />
        <TimePick value={time} onChange={(v) => { setTime(v); setOpen(null); setN(25); }} />
        <div className="ms-auto flex gap-2 max-lg:w-full max-sm:flex-wrap">
            <SearchField aria-label="Search posts" placeholder="Search" size="small" value={q} onChange={setQ} className="w-56 max-lg:flex-1 max-sm:basis-full" />
          <ScopeSelect className="w-56 max-lg:flex-1" />
          <PostFilter value={has} onChange={(v) => { setHas(v); setOpen(null); setN(25); }} />
        </div>
      </div>
      <Shell>
        <Panel className="divide-y divide-border-button-default">
          {shown.length > 0 && <div className="flex items-center ps-3"><Tick label="Select all shown" state={pageTicked ? true : chosen.length ? "some" : false} onPick={() => { setSel(new Set(pageTicked ? [] : shown.map((p) => p.id))); last.current = null; }} />
            <div className={cx("grid min-h-10 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4", cols)}>
              <span>{pageTicked && chosen.length < list.length && <Button size="small" variant="secondary" onClick={() => setSel(new Set(list.map((p) => p.id)))}>Select all {list.length} matching</Button>}</span>
              <span className="flex gap-3 sm:hidden">{heading("posted", "Posted")}{heading("crawled", "Crawled")}</span>
              <span className="max-sm:hidden" /><span className="max-sm:hidden" /><span className="max-xl:hidden" />
              <span className="max-sm:hidden">{heading("posted", "Posted")}</span><span className="max-sm:hidden">{heading("crawled", "Crawled")}</span><span className="max-sm:hidden" /><span className="max-sm:hidden" />
            </div>
          </div>}
          {shown.map((p) => {
            const l = p.waiting || p.failed ? undefined : p.listings[0], on = open === p.id, more = p.listings.length - 1;
            return (
              <div key={p.id}>
                <div className="flex items-center ps-3" onMouseDown={(e) => { if (e.shiftKey) e.preventDefault(); }}>
                <Tick label="Select post" state={sel.has(p.id)} onPick={(shift) => select(p.id, shift)} />
                <button type="button" aria-expanded={on} onClick={(e) => { if (e.shiftKey) return select(p.id, true); setOpen(on ? null : p.id); setLi(0); }}
                  className={cx("grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring", cols, on && "bg-background-primary-hover")}>
                  <span className="flex min-w-0 items-center gap-3"><Thumb post={p} /><span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-medium text-text-primary" lang="vi">{p.text}</span>
                    <span className="truncate text-body-2-regular text-text-secondary"><span className="sm:hidden">{when(written(p))} · </span>{groupName(ids ? p.seen.find((s) => ids.has(s.group))!.group : p.group)}</span>
                  </span></span>
                  <span className="text-body-regular text-text-secondary max-sm:hidden">{!p.waiting && !p.failed && <KindIcon kind={p.kind} />}</span>
                  <span className="text-end text-body-medium text-text-primary tabular-nums max-sm:hidden">{l ? priceOf(l) : ""}{l && more > 0 && <span className="ms-1.5 text-text-secondary">+{more}</span>}</span>
                  <span className="truncate text-body-regular text-text-primary max-xl:hidden">{l ? (l.f.address?.v as string) : ""}</span>
                  <span className="text-body-2-regular text-text-secondary tabular-nums max-sm:hidden">{p.posted ? when(p.posted) : ""}</span>
                  <span className="text-body-2-regular text-text-secondary tabular-nums max-sm:hidden">{when(p)}</span>
                  <span className="flex items-center gap-1 sm:justify-end">{p.seen.some((s) => s.changed) && <MarkIcon m={MARKS.Updated} className="size-4.5" />}{p.seen.some((s, i) => !s.changed && i < p.seen.length - 1) && <MarkIcon m={MARKS.Duplicate} className="size-4.5" />}<Marks marks={postMarks(p)} /></span>
                  <RiArrowDownSLine className={cx("size-5 text-foreground-icon-tertiary transition-transform max-sm:hidden", on && "rotate-180")} aria-hidden />
                </button>
                </div>
                {on && <div ref={reveal} className="scroll-my-4 bg-background-secondary-default p-2 sm:h-[min(42rem,calc(100dvh-7rem))] sm:min-h-[26rem]"><Detail post={p} listing={li} onListing={setLi} actions={p.failed ? <Button size="small" onClick={() => change(() => { p.failed = false; p.waiting = true; })}>Retry</Button> : l && p.listings[li] && queueOf(p.listings[li]) ? <Button size="small" variant="secondary" onClick={() => { db.why = ""; go("review", `${queueOf(p.listings[li])}/${p.listings[li].id}`); }}>Open in review</Button> : unsure(p) ? <Hint label={p.doubt!}><Button size="small" variant="secondary" onClick={() => change(() => { p.checked = true; })}>Checked</Button></Hint> : undefined} /></div>}
              </div>
            );
          })}
          {!list.length && <Empty />}
        </Panel>
        <ModalOverlay isOpen={!!asked} onOpenChange={(v) => { if (!v) setAsked(null); }} isDismissable className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <Modal className="w-full max-w-sm">
            <Dialog aria-label="Delete posts" className="flex flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-4 outline-none">
              <p className="text-body-semibold text-text-primary">Delete {asked?.length} posts?</p>
              <p className="text-body-regular text-text-secondary">{covers}</p>
              <div className="flex justify-end gap-2"><Button size="small" variant="secondary" onClick={() => setAsked(null)}>Cancel</Button><Button size="small" onClick={() => drop(asked!)}>Delete {asked?.length}</Button></div>
            </Dialog>
          </Modal>
        </ModalOverlay>
        {list.length > n && <div className="flex justify-center p-2 pt-3"><Button variant="secondary" size="small" onClick={() => setN(n + 25)}>More</Button></div>}
      </Shell>
    </>
  );
}

/* ----------------------------------------------------------------- Review */

function Review({ sub }: { sub: string[] }) {
  const ids = scopeIds();
  const q = (QUEUES as string[]).includes(sub[0]) ? (sub[0] as Queue) : QUEUES.find((x) => queue(x, ids).length) ?? "Doubtful";
  const full = queue(q, ids), why = q === "Doubtful" && full.some((x) => has(x.l, db.why)) ? db.why : "";
  const known = all(), kept = useRef<string>(undefined), keep = known.find((x) => x.l.id === (sub[1] ?? kept.current));
  // The open post stays in the list while it is worked on, and any of its listings can be opened.
  const list = full.filter((x) => !why || has(x.l, why) || x.post === keep?.post), cur = keep && list.some((x) => x.post === keep.post) ? keep : list[0];
  kept.current = cur?.l.id;
  const setWhy = (w: string) => { kept.current = undefined; go("review", q); change(() => { db.why = w; }); };
  // Start on what is missing, so the fix can be typed straight away.
  useEffect(() => { if (q === "Doubtful" && matchMedia("(pointer:fine)").matches) { const f = document.querySelector<HTMLElement>(`[data-field="${cur && doubts(cur.l)[0]?.field}"] input`); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: "nearest" }); } else (document.activeElement as HTMLElement | null)?.blur(); } }, [cur?.l.id, q]);
  const posts = [...new Set(list.map((x) => x.post))];
  const pick = (id?: string) => go("review", id ? `${q}/${id}` : q);
  const settle = (msg: string, f: (l: Listing) => void, also: Listing[] = []) => {
    if (!cur) return;
    const { l } = cur, i = list.findIndex((x) => x.l === l), was = [l, ...also].map((x) => [x, structuredClone(x)] as const), wasBlocked = new Set(db.blocked), left = list.filter((x) => x.l !== l && !also.includes(x.l)), same = left.find((x) => x.post === cur.post), nextId = i < 0 && same ? l.id : (same ?? left[i] ?? left[i - 1] ?? left[0])?.l.id;
    change(() => f(l));
    pick(nextId);
    toast(msg, { status: "success", actions: [{ label: "Undo", onClick: () => { change(() => { db.blocked = wasBlocked; for (const [x, old] of was) { for (const k of Object.keys(x)) delete (x as Record<string, unknown>)[k]; Object.assign(x, old); } }); pick(l.id); } }] });
  };
  const state = cur && queueOf(cur.l);
  const publish = () => { if (cur && state && canPublish(cur.l) && !isBlocked) settle(state === "Reported" ? "Kept" : "Published", (l) => { l.status = "Published"; l.report = undefined; l.blocked = false; l.reviewed = true; }); };
  /** Hides every listing with the number, now and later. */
  const phone = cur?.l.f.phone?.v as string | undefined, isBlocked = !!phone && db.blocked.has(phone);
  const block = () => {
    const others = all().map((x) => x.l).filter((l) => l !== cur!.l && l.f.phone?.v === phone && l.status !== "Hidden");
    const down = (l: Listing) => { l.status = "Hidden"; l.blocked = true; l.report = undefined; l.reviewed = true; };
    settle(others.length ? `Number blocked, ${others.length + 1} hidden` : "Number blocked", (l) => { db.blocked = new Set(db.blocked).add(phone!); [l, ...others].forEach(down); }, others);
  };
  const unblock = () => change(() => { db.blocked = new Set([...db.blocked].filter((x) => x !== phone)); all().forEach(({ l }) => { if (l.f.phone?.v === phone) l.blocked = false; }); });
  const hide = () => settle("Hidden", (l) => { l.status = "Hidden"; l.report = undefined; l.reviewed = true; });
  const skip = (d: number) => { const p = cur && posts[(posts.indexOf(cur.post) + d + posts.length) % posts.length]; if (p && p !== cur.post) pick(list.find((x) => x.post === p)!.l.id); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.defaultPrevented || e.isComposing || t.closest("[role=dialog],button,a,[role=listbox],[role=radiogroup],[role=toolbar]")) return;
      // Without a price it takes a click, so one Enter too many never publishes the next listing.
      if (e.key === "Enter" && !e.repeat && cur && !doubts(cur.l).length) publish();
      if (t.matches("input") && !["ArrowDown", "ArrowUp"].includes(e.key)) return;
      if (e.key === "ArrowDown") { e.preventDefault(); skip(1); }
      if (e.key === "ArrowUp") { e.preventDefault(); skip(-1); }
    };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  });
  return (
    <>
      <Head title="Review">
        <ScopeSelect className="w-44" />
        {q === "Doubtful" && full.length > 0 && <Seg label="Reason" marks={MARKS} value={why || "All"} options={["All", ...CHECKS.map((c) => c.reason)]} onChange={(v) => setWhy(v === "All" ? "" : v)} count={(x) => (x === "All" ? full.length : full.filter((y) => has(y.l, x)).length)} />}
        <Seg label="Queue" marks={MARKS} value={q} options={QUEUES} onChange={(v) => { db.why = ""; kept.current = undefined; go("review", v); }} count={(x) => queue(x, ids).length} />
      </Head>
      {!cur ? <Shell><Panel><Empty /></Panel></Shell> : (
        <div className="grid gap-3 sm:min-h-0 sm:flex-1 sm:grid-rows-[minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)]">
          <Shell className="min-h-0 max-xl:hidden">
            <Panel className="min-h-0 divide-y divide-border-button-default overflow-y-auto">
              {posts.map((p) => {
                const mine = list.filter((x) => x.post === p), x = mine[0], on = p === cur.post;
                return (
                  <button key={p.id} type="button" ref={on ? (e) => { e?.scrollIntoView({ block: "nearest" }); } : undefined} aria-current={on} onClick={() => pick(x.l.id)} className={cx("flex h-12 w-full cursor-pointer items-center gap-2.5 px-3 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring", on && "bg-accent-500/10 hover:bg-accent-500/10")}>
                    <Marks marks={[...new Map(mine.flatMap((m) => listingMarks(m.l)).map((m) => [m.label, m])).values()]} />
                    <span className="min-w-0 flex-1 truncate text-body-medium text-text-primary">{(x.l.f.address?.v as string) ?? p.text}</span>
                    <KindIcon kind={p.kind} />
                  </button>
                );
              })}
            </Panel>
          </Shell>
          <Shell className="min-h-0">
            <div className="sm:min-h-0 sm:flex-1">
              <Detail post={cur.post} listing={cur.post.listings.indexOf(cur.l)} onListing={(i) => pick(cur.post.listings[i].id)} actions={
                <>
                  {state && <Button size="small" onClick={publish} disabled={!canPublish(cur.l) || isBlocked}>{state === "Reported" ? "Keep" : "Publish"}</Button>}
                  {state !== "Hidden" && <Hint label="Hide"><Button size="small" variant="secondary" iconOnly aria-label="Hide" leadingIcon={RiEyeOffLine} onClick={hide} /></Hint>}
                  {phone && <Hint label={isBlocked ? "Unblock this number" : "Block this number"}><Button size="small" variant="secondary" iconOnly aria-label={isBlocked ? "Unblock number" : "Block number"} aria-pressed={isBlocked} className={isBlocked ? "ring-2 ring-accent-500" : undefined} leadingIcon={RiProhibitedLine} onClick={isBlocked ? unblock : block} /></Hint>}
                  <span className="ms-auto flex items-center gap-1 text-body-2-regular text-text-secondary tabular-nums">
                    <Button variant="secondary" size="small" iconOnly aria-label="Previous post" leadingIcon={RiArrowLeftSLine} onClick={() => skip(-1)} />
                    <span className="min-w-12 text-center">{posts.indexOf(cur.post) + 1} / {posts.length}</span>
                    <Button variant="secondary" size="small" iconOnly aria-label="Next post" leadingIcon={RiArrowRightSLine} onClick={() => skip(1)} />
                  </span>
                </>} />
            </div>
          </Shell>
        </div>
      )}
    </>
  );
}

/* -------------------------------------------------------------------- App */

const parse = () => decodeURIComponent(location.hash.slice(1)).split("/");
export default function App() {
  useSyncExternalStore(subscribe, snapshot);
  const [at, setRoute] = useState(parse);
  useEffect(() => {
    route = (n) => setRoute((r) => { if (n[0] !== r[0]) scrollTo(0, 0); return n; });
    const on = () => route(parse());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => { if (!db.auto || db.real) return; const t = setTimeout(() => { if (db.auto && db.posts.some((p) => p.waiting)) process(); }, 6000); return () => clearTimeout(t); }, [db.auto]);
  const page = NAV.some((n) => n.id === at[0]) ? at[0] : "overview";
  const items = NAV.map(({ id, label, icon: Icon }) => {
    const on = id === page, n = id === "review" ? todo() : 0;
    return (
      <a key={id} href={`#${id}`} aria-current={on ? "page" : undefined}
        className={cx("flex h-9 items-center gap-2 rounded-2lg px-2 text-body-medium outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring max-lg:h-12 max-lg:min-w-0 max-lg:flex-auto max-lg:px-0.5 max-lg:flex-col max-lg:justify-center max-lg:gap-0.5 max-lg:text-caption-1-medium", on ? "bg-linear-to-b from-accent-500 to-accent-600 text-text-white shadow-nav-selected" : "text-text-secondary hover:bg-background-secondary-hover")}>
        <Icon className={cx("size-5 shrink-0", !on && "text-foreground-icon-secondary")} aria-hidden /><span className={cx(!on && "max-sm:sr-only")}>{label}</span>
        {n > 0 && <Counter color={on ? "primary" : "neutral"} className="ms-auto max-lg:hidden">{n}</Counter>}
      </a>
    );
  });
  return (
    <div className="min-h-screen bg-background-full font-sans lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 flex h-screen flex-col p-3 max-lg:hidden">
        <div className="flex flex-1 flex-col rounded-3xl border border-border-button-white bg-background-secondary-default p-3 shadow-sidebar">
          <div className="flex h-11 items-center px-2 text-title-3-semibold text-text-primary">Gada</div>
          <nav aria-label="Pages" className="mt-2 flex flex-col gap-1">{items}</nav>
          <div className="mt-auto flex items-center justify-between ps-2"><span className="text-body-2-regular text-text-secondary">{!db.real && "Sample data"}</span><ThemeToggle appearance="sidebar-segmented" /></div>
        </div>
      </aside>
      <main className={cx("mx-auto flex w-full max-w-[1480px] min-w-0 flex-col gap-4 p-4 pb-24 lg:px-6 lg:py-5", page === "review" && "gap-3 sm:h-dvh sm:min-h-[34rem]", page === "playground" && "h-dvh min-h-[34rem] gap-3")}>
        <div className="flex items-center justify-between lg:hidden"><span className="text-title-3-semibold text-text-primary">Gada</span><ThemeToggle appearance="segmented" /></div>
        {page === "overview" ? <Overview /> : page === "posts" ? (at[1] === "Trash" ? <Trash back={() => go("posts")} /> : <Posts />) : page === "review" ? <Review sub={at.slice(1)} /> : page === "playground" ? <Playground sub={at[1] ?? ""} go={(to) => go("playground", to)} /> : page === "log" ? <Log /> : page === "map" ? <MapTab /> : page === "export" ? <ExportTab /> : page === "machines" ? <Machines /> : <Configuration />}
      </main>
      <nav aria-label="Pages" className="fixed inset-x-0 bottom-0 z-20 flex gap-0.5 border-t border-border-button-default bg-background-primary-default p-1.5 lg:hidden">{items}</nav>
      <ErrorDetail />
      <Toaster position="bottom-left" limit={1} />
    </div>
  );
}
