/** Trying a module on one input. Nothing here changes a post. */
import { useEffect, useRef, useState } from "react";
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
import { Head, Panel, Seg, Shell } from "./ui";

type Run = { version: string; label: string; list: Candidate[]; answer: string; detail: Detail };
const COLOURS = ["#2b7fff", "#f97316"];
const versions = () => MODULES.find((m) => m.id === "locator")!.versions;
const key = (r: Run, i: number) => `${r.version}-${i}`;

function CandidateMap({ runs, picked, onPick, onLost }: { runs: Run[]; picked: string; onPick: (k: string) => void; onLost: (d: Detail) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), pins = useRef<L.LayerGroup>(null);
  useEffect(() => {
    const m = (map.current = streetMap(box.current!, undefined, undefined, onLost));
    pins.current = L.layerGroup().addTo(m);
    const size = new ResizeObserver(() => m.invalidateSize()); size.observe(box.current!);
    return () => { size.disconnect(); m.remove(); };
  }, []);
  useEffect(() => {
    pins.current!.clearLayers();
    runs.forEach((r, n) => r.list.forEach((c, i) => {
      const on = key(r, i) === picked, size = on ? 30 : 20;
      L.marker([c.lat, c.lon], { zIndexOffset: on ? 1000 : c.taken ? 500 : 0, icon: L.divIcon({ className: "", iconSize: [size, size], html: `<span style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:50%;background:${COLOURS[n]};color:#fff;border:2px solid #fff;font:600 11px system-ui;opacity:${on || c.taken ? 1 : 0.65}">${i + 1}</span>` }) })
        .on("click", () => onPick(key(r, i))).addTo(pins.current!);
    }));
  }, [runs, picked]);
  useEffect(() => {
    const all = runs.flatMap((r) => r.list.filter((c) => c.taken).map((c) => [c.lat, c.lon] as [number, number]));
    if (all.length) map.current!.fitBounds(L.latLngBounds(all).pad(0.4), { maxZoom: 16 });
  }, [runs]);
  useEffect(() => {
    const [version, i] = [picked.slice(0, picked.lastIndexOf("-")), +picked.slice(picked.lastIndexOf("-") + 1)], c = runs.find((r) => r.version === version)?.list[i];
    if (c) map.current!.setView([c.lat, c.lon], Math.max(map.current!.getZoom(), 15));
  }, [picked]);
  return <div ref={box} className="size-full" aria-label="Map of the candidates" />;
}

function AddressTest() {
  const [address, setAddress] = useState(""), [district, setDistrict] = useState(""), [runs, setRuns] = useState<Run[]>([]), [picked, setPicked] = useState(""), [busy, setBusy] = useState(false), [lost, setLost] = useState<Detail | null>(null);
  const known = [...new Set(db.posts.flatMap((p) => p.listings.map((l) => l.f.address?.v as string)).filter(Boolean))];
  const run = async () => {
    setBusy(true); setPicked("");
    const ready = versions().filter((v) => v.ready).sort((a) => (a.id === chosen("locator") ? -1 : 1));
    setRuns(await Promise.all(ready.map(async (v): Promise<Run> => {
      const r = await findSpot(address.trim() || null, district || null, v.id, true);
      return { version: v.id, label: v.label, list: r.spot?.candidates ?? [], answer: r.spot ? (r.spot.match === "none" ? "Not detected" : r.spot.match) : "It could not run", detail: r.detail };
    })));
    setBusy(false);
  };
  if (!db.real) return <Shell><p className="p-6 text-body-regular text-text-secondary">Needs the collected posts and the local server.</p></Shell>;
  return (
    <>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <input list="known-addresses" aria-label="Address" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-10 min-w-0 flex-1 basis-72 rounded-2lg border border-border-button-default bg-background-primary-default px-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" />
        <datalist id="known-addresses">{known.map((a) => <option key={a} value={a} />)}</datalist>
        <Select aria-label="District" className="w-44" selectedKey={district} onSelectionChange={(k) => setDistrict(String(k))}>
          {[<SelectItem key="" id="">No district</SelectItem>, ...DISTRICTS.map((d) => <SelectItem key={d} id={d}>{d}</SelectItem>)]}
        </Select>
        <Button type="submit" disabled={busy || (!address.trim() && !district)}>Find</Button>
      </form>
      {lost && <div className="flex items-center gap-1"><p role="alert" className="text-body-2-regular text-text-error-primary">The map pictures did not load</p><DetailsButton onPress={() => showDetail(lost)} /></div>}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className={cx("grid content-start gap-3", runs.length > 1 && "sm:grid-cols-2")}>
          {runs.map((r, n) => (
            <Shell key={r.version} title={r.label} side={<span className="flex items-center gap-1"><span className="size-3 rounded-full" style={{ background: COLOURS[n] }} aria-hidden /><DetailsButton onPress={() => showDetail(r.detail)} /></span>}>
              <Panel className="max-h-[32rem] divide-y divide-border-button-default overflow-y-auto">
                {r.list.map((c, i) => (
                  <button key={i} type="button" aria-pressed={picked === key(r, i)} onClick={() => setPicked(key(r, i))} className={cx("flex w-full cursor-pointer gap-3 px-3 py-2 text-start outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring", picked === key(r, i) && "bg-accent-500/10")}>
                    <span className="text-body-medium text-text-secondary tabular-nums">{i + 1}</span>
                    <span className="min-w-0"><span className={cx("block text-body-medium text-text-primary", c.taken && "font-semibold")} lang="vi">{c.taken && "✓ "}{c.name}{c.match !== "none" && <span className="ms-2 text-body-2-regular text-text-secondary">{c.match}</span>}</span><span className="block text-body-2-regular text-text-secondary">{c.why}</span></span>
                  </button>
                ))}
                {!r.list.length && <p className="p-3 text-body-regular text-text-secondary">{r.answer === "It could not run" ? r.answer : `No candidates. Answer: ${r.answer}`}</p>}
              </Panel>
            </Shell>
          ))}
        </div>
        <Panel className="h-[55dvh] min-h-72 flex-none max-xl:order-first xl:h-[32rem]"><CandidateMap runs={runs} picked={picked} onPick={setPicked} onLost={setLost} /></Panel>
      </div>
    </>
  );
}

const words = (t: string) => plain(t).replace(/\s+/g, " ").trim();
type Result = { post: Post } | { none: Detail };

function ExtractorTest() {
  const [text, setText] = useState(""), [q, setQ] = useState(""), [result, setResult] = useState<Result | null>(null);
  const found = q.trim() ? db.posts.filter((p) => plain(p.text).includes(plain(q))).slice(0, 6) : [];
  const label = MODULES.find((m) => m.id === "extraction")!.versions.find((v) => v.id === chosen("extraction"))!.label;
  const run = (t = text) => {
    const post = db.posts.find((p) => words(p.text) === words(t));
    setResult(post ? { post } : { none: detail("Extraction", label, "Reading the post", "There is no saved label for this text, and no model is connected to read it", { input: { text: t }, tried: [{ what: `Saved labels of ${db.posts.length} posts`, result: "no post with these words" }] }) });
  };
  const read = result && "post" in result ? firstOf(result.post) : null;
  const rows = result && "post" in result && read ? (isListing(read.kind)
    ? read.listings.map((l) => FIELDS[read.kind].map((d) => [d.label, l.f[d.key]?.v ?? l.f[d.key]?.raw ?? null] as const))
    : (result.post.read ?? []).map((u) => Object.entries(u).map(([k, v]) => [k, v && typeof v === "object" ? JSON.stringify(v) : v] as const))) : [];
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Shell title="Post"><div className="flex flex-col gap-2 p-1.5">
        <TextField aria-label="Find a post" size="small" fieldClassName={fieldClass} value={q} onChange={setQ}><InputBase placeholder="Find a post by its words" /></TextField>
        {found.length > 0 && <Panel className="divide-y divide-border-button-default">{found.map((p) => <button key={p.id} type="button" onClick={() => { setText(p.text); setQ(""); run(p.text); }} className="block w-full cursor-pointer truncate px-3 py-2 text-start text-body-regular text-text-primary outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">{p.text}</button>)}</Panel>}
        <textarea aria-label="Post text" placeholder="Or paste a post" lang="vi" value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} className="min-h-72 w-full resize-y rounded-2xl border border-border-button-default bg-background-primary-default p-3 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" />
        <Button size="small" className="self-end" disabled={!text.trim()} onClick={() => run()}>Read</Button>
      </div></Shell>
      <Shell title={label}>
        <Panel>
          {result && "none" in result && <div className="flex items-center justify-between gap-2 p-4"><p role="alert" className="text-body-regular text-text-error-primary">No saved label for this text</p><DetailsButton onPress={() => showDetail(result.none)} /></div>}
          {read && <div className="flex flex-col gap-4 p-4">
            <p className="text-body-2-regular text-text-secondary">A saved label, not read by a model now.</p>
            <p className="text-body-semibold text-text-primary">{KINDS[read.kind]}</p>
            {rows.map((fields, i) => <dl key={i} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-separator-border pt-3">
              {fields.map(([k, v]) => [<dt key={`k${k}`} className="text-body-regular text-text-secondary">{k}</dt>, <dd key={`v${k}`} className={cx("text-body-regular break-words", v === null || v === undefined ? "text-text-tertiary" : "text-text-primary")}>{v === null || v === undefined ? "–" : v === true ? "Yes" : v === false ? "No" : String(v)}</dd>])}
            </dl>)}
          </div>}
        </Panel>
      </Shell>
    </div>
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
