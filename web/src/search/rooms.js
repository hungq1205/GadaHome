// Rooms for rent. These are made-up samples, shaped like the labelled listings in extractor/labels, until there is real data.
// null = the post did not say. Post texts are invented, and the phone numbers are masked so they reach nobody.
const BED = 'd6224c5936fb89af545cb57ae7f76192', BATH = 'a84b752735b240a1948266de1287c81e', KITCHEN = 'a97f83ad861c4e4d73768853129c77aa';

const LISTINGS = [
  { id: 'r1', ll: [20.9855, 105.8045], street: 'Ngõ 999 Nguyễn Xiển', district: 'Thanh Xuân', match: 'alley',
    price_from: 6500000, price_to: null, negotiable: true, layout: '1n1k', bedrooms: 1,
    max_people: 3, private_bathroom: true, loft: null, washer: true, landlord_free: true, area_m2: 40, pets: true,
    building: 'ccmn', bathrooms: 1, floor: 3, furnishing: 'full', electricity: 4000, water: 100000, water_per: 'person', internet: 100000,
    phone: '09xx xxx 001', posted: '24/12/2026', images: [BED, KITCHEN, BATH],
    text: 'Cho thuê phòng 1N1K tại CCMN ngõ 999 Nguyễn Xiển, 40m2, tầng 3.\nFull nội thất, vệ sinh khép kín, máy giặt riêng. Không chung chủ, được nuôi thú cưng.\nGiá 6tr5 (có thương lượng). Điện 4k/số, nước 100k/người, mạng 100k.\nLH: 09xx xxx 001' },
  { id: 'r2', ll: [20.9835, 105.7975], street: 'Ngõ 888 Triều Khúc', district: 'Thanh Xuân', match: 'alley',
    price_from: 8000000, price_to: 9000000, negotiable: null, layout: '2n1k', bedrooms: 2,
    max_people: null, private_bathroom: null, loft: null, washer: true, landlord_free: null, area_m2: 65, pets: false,
    building: 'chung_cu', bathrooms: 1, floor: 12, furnishing: 'basic', electricity: 3800, water: 35000, water_per: 'm3', internet: null,
    phone: '09xx xxx 002', posted: '23/12/2026', images: [KITCHEN, BED],
    text: 'Chung cư 2 ngủ 1 khách, 65m2, tầng 12, ngõ 888 Triều Khúc.\nNội thất cơ bản, có máy giặt. Không nuôi chó mèo.\nGiá 8-9tr tuỳ căn. Điện 3k8, nước 35k/khối.\nZalo 09xx xxx 002' },
  { id: 'r3', ll: [21.0285, 105.8270], street: 'Tập thể 99B1, ngõ 999 phố Cát Linh', district: 'Đống Đa', match: 'alley',
    price_from: 4500000, price_to: null, negotiable: null, layout: 'studio', bedrooms: null,
    max_people: 2, private_bathroom: true, loft: true, washer: null, landlord_free: true, area_m2: 25, pets: null,
    building: 'tap_the', bathrooms: null, floor: 4, furnishing: 'full', electricity: 4000, water: 120000, water_per: 'person', internet: null,
    phone: '09xx xxx 003', posted: '22/12/2026', images: [BED, BATH],
    text: 'Studio gác xép tập thể 99B1, ngõ 999 phố Cát Linh, 25m2, khép kín, full đồ.\nKhông chung chủ, tối đa 2 người. 4tr5/tháng. Điện 4k, nước 120k/người.\n09xx xxx 003' },
  { id: 'r4', ll: [21.0085, 105.7815], street: 'Mễ Trì Hạ', district: 'Nam Từ Liêm', match: 'street',
    price_from: null, price_to: null, negotiable: null, layout: null, bedrooms: null,
    max_people: null, private_bathroom: false, loft: null, washer: null, landlord_free: null, area_m2: null, pets: null,
    building: null, bathrooms: null, floor: null, furnishing: null, electricity: null, water: null, water_per: null, internet: null,
    phone: '09xx xxx 004', posted: '21/12/2026', images: [],
    text: 'Còn phòng trọ Mễ Trì Hạ, vệ sinh chung. Ib để biết giá.\n09xx xxx 004' }
];

export const num = n => String(n).replace('.', ',');
export const mil = v => num(Math.round(v / 1e4) / 100);
const dong = v => v.toLocaleString('vi-VN') + 'đ';

/* Layout and bedroom count are one fact, so they can never disagree. null = the post said neither. */
export function bedsOf(r) {
  const BEDS = { studio: 0, '1n1k': 1, '2n1k': 2 };
  let lay = r.layout, n = r.bedrooms;
  if (lay in BEDS) {
    if (n == null) n = BEDS[lay];
    else if (n !== BEDS[lay] && !(lay === 'studio' && n === 1)) lay = null;   // conflict: trust the bedroom count
  }
  if (lay === 'studio') return { n: 0, short: 'Studio', long: 'Studio' };
  return n ? { n, short: String(n), long: n + ' phòng ngủ' } : null;
}

/** The price of a home as the cards say it. */
export const priceText = r => r.price_from == null ? 'Liên hệ giá' : (r.price_to ? `${mil(r.price_from)} – ${mil(r.price_to)}` : mil(r.price_from)) + ' triệu';

// what the list, the map and the places need under the same names as a house
export const ROOMS = LISTINGS.map(r => ({
  ...r, type: 'room', name: r.street, addr: r.district, img: r.images[0] || null, ask: r.price_from == null,
  price: priceText(r),
  n: bedsOf(r)?.n ?? null
}));

const BUILDING = { ccmn: 'Chung cư mini', chung_cu: 'Chung cư', tap_the: 'Tập thể', nha_tro: 'Nhà trọ' };
export const FURN = { full: 'Đầy đủ', basic: 'Cơ bản', empty: 'Không có' };
const PER = { person: '/người', m3: '/m³', room: '/phòng' };
export const MATCH = { alley: 'Vị trí gần đúng theo ngõ', street: 'Vị trí gần đúng theo đường', building: 'Vị trí theo toà nhà', area: 'Vị trí gần đúng theo khu vực', district: 'Chỉ biết quận', none: 'Chưa rõ vị trí' };

export const said = rows => rows.filter(([, v]) => v != null);
const yesNo = v => (v == null ? null : v ? 'Có' : 'Không');
/** The terms of the rent, for rooms and houses alike. */
export const termRows = r => [
  ['Bếp riêng', yesNo(r.private_kitchen)], ['Thời hạn hợp đồng', r.contract_months != null ? `${r.contract_months} tháng` : null],
  ['Nhượng hợp đồng', yesNo(r.lease_takeover)], ['Thuê ngắn hạn', yesNo(r.short_stay)]
];
/** Numbers and text, as rows. */
export const infoRows = r => said([
  ['Phòng ngủ', bedsOf(r)?.short], ['Số người tối đa', r.max_people != null ? `${r.max_people} người` : null], ['Diện tích', r.area_m2 != null ? `${num(r.area_m2)} m²` : null],
  ['Tầng', r.floor], ['Số phòng tắm', r.bathrooms], ['Nội thất', r.furnishing && FURN[r.furnishing]], ['Loại nhà', r.building && BUILDING[r.building]], ...termRows(r)
]);
export const feeRows = r => said([
  ['Điện', r.electricity != null ? dong(r.electricity) + '/số' : null],
  ['Nước', r.water != null ? dong(r.water) + (PER[r.water_per] || '') : null],
  ['Internet', r.internet != null ? dong(r.internet) + '/tháng' : null],
  ['Gửi xe', r.parking_fee == null ? null : r.parking_fee ? dong(r.parking_fee) + '/tháng' : 'Miễn phí']
]);
/** Yes/no facts, shown as icons only. Every one is always there, in this order, so rooms can be compared by place.
 *  `state` is 'yes', 'no', or 'unknown' when the post did not say. */
export const fact = (icon, v, yes, no, unknown) => ({ icon, state: v == null ? 'unknown' : v ? 'yes' : 'no', label: v == null ? unknown : v ? yes : no });
export const flags = r => [
  fact('bath', r.private_bathroom, 'WC riêng', 'WC chung', 'Chưa rõ WC'),
  fact('loft', r.loft, 'Gác xép', 'Không gác xép', 'Chưa rõ gác xép'),
  fact('washer', r.washer, r.washer_shared ? 'Máy giặt chung' : 'Máy giặt', 'Không máy giặt', 'Chưa rõ máy giặt'),
  fact('key', r.landlord_free, 'Không chung chủ', 'Chung chủ', 'Chưa rõ chung chủ'),
  fact('paw', r.pets, 'Thú cưng', 'Không thú cưng', 'Chưa rõ thú cưng')
];
/** On the card furniture is an icon too, last: there or not, and its words say how much. */
/** Furniture is an icon on the card only; the details have it as a row. */
export const sofa = r => fact('sofa', r.furnishing ? r.furnishing !== 'empty' : null, r.furnishing === 'full' ? 'Đủ nội thất' : 'Nội thất cơ bản', 'Không nội thất', 'Chưa rõ nội thất');
export const cardFlags = r => [...flags(r), sofa(r)];
