import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { RiCloseLine, RiFocus3Line } from "@remixicon/react";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { Button } from "@/components/base/buttons/button";
import type { Listing } from "./data";
import { DetailsButton } from "./ErrorDetail";
import { type Detail, detail, showDetail } from "./errors";
import { hasPlace, inHanoi, pick, type Point, search, unpick } from "./place";

const CITY: Point = [21.0285, 105.835];
const PIN = L.divIcon({ className: "", iconSize: [32, 32], iconAnchor: [16, 31], html: '<svg viewBox="0 0 24 24" width="32" height="32"><path d="M12 23.7l-6.4-6.3a9 9 0 1 1 12.8 0z" fill="var(--color-accent-500, #2b7fff)" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="11" r="3" fill="#fff"/></svg>' });
const control = "absolute z-[1000] grid size-10 cursor-pointer place-items-center rounded-full border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-card outline-none hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-default disabled:text-foreground-icon-tertiary";

export function streetMap(box: HTMLElement, centre: Point = CITY, zoom = 12, onLost?: (d: Detail) => void) {
  const m = L.map(box, { zoomControl: false, attributionControl: false, minZoom: 10, maxZoom: 19 }).setView(centre, zoom);
  L.control.attribution({ prefix: false, position: "bottomleft" }).addTo(m);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "gada-tiles", referrerPolicy: "strict-origin-when-cross-origin", attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' });
  tiles.once("tileerror", (e) => onLost?.(detail("Map", "OpenStreetMap", "Loading the pictures of the map", "This device could not load them from openstreetmap.org", { input: { picture: (e.tile as HTMLImageElement).src, page: location.origin, online: navigator.onLine, browser: navigator.userAgent } })));
  tiles.addTo(m);
  return m;
}
/** OpenStreetMap's own pictures of the map. It is asked only for the part in view, never for an address or a post. */
function Picker({ l, onClose }: { l: Listing; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map>(null), pin = useRef<L.Marker>(null);
  const [at, setAt] = useState<Point | null>(l.at ?? null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [why, setWhy] = useState<Detail | null>(null);
  const put = (p: Point) => {
    if (!inHanoi(p)) { setWhy(null); return setNote("Not in Hanoi"); }
    setNote(""); setWhy(null); setAt(p);
    if (pin.current) pin.current.setLatLng(p);
    else pin.current = L.marker(p, { icon: PIN, draggable: true, keyboard: false }).addTo(map.current!).on("dragend", (e) => { const q = (e.target as L.Marker).getLatLng(); put([q.lat, q.lng]); });
  };
  useEffect(() => {
    const m = (map.current = streetMap(box.current!, l.at ?? CITY, l.at ? 17 : 12));
    m.on("click", (e) => put([e.latlng.lat, e.latlng.lng]));
    m.on("keydown", (e) => { if (e.originalEvent.key === "Enter") { const c = m.getCenter(); put([c.lat, c.lng]); } });
    if (l.at) put(l.at);
    const size = new ResizeObserver(() => m.invalidateSize()); size.observe(box.current!);
    return () => { size.disconnect(); m.remove(); pin.current = null; };
  }, []);
  const go = async () => {
    setBusy(true);
    const found = await search(l);
    setBusy(false);
    if (!map.current?.getContainer().isConnected) return;
    setWhy("none" in found ? found.detail : null);
    if ("none" in found) return setNote(found.none === "none" ? "Address not found" : "The address could not be looked up");
    put(found.at); map.current.setView(found.at, found.match === "District" || found.match === "Area" ? 15 : 17);
  };
  return (
    <>
      <div className="relative min-h-0 flex-1">
        <div ref={box} className="absolute inset-0 cursor-crosshair outline-none" aria-label="Map" />
        <button type="button" aria-label="Close" onClick={onClose} className={`${control} end-3 top-3`}><RiCloseLine className="size-5" /></button>
        <button type="button" aria-label="Find the address" title="Find the address" disabled={busy || !hasPlace(l)} onClick={go} className={`${control} end-3 bottom-3`}><RiFocus3Line className="size-5" /></button>
      </div>
      <div className="flex shrink-0 items-center gap-3 p-3">
        <span className="min-w-0 flex-1 truncate text-body-regular text-text-primary" lang="vi">{!at && <span className="me-2 text-text-secondary">Not detected</span>}{[l.f.address?.v, l.f.district?.v].filter(Boolean).join(", ")}</span>
        {note && <span role="alert" className="text-body-2-regular text-text-error-primary">{note}</span>}
        {note && why && <DetailsButton onPress={() => showDetail(why)} />}
        {l.at && <Button size="small" variant="secondary" onClick={() => { unpick(l); onClose(); }}>Not detected</Button>}
        <Button size="small" disabled={!at || (String(at) === String(l.at) && !l.lost)} onClick={() => { pick(l, at!); onClose(); }}>Set point</Button>
      </div>
    </>
  );
}
export const MapPicker = ({ l, open, onClose }: { l: Listing; open: boolean; onClose: () => void }) => (
  <ModalOverlay isOpen={open} onOpenChange={(v) => { if (!v) onClose(); }} isDismissable className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-3 sm:p-8">
    <Modal className="h-full max-h-[44rem] w-full max-w-4xl">
      <Dialog aria-label="Pick the point on the map" className="flex h-full flex-col overflow-hidden rounded-3xl bg-background-primary-default outline-none"><Picker l={l} onClose={onClose} /></Dialog>
    </Modal>
  </ModalOverlay>
);
