import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { RiAddLine, RiBusLine, RiCapsuleLine, RiRefreshLine, RiCloseLine, RiCupLine, RiDownloadCloud2Line, RiEyeLine, RiEyeOffLine, RiGitMergeLine, RiRunLine, RiSchoolLine, RiStore2Line } from "@remixicon/react";
import { ToggleButton, ToggleButtonGroup, type Key } from "react-aria-components";
import { Button } from "@/components/base/buttons/button";
import { Select, SelectItem } from "@/components/base/select/select";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";
import { PLACE_FACTS, PLACE_KINDS, type PlaceKind } from "../../backend/src/shared/feed.ts";
import { DISTRICTS, plain } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { ask, type Detail, detail, rawError, showDetail } from "./errors";
import { streetMap } from "./MapPicker";
import { keyOf, type Row } from "./places";
import { Hint } from "./marks";
import { problem } from "./problem";
import { Head, Panel, Shell } from "./ui";
import { ago } from "./when";

type From = "osm" | "overture" | "crawl";
type Sources = Record<From, { at: number | null; busy: boolean; failed?: Detail }>;
const KIND: Record<PlaceKind, { label: string; icon: typeof RiBusLine; colour: string }> = {
  gym: { label: "Gym", icon: RiRunLine, colour: "#e5484d" },
  school: { label: "School", icon: RiSchoolLine, colour: "#3b63fb" },
  market: { label: "Market", icon: RiStore2Line, colour: "#e08a00" },
  coffee: { label: "Coffee", icon: RiCupLine, colour: "#8b5a2b" },
  bus: { label: "Bus", icon: RiBusLine, colour: "#12a150" },
  pharmacy: { label: "Pharmacy", icon: RiCapsuleLine, colour: "#0e9aa7" },
};
const FACT: Record<string, string> = { hours: "Hours", monthly_fee: "Monthly fee", area: "Area", level: "Level", students: "Students", parking: "Parking", delivery: "Delivery", price: "Price", rating: "Rating", routes: "Routes", every: "Every" };
const SOURCE: Record<From, string> = { osm: "OpenStreetMap", overture: "Overture", crawl: "Your list" };
/** How a dot looks at a zoom: thousands are in sight from far away. */
const size = (zoom: number) => ({ radius: zoom >= 17 ? 7 : Math.max(1.5, zoom - 10.5), stroke: zoom >= 15 });
const what = (step: string) => detail("Map data", "Places", step, "");
const box = "h-9 w-full min-w-0 rounded-2lg border border-border-button-default bg-background-secondary-default px-2.5 text-body-regular text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring";

async function send<T>(url: string, step: string, body?: unknown): Promise<T | null> {
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "x-gada": "1" }, body: JSON.stringify(body ?? {}) });
    const got = await r.json() as T & { detail?: Detail };
    if (r.ok) return got;
    problem("It was not saved", got.detail ?? { ...what(step), why: `The dashboard's server answered ${r.status}` });
  } catch (e) { problem("It was not saved", { ...what(step), why: "The dashboard's server did not answer", raw: rawError(e) }); }
  return null;
}

/** One value of a place, saved on leaving it. */
function Field({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label className="flex items-center gap-2">
      <span className="w-24 shrink-0 text-body-2-regular text-text-secondary">{label}</span>
      <input aria-label={label} className={box} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { if (text !== value) onSave(text.trim()); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
    </label>
  );
}

/** The places a home is near: what the map files say, and what the owner changed. */
export function MapTab() {
  const [list, setList] = useState<Row[]>([]), [sources, setSources] = useState<Sources | null>(null);
  const [kinds, setKinds] = useState<string[]>([...PLACE_KINDS]), [hidden, setHidden] = useState(false), [q, setQ] = useState("");
  const drawn = useRef(new Map<Row, L.CircleMarker>()), placeOf = useRef(new WeakMap<L.Layer, Row>()), canvas = useRef<L.Canvas>(null);
  const [on, setOn] = useState<string | null>(null), [mode, setMode] = useState<"add" | "merge" | null>(null), [draft, setDraft] = useState<[number, number] | null>(null);
  const [name, setName] = useState(""), [kind, setKind] = useState<PlaceKind>("coffee"), [moved, setMoved] = useState(0);
  const at = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), dots = useRef<L.FeatureGroup>(null), pin = useRef<L.LayerGroup>(null);

  const read = async () => {
    const r = await ask<{ places: Row[]; sources: Sources }>("/collected/places", what("Reading the places"));
    if (r.ok) { setList(r.ok.places); setSources(r.ok.sources); } else problem("The places could not be read", r.detail);
  };
  useEffect(() => { void read(); }, []);
  const busy = !!sources && Object.values(sources).some((s) => s.busy);
  // a map takes minutes to read: asked after until it is done
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(async () => {
      const r = await ask<{ sources: Sources }>("/collected/places/sources", what("Reading a map"));
      if (!r.ok) return;
      if (Object.values(r.ok.sources).some((s) => s.busy)) setSources(r.ok.sources); else void read();
    }, 3000);
    return () => clearInterval(t);
  }, [busy]);

  const shown = useMemo(() => list.filter((p) => kinds.includes(p.kind) && (hidden ? !p.shown || !!p.into : p.shown && !p.into)), [list, kinds, hidden]);
  const found = useMemo(() => (q.trim() ? shown.filter((p) => plain(p.name).includes(plain(q.trim()))).slice(0, 20) : []), [shown, q]);
  const chosen = list.find((p) => keyOf(p) === on) ?? null;

  const put = (p: Row) => setList((all) => (all.some((x) => keyOf(x) === keyOf(p)) ? all.map((x) => (keyOf(x) === keyOf(p) ? p : x)) : [...all, p]));
  const change = async (p: Row, more: Record<string, unknown>) => {
    const r = await send<{ place: Row }>("/collected/places/edit", "Saving a change", { key: keyOf(p), change: more });
    if (r) put(r.place);
    return !!r;
  };
  const add = async () => {
    if (!draft || !name.trim()) return;
    const r = await send<{ place: Row }>("/collected/places/edit", "Adding a place", { add: { kind, name: name.trim(), lat: draft[0], lon: draft[1] } });
    if (r) { put(r.place); setOn(keyOf(r.place)); setDraft(null); setMode(null); setName(""); }
  };
  const merge = async (from: Row, into: Row) => {
    if (await change(from, { into: keyOf(into) })) toast("Merged", { status: "success", actions: [{ label: "Undo", onClick: () => { void change(from, { into: null }); } }] });
    setMode(null); setOn(keyOf(into));
  };
  const pick = useRef<(p: Row, at?: [number, number]) => void>(() => {}), tap = useRef<(at: [number, number]) => void>(() => {});
  pick.current = (p, point) => {
    if (mode === "add" && point) return setDraft(point);
    if (mode === "merge" && chosen && keyOf(p) !== keyOf(chosen)) return void merge(chosen, p);
    setDraft(null); setMode(null); setOn(keyOf(p));
  };
  tap.current = (point) => { if (mode === "add") setDraft(point); };

  useEffect(() => {
    const m = (map.current = streetMap(at.current!, [21.0285, 105.835], 13));
    canvas.current = L.canvas({ padding: 0.2, tolerance: 3 });
    const layer = (dots.current = L.featureGroup().addTo(m));
    pin.current = L.layerGroup().addTo(m);
    // one tooltip and one click for all the dots; a dot under the pointer does not stop a place being added there
    layer.bindTooltip((d) => document.createTextNode(placeOf.current.get(d)?.name ?? "") as unknown as HTMLElement);
    layer.on("click", (e) => { const { propagatedFrom: d, latlng } = e as L.LeafletMouseEvent & { propagatedFrom: L.Layer }; pick.current(placeOf.current.get(d)!, [latlng.lat, latlng.lng]); });
    m.on("zoomend", () => { const look = size(m.getZoom()); for (const d of drawn.current.values()) d.setStyle(look).setRadius(look.radius); });
    m.on("click", (e) => tap.current([e.latlng.lat, e.latlng.lng]));
    const watch = new ResizeObserver(() => m.invalidateSize()); watch.observe(at.current!);
    const marks = drawn.current;
    return () => { watch.disconnect(); m.remove(); marks.clear(); };
  }, []);

  // every place is its own dot, smaller from farther away; drawn on one canvas, and only what changed is redrawn
  useEffect(() => {
    const m = map.current!, layer = dots.current!, now = new Set(shown), look = size(m.getZoom());
    for (const [p, d] of drawn.current) if (!now.has(p)) { layer.removeLayer(d); drawn.current.delete(p); }
    for (const p of shown) {
      if (drawn.current.has(p)) continue;
      const d = L.circleMarker([p.lat, p.lon], { renderer: canvas.current!, ...look, weight: 1.5, color: "#fff", fillColor: KIND[p.kind].colour, fillOpacity: hidden ? 0.45 : 1, bubblingMouseEvents: false });
      drawn.current.set(p, d); placeOf.current.set(d, p); layer.addLayer(d);
    }
    // the few gyms and markets stay on top of the thousands of others
    for (const [p, d] of drawn.current) if (p.kind === "gym" || p.kind === "market") d.bringToFront();
  }, [shown, hidden]);

  // the chosen place, or the one being added, as a pin that can be dragged
  useEffect(() => {
    const layer = pin.current!;
    layer.clearLayers();
    const point = draft ?? (chosen ? ([chosen.lat, chosen.lon] as [number, number]) : null);
    if (!point) return;
    const colour = KIND[draft ? kind : chosen!.kind].colour;
    L.marker(point, { draggable: true, keyboard: false, zIndexOffset: 1000, icon: L.divIcon({ className: "", iconSize: [32, 32], iconAnchor: [16, 31], html: `<svg viewBox="0 0 24 24" width="32" height="32"><path d="M12 23.7l-6.4-6.3a9 9 0 1 1 12.8 0z" fill="${colour}" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="11" r="3" fill="#fff"/></svg>` }) })
      .on("dragend", (e) => { const to = (e.target as L.Marker).getLatLng(); if (draft) setDraft([to.lat, to.lng]); else void change(chosen!, { lat: to.lat, lon: to.lng }).then((ok) => { if (!ok) setMoved((n) => n + 1); }); }).addTo(layer);
  }, [chosen, draft, kind, moved]);
  useEffect(() => { map.current!.getContainer().style.cursor = mode ? "crosshair" : ""; }, [mode]);

  const fly = (p: Row) => { map.current!.setView([p.lat, p.lon], 17); pick.current(p); setQ(""); };
  const load = async (from: From) => {
    const r = await send<{ sources: Sources }>(`/collected/places/load?source=${from}${sources?.[from].at ? "&fresh=1" : ""}`, "Reading a map");
    if (r) setSources(r.sources);
  };

  return (
    <>
      <Head title="Map">
        <Hint label={hidden ? "Showing hidden places" : "Show hidden places"}><Button size="small" variant="secondary" iconOnly aria-label="Show hidden places" aria-pressed={hidden} leadingIcon={hidden ? RiEyeOffLine : RiEyeLine} onClick={() => { setHidden(!hidden); setOn(null); }} /></Hint>
        <Button size="small" leadingIcon={mode === "add" ? RiCloseLine : RiAddLine} variant={mode === "add" ? "secondary" : "primary"} onClick={() => { setMode(mode === "add" ? null : "add"); setDraft(null); setOn(null); }}>{mode === "add" ? "Cancel" : "Place"}</Button>
      </Head>
      <ToggleButtonGroup aria-label="Kinds of place" selectionMode="multiple" selectedKeys={kinds} onSelectionChange={(k: Set<Key>) => setKinds([...k].map(String))} className="flex flex-wrap gap-1.5">
        {PLACE_KINDS.map((k) => {
          const { icon: Icon, label, colour } = KIND[k], n = list.filter((p) => p.kind === k && p.shown && !p.into).length;
          return (
            <ToggleButton key={k} id={k} aria-label={`${label}, ${n}`} className={({ isSelected, isFocusVisible }) => cx("flex h-9 cursor-pointer items-center gap-1.5 rounded-2lg border px-3 text-body-medium tabular-nums outline-none", isSelected ? "border-border-button-default bg-background-primary-default text-text-primary shadow-card" : "border-transparent text-text-tertiary", isFocusVisible && "ring-2 ring-border-focus-ring")}>
              {({ isSelected }) => <Hint label={label}><span className="flex items-center gap-1.5"><Icon className="size-4.5" style={{ color: isSelected ? colour : undefined }} aria-hidden />{n.toLocaleString("en")}</span></Hint>}
            </ToggleButton>
          );
        })}
      </ToggleButtonGroup>
      <div className="grid gap-3 lg:h-[calc(100dvh-10rem)] lg:min-h-[32rem] lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="relative z-0 h-[60dvh] min-h-80 overflow-hidden rounded-3xl border border-border-button-default lg:h-auto">
          <div ref={at} className="absolute inset-0" aria-label="Map of places" />
        </div>
        <div className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto">
          <input aria-label="Search places" placeholder="Search" className={cx(box, "h-9 shrink-0")} value={q} onChange={(e) => setQ(e.target.value)} />
          {found.length > 0 && (
            <Shell><Panel className="max-h-64 divide-y divide-border-button-default overflow-y-auto">
              {found.map((p) => { const Icon = KIND[p.kind].icon; return <button key={keyOf(p)} type="button" onClick={() => fly(p)} className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-start text-body-regular text-text-primary outline-none hover:bg-background-primary-hover focus-visible:bg-background-primary-hover"><Icon className="size-4.5 shrink-0" style={{ color: KIND[p.kind].colour }} aria-hidden /><span className="truncate" lang="vi">{p.name}</span></button>; })}
            </Panel></Shell>
          )}
          {mode === "add" && (
            <Shell><Panel className="flex flex-col gap-2 p-3">
              {!draft ? <p className="text-body-regular text-text-secondary">Click the map</p> : <>
                <input autoFocus aria-label="Name" placeholder="Name" className={box} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void add(); }} />
                <Select aria-label="Kind" size="sm" selectedKey={kind} onSelectionChange={(k) => setKind(k as PlaceKind)}>{PLACE_KINDS.map((k) => <SelectItem key={k} id={k}>{KIND[k].label}</SelectItem>)}</Select>
                <Button size="small" onClick={add} disabled={!name.trim()}>Add</Button>
              </>}
            </Panel></Shell>
          )}
          {chosen && (
            <Shell><Panel className="flex flex-col gap-2 p-3">
              <div className="flex items-center gap-2">
                <span className="me-auto truncate text-body-2-regular text-text-secondary">{chosen.source === "owner" ? "Added by you" : SOURCE[chosen.source as From]}{chosen.edited && chosen.source !== "owner" ? ", changed" : ""}</span>
                <Hint label={chosen.into ? "Take it back out" : mode === "merge" ? "Click the place to merge into" : "Merge into another place"}><Button size="small" variant="secondary" iconOnly aria-label={chosen.into ? "Unmerge" : "Merge"} aria-pressed={mode === "merge"} leadingIcon={RiGitMergeLine} onClick={() => { if (chosen.into) void change(chosen, { into: null }); else setMode(mode === "merge" ? null : "merge"); }} /></Hint>
                <Hint label={chosen.shown ? "Hide" : "Show"}><Button size="small" variant="secondary" iconOnly aria-label={chosen.shown ? "Hide" : "Show"} leadingIcon={chosen.shown ? RiEyeOffLine : RiEyeLine} onClick={() => { void change(chosen, { shown: !chosen.shown }); }} /></Hint>
                <Hint label="Close"><Button size="small" variant="secondary" iconOnly aria-label="Close" leadingIcon={RiCloseLine} onClick={() => { setOn(null); setMode(null); }} /></Hint>
              </div>
              {mode === "merge" && <p className="text-body-2-regular text-text-secondary">Click the place to keep</p>}
              <Field key={`n${on}`} label="Name" value={chosen.name} onSave={(v) => { void change(chosen, { name: v }); }} />
              <div className="flex items-center gap-2"><span className="w-24 shrink-0 text-body-2-regular text-text-secondary">Kind</span>
                <Select aria-label="Kind" size="sm" className="min-w-0 flex-1" selectedKey={chosen.kind} onSelectionChange={(k) => { if (k !== chosen.kind) void change(chosen, { kind: k as PlaceKind, facts: {} }); }}>{PLACE_KINDS.map((k) => <SelectItem key={k} id={k}>{KIND[k].label}</SelectItem>)}</Select>
              </div>
              <Field key={`a${on}`} label="Address" value={chosen.address ?? ""} onSave={(v) => { void change(chosen, { address: v || null }); }} />
              <div className="flex items-center gap-2"><span className="w-24 shrink-0 text-body-2-regular text-text-secondary">District</span>
                <Select aria-label="District" size="sm" className="min-w-0 flex-1" selectedKey={chosen.district ?? ""} onSelectionChange={(k) => { if (k !== (chosen.district ?? "")) void change(chosen, { district: k ? String(k) : null }); }}>{[...DISTRICTS.map((d) => <SelectItem key={d} id={d}>{d}</SelectItem>), <SelectItem key="" id="">–</SelectItem>]}</Select>
              </div>
              {PLACE_FACTS[chosen.kind].map((f) => <Field key={`${f}${on}`} label={FACT[f]} value={chosen.facts[f] ?? ""} onSave={(v) => { void change(chosen, { facts: { ...chosen.facts, [f]: v } }); }} />)}
            </Panel></Shell>
          )}
          <Shell className="mt-auto shrink-0"><Panel className="divide-y divide-border-button-default">
            {(["crawl", "osm", "overture"] as const).map((s) => {
              const src = sources?.[s];
              return (
                <div key={s} className="flex items-center gap-2 px-3 py-2">
                  <span className="me-auto text-body-regular text-text-primary">{SOURCE[s]}</span>
                  {src?.failed && <DetailsButton onPress={() => showDetail(src.failed!)} />}
                  {src?.at && <span className="text-body-2-regular text-text-secondary tabular-nums">{ago(src.at, Date.now())}</span>}
                  {src?.busy ? <Spinner size="sm" aria-label="Reading the map" /> : (
                    <Hint label={!src?.at ? "Read the file on this computer" : s === "crawl" ? "Read your file again" : "Download the newest map and read it"}><Button size="small" variant="secondary" leadingIcon={!src?.at ? undefined : s === "crawl" ? RiRefreshLine : RiDownloadCloud2Line} iconOnly={!!src?.at} aria-label={`${src?.at ? "Update" : "Load"} ${SOURCE[s]}`} onClick={() => { void load(s); }}>{src?.at ? undefined : "Load"}</Button></Hint>
                  )}
                </div>
              );
            })}
          </Panel></Shell>
        </div>
      </div>
    </>
  );
}
