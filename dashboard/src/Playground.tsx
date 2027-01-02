/** Trying a module on one input. Nothing here changes a post. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { RiArrowDownSLine, RiArrowUpSLine } from "@remixicon/react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { InputBase, TextField } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import type { Candidate } from "../../backend/src/modules/locator/map-names/locate.ts";
import { findSpot } from "./collected";
import { db, DISTRICTS, FIELDS, firstOf, isListing, KINDS, type Post, plain } from "./data";
import { fieldClass } from "./Detail";
import { DetailsButton } from "./ErrorDetail";
import { type Detail, detail, showDetail } from "./errors";
import { streetMap } from "./MapPicker";
import { chosen, MODULES } from "./modules";
import { Program, useProgramStates } from "./Programs";
import { Precision } from "./Precision";
import { Head, Seg, Shell } from "./ui";

type Run = { version: string; list: (Candidate & { hit?: string[] })[]; answer: string; detail: Detail };
/** The words of a suggestion that were searched for stand out. */
const marked = (text: string, hit?: string[]) => (hit?.length ? text.split(/([^\p{L}\p{M}\p{N}]+)/u).map((w, i) => (hit.includes(w) ? <mark key={i} className="rounded-sm bg-accent-500/20 text-inherit">{w}</mark> : w)) : text);
/** A module can have any number of versions: each gets a tab and a colour, in the order of the module list. */
const COLOURS = ["#2b7fff", "#f97316", "#8b5cf6", "#10b981", "#ec4899", "#14b8a6"];
const versionsOf = (module: string) => MODULES.find((m) => m.id === module)!.versions;
const colour = (version: string) => COLOURS[versionsOf("locator").findIndex((v) => v.id === version) % COLOURS.length];

/** The main area and the results beside it. On a phone the results are a sheet under it that can be put down. */
function Split({ main, children }: { main: ReactNode; children: ReactNode }) {
  const [down, setDown] = useState(false);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
      <div className="min-h-40 min-w-0 flex-1 overflow-hidden rounded-[18px] border border-border-button-default bg-background-primary-default">{main}</div>
      <aside className={cx("flex min-h-0 flex-col overflow-hidden rounded-[18px] border border-border-button-default bg-background-primary-default lg:h-auto lg:w-96 lg:shrink-0", down ? "h-11" : "h-[55%]")}>
        <button type="button" aria-label={down ? "Show results" : "Hide results"} aria-expanded={!down} onClick={() => setDown(!down)} className="grid h-11 shrink-0 cursor-pointer place-items-center text-foreground-icon-tertiary outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring lg:hidden">{down ? <RiArrowUpSLine className="size-5" /> : <RiArrowDownSLine className="size-5" />}</button>
        <div className={cx("flex min-h-0 flex-1 flex-col", down && "max-lg:hidden")}>{children}</div>
      </aside>
    </div>
  );
}

function Versions({ module, open, onOpen, panel }: { module: string; open: string; onOpen: (v: string) => void; panel: (id: string) => ReactNode }) {
  return (
    <Tabs selectedKey={open} onSelectionChange={(k) => onOpen(String(k))} className="flex min-h-0 flex-1 flex-col">
      <TabList aria-label="Versions" className="flex shrink-0 flex-wrap gap-x-1 border-b border-separator-border px-2">
        {versionsOf(module).map((v) => (
          <Tab key={v.id} id={v.id} className={({ isSelected, isFocusVisible }) => cx("flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-2 py-2 text-body-medium whitespace-nowrap outline-none", isSelected ? "border-accent-500 text-text-primary" : "border-transparent text-text-secondary", isFocusVisible && "ring-2 ring-inset ring-border-focus-ring")}>
            {module === "locator" && <span className="size-2.5 rounded-full" style={{ background: colour(v.id) }} aria-hidden />}{v.label}
          </Tab>
        ))}
      </TabList>
      {versionsOf(module).map((v) => <TabPanel key={v.id} id={v.id} className="min-h-0 flex-1 overflow-y-auto outline-none">{panel(v.id)}</TabPanel>)}
    </Tabs>
  );
}

/** The open version's candidates, and faintly the point each other version chose. */
function CandidateMap({ runs, open, picked, onPick, onOpen, onLost }: { runs: Run[]; open: string; picked: number | null; onPick: (i: number) => void; onOpen: (v: string) => void; onLost: (d: Detail) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), pins = useRef<L.LayerGroup>(null);
  useEffect(() => {
    const m = (map.current = streetMap(box.current!, undefined, undefined, onLost));
    pins.current = L.layerGroup().addTo(m);
    const size = new ResizeObserver(() => m.invalidateSize()); size.observe(box.current!);
    return () => { size.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    pins.current!.clearLayers();
    const pin = (c: Candidate, label: string, fill: string, size: number, opacity: number, z: number, press: () => void) =>
      L.marker([c.lat, c.lon], { zIndexOffset: z, icon: L.divIcon({ className: "", iconSize: [size, size], html: `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;background:${fill};color:#fff;border:2px solid #fff;font:600 11px system-ui;opacity:${opacity}">${label}</span>` }) }).on("click", press).addTo(pins.current!);
    for (const r of runs) {
      if (r.version === open) r.list.forEach((c, i) => pin(c, String(i + 1), colour(r.version), i === picked ? 30 : 20, i === picked || c.taken ? 1 : 0.65, i === picked ? 1000 : c.taken ? 500 : 0, () => onPick(i)));
      else r.list.filter((c) => c.taken).forEach((c) => pin(c, "", colour(r.version), 16, 0.45, -500, () => onOpen(r.version)));
    }
  }, [runs, open, picked]);
  // only a new search moves the map by itself, so changing tabs keeps the place being looked at
  useEffect(() => {
    const all = runs.flatMap((r) => r.list.filter((c) => c.taken).map((c) => [c.lat, c.lon] as [number, number]));
    if (all.length) map.current!.fitBounds(L.latLngBounds(all).pad(0.4), { maxZoom: 16 });
  }, [runs]);
  useEffect(() => {
    const c = picked === null ? null : runs.find((r) => r.version === open)?.list[picked];
    if (c) map.current!.setView([c.lat, c.lon], Math.max(map.current!.getZoom(), 15));
  }, [picked]);
  return <div ref={box} className="size-full" aria-label="Map of the candidates" />;
}

function AddressTest() {
  const [address, setAddress] = useState(""), [district, setDistrict] = useState(""), [asked, setAsked] = useState<{ address: string | null; district: string | null } | null>(null);
  const [runs, setRuns] = useState<Run[]>([]), [open, setOpen] = useState(() => chosen("locator")), [picked, setPicked] = useState<number | null>(null), [busy, setBusy] = useState(false), [lost, setLost] = useState<Detail | null>(null);
  useProgramStates();
  const known = [...new Set(db.posts.flatMap((p) => p.listings.map((l) => l.f.address?.v as string)).filter(Boolean))];
  const ready = versionsOf("locator").filter((v) => v.ready).map((v) => v.id).join();
  // also runs again when a version is started, so its tab fills without another press
  useEffect(() => {
    if (!asked) return;
    let old = false;
    setBusy(true); setPicked(null);
    void Promise.all(ready.split(",").map(async (version): Promise<Run> => {
      const r = await findSpot(asked.address, asked.district, version, true);
      return { version, list: r.spot?.candidates ?? [], answer: r.spot ? (r.spot.match === "none" ? "Not detected" : r.spot.match) : "It could not run", detail: r.detail };
    })).then((all) => { if (!old) { setRuns(all); setBusy(false); } });
    return () => { old = true; };
  }, [asked, ready]);
  const show = (v: string) => { setOpen(v); setPicked(null); };
  if (!db.real) return <Shell><p className="p-6 text-body-regular text-text-secondary">Needs the collected posts and the local server.</p></Shell>;
  const panel = (id: string) => {
    const v = versionsOf("locator").find((x) => x.id === id)!, r = runs.find((x) => x.version === id);
    return (
      <>
        <div className="flex items-center justify-end gap-2 px-3 py-1 empty:hidden">
          {v.program && <Program version={v} />}
          {r && <DetailsButton onPress={() => showDetail(r.detail)} />}
        </div>
        {!v.ready && <p className="px-3 py-2 text-body-regular text-text-secondary">{v.why}</p>}
        <div className="divide-y divide-border-button-default">
          {r?.list.map((c, i) => (
            <button key={i} type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className={cx("flex w-full cursor-pointer gap-3 px-3 py-2 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring", picked === i && "bg-accent-500/10")}>
              <span className="text-body-medium text-text-secondary tabular-nums">{i + 1}</span>
              <span className="min-w-0"><span className={cx("block text-body-medium text-text-primary", c.taken && "font-semibold")} lang="vi">{c.taken && "✓ "}{marked(c.name, c.hit)}{c.match !== "none" && <span className="ms-2 inline-block align-text-bottom"><Precision match={c.match} /></span>}</span><span className="block text-body-2-regular text-text-secondary">{marked(c.why, c.hit)}</span></span>
            </button>
          ))}
        </div>
        {r && !r.list.length && <p className="px-3 py-2 text-body-regular text-text-secondary">{r.answer === "It could not run" ? r.answer : `No candidates. Answer: ${r.answer}`}</p>}
      </>
    );
  };
  return (
    <Split main={<CandidateMap runs={runs} open={open} picked={picked} onPick={setPicked} onOpen={show} onLost={setLost} />}>
      <form className="flex shrink-0 flex-col gap-2 p-2" onSubmit={(e) => { e.preventDefault(); setAsked({ address: address.trim() || null, district: district || null }); }}>
        <input list="known-addresses" aria-label="Address" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-10 min-w-0 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" />
        <datalist id="known-addresses">{known.map((a) => <option key={a} value={a} />)}</datalist>
        <div className="flex gap-2">
          <Select aria-label="District" className="min-w-0 flex-1" selectedKey={district} onSelectionChange={(k) => setDistrict(String(k))}>
            {[<SelectItem key="" id="">No district</SelectItem>, ...DISTRICTS.map((d) => <SelectItem key={d} id={d}>{d}</SelectItem>)]}
          </Select>
          <Button type="submit" disabled={busy || (!address.trim() && !district)}>Find</Button>
        </div>
        {lost && <div className="flex items-center gap-1"><p role="alert" className="text-body-2-regular text-text-error-primary">The map pictures did not load</p><DetailsButton onPress={() => showDetail(lost)} /></div>}
      </form>
      <Versions module="locator" open={open} onOpen={show} panel={panel} />
    </Split>
  );
}

const words = (t: string) => plain(t).replace(/\s+/g, " ").trim();
function ExtractorTest() {
  const [text, setText] = useState(""), [q, setQ] = useState(""), [sent, setSent] = useState<string | null>(null), [open, setOpen] = useState(() => chosen("extraction"));
  const found = q.trim() ? db.posts.filter((p) => plain(p.text).includes(plain(q))).slice(0, 6) : [];
  const saved = sent === null ? undefined : db.posts.find((p) => words(p.text) === words(sent));
  const read = saved ? firstOf(saved) : null;
  const rows = saved && read ? (isListing(read.kind)
    ? read.listings.map((l) => FIELDS[read.kind].map((d) => [d.label, l.f[d.key]?.v ?? l.f[d.key]?.raw ?? null] as const))
    : (saved.read ?? []).map((u) => Object.entries(u).map(([k, v]) => [k, v && typeof v === "object" ? JSON.stringify(v) : v] as const))) : [];
  const missing = () => detail("Extraction", "Saved labels", "Reading the post", "There is no saved label for this text, and no model is connected to read it", { input: { text: sent }, tried: [{ what: `Saved labels of ${db.posts.length} posts`, result: "no post with these words" }] });
  const panel = (id: string) => {
    const v = versionsOf("extraction").find((x) => x.id === id)!;
    // a version that can read gets its own result here; only the saved labels can so far
    if (id !== "labels") return <div className="flex items-center justify-between gap-2 px-3 py-2"><p className="text-body-regular text-text-secondary">{v.why ?? "Not connected"}</p>{v.program && <Program version={v} />}</div>;
    return (
      <>
        {sent !== null && !saved && <div className="flex items-center justify-between gap-2 px-3 py-2"><p role="alert" className="text-body-regular text-text-error-primary">No saved label for this text</p><DetailsButton onPress={() => showDetail(missing())} /></div>}
        {read && <div className="flex flex-col gap-3 p-3">
          <p className="text-body-2-regular text-text-secondary">A saved label, not read by a model now.</p>
          <p className="text-body-semibold text-text-primary">{KINDS[read.kind]}</p>
          {rows.map((fields, i) => <dl key={i} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-separator-border pt-3">
            {fields.map(([k, val]) => [<dt key={`k${k}`} className="text-body-regular text-text-secondary">{k}</dt>, <dd key={`v${k}`} className={cx("text-body-regular break-words", val === null || val === undefined ? "text-text-tertiary" : "text-text-primary")}>{val === null || val === undefined ? "–" : val === true ? "Yes" : val === false ? "No" : String(val)}</dd>])}
          </dl>)}
        </div>}
      </>
    );
  };
  return (
    <Split main={<div className="flex size-full flex-col gap-2 p-2">
      <TextField aria-label="Find a post" size="small" fieldClassName={fieldClass} value={q} onChange={setQ}><InputBase placeholder="Find a post by its words" /></TextField>
      {found.length > 0 && <div className="shrink-0 divide-y divide-border-button-default overflow-hidden rounded-2xl border border-border-button-default">{found.map((p) => <button key={p.id} type="button" onClick={() => { setText(p.text); setQ(""); setSent(p.text); }} className="block w-full cursor-pointer truncate px-3 py-2 text-start text-body-regular text-text-primary outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">{p.text}</button>)}</div>}
      <textarea aria-label="Post text" placeholder="Or paste a post" lang="vi" value={text} onChange={(e) => { setText(e.target.value); setSent(null); }} className="min-h-0 w-full flex-1 resize-none rounded-2xl border border-border-button-default bg-background-primary-default p-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" />
      <Button size="small" className="self-end" disabled={!text.trim()} onClick={() => setSent(text)}>Read</Button>
    </div>}>
      <Versions module="extraction" open={open} onOpen={setOpen} panel={panel} />
    </Split>
  );
}

export function Playground({ sub, go }: { sub: string; go: (to: string) => void }) {
  const tab = sub === "Extractor" ? "Extractor" : "Address";
  return (
    <>
      <Head title="Playground"><Seg label="Module" value={tab} options={["Address", "Extractor"] as const} onChange={go} /></Head>
      {tab === "Address" ? <AddressTest /> : <ExtractorTest />}
    </>
  );
}
