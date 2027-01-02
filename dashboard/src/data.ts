/**
 * Sample data. Every post, name and number is made up.
 * Field names, kinds and rules follow the project's extractor and backend.
 *
 * A post is written with its answers inline: {key=value:words in the post}.
 * {2.key=value:words} belongs to the second listing of the post.
 */
export type Kind = "house" | "room" | "shared_bed" | "business" | "wanted" | "roommate" | "other";
export type Status = "Published" | "Review" | "Hidden" | "Expired";
export type Match = "Building" | "Street" | "Area" | "District" | "None";
export type Value = string | number | boolean | null;
export type Seg = { t: string; key?: string; i?: number };
/** `quoted`: the words are in the post. `by`: a person typed it. `raw`: kept as written when no number can be read. */
export type Field = { v: Value; quoted?: boolean; by?: boolean; raw?: string };
export type Listing = {
  id: string;
  f: Record<string, Field>;
  match: Match;
  at?: [number, number];
  status: Status;
  report?: "Rented" | "Wrong" | "Scam" | "Remove";
  blocked?: boolean;
  /** A person put the point on the map: a corrected address no longer moves it. */
  unset?: boolean; picked?: boolean;
  /** The address was changed and not found, so the point is of the earlier one and a person has to look. */
  lost?: boolean;
  /** A person settled it. Only the fact is kept, not when. */
  reviewed?: boolean;
  /** Why the labeller was unsure of the post. */
  doubt?: string;
};
/** `changed`: an update, with what was different. Without it, a sighting after the first is a duplicate. */
export type Seen = { group: number; day: number; time: string; changed?: { key: string; from: Value; to: Value }[] };
export type Post = {
  id: number; day: number; time: string; group: number; photos: number;
  /** Every time it was crawled, newest first. The last one is when it was new. */
  seen: Seen[];
  /** Only on collected posts. `posted` is when it was written, `read` what was read from a post that offers no home. */
  key?: string; url?: string | null; poster?: string | null; posted?: { day: number; time: string } | null; read?: Record<string, unknown>[];
  /** Links the photos are shown from. */
  pics?: string[];
  kind: Kind; waiting?: boolean; failed?: boolean; segs: Seg[]; text: string; listings: Listing[];
  /** Why the labeller was unsure, and that a person has looked. Only a post with no listing needs these two. */
  doubt?: string; checked?: boolean;
};

const NAMES = ["Nhóm mẫu Hoa Sen", "Nhóm mẫu Cây Bàng", "Nhóm mẫu Sông Xanh", "Nhóm mẫu Mái Ngói", "Nhóm mẫu Gió Mùa", "Nhóm mẫu Đèn Lồng", "Nhóm mẫu Cầu Vồng"];
export const KINDS: Record<Kind, string> = {
  room: "Room", house: "House", shared_bed: "Shared bed", business: "Business", wanted: "Wanted", roommate: "Roommate", other: "Other",
};
export const isListing = (k: Kind) => k === "room" || k === "house" || k === "shared_bed";
export const MATCHES: Match[] = ["Building", "Street", "Area", "District", "None"];
export const DISTRICTS = ["Ba Đình", "Hoàn Kiếm", "Đống Đa", "Hai Bà Trưng", "Cầu Giấy", "Tây Hồ", "Thanh Xuân", "Hoàng Mai", "Long Biên", "Hà Đông", "Nam Từ Liêm", "Bắc Từ Liêm", "Thanh Trì", "Gia Lâm", "Đông Anh", "Hoài Đức"];

export type Def = { key: string; label: string; unit?: string; type: "text" | "num" | "money" | "pick"; options?: [Value, string][] };
const yes = (key: string, label: string): Def => ({ key, label, type: "pick", options: [[true, "Yes"], [false, "No"]] });
const D: Record<string, Def> = Object.fromEntries(([
  { key: "address", label: "Address", type: "text" },
  { key: "district", label: "District", type: "pick", options: DISTRICTS.map((d) => [d, d]) },
  { key: "phone", label: "Phone", type: "text" },
  { key: "price_from", label: "Price", unit: "₫", type: "money" },
  { key: "price_to", label: "Price up to", unit: "₫", type: "money" },
  { key: "area_m2", label: "Area", unit: "m²", type: "num" },
  { key: "bedrooms", label: "Bedrooms", type: "num" },
  { key: "bathrooms", label: "Bathrooms", type: "num" },
  { key: "floors", label: "Floors", type: "num" },
  { key: "on_floor", label: "Floor", type: "num" },
  { key: "max_people", label: "Max people", type: "num" },
  { key: "furnishing", label: "Furnishing", type: "pick", options: [["full", "Full"], ["basic", "Basic"], ["empty", "Empty"]] },
  { key: "building", label: "Building", type: "pick", options: [["chung_cu", "Apartment block"], ["ccmn", "Mini apartments"], ["tap_the", "Tập thể"], ["nha_tro", "Boarding house"]] },
  { key: "washer", label: "Washer", type: "pick", options: [["private", "Private"], ["shared", "Shared"]] },
  { key: "car_access", label: "Car", type: "pick", options: [["inside", "Inside"], ["door", "At the door"], ["near", "Nearby"], ["none", "No access"]] },
  { key: "electricity", label: "Electricity", unit: "₫/kWh", type: "money" },
  { key: "water", label: "Water", unit: "₫", type: "money" },
  { key: "internet", label: "Internet", unit: "₫/month", type: "money" },
  { key: "service", label: "Service fee", unit: "₫", type: "money" },
  { key: "water_per", label: "Water per", type: "pick", options: [["m3", "m³"], ["person", "Person"], ["room", "Room"]] },
  { key: "service_per", label: "Service per", type: "pick", options: [["person", "Person"], ["room", "Room"], ["m2", "m²"]] },
  { key: "deposit_months", label: "Deposit", unit: "months", type: "num" },
  { key: "pay_months", label: "Paid every", unit: "months", type: "num" },
  { key: "available", label: "Free from", type: "text" },
  { key: "use", label: "Use", type: "pick", options: [["office", "Office"], ["shop", "Shop"], ["warehouse", "Warehouse"], ["any", "Any"]] },
  { key: "parking_fee", label: "Parking fee", unit: "₫/month", type: "money" },
  { key: "contract_months", label: "Contract", unit: "months", type: "num" },
  { key: "layout", label: "Layout", type: "text" },
  { key: "tenants", label: "Only for", type: "pick", options: [["family_only", "Families"], ["female_only", "Women"], ["male_only", "Men"]] },
  yes("balcony_or_yard", "Balcony or yard"), yes("free_hours", "Free hours"), yes("foreigners", "Foreigners"), yes("electric_bikes", "Electric bikes"), yes("business_use", "Business use"), yes("state_price", "State prices"),
  yes("private_bathroom", "Private bathroom"), yes("private_kitchen", "Private kitchen"), yes("lease_takeover", "Lease takeover"), yes("short_stay", "Short stay"), yes("landlord_free", "No shared landlord"), yes("pets", "Pets"),
  yes("loft", "Loft"), yes("negotiable", "Negotiable"), yes("elevator", "Elevator"), yes("motorbike_parking", "Motorbike parking"),
] as Def[]).map((d) => [d.key, d]));
const pick = (s: string) => s.split(" ").map((k) => D[k]);
const room = pick("price_from price_to address district phone area_m2 bedrooms bathrooms furnishing building on_floor max_people washer private_bathroom landlord_free pets loft negotiable electricity water internet layout balcony_or_yard elevator motorbike_parking free_hours electric_bikes foreigners tenants water_per service service_per state_price deposit_months pay_months available private_kitchen parking_fee contract_months lease_takeover short_stay");
export const FIELDS: Record<Kind, Def[]> = {
  room, shared_bed: room.filter((d) => !["bedrooms", "loft", "building"].includes(d.key)),
  house: pick("price_from address district phone area_m2 floors bedrooms bathrooms furnishing car_access motorbike_parking elevator negotiable price_to on_floor layout balcony_or_yard business_use tenants washer private_bathroom landlord_free pets electric_bikes foreigners free_hours max_people building electricity water water_per internet service service_per state_price deposit_months pay_months available parking_fee contract_months lease_takeover short_stay"),
  business: [], wanted: [], roommate: [], other: [],
};

/** The fields of a home: those of its kind, and any other one the post states. */
export const defsFor = (kind: Kind, l: Listing): Def[] => [...FIELDS[kind], ...Object.keys(l.f).flatMap((k) => (D[k] && !FIELDS[kind].includes(D[k]) ? [D[k]] : []))];
/** Names of what only posts with no home carry. */
const MORE: Record<string, string> = { phones: "Phone", budget: "Budget", wanted_areas: "Areas wanted", looking_for: "Looking for", people: "People" };
/** What was read from a post that offers no home, as name and value. */
export const readRows = (u: Record<string, unknown>): [string, string][] => Object.entries(u).flatMap(([k, v]): [string, string][] => {
  if (v === null || v === undefined || v === "" || k === "type" || k === "extra" || (Array.isArray(v) && !v.length)) return [];
  const d = D[k], amount = (n: unknown) => (typeof n === "number" ? money(n) : String(n));
  const said = typeof v === "boolean" ? (v ? "Yes" : "No") : Array.isArray(v) ? v.join(", ")
    : typeof v === "object" ? [(v as { from?: unknown }).from, (v as { to?: unknown }).to].map((n) => (n == null ? "" : amount(n))).join(" – ").trim()
      : d?.options?.find((o) => o[0] === v)?.[1] ?? (d?.type === "money" ? amount(v) : String(v));
  return [[d?.label ?? MORE[k] ?? k, said]];
});

/** Measured on the labelled posts: [field, listings that state it %, right, of]. */
export const QUALITY: Record<"Room" | "House", [string, number, number, number][]> = {
  Room: [["Address", 96, 75, 89], ["Phone", 86, 77, 85], ["Price", 84, 62, 74], ["Furnishing", 78, 51, 69], ["District", 43, 34, 40], ["Area", 36, 29, 32], ["Washer", 27, 19, 21], ["Private bathroom", 24, 16, 20], ["Floor", 15, 8, 12], ["Bathrooms", 14, 4, 13], ["Electricity", 12, 4, 7], ["Internet", 7, 2, 5]],
  House: [["Address", 98, 24, 24], ["Phone", 95, 23, 23], ["Price", 93, 22, 22], ["Area", 89, 23, 23], ["Floors", 88, 21, 22], ["Bedrooms", 82, 20, 21], ["Furnishing", 79, 18, 19], ["District", 70, 19, 19], ["Bathrooms", 66, 19, 19], ["Car", 35, 10, 10], ["Negotiable", 10, 3, 3], ["Motorbike parking", 10, 1, 1]],
};

/* ------------------------------------------------------------------ rules */

/**
 * Why a listing is doubtful and waits for a person. For now only a missing location or price.
 * A later check adds its own line here. `must`: it cannot go on the site until this is fixed.
 */
export const CHECKS: { reason: string; field: string; must: boolean; fails: (l: Listing) => boolean }[] = [
  { reason: "No location", field: "match", must: true, fails: (l) => l.match === "None" || !!l.lost },
  { reason: "No price", field: "price_from", must: false, fails: (l) => l.f.price_from?.v == null },
  { reason: "Unclear", field: "doubt", must: false, fails: (l) => !!l.doubt && !l.reviewed },
];
export const doubts = (l: Listing) => CHECKS.filter((c) => c.fails(l));
export const canPublish = (l: Listing) => !doubts(l).some((c) => c.must);
export const has = (l: Listing, reason: string) => doubts(l).some((c) => c.reason === reason);
export type Queue = "Doubtful" | "Reported" | "Hidden";
export const queueOf = (l: Listing): Queue | null =>
  l.status === "Hidden" ? "Hidden" : l.report ? "Reported" : l.status === "Review" ? "Doubtful" : null;
export const whyOf = (l: Listing) =>
  l.status === "Hidden" ? (l.blocked ? "Blocked number" : "Hidden")
    : l.report ? (l.report === "Remove" ? "Removal request" : `Reported: ${l.report.toLowerCase()}`)
      : l.status === "Review" ? doubts(l).map((c) => (c.field === "doubt" ? l.doubt : c.reason)).join(", ") || "Fixed" : l.status;
/** A post with no home that the labeller was unsure of, until a person has looked. */
export const unsure = (p: Post) => !!p.doubt && !p.checked && !p.listings.length;

/* ----------------------------------------------------------------- posts */

const read = (s: string): Value => (s === "true" ? true : s === "false" ? false : s !== "" && !isNaN(+s) ? +s : s);
type Opt = Partial<Omit<Listing, "f" | "id">> & { add?: Record<string, Value>; photos?: number; waiting?: boolean; failed?: boolean };
/** Stands in for the locator: finds a street by name, or nothing. A wrong point is worse than none. */
export const locate = (address: string) => { const s = plain(address); const k = Object.keys(AT).find((n) => s.includes(plain(n))); return k ? AT[k] : undefined; };
export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
let ids = 0;
function post(day: number, time: string, group: number, kind: Kind, src: string, o: Opt = {}): Post {
  const segs: Seg[] = [];
  let at = 0;
  const found: { i: number; key: string; v: Value; raw: string }[] = [];
  for (const m of src.matchAll(/\{(?:(\d)\.)?(\w+)=([^:}]*):([^}]*)\}/g)) {
    if (m.index > at) segs.push({ t: src.slice(at, m.index) });
    const i = m[1] ? +m[1] - 1 : -1;
    segs.push({ t: m[4], key: m[2], i });
    found.push({ i, key: m[2], v: m[3] === "" ? m[4] : read(m[3]), raw: m[4] });
    at = m.index + m[0].length;
  }
  if (at < src.length) segs.push({ t: src.slice(at) });
  const id = ++ids, n = isListing(kind) ? Math.max(1, ...found.map((x) => x.i + 1)) : 0;
  const listings = Array.from({ length: n }, (_, i): Listing => {
    const f: Listing["f"] = {};
    for (const x of found) if (x.i === -1 || x.i === i) f[x.key] = x.v === "hidden" ? { v: null, raw: x.raw, quoted: true } : { v: x.v, quoted: true };
    for (const k in o.add) f[k] = { v: o.add[k] };
    const at = f.address ? locate(String(f.address.v)) : undefined;
    const l: Listing = { id: `${id}-${i}`, f, at, match: at ? o.match ?? "Street" : "None", status: "Review", report: o.report, blocked: o.blocked };
    l.status = o.status ?? (l.blocked ? "Hidden" : doubts(l).length ? "Review" : "Published");
    return l;
  });
  return { id, day, time, group, kind, segs, text: segs.map((s) => s.t).join(""), photos: o.photos ?? 4, seen: [{ group, day, time }], waiting: o.waiting, failed: o.failed, listings };
}

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const any = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
/** Rough street positions for the sample. */
export const AT: Record<string, [number, number]> = { "Khương Trung": [20.9975, 105.8165], "Nguyễn Trãi": [20.9945, 105.8075], "Tam Trinh": [20.9835, 105.8665], "Định Công": [20.983, 105.8325], "Minh Khai": [20.9965, 105.8605], "Bạch Mai": [21.0025, 105.8505], "Xuân Thủy": [21.0365, 105.7825], "Trần Thái Tông": [21.0345, 105.7895], "Chùa Láng": [21.0235, 105.8045], "Thái Hà": [21.0125, 105.8205], "Mễ Trì": [21.0065, 105.7785], "Phùng Khoang": [20.987, 105.7935], "Đại học Thủy Lợi": [21.0075, 105.8245] };
const PLACES = [["Khương Trung", "Thanh Xuân"], ["Nguyễn Trãi", "Thanh Xuân"], ["Tam Trinh", "Hoàng Mai"], ["Định Công", "Hoàng Mai"], ["Minh Khai", "Hai Bà Trưng"], ["Bạch Mai", "Hai Bà Trưng"], ["Xuân Thủy", "Cầu Giấy"], ["Trần Thái Tông", "Cầu Giấy"], ["Chùa Láng", "Đống Đa"], ["Thái Hà", "Đống Đa"], ["Mễ Trì", "Nam Từ Liêm"], ["Phùng Khoang", "Hà Đông"]];
const tr = (p: number) => (p % 1 ? `${Math.floor(p)}tr${Math.round((p % 1) * 10)}` : `${p}tr`);
const cash = (p: number) => `{price_from=${Math.round(p * 1e6)}:${tr(p)}}`;
const tel = () => `{phone=:09xx xxx ${100 + Math.floor(rnd() * 900)}}`;
function auto(day: number, time: string): Post {
  const [st, d] = any(PLACES), g = Math.floor(rnd() * 7), p = 2.5 + Math.floor(rnd() * 8) / 2, m = 16 + Math.floor(rnd() * 20), r = rnd();
  const dist = rnd() < 0.5 ? `, {district=:${d}}` : "", o = { photos: Math.floor(rnd() * 7) };
  // As often as in the labelled posts: 16% of rooms and 7% of houses give no price, 4% and 2% no address.
  const house = r >= 0.19 && r < 0.37, ask = rnd() < (house ? 0.07 : 0.16), lost = rnd() < (house ? 0.02 : 0.04), noPrice = any(["giá liên hệ", "giá ib em", "giá sinh viên", "{price_from=hidden:3tr mấy}"]);
  const cost = (x: number) => (ask ? noPrice : cash(x)), place = (words: string) => (lost ? any(["gần trường", "ngõ rộng gần chợ", "{address=:ngõ 12 gần hồ}"]) : `{address=:${words} ${st}}${dist}`);
  if (r < 0.1) return post(day, time, g, "wanted", `Em cần tìm phòng khu vực ${st}, tài chính tầm ${tr(p)}, 2 người ở. Ai có phòng nhắn em với ạ`, { photos: 0 });
  if (r < 0.15) return post(day, time, g, "other", any(["Nhận chuyển nhà trọn gói, xe tải nhỏ, có bốc xếp hai đầu", "Thanh lý tủ lạnh mini và bàn học, qua xem trực tiếp", "Nhận nấu cơm tháng cho sinh viên, giao tận phòng"]), { photos: 2 });
  if (r < 0.19) return post(day, time, g, "business", `Cho thuê mặt bằng ${m + 20}m2 mặt phố ${st}, phù hợp cửa hàng, văn phòng. Giá ${Math.round(p * 6)}tr`, o);
  if (r < 0.37) { const fl = 3 + Math.floor(rnd() * 3); return post(day, time, g, "house", `Cho thuê nhà nguyên căn ${place("ngõ phố")}. {area_m2=${m + 14}:${m + 14}m2} x {floors=${fl}:${fl} tầng}, {bedrooms=${fl}:${fl} ngủ}, {bathrooms=${fl - 1}:${fl - 1} vệ sinh}, ${any(["{furnishing=basic:đồ cơ bản}", "{furnishing=full:full nội thất}"])}${rnd() < 0.4 ? ", {car_access=door:ô tô đỗ cửa}" : ""}. ${cost(p * 4)}. LH ${tel()}`, o); }
  if (r < 0.43) return post(day, time, g, "shared_bed", `Còn giường trống phòng ở ghép ${place("phố")}, {washer=shared:máy giặt chung}, giờ giấc tự do. ${cost(1.5)}. LH ${tel()}`, o);
  return post(day, time, g, "room", any([
    `Phòng {private_bathroom=true:khép kín} {area_m2=${m}:${m}m2} tại ${place("ngõ phố")}, {furnishing=full:full đồ}, ${cost(p)}, {electricity=3800:điện 3k8}. LH ${tel()}`,
    `{building=ccmn:CCMN} ${place("phố")}, có {loft=true:gác xép}, {furnishing=basic:điều hoà nóng lạnh}, {landlord_free=true:không chung chủ}. ${cost(p)}. ${tel()}`,
    `Cho thuê căn {bedrooms=1:1N1K} {area_m2=${m + 12}:${m + 12}m2} ${place("phố")}, {on_floor=4:tầng 4}, {washer=private:máy giặt riêng}, {furnishing=full:đủ đồ chỉ việc xách vali vào ở}. ${cost(p + 3)}, liên hệ ${tel()}`,
    `Phòng trọ ${place("gần phố")} cho sinh viên, ${cost(p)}, {water=100000:nước 100k}/người, {internet=100000:mạng 100k}. LH ${tel()}`,
  ]), o);
}

const special: Post[] = [
  post(0, "14:52", 0, "room", `Phòng studio {area_m2=28:28m2} tại {address=:ngõ phố Khương Trung}, {district=:Thanh Xuân}. {furnishing=full:Full đồ}, {washer=private:máy giặt riêng}, ban công thoáng.\nGiá {price_from=4500000:4tr5}. LH {phone=:09xx xxx 214}`, { waiting: true, photos: 6 }),
  post(0, "14:47", 3, "room", `Cho thuê phòng gần trường, {private_bathroom=true:vskk}, {price_from=3200000:3tr2}/tháng, giờ giấc tự do. LH {phone=:09xx xxx 830}`, { waiting: true }),
  post(0, "14:39", 1, "room", `Phòng {area_m2=24:24m2} {address=:phố Mễ Trì}, {furnishing=full:full đồ}, {price_from=4000000:4tr}. LH {phone=:09xx xxx 385}`, { failed: true, photos: 5 }),
  post(0, "14:31", 0, "room", `TRỐNG SẴN 3 PHÒNG, {furnishing=full:full nội thất}, {landlord_free=true:không chung chủ}\n1. {1.address=:Phố Trần Thái Tông}, {1.area_m2=25:25m2}, {1.price_from=4800000:4tr8}\n2. {2.address=:Ngõ phố Xuân Thủy}, {2.bedrooms=1:1N1K}, {2.area_m2=38:38m2}, giá liên hệ\n3. Phòng gần trường, {3.loft=true:gác xép}, {3.price_from=3900000:3tr9}\nLH {phone=:09xx xxx 562}`, { photos: 9 }),
  post(0, "14:18", 5, "room", `Phòng trọ {area_m2=20:20m2} {private_bathroom=true:khép kín}, {furnishing=basic:điều hoà nóng lạnh}, để xe miễn phí.\nGiá {price_from=2800000:2tr8}, {electricity=3500:điện 3k5}. LH {phone=:09xx xxx 447}`, { photos: 3 }),
  post(0, "13:56", 6, "room", `{building=ccmn:Chung cư mini} {address=:phố Nguyễn Trãi}, {on_floor=5:tầng 5}, {furnishing=full:full đồ}.\nGiá {price_from=hidden:5x}, ở {max_people=3:tối đa 3 người}. Zalo {phone=:09xx xxx 105}`, {}),
  post(0, "13:40", 0, "house", `Cho thuê {negotiable=true:(có thương lượng)} nhà nguyên căn {address=:ngõ phố Minh Khai}, {district=:Hai Bà Trưng}.\n{area_m2=45:45m2} x {floors=4:4 tầng}, {bedrooms=4:4 ngủ}, {bathrooms=3:3 WC}, {furnishing=basic:đồ cơ bản}, {car_access=near:ô tô đỗ gần}.\nGiá {price_from=16000000:16tr}. LH {phone=:09xx xxx 991}`, { photos: 8 }),
  post(0, "13:22", 1, "room", `Pass phòng gấp trước tết {address=:phố Bạch Mai}, {price_from=3000000:3tr}, {pets=true:nuôi được mèo}. Ib em`),
  post(0, "12:58", 4, "shared_bed", `Ký túc xá {address=:gần Đại học Thủy Lợi}, giường tầng, {washer=shared:máy giặt chung}, {electricity=0:miễn phí điện} nước.\n{price_from=1400000:1tr4}/tháng. LH {phone=:09xx xxx 318}`, { match: "Area" }),
  post(0, "12:35", 2, "room", `Phòng {address=:ngõ phố Tam Trinh}, {area_m2=22:22m2}, {price_from=2600000:2tr6} đến {price_to=3400000:3tr4}, {pets=false:không nuôi chó mèo}. LH {phone=:09xx xxx 776}`, { report: "Rented" }),
  post(0, "11:49", 3, "room", `Studio {address=:phố Thái Hà}, {district=:Đống Đa}, {area_m2=30:30m2}, {furnishing=full:full đồ}, {price_from=6500000:6tr5}. LH {phone=:09xx xxx 640}`, { report: "Remove" }),
  post(0, "11:20", 6, "room", `Phòng siêu rẻ {address=:phố Khương Trung}, {furnishing=full:full nội thất cao cấp}, {price_from=1200000:1tr2}. Chuyển khoản giữ chỗ trước, LH {phone=:09xx xxx 000}`, { blocked: true }),
  post(0, "10:44", 1, "house", `Nhà riêng 5 tầng khu vực gần hồ, {floors=5:5 tầng}, {bedrooms=6:6 ngủ}, {elevator=true:có thang máy}, {car_access=inside:ô tô vào nhà}. Giá {price_from=35000000:35tr}. LH {phone=:09xx xxx 253}`, { photos: 7 }),
];
const rest: Post[] = [];
const PER_DAY = [6, 21, 17, 24, 19, 14, 22, 26, 18, 15, 23, 20, 16, 19];
PER_DAY.forEach((n, day) => {
  const t = Array.from({ length: n }, () => (day === 0 ? 6 + Math.floor(rnd() * 4) : 6 + Math.floor(rnd() * 17)) * 60 + Math.floor(rnd() * 60)).sort((a, b) => b - a);
  t.forEach((x) => rest.push(auto(day, `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`)));
});
/** Older posts, past 30 days. */
const old = Array.from({ length: 9 }, (_, i) => { const p = auto(31 + i, "09:30"); return p; });

/* ----------------------------------------------------- groups and accounts */

/** `user` is c_user, the account's own number. The rest of its cookie is checked and then dropped, never kept in this page. */
/** One round of reading the groups. `held`: the groups left out, and why. */
export type Visit = { at: number; /** When it was over. */ ended?: number; running: boolean; added: number; held: string[]; error?: import("../../backend/src/shared/detail.ts").Detail };
/** One thing that happened while collecting. `more` are further lines of the same thing, `raw` what Facebook or the reader said. */
export type LogEntry = { at: number; type: "start" | "group" | "held" | "end" | "error"; /** The visit it belongs to: when that began. */ session?: number; account?: string; group?: string; text: string; raw?: string; more?: string[]; /** Posts new to us. */ added?: number; /** The group is still being read. */ running?: boolean };
export type Account = { id: number; name: string; on: boolean; user: string; /** Minutes it may read in one visit. Left out: no limit. */ timeout?: number; /** The machine of the Machines page it is tied to. While tied it does not crawl. */ machine?: string };
export type Folder = { id: number; name: string };
/** `gone`: removed from collection. It stays so that its posts keep their group. */
export type Group = { /** Only on a group of collected posts: how they name it. */ key?: string; id: number; name: string; link: string; /** Facebook's number for the group. The crawler skips a group without it. */ fid: string; on: boolean; owner: number | null; folder: number | null; gone?: boolean };

export const groupName = (id: number) => db.groups.find((g) => g.id === id)?.name ?? "";
export const liveGroups = () => db.groups.filter((g) => !g.gone);
/** The account that reads a group, or null when none can. */
export function reader(g: Group): Account | "turn" | null {
  if (db.strategy === "Round robin") return db.accounts.some((a) => a.on && !a.machine) ? "turn" : null;
  const a = db.accounts.find((x) => x.id === (db.strategy === "Single" ? db.single : g.owner));
  return a?.on && !a.machine ? a : null;
}
/** Ties an account to a machine, or to none. One account for a machine: a machine already taken is refused. */
export function linkMachine(id: number, machine: string | null) {
  const a = db.accounts.find((x) => x.id === id);
  if (!a || (machine && db.accounts.some((x) => x.id !== id && x.machine === machine))) return false;
  if (machine) a.machine = machine; else delete a.machine;
  return true;
}
/** The groups a filter covers, or null for all. A filter whose folder or group no longer exists covers all. */
export function scopeIds(scope = db.scope): Set<number> | null {
  const [kind, id] = [scope[0], +scope.slice(2)];
  if (kind === "f" && db.folders.some((f) => f.id === id)) return new Set(db.groups.filter((g) => g.folder === id).map((g) => g.id));
  if (kind === "g" && liveGroups().some((g) => g.id === id)) return new Set([id]);
  return null;
}
/** A merged post belongs to every group it was posted in. */
export const inScope = (p: Post, ids: Set<number> | null) => !ids || p.seen.some((s) => ids.has(s.group));

/** Rows as shown. A closed folder stands for the groups inside it. */
export type RowRef = { key: string; ids: number[] };
export function between(rows: RowRef[], a: string, b: string) {
  const i = rows.findIndex((r) => r.key === a), j = rows.findIndex((r) => r.key === b);
  return i < 0 || j < 0 ? rows[j]?.ids ?? [] : rows.slice(Math.min(i, j), Math.max(i, j) + 1).flatMap((r) => r.ids);
}

/** The part of a group link that names the group, or null when it is not one. A bare number counts. */
export const slugOf = (s: string) => s.trim().match(/^(?:https?:\/\/)?(?:[\w-]+\.)?(?:facebook|fb)\.com\/groups\/([\w.-]+)/i)?.[1] ?? s.trim().match(/^\d{6,}$/)?.[0] ?? null;
export type GroupInput = { link: string; name: string; fid: string };
/** One pasted line for each group: a link, then a name if there is one. */
export const readLines = (text: string): GroupInput[] => text.split("\n").map((x) => x.trim()).filter(Boolean).map((x) => { const [, link, name] = x.match(/^(\S+)(?:\s+(.+))?$/)!; return { link, name: name ?? "", fid: "" }; });
/** SAMPLE. Stands in for asking Facebook for a group's name and number: it sends nothing and makes both up. */
export function lookUp(slug: string) {
  let n = 7;
  for (const c of slug.toLowerCase()) n = (n * 31 + c.charCodeAt(0)) % 1e9;
  return { name: `Nhóm mẫu ${n % 1000}`, fid: /^\d+$/.test(slug) ? slug : `9${String(n).padStart(14, "0")}` };
}
/** What stops a group from being saved, or "". `self` is the group being edited. */
export function groupProblem(x: GroupInput, self: number | null = null) {
  const slug = slugOf(x.link), fid = x.fid.trim();
  if (!slug) return "Not a group link";
  if (fid && !/^\d+$/.test(fid)) return "ID is numbers only";
  const nums = [slug.toLowerCase(), fid].filter(Boolean);
  return liveGroups().some((g) => g.id !== self && [g.link.toLowerCase(), g.fid].some((v) => v && nums.includes(v))) ? "Already in the list" : "";
}
/** Adds a group, or changes the one being edited. A removed group with the same link comes back with its posts. */
export function saveGroup(x: GroupInput, self: number | null = null): number | null {
  if (groupProblem(x, self)) return null;
  const link = slugOf(x.link)!, fid = x.fid.trim() || (/^\d+$/.test(link) ? link : ""), name = x.name.trim() || link;
  const old = db.groups.find((g) => (self === null ? g.gone && (g.link.toLowerCase() === link.toLowerCase() || (!!fid && g.fid === fid)) : g.id === self));
  if (old) { Object.assign(old, { link, fid, name }, old.gone && { gone: false, on: true }); return old.id; }
  const id = Math.max(-1, ...db.groups.map((g) => g.id)) + 1;
  db.groups.push({ id, name, link, fid, on: true, owner: db.accounts.find((a) => a.on)?.id ?? null, folder: null });
  return id;
}
/** Why an enabled group is not read, or "". */
export const heldBack = (g: Group) => (!g.fid ? "Skipped, no ID" : !reader(g) ? "Paused, no account can read it" : "");

/** Checks a pasted Cookie header the way the crawler needs it: c_user and xs must be there. */
export function readCookie(text: string): { user: string; problem: string } {
  const jar = new Map(text.trim().replace(/^cookie:\s*/i, "").replace(/^['"]|['"]$/g, "").split(";").map((x) => { const i = x.indexOf("="); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }));
  const user = jar.get("c_user") ?? "", missing = ["c_user", "xs"].filter((k) => !jar.get(k));
  return { user, problem: missing.length ? `${missing.join(" and ")} missing` : /^\d+$/.test(user) ? "" : "c_user is numbers only" };
}
/** An edited account keeps its login when the cookie is left empty. */
export function accountProblem(name: string, cookie: string, self: number | null = null) {
  const n = name.trim(), others = db.accounts.filter((a) => a.id !== self);
  if (!n) return "Name missing";
  if (others.some((a) => plain(a.name) === plain(n))) return "Name already used";
  if (self !== null && !cookie.trim()) return "";
  const { user, problem } = readCookie(cookie), same = others.find((a) => a.user === user);
  return problem || (same ? `Same login as ${same.name}` : "");
}
export function saveAccount(name: string, cookie: string, self: number | null = null, timeout = -1) {
  if (accountProblem(name, cookie, self)) return false;
  const old = db.accounts.find((a) => a.id === self), user = readCookie(cookie).user;
  const limit = timeout > 0 ? { timeout } : {};
  if (old) { old.name = name.trim(); if (user) old.user = user; delete old.timeout; Object.assign(old, limit); return true; }
  const id = Math.max(0, ...db.accounts.map((a) => a.id)) + 1;
  db.accounts.push({ id, name: name.trim(), on: true, user, ...limit });
  db.single ??= id;
  return true;
}
/** Its groups are left without an account, so they wait until another is chosen. */
export function removeAccount(id: number) {
  db.accounts = db.accounts.filter((a) => a.id !== id);
  db.groups.forEach((g) => { if (g.owner === id) g.owner = null; });
  if (db.single === id) db.single = null;
}
export function addFolder(name = "New folder") {
  const id = Math.max(0, ...db.folders.map((f) => f.id)) + 1;
  db.folders.push({ id, name });
  return id;
}
/** The groups inside stay, outside any folder. */
export function removeFolder(id: number) {
  db.folders = db.folders.filter((f) => f.id !== id);
  db.groups.forEach((g) => { if (g.folder === id) g.folder = null; });
}
/** Runs a change to groups, folders or accounts. The function it returns puts back only what that change touched. */
export function undoable(f: () => void) {
  const keys = ["accounts", "folders", "groups"] as const, copy = () => structuredClone(keys.map((k) => db[k] as { id: number }[]));
  const before = copy(), single = db.single;
  f();
  const after = copy(), moved = db.single !== single;
  return () => {
    keys.forEach((k, n) => {
      let list = db[k] as { id: number }[];
      for (const now of after[n]) if (!before[n].some((x) => x.id === now.id)) list = list.filter((x) => x.id !== now.id);
      before[n].forEach((was, i) => {
        if (JSON.stringify(was) === JSON.stringify(after[n].find((x) => x.id === was.id))) return;
        const at = list.findIndex((x) => x.id === was.id);
        list = at < 0 ? [...list.slice(0, i), was, ...list.slice(i)] : list.map((x) => (x.id === was.id ? was : x));
      });
      (db[k] as { id: number }[]) = list;
    });
    if (moved) db.single = single;
  };
}

/* ----------------------------------------------------------------- store */

export const db = {
  posts: [] as Post[],
  /** Deleted posts, kept for a week. `skew` is how far this device's clock is from the serving computer's. */
  trash: [] as { post: Post; at: number }[],
  skew: 0,
  blocked: new Set<string>(["09xx xxx 000"]),
  auto: true,
  collecting: false,
  /** Whether the list shows the photos themselves. A post opened always does. */
  thumbs: false,
  /** What the last visit to the groups did. Written by the computer that serves the page. */
  visit: null as Visit | null,
  /** Accounts Facebook refused, by their number, until a check finds they read again. Written by the computer that serves the page. */
  refused: {} as Record<string, { at: number; why: string }>,
  /** What happened while collecting, oldest first. Written by the computer that serves the page. */
  log: [] as LogEntry[],
  /** The posts are collected ones, not made up. */
  real: false,
  /** Reason the review queue is narrowed to. Empty shows all. */
  why: "",
  strategy: "Assigned" as "Single" | "Round robin" | "Assigned",
  accounts: [{ id: 1, name: "one", on: true, user: "100000000000001" }, { id: 2, name: "two", on: true, user: "100000000000002" }] as Account[],
  /** The account that reads every group when the strategy is Single. */
  single: 1 as number | null,
  folders: [{ id: 1, name: "General" }, { id: 2, name: "Students" }] as Folder[],
  groups: NAMES.map((name, id): Group => ({ id, name, link: `sample-${id + 1}`, fid: `90000000000000${id + 1}`, on: true, owner: [1, 1, 2, 1, 2, 2, 2][id], folder: [1, 1, 2, 2, 1, 2, null][id] })),
  /** What the pages are narrowed to: "all", "f:<folder>" or "g:<group>". */
  scope: "all",
  stop: { known: 3, minutes: 5, posts: 100, age: 3 },
  /** Minutes between two visits. */
  every: 180, from: 6, to: 24, expire: 30,
  /** Seconds of rest after a visit ends before the next; 0 for none. */
  gap: 0,
  /** Which version each module uses. See modules.ts. */
  modules: {} as Record<string, string>,
  /** The error whose details are open. */
  shown: null as import("../../backend/src/shared/detail.ts").Detail | null,
  /** Why the collected posts could not be shown, said once the page is up. */
  problem: null as import("../../backend/src/shared/detail.ts").Detail | null,
};

/** Takes in one post. The same words again is a repost: it joins the first one, moves its date forward and revives it if expired. */
function take(p: Post) {
  const same = db.posts.find((x) => plain(x.text).replace(/\s+/g, " ") === plain(p.text).replace(/\s+/g, " "));
  if (!same) return void db.posts.push(p);
  same.seen = [...same.seen, ...p.seen].sort((a, b) => a.day - b.day || b.time.localeCompare(a.time));
  Object.assign(same, same.seen[0]);
}
/** Published listings expire, counted from their newest post. Hidden ones never come back by themselves. */
export function age() {
  for (const p of db.posts) for (const l of p.listings) {
    if (l.status === "Published" && (p.posted ?? p).day > db.expire) l.status = "Expired";
    else if (l.status === "Expired" && (p.posted ?? p).day <= db.expire) l.status = doubts(l).length ? "Review" : "Published";
  }
}
/** Runs after an edit: a published listing that lost its price or location goes back to review. */
export const recheck = (l: Listing) => { if (l.status === "Published" && doubts(l).length) l.status = "Review"; };
/** The model picks the wrong kind for some posts. A post moved to a listing kind starts with one empty listing. */
export function setKind(p: Post, k: Kind) {
  p.kind = k;
  if (!isListing(k)) p.listings = [];
  else if (!p.listings.length) addListing(p);
  else p.listings.forEach(recheck);
}
export function addListing(p: Post) {
  p.listings.push({ id: `${p.id}-${p.listings.length}`, f: {}, match: "None", status: "Review" });
}
/** The clock. Days count back from here. The sample's stands still. */
export let NOW = "15:00";
let today = new Date(2026, 11, 31);
export const setToday = (day: string, time: string) => { const [y, m, d] = day.split("-").map(Number); today = new Date(y, m - 1, d); NOW = time; };
export const dayOf = (d: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - d);
/** The last days, or 0 for the last three hours. */
export type Range = 0 | 1 | 7 | 14;
export const inRange = (s: { day: number; time: string }, r: Range) => (r ? s.day < r : s.day === 0 && s.time >= `${String(+NOW.slice(0, 2) - 3).padStart(2, "0")}:00`);
/**
 * What was crawled in a time range. New: never seen before. Update: seen again with something changed.
 * Duplicate: seen again with nothing new.
 */
export function collected(range: Range, ids: Set<number> | null = null) {
  let total = 0, fresh = 0, updates = 0;
  for (const p of db.posts) p.seen.forEach((s, i) => {
    if (!inRange(s, range) || (ids && !ids.has(s.group))) return;
    total++;
    if (i === p.seen.length - 1) fresh++;
    else if (s.changed) updates++;
  });
  return { total, fresh, updates, copies: total - fresh - updates };
}
/** Posts a person settled. */
export const reviewedPosts = (ids: Set<number> | null = null) => db.posts.filter((p) => inScope(p, ids) && p.listings.some((l) => l.reviewed)).length;
/** Minutes spent reading groups, not clock time. Sample: six visits a day, two to five minutes each. */
export function crawlMinutes(range: Range, ids: Set<number> | null = null) {
  let sum = 0;
  for (const g of db.groups) if (!ids || ids.has(g.id)) for (let day = 0; day < (range || 1); day++) sum += (2 + ((g.id * 7 + day * 3) % 4)) * (range === 0 ? 1 : day === 0 ? 3 : 6);
  return sum;
}
/** One bar of the listings chart: listings by how they stand, and the posts that nothing has processed. */
export function tally(ps: Post[]) {
  const n = (s: string) => ps.filter((p) => !p.waiting).flatMap((p) => p.listings).filter((l) => l.status === s).length;
  return { posts: ps.length, waiting: ps.filter((p) => p.waiting).length, live: n("Published"), held: n("Review"), hidden: n("Hidden") };
}
/** The chart by day, oldest first. */
export const byDay = (posts: Post[], days = 14) => Array.from({ length: days }, (_, i) => days - 1 - i).map((d) => ({ d, ...tally(posts.filter((p) => p.day === d)) }));
/** The value a field had before its latest update. */
export const before = (p: Post, key: string) => p.seen.find((s) => s.changed?.some((c) => c.key === key))?.changed!.find((c) => c.key === key)!.from;
const copy = (p: Post, group: number, day: number, time: string): Post => ({ ...p, id: ++ids, group, day, time, seen: [{ group, day, time }] });
const house = special.find((p) => p.kind === "house")!;
[...special, ...rest, ...old, copy(house, 4, 2, "19:05"), copy(house, 6, 5, "08:12"), copy(old[2], 3, 4, "20:40"), ...rest.filter((_, i) => i % 23 === 5).map((p) => copy(p, (p.group + 2) % 7, Math.min(13, p.day + 2), p.time))].forEach(take);
/** Sample updates: the same post read again with a new price. The text shown is the newest. */
db.posts.filter((p) => p.listings.length === 1 && p.listings[0].status === "Published" && !p.listings[0].f.price_to && p.day > 0 && p.day < 14).forEach((p, i) => {
  if (i % 9 !== 4) return;
  const to = p.listings[0].f.price_from.v as number, from = Math.round((to * (i % 2 ? 1.1 : 0.9)) / 1e5) * 1e5;
  p.seen = [{ group: p.group, day: Math.max(0, p.day - 1 - (i % 3)), time: "08:10", changed: [{ key: "price_from", from, to }] }, ...p.seen];
  Object.assign(p, { day: p.seen[0].day, time: p.seen[0].time });
});
age();
db.posts.forEach((p, i) => { const l = p.listings[0]; if (l?.status === "Published" && i % 8 === 3) l.reviewed = true; });
db.posts.sort((a, b) => a.day - b.day || b.time.localeCompare(a.time));

let version = 0;
const subs = new Set<() => void>();
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const snapshot = () => version;
export const change = (f: () => void) => { f(); version++; subs.forEach((s) => s()); };
export const all = () => db.posts.flatMap((post) => (post.waiting || post.failed ? [] : post.listings.map((l) => ({ post, l }))));
export const process = () => change(() => db.posts.forEach((p) => { p.waiting = false; }));
export const dayName = (d: number) => dayOf(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const when = (p: { day: number; time: string }) => (p.day ? dayName(p.day) : p.time || dayName(0));
export const money = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : `${n}`);
export const priceOf = (l: Listing) => { const a = l.f.price_from, b = l.f.price_to; return a?.raw && a.v === null ? a.raw : a?.v != null ? money(a.v as number) + (b?.v ? `–${money(b.v as number)}` : "") : null; };
/** "4tr5", "4.5" and "4,500,000" all mean 4500000. Fees such as "3k8" too. */
export function parseMoney(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s/g, "");
  let m = t.match(/^(\d+)(?:tr|triệu|m)(\d*)$/);
  if (m) return Math.round((+m[1] + (m[2] ? +`0.${m[2]}` : 0)) * 1e6);
  m = t.match(/^(\d+)k(\d*)$/);
  if (m) return Math.round((+m[1] + (m[2] ? +`0.${m[2]}` : 0)) * 1000);
  if (/^\d{1,2}([.,]\d{1,2})?$/.test(t) && +t.replace(",", ".") > 0) return Math.round(+t.replace(",", ".") * 1e6);
  const d = t.replace(/[^\d]/g, "");
  return d ? +d : null;
}

/* What was first read from each post, to go back to. */
const firstRead = new Map<number, string>(), place = new Map<number, number>();
const reading = (p: Post) => JSON.stringify({ kind: p.kind, listings: p.listings });
/** Takes the posts as they are now as what was first read. */
export const remember = () => { firstRead.clear(); place.clear(); db.posts.forEach((p, i) => { firstRead.set(p.id, reading(p)); place.set(p.id, i); }); };
export const firstOf = (p: Post): Pick<Post, "kind" | "listings"> => JSON.parse(firstRead.get(p.id) ?? reading(p));
export const changed = (p: Post) => firstRead.has(p.id) && firstRead.get(p.id) !== reading(p);
/** Puts a post back to what was first read, so nothing on it counts as checked. Blocked numbers stay hidden. Returns how to undo it. */
export function revert(p: Post) {
  const was = { kind: p.kind, listings: p.listings };
  change(() => {
    Object.assign(p, firstOf(p));
    for (const l of p.listings) if (db.blocked.has(String(l.f.phone?.v))) Object.assign(l, { status: "Hidden", blocked: true });
  });
  return () => change(() => Object.assign(p, was));
}
/** Days a deleted post is kept. After that the computer that serves the page removes it for good. */
export const KEEP_DAYS = 7;
export const daysLeft = (at: number) => Math.max(1, Math.ceil((at + KEEP_DAYS * 86400_000 - (Date.now() + db.skew)) / 86400_000));
/** Takes posts out of everything but the trash. Returns how to undo it. */
export function trashPosts(ids: number[]) {
  const gone = db.posts.filter((p) => ids.includes(p.id)), at = Date.now() + db.skew;
  change(() => {
    db.posts = db.posts.filter((p) => !ids.includes(p.id));
    db.trash = [...gone.map((post) => ({ post, at })), ...db.trash];
  });
  return () => restorePosts(ids);
}
/** A restored post is where and as it was. A number blocked meanwhile stays hidden. */
export function restorePosts(ids: number[]) {
  const back = db.trash.filter((t) => ids.includes(t.post.id)).map((t) => t.post);
  for (const l of back.flatMap((p) => p.listings)) if (db.blocked.has(String(l.f.phone?.v))) Object.assign(l, { status: "Hidden", blocked: true });
  change(() => {
    db.trash = db.trash.filter((t) => !ids.includes(t.post.id));
    db.posts = [...db.posts, ...back].sort((a, b) => (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0));
  });
}
remember();
