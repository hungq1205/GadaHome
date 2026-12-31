/**
 * A second way to find an address: asks the local map engine (`map-engine/`, pull request 1), a program on this computer that
 * answers like Photon. It wants every word of a question in one place's name, so an address is asked in parts.
 * It is here and not in the backend's Locator, which never contacts another program (LOC-25).
 */
import { DISTRICTS, km, words, type Match, type Spot } from "../../backend/src/modules/locator/index.ts";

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
export function createEngineLocator(base: string, ask: Ask = photon(base)) {
  return async function locate(address: string | null, district: string | null): Promise<Spot> {
    const area = district && Object.hasOwn(DISTRICTS, district) ? DISTRICTS[district] : undefined;
    for (const q of address ? questions(address) : []) {
      if (area && q.text === words(district!).join(" ")) continue;                  // the district's own name adds nothing
      for (const f of await ask(q.number ? `${q.number} ${q.text}` : q.text)) {
        const p = f.properties, [lon, lat] = f.geometry.coordinates;
        if (area && km([lat, lon], [area.lat, area.lon]) > area.km) continue;       // same name, other part of the city
        let match: Match | null = null;
        if (q.number) { if (words(p.housenumber ?? "").join(" ") === q.number && bare(p.street ?? "") === q.text) match = "building"; }
        // the engine also gives names that only start like the question, such as a shop named after the street
        else if (bare(p.name ?? "") === q.text) match = p.type === "street" ? "street" : AREAS.has(p.type ?? "") ? "area" : "building";
        if (match) return { lat, lon, match, name: p.name ?? null };
      }
    }
    return area ? { lat: area.lat, lon: area.lon, match: "district", name: district } : NOWHERE;
  };
}

/** Is it there and does it know the city? */
export async function engineRuns(base: string) {
  try { return (await photon(base)("hoan kiem")).length > 0; } catch { return false; }
}
