/** Filtering posts by what they offer, as the website's search does, plus the fields only the labels carry. */
import { isListing, type Kind, type Post, type Value } from "./data.ts";

type Home = Record<string, unknown>;
export type Range = [string, string];                         // as typed; empty sets no limit
export type Filter = { kinds: Kind[]; districts: string[]; traits: Trait[]; beds: string[]; price: Range; area: Range; contract: Range };
export const NONE: Filter = { kinds: [], districts: [], traits: [], beds: [], price: ["", ""], area: ["", ""], contract: ["", ""] };
export const BEDS = ["1", "2", "3", "4+"];

const yes = (key: string) => (h: Home) => h[key] === true;
export const TRAITS = {
  furnished: ["Furnished", (h: Home) => !!h.furnishing && h.furnishing !== "empty"],
  bath: ["Private bathroom", yes("private_bathroom")],
  kitchen: ["Private kitchen", yes("private_kitchen")],
  washer: ["Washer", (h: Home) => !!h.washer],
  loft: ["Loft", (h: Home) => h.loft === true || h.layout === "loft"],
  yard: ["Balcony or yard", yes("balcony_or_yard")],
  lift: ["Elevator", yes("elevator")],
  car: ["Car", (h: Home) => !!h.car_access && h.car_access !== "none"],
  moto: ["Motorbike parking", yes("motorbike_parking")],
  freepark: ["Free parking", (h: Home) => h.parking_fee === 0],
  landlord: ["No shared landlord", yes("landlord_free")],
  hours: ["Free hours", yes("free_hours")],
  pets: ["Pets", yes("pets")],
  short: ["Short stay", yes("short_stay")],
  takeover: ["Lease takeover", yes("lease_takeover")],
} satisfies Record<string, [string, (h: Home) => boolean]>;
export type Trait = keyof typeof TRAITS;

const number = (s: string) => (s.trim() && !isNaN(+s.replace(",", ".")) ? +s.replace(",", ".") : null);
/** Whether a home's own span touches the one asked for. A home that does not say only passes when nothing is asked. */
const within = ([low, high]: Range, from: unknown, to: unknown, unit = 1) => {
  const min = number(low), max = number(high);
  if (min === null && max === null) return true;
  if (typeof from !== "number") return false;
  const top = typeof to === "number" ? to : from;
  return (min === null || top >= min * unit) && (max === null || from <= max * unit);
};
const beds = (h: Home) => (typeof h.bedrooms === "number" ? h.bedrooms : Number(/^(\d)n/.exec(String(h.layout ?? ""))?.[1] ?? (h.layout === "studio" ? 1 : NaN)));

const fits = (h: Home, f: Filter) =>
  (!f.districts.length || f.districts.includes(h.district as string))
  && (!f.beds.length || f.beds.some((b) => (b === "4+" ? beds(h) >= 4 : beds(h) === +b)))
  && within(f.price, h.price_from, h.price_to, 1_000_000)     // typed in millions
  && within(f.area, h.area_m2, undefined)
  && within(f.contract, h.contract_months, undefined)
  && f.traits.every((t) => TRAITS[t][1](h));

/** What a post offers, or what was read from one that offers no home. */
const homes = (p: Post): Home[] => (isListing(p.kind) ? p.listings.map((l) => Object.fromEntries(Object.entries(l.f).map(([k, x]) => [k, x.v as Value]))) : p.read ?? []);

/** How many things are asked for: what the button shows. */
export const asked = (f: Filter) => f.kinds.length + f.districts.length + f.traits.length + f.beds.length + [f.price, f.area, f.contract].filter((r) => r.some((v) => number(v) !== null)).length;
/** A post passes when it is of a kind ticked and one of its homes has everything else asked for. */
export const passes = (p: Post, f: Filter) =>
  (!f.kinds.length || f.kinds.includes(p.kind)) && (asked({ ...f, kinds: [] }) === 0 || (!p.waiting && !p.failed && homes(p).some((h) => fits(h, f))));
