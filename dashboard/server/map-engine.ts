/**
 * A second way to find an address: asks the local map engine (`map-engine/`, pull request 1), a program on this computer that
 * answers like Photon. The whole address is sent as it was written, nothing cut out; the engine
 * finds the places named in it (`dashboard/engine/whole-address.patch` adds that to it).
 * It is here and not in the backend's Locator, which never contacts another program (LOC-25).
 */
import { type Candidate, DISTRICTS, km, words, type Match, type Spot } from "../../backend/src/modules/locator/index.ts";
import { type Detail, type Note, rawError } from "../../backend/src/shared/detail.ts";

interface Feature { geometry: { coordinates: [number, number] }; properties: { name?: string; street?: string; housenumber?: string; type?: string } }
type Ask = (question: string) => Promise<Feature[]>;
const ROADS = new Set(["duong", "pho"]);
const AREAS = new Set(["city", "town", "suburb", "quarter", "neighbourhood", "village", "hamlet"]);
/** Kinds of place a post can mean by part of its name. A shop or a café that borrows the name is not one. */
const LANDMARKS = new Set(["university", "hospital", "lake", "mall", "station", "transportation", "attraction", "marketplace", "park", "stadium", "street", ...AREAS]);
/** A part of a name counts only when every place it could be lies this close to the engine's first, in km. */
const TOGETHER = 0.8;
const DISTRICT_NAMES = new Set(Object.keys(DISTRICTS).map((d) => words(d).join(" ")));
const CENTRE: [number, number] = [21.028, 105.852], CITY_KM = 18;
const NOWHERE: Spot = { lat: null, lon: null, match: "none", name: null };
/** "đường" and "phố" as written, with or without their marks: "Đuống" and "phở" are other words. */
const ROAD_WORD = /(?<![\p{L}\p{M}])(đường|phố|duong|pho)(?![\p{L}\p{M}])/giu;
/** A name or an address as plain words, without "đường", "phố" and the "trường" before "đại học": the map and a post differ in them. */
export function bare(s: string) {
  const t: string[] = words(s.normalize("NFC").replace(ROAD_WORD, " "));
  return (t[0] === "truong" && t[1] === "dai" ? t.slice(1) : t).join(" ");
}
const kindOf = (type: string): Match => (type === "street" ? "street" : AREAS.has(type) || type === "lake" || type === "park" ? "area" : "building");
/**
 * A district is where to look, never more. A district's name alone also names a street or a station, so
 * that counts only when the address calls it a road.
 */
export const onlyDistrict = (name: string | null, address: string | null) => {
  const n = bare(name ?? "");
  return DISTRICT_NAMES.has(n) && !` ${words(address ?? "").join(" ")} `.match(new RegExp(` (duong|pho|ngo|ngach|hem) (\\d+[a-z]? )*${n} `));
};
/** The best estimate when nothing more exact is found: the district picked, or else the last one the address names. */
export function districtEstimate(address: string | null, district: string | null): Spot {
  const text = ` ${words(address ?? "").join(" ")} `;
  const named = Object.keys(DISTRICTS).map((d) => ({ d, at: text.lastIndexOf(` ${words(d).join(" ")} `) })).filter((x) => x.at >= 0).sort((a, b) => b.at - a.at)[0]?.d;
  const d = district && Object.hasOwn(DISTRICTS, district) ? district : named;
  return d ? { lat: DISTRICTS[d].lat, lon: DISTRICTS[d].lon, match: "district", name: d } : NOWHERE;
}
/** An address may hold a name or a phone number, so it goes to a program on this computer and nowhere else. */
/** "osm" leaves Overture's house numbers out, "overture" gives nothing but them. */
export type Source = "both" | "osm" | "overture";
// long enough to wait in line behind a whole load of posts: the engine answers one question at a time
const photon = (base: string, source: Source = "both", wait = 30_000): Ask => async (question) => {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname)) throw new Error("The map engine has to run on this computer");
  const r = await fetch(`${base}/geocode/api?limit=20&q=${encodeURIComponent(question)}${source === "both" ? "" : `&source=${source}`}`, { redirect: "error", signal: AbortSignal.timeout(wait) });
  if (!r.ok) throw new Error(`The map engine answered ${r.status}`);
  return ((await r.json()) as { features: Feature[] }).features;
};

/** Why a usable place comes after the chosen one: the first thing they are compared by where they differ. */
const lost = (mine: number[], best: number[], name: string) => [
  `${name} matches the address better`, "The address only says it is near this", `Farther from the city centre than ${name}`,
  "The address calls this name a road, and this is not one", `${name} says more of the address`,
][mine.findIndex((v, i) => v !== best[i])] ?? `As good as ${name}, which the map gave first`;
const said = (f: Feature) => `${f.properties.name ?? "no name"} (${f.properties.type ?? "?"})`;
export function createEngineLocator(base: string, source: Source = "both", ask: Ask = photon(base, source)) {
  return async function locate(address: string | null, district: string | null, note?: Note, all?: Candidate[]): Promise<Spot> {
    const area = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    note?.("District", area ? `${district}, within ${area.km} km of its centre` : district ? `"${district}" is not a known district` : "not given");
    let chosen: Spot | undefined;
    if (address?.trim()) {
      let given: Feature[];
      try { given = await ask(address); } catch (e) { note?.(address, "no answer from the map engine"); throw e; }
      note?.("Asked for", `"${address}", as written`);
      if (!given.length) note?.("Engine", "no place is named in it");
      const text = ` ${bare(address)} `, written = ` ${words(address).join(" ")} `;
      const judged = given.map((f, order) => {
        const p = f.properties, [lon, lat] = f.geometry.coordinates, name = bare(p.name ?? "");
        const far = area ? km([lat, lon], [area.lat, area.lon]) : 0;
        const house = !!p.housenumber && !!p.street && text.includes(` ${words(p.housenumber).join(" ")} ${bare(p.street)} `);
        // how the place's name stands to the address: all of it, written inside it, or only holding it
        // "số 10" or "ngõ 72" alone is a number any street has, unless the address calls "số 10" a road
        const number = /^(so|ngo|ngach|hem) \d+[a-z]?$/.test(name) && ![...ROADS].some((r) => written.includes(` ${r} ${name} `));
        // the engine's own estimate from the house number: as good as a long name written in the address
        const near = !!(p as { near?: boolean }).near;
        const how = house || name === text.trim() ? 0 : near ? 1 : name && !number && text.includes(` ${name} `) && (name.includes(" ") || [...ROADS].some((r) => written.includes(` ${r} ${name} `))) ? 1 : ` ${name} `.includes(text) && LANDMARKS.has(p.type ?? "") ? 2 : 3;
        let passed = "";
        if (area && far > area.km) passed = `${far.toFixed(1)} km from the centre of ${district}`;          // same name, other part of the city
        else if (onlyDistrict(p.name ?? null, address)) passed = "Only the district, so something more exact comes first";
        else if (how === 3) passed = "Its name is not in the address";
        const nearby = ["gan", "doi dien", "canh"].some((w) => written.includes(` ${w} `) && written.split(` ${w} `)[1].includes(name)) ? 1 : 0;
        const road = [...ROADS].some((r) => written.includes(` ${r} ${name} `)) && p.type !== "street" ? 1 : 0;
        const outside = km([lat, lon], CENTRE) > CITY_KM ? 1 : 0;
        return { f, lat, lon, passed, how, house, order, rank: [how, nearby, outside, road, how === 1 ? (near ? -99 : -name.split(" ").length) : 0, order] };
      });
      const usable = judged.filter((x) => !x.passed).sort((a, b) => a.rank.reduce((d, v, i) => d || v - b.rank[i], 0));
      let best = usable[0];
      // a part of a name: only when there is one place it can be
      if (best?.how === 2 && !usable.every((x) => km([x.lat, x.lon], [best.lat, best.lon]) <= TOGETHER)) {
        note?.(address, `not chosen: ${usable.length} places hold these words, more than ${TOGETHER} km apart. Pick one by hand`);
        for (const x of usable) x.passed = "One of several places that hold these words";
        best = undefined!;
      }
      if (best) chosen = { lat: best.lat, lon: best.lon, match: best.house ? "building" : (best.f.properties as { near?: boolean }).near ? "street" : kindOf(best.f.properties.type ?? ""), name: best.f.properties.name ?? null };
      // the chosen one, then the rest from best to worst, then those that were ruled out
      const listedAs = [...judged].sort((a, b) => Number(!!a.passed) - Number(!!b.passed) || a.rank.reduce((d, v, i) => d || v - b.rank[i], 0));
      for (const x of listedAs) {
        const taken = x === best, why = x.passed || (taken ? ["The whole address is this name", "Its name is written in the address", "Its name holds the address"][x.how] : lost(x.rank, best!.rank, best!.f.properties.name!));
        note?.(said(x.f), taken ? `taken: ${x.lat}, ${x.lon}` : `passed over: ${why}`);
        all?.push({ name: x.f.properties.name ?? "no name", match: x.how === 3 ? "none" : x.house ? "building" : kindOf(x.f.properties.type ?? ""), lat: x.lat, lon: x.lon, taken, why });
      }
    }
    if (chosen) return chosen;
    const estimate = districtEstimate(address, district);
    if (estimate.name) note?.("Estimate", `nothing more exact, so the centre of ${estimate.name}`);
    return estimate;
  };
}

/** Is it there and does it know the city? */
export async function engineProblem(base: string): Promise<Detail | null> {
  const say = (why: string, result: string, raw?: string): Detail => ({ module: "Address to map", version: "Local map engine", step: "Checking that it runs", input: { address: base }, tried: [{ what: "hoan kiem", result }], why, time: new Date().toISOString(), raw });
  try { return (await photon(base, "both", 10_000)("hoan kiem")).length ? null : say("It runs but does not know Hoàn Kiếm, so its data is missing or not Hanoi's", "nothing found"); }
  catch (e) { return say("It does not answer. It is not started, or it runs somewhere else", "no answer", rawError(e)); }
}
