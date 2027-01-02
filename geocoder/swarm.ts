/**
 * Experiment: places an address from its typed parts. Every part (street, lane, ward, district, building, and every
 * venue name, also one after "gần" or "đối diện") becomes a set of candidate points, and the point most of them agree
 * on wins. Nothing here is used by the live search. Results: reports/swarm-geocoding.md.
 */
import { fold, parse } from './address.ts';
import { geocoder, type Found, type Known, type Roads } from './index.ts';

export interface Part { type: string; text: string }
export interface Place { name: string; address?: string; lat: number; lon: number; reviews?: number }
export type Circle = { lat: number; lon: number; km: number };
export interface MapNames { streets: Record<string, [number, number][]>; buildings: Record<string, [number, number][]>; places: Record<string, [number, number][]> }
/** 'current': the answer of the search in use today, when it is put in as one more voice. */
export type Role = 'numbered' | 'current' | 'street' | 'building' | 'venue' | 'nearby' | 'ward';
type Point = { lat: number; lon: number };
export interface Anchor { role: Role; text: string; weight: number; sigma: number; points: (Point & { share: number })[] }
export interface Answer {
  lat: number | null; lon: number | null;
  /** 'none': nothing to pin. 'district': only the district is known. */
  level: 'point' | 'district' | 'none';
  /** The kinds of part that agree with the chosen point: how sure it is. */
  agree: Role[];
  anchors: Anchor[];
}
export interface Options {
  weight: Record<Role, number>; sigma: Record<Role, number>;
  /** A venue name alone pins only when this much of its weight lies in one place. */
  minShare: number;
  /** Which kinds of part are used, for measuring what each adds. */
  use?: (role: Role) => boolean;
}
export const OPTIONS: Options = {
  weight: { numbered: 10, current: 2, street: 4, building: 5, venue: 4, nearby: 3, ward: 1.5 },
  sigma: { numbered: 0.1, current: 0.15, street: 0.12, building: 0.2, venue: 0.4, nearby: 0.6, ward: 0.9 },
  minShare: 0.5,
};

const km = (a: Point, b: Point) => Math.hypot((a.lat - b.lat) * 111, (a.lon - b.lon) * 104);
const CENTRE = { lat: 21.02, lon: 105.82 };

const SHORT: Record<string, string> = {
  cc: 'chung cu', ccmn: 'chung cu mini', kdt: 'khu do thi', kdtm: 'khu do thi moi', ktt: 'khu tap the', tt: 'tap the', dh: 'dai hoc',
  bv: 'benh vien', cv: 'cong vien', st: 'sieu thi', tttm: 'trung tam thuong mai', hv: 'hoc vien', cd: 'cao dang', thpt: 'trung hoc pho thong',
};
/** A name as compared: no accents or punctuation, short forms written out. */
export const plain = (s: string) => fold(s).split(/[ /]+/).filter(Boolean).map((w) => SHORT[w] ?? w).join(' ');
const CUE = /^(?:(?:gan|doi dien|canh|sat|ngay|sau|truoc|cach|khu vuc|dau|cuoi|ra|voi|cac|truong|thong|khu)\s+)+/;
const TAIL = /\s+(ha noi|hn)$/;
/** Words that say what kind of thing it is. Alone they name nothing. */
const HEAD = /^(chung cu mini|chung cu|khu tap the|tap the|khu do thi moi|khu do thi|toa nha|toa|lang|cho|nga tu|nga ba|ben xe|nha|khu)\s+/;
const GENERIC = new Set(('chung cu|chung cu mini|tap the|khu tap the|khu do thi|toa nha|truong|truong hoc|cac truong|cho|dai hoc|cac truong dai hoc|benh vien|cong vien|' +
  'sieu thi|ho|ngan hang|phong tro|nha tro|trung tam|trung tam thuong mai|ben xe|nha|ngo|duong|pho|khu|vinhomes|ha noi|gia re|oto|o to|xe may|' +
  'nha xe|trung tam thanh pho|mat duong|mat pho|thang may|ban cong|sieu dep|cao cap|dich vu|moi|dep|rong|thoang|tien ich|day du|do dac|noi that').split('|'));

const ROAD = /^(?:(?:mat duong|mat pho|mat|duong|pho|dg|d|p)\s+)+/;
const roadName = (s: string) => plain(s).replace(TAIL, '').replace(ROAD, '');

type Hit = Point & { weight: number };
/** Hits as places: those a short walk apart are one. */
function clusters(hits: Hit[], step: number) {
  const out: (Point & { weight: number; n: number })[] = [];
  for (const h of hits.sort((a, b) => b.weight - a.weight)) {
    const c = out.find((o) => km(o, h) <= step);
    if (c) { if (c.n++ < 10) c.weight += h.weight; } else out.push({ lat: h.lat, lon: h.lon, weight: h.weight, n: 1 });
  }
  return out.sort((a, b) => b.weight - a.weight);
}
/** The one of the points nearest the middle of the box around them. */
function halfway(points: Point[]) {
  const ends = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  const at = { lat: ends(points.map((p) => p.lat)), lon: ends(points.map((p) => p.lon)) };
  return points.reduce((best, p) => (km(p, at) < km(best, at) ? p : best));
}
/** Every n-th, so that no more than `most` are left. */
const thin = <T>(list: T[], most: number) => (list.length <= most ? list : list.filter((_, i) => i % Math.ceil(list.length / most) === 0));

export function createSwarm(known: Known[], list: Place[], map: MapNames, districts: Record<string, Circle>, options: Options = OPTIONS) {
  const numbered = geocoder(known, Object.entries(map.streets) as Roads);
  // streets: the points the map draws them with, and the known addresses on them
  const roads = new Map<string, Point[]>(), wards = new Map<string, Point[]>();
  const add = (to: Map<string, Point[]>, key: string, p: Point) => { if (key) (to.get(key) ?? to.set(key, []).get(key)!).push(p); };
  for (const [name, points] of Object.entries(map.streets)) for (const [lat, lon] of points) add(roads, roadName(name), { lat, lon });
  // a street the map does not draw is drawn by the known addresses on it
  const listedOn = new Map<string, Point[]>();
  for (const k of known) {
    const p = parse(k.address);
    if (p.street) add(listedOn, p.street.replace(ROAD, ''), k);
    for (const a of p.areas) add(wards, plain(a).replace(/^(phuong|xa|thi tran|p) /, ''), k);
  }
  const drawn = new Map<string, Point[]>();
  for (const [name, points] of Object.entries(map.places)) for (const [lat, lon] of points) add(drawn, plain(name), { lat, lon });

  // venue names, found by any word of theirs
  const venues: (Point & { name: string; rated: number })[] = [
    ...list.map((p) => ({ name: plain(p.name), lat: p.lat, lon: p.lon, rated: 1 + Math.log1p(p.reviews ?? 0) })),
    ...Object.entries({ ...map.buildings, ...map.places }).flatMap(([name, points]) => points.slice(0, 1).map(([lat, lon]) => ({ name: plain(name), lat, lon, rated: 3 }))),
  ];
  const holds = new Map<string, number[]>();
  venues.forEach((v, i) => { for (const w of new Set(v.name.split(' '))) (holds.get(w) ?? holds.set(w, []).get(w)!).push(i); });

  const inside = (area: Circle | undefined) => (p: Point) => (area ? km(p, area) <= area.km + 0.5 : km(p, CENTRE) <= 18);

  /** Where a venue of this name may be, each place with its share of all that carry the name. */
  function venue(text: string, area: Circle | undefined): (Point & { share: number })[] {
    const said = plain(text).replace(CUE, '').replace(TAIL, '');
    const tries: [string, number][] = [[said, 1]];
    const rest = said.replace(HEAD, '');
    if (rest !== said && (rest.includes(' ') || /\d/.test(rest))) tries.push([rest, 0.6]);
    const hits: Hit[] = [];
    let exact = false;
    for (const [q, trust] of tries) {
      if (q.length < 3 || GENERIC.has(q) || /^\d+$/.test(q)) continue;
      const words = q.split(' ');
      const rarest = words.map((w) => holds.get(w) ?? []).reduce((a, b) => (b.length < a.length ? b : a));
      for (const i of rarest) {
        const v = venues[i];
        const how = v.name === q ? 1 : v.name.startsWith(`${q} `) ? 0.6 : ` ${v.name} `.includes(` ${q} `) ? 0.3 : 0;
        if (!how || !inside(area)(v)) continue;
        if (how === 1) exact = true;
        hits.push({ lat: v.lat, lon: v.lon, weight: how * trust * v.rated });
      }
      if (hits.length) break;
    }
    // a name carried by hundreds of places, none of them called just that, says nothing
    if (!hits.length || (hits.length > 250 && !exact)) return [];
    const found = clusters(hits, 0.3), total = found.reduce((s, c) => s + c.weight, 0);
    return found.slice(0, 8).map((c) => ({ lat: c.lat, lon: c.lon, share: c.weight / total }));
  }

  return function place(address: string, district: string | null, parts: Part[], current?: Point | null): Answer {
    const of = (type: string) => parts.filter((p) => p.type === type).map((p) => p.text);
    const named = district && Object.hasOwn(districts, district) ? district : Object.keys(districts).find((d) => of('district').some((t) => plain(t).includes(plain(d))));
    const area = named ? districts[named] : undefined;
    const anchors: Anchor[] = [];
    const put = (role: Role, text: string, points: Anchor['points']) => {
      if (points.length && (options.use?.(role) ?? true)) anchors.push({ role, text, weight: options.weight[role], sigma: options.sigma[role], points });
    };

    // the numbers, read against their street: first from the parts in their order, then from the words as written
    const streets = of('street');
    const chain = [...of('house_number'), ...of('hem'), ...of('ngach'), ...of('ngo')];
    let hit: Found | null = null;
    if (streets.length && chain.length) {
      const asked = [...of('house_number').slice(0, 1), ...of('ngo'), ...of('ngach'), ...of('hem')].join(' ');
      for (const a of [address, `${asked} ${streets[0]}`]) {
        const f = numbered.find(a, area);
        if (f && f.precision !== 'street' && (!hit || (hit.precision === 'lane' && f.precision !== 'lane'))) hit = f;
      }
    }
    if (hit) {
      const trust = hit.precision === 'house' ? 1 : hit.precision === 'near' ? 0.8 : 0.6;
      if (options.use?.('numbered') ?? true) anchors.push({ role: 'numbered', text: hit.matched, weight: options.weight.numbered * trust, sigma: options.sigma.numbered, points: [{ lat: hit.lat, lon: hit.lon, share: 1 }] });
    }

    const lines: { points: Point[]; middle: Point }[] = [];
    for (const s of streets) {
      const points = (roads.get(roadName(s)) ?? listedOn.get(roadName(s)) ?? []).filter(inside(area));
      if (!points.length) continue;
      const line = thin(points, 500).map((p) => ({ lat: p.lat, lon: p.lon, share: 1 }));
      lines.push({ points: line, middle: halfway(line) });
      put('street', s, line);
    }
    for (const type of ['building', 'landmark', 'area', 'unknown']) for (const t of of(type)) {
      const cued = /^(gần|gan|đối diện|doi dien|cạnh|canh|sát|sat|sau|cách|cach|ngay)\b/i.test(t.trim()) || of('relation').length > 0;
      // "gần ĐH Công Nghiệp và chợ Nhổn" names two places
      for (const one of t.split(/[,;+&]|\s[-–—]\s|\svà\s/i)) put(type === 'building' && !cued ? 'building' : cued ? 'nearby' : 'venue', one, venue(one, area));
    }
    for (const t of [...of('ward'), ...of('area')]) {
      const name = plain(t).replace(CUE, '').replace(/^(phuong|xa|thi tran|p) /, '');
      const points = (drawn.get(name) ?? wards.get(name) ?? []).filter(inside(area));
      if (!points.length) continue;
      const most = clusters(points.map((p) => ({ lat: p.lat, lon: p.lon, weight: 1 })), 1)[0];
      put('ward', t, [{ lat: most.lat, lon: most.lon, share: 1 }]);
    }

    if (current) put('current', 'the search in use today', [{ lat: current.lat, lon: current.lon, share: 1 }]);

    if (!anchors.some((a) => a.role !== 'ward')) for (const t of [...of('ward'), ...of('area')]) put('venue', t, venue(t, area));

    const district_ = (): Answer => (area ? { lat: area.lat, lon: area.lon, level: 'district', agree: [], anchors } : { lat: null, lon: null, level: 'none', agree: [], anchors });
    if (!anchors.length) return district_();
    // a wrong pin is worse than none: a venue name spread over the city, or a street name in two of its parts, pins nothing alone
    const alone = anchors.every((a) => a.role === 'venue' || a.role === 'nearby');
    if (alone && anchors.every((a) => a.points[0].share < options.minShare)) return district_();
    if (anchors.every((a) => a.role === 'street') && !area && clusters(lines.flatMap((l) => l.points.map((p) => ({ ...p, weight: 1 }))), 1.5).length > 1
      && !lines.some((l) => l.points.every((p) => km(p, l.middle) <= 2.5))) return district_();

    const fits = (a: Anchor, p: Point) => a.points.reduce((best, c) => Math.max(best, c.share * Math.exp(-((km(p, c) / a.sigma) ** 2))), 0);
    let best: Point | null = null, top = -1;
    for (const from of anchors) for (const p of from.points) {
      let score = anchors.reduce((s, a) => s + a.weight * fits(a, p), 0);
      score += 0.001 * from.weight * p.share;
      // along a street with nothing else to go by, its middle
      if (from.role === 'street') score -= 0.0005 * Math.min(...lines.map((l) => km(p, l.middle)));
      if (score > top) { top = score; best = p; }
    }
    const agree = [...new Set(anchors.filter((a) => fits(a, best!) >= 0.3).map((a) => a.role))];
    return { lat: best!.lat, lon: best!.lon, level: 'point', agree, anchors };
  };
}
