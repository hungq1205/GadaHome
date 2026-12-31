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
/** Kinds of place a post can mean by name alone. A shop or a café that borrows the name is not one. */
const LANDMARKS = new Set(["university", "hospital", "lake", "mall", "station", "transportation", "attraction", "marketplace", "park", "stadium", "street", ...AREAS]);
/** A loose match counts only when every place it could be lies this close to the engine's first, in km. */
const TOGETHER = 0.8;
const DISTRICT_NAMES = new Set(Object.keys(DISTRICTS).map((d) => words(d).join(" ")));
/**
 * A district is where to look, never where a home is. A district's name alone also names a street or a station, so
 * that counts only when the address calls it a road.
 */
export const onlyDistrict = (name: string | null, address: string | null) => {
  const n = bare(name ?? "");
  return DISTRICT_NAMES.has(n) && !` ${words(address ?? "").join(" ")} `.match(new RegExp(` (duong|pho|ngo|ngach|hem) (\\d+[a-z]? )*${n} `));
};
const kindOf = (type: string): Match => (type === "street" ? "street" : AREAS.has(type) || type === "lake" || type === "park" ? "area" : "building");
/** The best estimate when nothing more exact is found: the district picked, or else the last one the address names. */
export function districtEstimate(address: string | null, district: string | null): Spot {
  const text = ` ${words(address ?? "").join(" ")} `;
  const named = Object.keys(DISTRICTS).map((d) => ({ d, at: text.lastIndexOf(` ${words(d).join(" ")} `) })).filter((x) => x.at >= 0).sort((a, b) => b.at - a.at)[0]?.d;
  const d = district && Object.hasOwn(DISTRICTS, district) ? district : named;
  return d ? { lat: DISTRICTS[d].lat, lon: DISTRICTS[d].lon, match: "district", name: d } : NOWHERE;
}
/** Shorter runs of words inside a part, longest first: "gan cho nha xanh" also holds "nha xanh". */
export function shorter(asks: { text: string }[]) {
  const seen = new Set(asks.map((q) => q.text)), out: string[] = [];
  for (const q of asks) { const t = q.text.split(" "); for (let n = Math.min(4, t.length - 1); n >= 2; n--) for (let i = 0; i + n <= t.length; i++) { const s = bare(t.slice(i, i + n).join(" ")); if (s.includes(" ") && s !== CITY && !seen.has(s)) { seen.add(s); out.push(s); } } }
  return out.slice(0, 10);
}
const CENTRE: [number, number] = [21.028, 105.852], CITY_KM = 18;
/** "Ngõ 218 Phố Tây Sơn" and "ngõ 218 Tây Sơn" are one alley. */
const same = (name: string, asked: string) => (/^(ngo|ngach|hem|kiet) /.test(asked) ? words(name).filter((w: string) => !ROADS.has(w)).join(" ") : bare(name)) === asked;
const CITY = "ha noi", NOWHERE: Spot = { lat: null, lon: null, match: "none", name: null };
const bare = (s: string) => { const t: string[] = words(s); return (t.length > 1 && (ROADS.has(t[0]) || (t[0] === "truong" && t[1] === "dai")) ? t.slice(1) : t).join(" "); };

/** What to ask, the most exact first: "Số 5 ngõ 72 Hoa Bằng, Cầu Giấy" gives "5 hoa bang", then "hoa bang", then "cau giay". */
export function questions(address: string): { text: string; number: string | null; road?: boolean }[] {
  const out: { text: string; number: string | null; road?: boolean }[] = [];
  for (const part of address.split(/[,;()\n–]| - /)) {
    const t: string[] = words(part);
    let at = 0, number: string | null = null;
    while (at < t.length && (/^(so|nha|ngo|ngach|hem|kiet)$/.test(t[at]) || /^\d+[a-z]?$/.test(t[at]))) {
      // only a house number names a house: "ngõ 72" is an alley, which exists on many streets
      if (/^\d/.test(t[at]) && number === null && !/^(ngo|ngach|hem|kiet)$/.test(t[at - 1] ?? "")) number = t[at];
      at++;
    }
    const name = bare(t.slice(at).join(" ")), road = ROADS.has(t[at]);
    if (name.length < 3 || name === CITY) continue;
    if (number) out.push({ text: name, number, road });
    // an alley has its own name on the map, "Ngõ 218 Phố Tây Sơn": it is asked for before the street it leaves
    const alley = t.findIndex((w, i) => i < at && /^(ngo|ngach|hem|kiet)$/.test(w) && /^\d/.test(t[i + 1] ?? ""));
    if (alley >= 0) out.push({ text: `${t[alley]} ${t[alley + 1]} ${name}`, number: null, road: true });
    out.push({ text: name, number: null, road });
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
      // of places with one name: those in the city first, and the street when the address calls it one
      const rank = (f: Feature) => (km([f.geometry.coordinates[1], f.geometry.coordinates[0]], CENTRE) > CITY_KM ? 2 : 0) + (q.road && f.properties.type !== "street" ? 1 : 0);
      for (const f of [...given].sort((a, b) => rank(a) - rank(b))) {
        const p = f.properties, [lon, lat] = f.geometry.coordinates;
        const far = area ? km([lat, lon], [area.lat, area.lon]) : 0;
        let match: Match | null = null, passed = "";
        if (area && far > area.km) passed = `${far.toFixed(1)} km from the centre of ${district}`;          // same name, other part of the city
        else if (q.number) { if (words(p.housenumber ?? "").join(" ") === q.number && bare(p.street ?? "") === q.text) match = "building"; }
        // the engine also gives names that only start like the question, such as a shop named after the street
        else if (same(p.name ?? "", q.text)) { if (onlyDistrict(p.name ?? null, address)) passed = "only the district, so something more exact comes first"; else match = kindOf(p.type ?? ""); }
        if (!match && !passed) passed = q.number ? "not that house number on that street" : "the name is not exactly that";
        const taken = !!match && !chosen;
        if (taken) chosen = { lat, lon, match: match!, name: p.name ?? null };
        if (!chosen || taken) note?.(`${question}: ${said(f)}`, taken ? `taken: ${lat}, ${lon}` : `passed over: ${passed}`);
        all?.push({ name: p.name ?? "no name", match: match ?? "none", lat, lon, taken, why: `Asked "${question}". ${passed || (taken ? "First with that name" : "Ranked lower")}` });
        if (chosen && !all) return chosen;
      }
      if (chosen && !all) return chosen;
    }
    if (chosen) return chosen;
    // nothing has exactly that name: a landmark whose name holds the words, when there is only one place it could be
    const inArea = (f: Feature) => !area || km([f.geometry.coordinates[1], f.geometry.coordinates[0]], [area.lat, area.lon]) <= area.km;
    const near = (a: Feature, b: Feature) => km([a.geometry.coordinates[1], a.geometry.coordinates[0]], [b.geometry.coordinates[1], b.geometry.coordinates[0]]) <= TOGETHER;
    const take = (question: string, f: Feature, why: string) => {
      const [lon, lat] = f.geometry.coordinates, match = kindOf(f.properties.type ?? "");
      note?.(`${question}: ${said(f)}`, `taken: ${why}`);
      const listed = all?.find((c) => c.lat === lat && c.lon === lon);
      if (listed) Object.assign(listed, { taken: true, match, why: `Asked "${question}". ${why}` });
      else all?.push({ name: f.properties.name ?? "no name", match, lat, lon, taken: true, why: `Asked "${question}". ${why}` });
      return { lat, lon, match, name: f.properties.name ?? null };
    };
    const usable = (f: Feature) => inArea(f) && LANDMARKS.has(f.properties.type ?? "") && !onlyDistrict(f.properties.name ?? null, address);
    for (const q of asks.filter((x) => !x.number && x.text.includes(" ") && !DISTRICT_NAMES.has(x.text))) {
      const holds = (await ask(q.text)).filter((f) => usable(f) && ` ${bare(f.properties.name ?? "")} `.includes(` ${q.text} `));
      if (!holds.length) continue;
      if (holds.every((f) => near(f, holds[0]))) return take(q.text, holds[0], "the only place whose name holds these words");
      note?.(q.text, `not chosen: ${holds.length} places hold these words, more than ${TOGETHER} km apart. Pick one by hand`);
    }
    // words around a name: a street or landmark with exactly a shorter run of them
    for (const text of shorter(asks)) {
      if (DISTRICT_NAMES.has(text)) continue;
      const exact = (await ask(text)).filter((f) => usable(f) && bare(f.properties.name ?? "") === text);
      if (exact.length && exact.every((f) => near(f, exact[0]))) return take(text, exact[0], "that name is inside the address");
    }
    const estimate = districtEstimate(address, district);
    if (estimate.name) note?.("Estimate", `nothing more exact, so the centre of ${estimate.name}`);
    return estimate;
  };
}

/** Is it there and does it know the city? */
export async function engineProblem(base: string): Promise<Detail | null> {
  const say = (why: string, result: string, raw?: string): Detail => ({ module: "Address to map", version: "Local map engine", step: "Checking that it runs", input: { address: base }, tried: [{ what: "hoan kiem", result }], why, time: new Date().toISOString(), raw });
  try { return (await photon(base)("hoan kiem")).length ? null : say("It runs but does not know Hoàn Kiếm, so its data is missing or not Hanoi's", "nothing found"); }
  catch (e) { return say("It does not answer. It is not started, or it runs somewhere else", "no answer", rawError(e)); }
}
