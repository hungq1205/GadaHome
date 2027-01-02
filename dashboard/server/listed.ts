/**
 * The owner's own list of addresses, as a way to find a home on the map: every address of the list, and what was added
 * or moved on the Map tab. It is used where the chosen version finds no more than a district, and alone as a version.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { geocoder, type Precision } from "../../geocoder/index.ts";
import { type Candidate, DISTRICTS, type Spot } from "../../backend/src/modules/locator/index.ts";
import type { Note } from "../../backend/src/shared/detail.ts";
import { ADDRESSES, corrected } from "./places.ts";

const WHY: Record<Precision, string> = { place: "A place of this name", house: "This address is on your list", near: "Estimate from a house number near it", lane: "Somewhere in the lane", street: "Somewhere on the street" };

export function listed(folder: string) {
  let built = "", found: ReturnType<typeof geocoder> | null = null;
  /** Changes when the list or a hand change does. */
  const stamp = () => [ADDRESSES, "edits.json"].map((f) => (existsSync(join(folder, f)) ? statSync(join(folder, f)).mtimeMs : 0)).join();
  function search() {
    const now = stamp();
    if (now !== built) {
      const mine = corrected(folder), changed = new Set(mine.map((p) => p.id));
      const file = join(folder, ADDRESSES), all = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as (typeof mine)) : [];
      found = all.length || mine.length ? geocoder([...all.filter((k) => !changed.has(k.id)), ...mine]) : null;
      built = now;
    }
    return found;
  }
  /** The answer with the list's, when that one is closer. */
  function better(spot: Spot, address: string | null, district: string | null, note?: Note, all?: Candidate[], byName = false): Spot {
    if (!address?.trim() || spot.match === "building" || spot.match === "street") return spot;
    const at = search()?.find(address, district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined, byName);
    // a named area says more than a bare street
    if (!at || (spot.match === "area" && at.precision === "street")) return spot;
    const match = at.precision === "house" || at.precision === "place" ? "building" : "street";
    note?.("Your list", `${WHY[at.precision]}: ${at.matched}`);
    for (const c of all ?? []) c.taken = false;
    all?.push({ name: at.matched, match, lat: at.lat, lon: at.lon, taken: true, why: WHY[at.precision] });
    return { lat: at.lat, lon: at.lon, match, name: at.matched };
  }
  return { better, stamp };
}
