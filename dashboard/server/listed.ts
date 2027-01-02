/**
 * The map search and the owner's own list, answering as one: the map gives areas and streets, the list house numbers and
 * named places. The list stays its own records, so it can be removed and a newer map does not touch it.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { area, fold, geocoder, type Precision } from "../../geocoder/index.ts";
import { type Candidate, DISTRICTS, km, type NameMap, type Spot } from "../../backend/src/modules/locator/index.ts";
import type { Note } from "../../backend/src/shared/detail.ts";
import { ADDRESSES, corrected } from "./places.ts";

const WHY: Record<Precision, string> = { place: "A place of this name", house: "This address is on your list", near: "Estimate from a house number near it", lane: "Somewhere in the lane", street: "Somewhere on the street" };
const NUMBERED = new Set<Precision>(["house", "near", "lane"]);

/** `names`: what the map calls things, for a neighbourhood that no single name stands for. */
export function listed(folder: string, names: () => NameMap | null = () => null) {
  let built = "", found: ReturnType<typeof geocoder> | null = null;
  /** Changes when the list or a hand change does. */
  const stamp = () => [ADDRESSES, "edits.json"].map((f) => (existsSync(join(folder, f)) ? statSync(join(folder, f)).mtimeMs : 0)).join();
  function search() {
    const now = stamp();
    if (now !== built) {
      const mine = corrected(folder).map((p) => ({ ...p, sure: true })), changed = new Set(mine.map((p) => p.id));
      const file = join(folder, ADDRESSES), all = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as (typeof mine)) : [];
      found = all.length || mine.length ? geocoder([...all.filter((k) => !changed.has(k.id)), ...mine]) : null;
      built = now;
    }
    return found;
  }
  /** The map's answer with the list's and the neighbourhood's, whichever is closest. `byName`: a search box, where a place's name counts. */
  function better(spot: Spot, address: string | null, district: string | null, note?: Note, all?: Candidate[], byName = false): Spot {
    if (!address?.trim() || spot.match === "building") return spot;
    const near = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const take = (next: Spot, from: string, why: string): Spot => {
      note?.(from, `${why}: ${next.name}`);
      for (const c of all ?? []) c.taken = false;
      all?.push({ name: next.name!, match: next.match, lat: next.lat!, lon: next.lon!, taken: true, why });
      return next;
    };
    const at = search()?.find(address, near, byName);
    if (at) {
      // a street or an area the map found gives way only to a numbered address of it
      const fits = spot.match === "street"
        ? NUMBERED.has(at.precision) && (` ${fold(spot.name ?? "")} `.includes(` ${at.street} `) || km([at.lat, at.lon], [spot.lat!, spot.lon!]) <= 1)
        : spot.match !== "area" || NUMBERED.has(at.precision);
      if (fits) return take({ lat: at.lat, lon: at.lon, match: at.precision === "house" || at.precision === "place" ? "building" : "street", name: at.matched }, "Your list", WHY[at.precision]);
    }
    if (spot.match !== "none" && spot.match !== "district") return spot;
    const map = names(), whole = map && area(Object.entries({ ...map.streets, ...map.buildings, ...map.places }) as [string, [number, number][]][], address, near);
    return whole ? take({ lat: whole.lat, lon: whole.lon, match: "area", name: whole.name }, "Map names", "Most names with these words are here") : spot;
  }
  return { better, stamp };
}
