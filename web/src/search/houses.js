// Whole houses for rent. Made-up samples in the same shape as the rooms, until there is real data.
// null = the post did not say. Post texts are invented, and the phone numbers are masked so they reach nobody.
// area_m2 is the area of one floor, as posts usually give it.
import { FURN, bedsOf, fact, mil, num, said, sofa, termRows } from './rooms.js';

const BED = 'd6224c5936fb89af545cb57ae7f76192', BATH = 'a84b752735b240a1948266de1287c81e', KITCHEN = 'a97f83ad861c4e4d73768853129c77aa';
const shots = front => [front, BED, BATH, KITCHEN];

const LISTINGS = [
  { id: 'a', ll: [21.0690, 105.8245], street: 'Tô Ngọc Vân', district: 'Tây Hồ', match: 'street',
    price_from: 18000000, negotiable: true, bedrooms: 4, area_m2: 105, floors: 2, bathrooms: 3, furnishing: 'full',
    car_access: 'inside', motorbike_parking: true, elevator: false,
    phone: '09xx xxx 005', posted: '24/12/2026', images: shots('b6bd8dc59acb3677602153af0ce03217'),
    text: 'Cho thuê nhà nguyên căn Tô Ngọc Vân, Tây Hồ. 2 tầng, mỗi tầng 105m2, 4 ngủ, 3 WC.\nFull nội thất, ô tô vào nhà, có chỗ để xe máy, sân vườn.\nGiá 18tr/tháng (có thương lượng).\nLH: 09xx xxx 005' },
  { id: 'b', ll: [21.0560, 105.8660], street: 'Ngọc Thụy', district: 'Long Biên', match: 'street',
    price_from: 14500000, negotiable: null, bedrooms: 3, area_m2: 90, floors: 2, bathrooms: 2, furnishing: 'basic',
    car_access: 'door', motorbike_parking: true, elevator: null,
    phone: '09xx xxx 006', posted: '23/12/2026', images: shots('108d715ce8ba46468173fb609c2db248'),
    text: 'Nhà 2 tầng Ngọc Thụy, Long Biên, mỗi tầng 90m2, 3 ngủ, 2 WC.\nNội thất cơ bản, ô tô đỗ cửa, để được xe máy.\n14tr5/tháng. Zalo 09xx xxx 006' },
  { id: 'c', ll: [21.0628, 105.8302], street: 'Đặng Thai Mai', district: 'Tây Hồ', match: 'street',
    price_from: 16000000, negotiable: true, bedrooms: 4, area_m2: 120, floors: 2, bathrooms: 3, furnishing: 'empty',
    car_access: 'near', motorbike_parking: null, elevator: null,
    phone: '09xx xxx 007', posted: '22/12/2026', images: shots('07fd2fc35cef3dc3aeeec9074bfad811'),
    text: 'Cho thuê nhà Đặng Thai Mai, 2 tầng x 120m2, 4 phòng ngủ, 3 vệ sinh, hiên rộng.\nNhà trống. Ô tô đỗ gần nhà. Được nuôi thú cưng.\nGiá 16tr có thương lượng. 09xx xxx 007' },
  { id: 'd', ll: [20.9772, 105.7905], street: 'Văn Quán', district: 'Hà Đông', match: 'street',
    price_from: 22000000, negotiable: null, bedrooms: 5, area_m2: 100, floors: 3, bathrooms: 4, furnishing: 'full',
    car_access: 'inside', motorbike_parking: true, elevator: true,
    phone: '09xx xxx 008', posted: '21/12/2026', images: shots('479d3fc3799e5f074d865dab4b737b7e'),
    text: 'Nhà 3 tầng Văn Quán, Hà Đông, 100m2/tầng, 5 ngủ khép kín, có thang máy.\nFull đồ, gara ô tô trong nhà, chỗ để xe máy thoải mái, bể bơi nhỏ.\n22tr/tháng. LH 09xx xxx 008' },
  { id: 'e', ll: [21.0335, 105.7895], street: 'Trần Thái Tông', district: 'Cầu Giấy', match: 'street',
    price_from: 20000000, negotiable: null, bedrooms: 4, area_m2: 260, floors: 1, bathrooms: 3, furnishing: 'full',
    car_access: 'none', motorbike_parking: true, elevator: false,
    phone: '09xx xxx 009', posted: '20/12/2026', images: shots('054bc20fc75b17dba97c4ed1d3fef55b'),
    text: 'Nhà 1 tầng mái bằng Trần Thái Tông, 260m2, 4 ngủ, 3 WC, full nội thất, sân lát đá.\nÔ tô không vào được, có chỗ để xe máy.\nGiá 20tr. 09xx xxx 009' }
];

// what the list, the map and the home page read
export const HOUSES = LISTINGS.map(r => ({ ...r, type: 'house', name: r.street, addr: r.district, img: r.images[0], n: r.bedrooms, m2: r.area_m2, price: mil(r.price_from) + ' triệu' }));

export const areaLabel = r => (r.floors > 1 ? 'Diện tích mỗi tầng' : 'Diện tích');
/** Numbers and text, as rows. */
export const houseRows = r => said([
  ['Phòng ngủ', bedsOf(r)?.short], [areaLabel(r), r.area_m2 != null ? `${num(r.area_m2)} m²` : null], ['Số tầng', r.floors],
  ['Số phòng tắm', r.bathrooms], ['Nội thất', r.furnishing && FURN[r.furnishing]], ...termRows(r)
]);
const CAR = { inside: 'Ô tô vào nhà', door: 'Ô tô đỗ cửa', near: 'Ô tô đỗ gần' };
const DRAWN = { inside: 'garage', near: 'parking' };   // at the door, or not at all, is the plain car
/** The yes/no icons, in one fixed order like the rooms'. A car "yes" also says where it goes. */
export const houseFlags = r => [
  { ...fact('car', r.car_access && r.car_access !== 'none', CAR[r.car_access], 'Không ô tô', 'Chưa rõ ô tô'), draw: DRAWN[r.car_access] },
  fact('moto', r.motorbike_parking, 'Chỗ để xe máy', 'Không chỗ xe máy', 'Chưa rõ xe máy'),
  fact('lift', r.elevator, 'Thang máy', 'Không thang máy', 'Chưa rõ thang máy')
];
export const houseCardFlags = r => [...houseFlags(r), sofa(r)];
