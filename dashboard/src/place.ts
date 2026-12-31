/** Where a listing is on the map: found from its address, or put there by a person. Nobody types coordinates. */
import { findSpot } from "./collected.ts";
import { change, db, type Listing, locate, type Match, recheck } from "./data.ts";

export type Point = [number, number];
type Found = { at: Point; match: Match } | "none" | "failed";
const words = (l: Listing) => [(l.f.address?.v as string) || null, (l.f.district?.v as string) || null] as const;
export const hasPlace = (l: Listing) => words(l).some(Boolean);

export async function search(l: Listing): Promise<Found> {
  const [address, district] = words(l), s = await findSpot(address, district);
  if (s?.lat != null && s.lon != null) return { at: [s.lat, s.lon], match: (s.match[0].toUpperCase() + s.match.slice(1)) as Match };
  if (db.real) return s ? "none" : "failed";
  const at = address ? locate(address) : undefined;                // the made-up addresses
  return at ? { at, match: "Street" } : "none";
}

/**
 * Moves the point to where the address is. When it is not found the point stays as it was, also when there was none.
 * After an edit (`edited`) that point belongs to the earlier address, so the listing then waits for a person.
 */
export async function find(l: Listing, edited = false, by: typeof search = search): Promise<"moved" | "none" | "failed" | "old"> {
  const asked = String(words(l)), found = await by(l);
  if (asked !== String(words(l))) return "old";                    // changed meanwhile: the newer question answers
  if (found === "failed") return "failed";
  change(() => {
    if (found === "none") { if (edited && hasPlace(l)) l.lost = true; }
    else { Object.assign(l, found); delete l.picked; delete l.lost; }
    recheck(l);
  });
  return found === "none" ? "none" : "moved";
}

/** A person's own point. */
export const pick = (l: Listing, [lat, lon]: Point) => change(() => { Object.assign(l, { at: [+lat.toFixed(6), +lon.toFixed(6)], match: "Building", picked: true }); delete l.lost; recheck(l); });
export const inHanoi = ([lat, lon]: Point) => lat > 20.5 && lat < 21.4 && lon > 105.2 && lon < 106.1;
