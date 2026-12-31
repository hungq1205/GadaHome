/**
 * A second way to find an address: asks the local map engine (`map-engine/`, pull request 1), a program on this computer that
 * answers like Photon. It wants every word of a question in one place's name, so an address is asked in parts.
 * It is here and not in the backend's Locator, which never contacts another program (LOC-25).
 */
import { type Candidate, DISTRICTS, km, words, type Match, type Spot } from "../../backend/src/modules/locator/index.ts";
import { type Detail, type Note, rawError } from "../../backend/src/shared/detail.ts";

interface Feature { geometry: { coordinates: [number, number] }; properties: { name?: string; street?: string; housenumber?: string; type?: string } }
type Ask = (question: string) => Promise<Feature[]>;
const ROADS = new Set(["duong", "pho"]);
const AREAS = new Set(["city", "town", "suburb", "quarter", "neighbourhood", "village", "hamlet"]);
const CITY = "ha noi", NOWHERE: Spot = { lat: null, lon: null, match: "none", name: null };
const bare = (s: string) => { const t: string[] = words(s); return (t.length > 1 && ROADS.has(t[0]) ? t.slice(1) : t).join(" "); };

/** What to ask, the most exact first: "Số 5 ngõ 72 Hoa Bằng, Cầu Giấy" gives "5 hoa bang", then "hoa bang", then "cau giay". */
export function questions(address: string): { text: string; number: string | null }[] {
  const out: { text: string; number: string | null }[] = [];
  for (const part of address.split(/[,;()\n–]| - /)) {
    const t: string[] = words(part);
    let at = 0, number: string | null = null;
    while (at < t.length && (/^(so|nha|ngo|ngach|hem|kiet)$/.test(t[at]) || /^\d+[a-z]?$/.test(t[at]))) {
      // only a house number names a house: "ngõ 72" is an alley, which exists on many streets
      if (/^\d/.test(t[at]) && number === null && !/^(ngo|ngach|hem|kiet)$/.test(t[at - 1] ?? "")) number = t[at];
      at++;
    }
    const name = bare(t.slice(at).join(" "));
    if (name.length < 3 || name === CITY) continue;
    if (number) out.push({ text: name, number });
    out.push({ text: name, number: null });
  }
  return out;
}

/** An address may hold a name or a phone number, so it goes to a program on this computer and nowhere else. */
const photon = (base: string): Ask => async (question) => {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname)) throw new Error("The map engine has to run on this computer");
  const r = await fetch(`${base}/geocode/api?limit=20&q=${encodeURIComponent(question)}`, { redirect: "error", signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new Error(`The map engine answered ${r.status}`);
  return ((await r.json()) as { features: Feature[] }).features;
};

/** Throws when the engine does not answer, so that "not running" is never taken for "no such place". */
const said = (f: Feature) => `${f.properties.name ?? "no name"} (${f.properties.type ?? "?"})`;
export function createEngineLocator(base: string, ask: Ask = photon(base)) {
  return async function locate(address: string | null, district: string | null, note?: Note, all?: Candidate[]): Promise<Spot> {
    const area = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    const asks = address ? questions(address) : [];
    note?.("District", area ? `${district}, within ${area.km} km of its centre` : district ? `"${district}" is not a known district` : "not given");
    note?.("Questions made from the address", asks.map((q) => (q.number ? `${q.number} ${q.text}` : q.text)).join(", ") || "none");
    let chosen: Spot | undefined;
    for (const q of asks) {
      const question = q.number ? `${q.number} ${q.text}` : q.text;
      if (area && q.text === words(district!).join(" ")) { note?.(question, "not asked: only the district again"); continue; }
      let given: Feature[];
      try { given = await ask(question); } catch (e) { note?.(question, "no answer from the map engine"); throw e; }
      if (!given.length) note?.(question, "nothing found");
      for (const f of given) {
        const p = f.properties, [lon, lat] = f.geometry.coordinates;
        const far = area ? km([lat, lon], [area.lat, area.lon]) : 0;
        let match: Match | null = null, passed = "";
        if (area && far > area.km) passed = `${far.toFixed(1)} km from the centre of ${district}`;          // same name, other part of the city
        else if (q.number) { if (words(p.housenumber ?? "").join(" ") === q.number && bare(p.street ?? "") === q.text) match = "building"; }
        // the engine also gives names that only start like the question, such as a shop named after the street
        else if (bare(p.name ?? "") === q.text) match = p.type === "street" ? "street" : AREAS.has(p.type ?? "") ? "area" : "building";
        if (!match && !passed) passed = q.number ? "not that house number on that street" : "another name";
        const taken = !!match && !chosen;
        if (taken) chosen = { lat, lon, match: match!, name: p.name ?? null };
        if (!chosen || taken) note?.(`${question}: ${said(f)}`, taken ? `taken: ${lat}, ${lon}` : `passed over: ${passed}`);
        all?.push({ name: p.name ?? "no name", match: match ?? "none", lat, lon, taken, why: `Asked "${question}". ${passed || (taken ? "First with that name" : "Ranked lower")}` });
        if (chosen && !all) return chosen;
      }
      if (chosen && !all) return chosen;
    }
    if (chosen) return chosen;
    if (area) note?.("Fallback", `the centre of ${district}`);
    return area ? { lat: area.lat, lon: area.lon, match: "district", name: district } : NOWHERE;
  };
}

/** Is it there and does it know the city? */
export async function engineProblem(base: string): Promise<Detail | null> {
  const say = (why: string, result: string, raw?: string): Detail => ({ module: "Address to map", version: "Local map engine", step: "Checking that it runs", input: { address: base }, tried: [{ what: "hoan kiem", result }], why, time: new Date().toISOString(), raw });
  try { return (await photon(base)("hoan kiem")).length ? null : say("It runs but does not know Hoàn Kiếm, so its data is missing or not Hanoi's", "nothing found"); }
  catch (e) { return say("It does not answer. It is not started, or it runs somewhere else", "no answer", rawError(e)); }
}
