/** Where a listing is on the map: found from its address, or put there by a person. Nobody types coordinates. */
import { findSpot } from "./collected.ts";
import { type Detail, detail } from "./errors.ts";
import { change, db, type Listing, locate, type Match, recheck } from "./data.ts";

export type Point = [number, number];
type Found = { at: Point; match: Match; detail?: Detail } | { none: "none" | "failed"; detail: Detail };
/** What led to the last answer about a listing. */
const details = new WeakMap<Listing, Detail>();
export const detailOf = (l: Listing) => details.get(l);
const words = (l: Listing) => [(l.f.address?.v as string) || null, (l.f.district?.v as string) || null] as const;
export const hasPlace = (l: Listing) => words(l).some(Boolean);

export async function search(l: Listing): Promise<Found> {
  const [address, district] = words(l);
  if (!db.real) {                                                  // the made-up addresses
    const at = address ? locate(address) : undefined;
    return at ? { at, match: "Street" } : { none: "none", detail: detail("Address to map", "Made-up addresses", "Finding an address", "It is not one of the made-up streets", { input: { address, district } }) };
  }
  const { spot: s, detail: d } = await findSpot(address, district);
  if (s?.lat != null && s.lon != null) return { at: [s.lat, s.lon], match: (s.match[0].toUpperCase() + s.match.slice(1)) as Match, detail: d };
  return { none: s ? "none" : "failed", detail: d };
}

/**
 * Moves the point to where the address is. When it is not found the point stays as it was, also when there was none.
 * After an edit (`edited`) that point belongs to the earlier address, so the listing then waits for a person.
 */
export async function find(l: Listing, edited = false, by: typeof search = search): Promise<"moved" | "none" | "failed" | "old"> {
  const asked = String(words(l)), found = await by(l);
  if (asked !== String(words(l))) return "old";                    // changed meanwhile: the newer question answers
  if (found.detail) details.set(l, found.detail);
  const none = "none" in found ? found.none : null;
  if (none === "failed") return "failed";
  change(() => {
    if ("none" in found) { if (edited && hasPlace(l)) l.lost = true; }
    else { Object.assign(l, { at: found.at, match: found.match }); delete l.unset; delete l.picked; delete l.lost; }
    recheck(l);
  });
  return none ? "none" : "moved";
}

/** A person's own point. */
export const pick = (l: Listing, [lat, lon]: Point) => change(() => { Object.assign(l, { at: [+lat.toFixed(6), +lon.toFixed(6)], match: "Building", picked: true }); delete l.unset; delete l.lost; recheck(l); });
/** Not detected yet: no point, so the listing waits for a person. */
export const unpick = (l: Listing) => change(() => { l.at = undefined; l.match = "None"; l.unset = true; delete l.picked; delete l.lost; recheck(l); });
export const inHanoi = ([lat, lon]: Point) => lat > 20.5 && lat < 21.4 && lon > 105.2 && lon < 106.1;
