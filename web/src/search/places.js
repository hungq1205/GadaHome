// Places around the homes, shown on the map. Everything written here, names and positions included, is a sample.
// Real ones come from a data file or the backend and take their place (usePlaces).
const icon = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="1.7" fill="currentColor" stroke="none"/>`;
export const KINDS = {
  gym: { name: 'Phòng gym', facts: ['Giờ mở cửa', 'Vé tháng', 'Diện tích'], about: 'Có khu tạ, khu chạy bộ và lớp học theo nhóm. Có thể tập thử một buổi trước khi đăng ký.', tags: ['Phòng tắm', 'Tủ đồ', 'Lớp nhóm'],
     svg: icon('<path d="M7 7v10M4 9.5v5M17 7v10M20 9.5v5M7 12h10"/>') },
  school: { name: 'Trường học / Đại học', facts: ['Cấp học', 'Giờ học', 'Số học sinh'], about: 'Trường có sân chơi, thư viện và khu nhà ăn. Đường trước cổng đông vào giờ đưa đón.', tags: ['Thư viện', 'Sân chơi', 'Nhà ăn'],
     svg: icon('<path d="M2.5 9L12 4.5 21.5 9 12 13.5z" fill="currentColor"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9v6"/>') },
  market: { name: 'Siêu thị', facts: ['Giờ mở cửa', 'Gửi xe', 'Giao hàng'], about: 'Bán thực phẩm tươi, đồ khô và đồ dùng trong nhà. Đủ cho một lần đi chợ cả tuần.', tags: ['Thực phẩm tươi', 'Thanh toán thẻ', 'Giao tận nhà'],
     svg: icon('<path d="M2.5 4h2.8l2.4 11h10.6l2.2-8H6"/>' + dot(9, 19.5) + dot(17, 19.5)) },
  coffee: { name: 'Quán cà phê', facts: ['Giờ mở cửa', 'Giá trung bình', 'Đánh giá'], about: 'Quán có chỗ ngồi trong nhà và ngoài hiên, hợp để làm việc buổi sáng hoặc gặp bạn bè cuối tuần.', tags: ['Có Wi-Fi', 'Có chỗ để xe', 'Bán mang đi'],
     svg: icon('<path d="M5 10h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 11.5h1a2.5 2.5 0 0 1 0 5h-1.3M8.5 3.5c-1 1.2 1 2.3 0 3.5M13 3.5c-1 1.2 1 2.3 0 3.5"/>') },
  bus: { name: 'Trạm xe buýt', facts: ['Tuyến', 'Giờ chạy', 'Mỗi chuyến'], about: 'Trạm có mái che và bảng giờ chạy. Xe đông nhất vào khoảng 7:00–8:30 và 17:00–18:30.', tags: ['Có mái che', 'Có ghế ngồi'],
     svg: icon('<rect x="5" y="3.5" width="14" height="14.5" rx="3"/><path d="M5 11.5h14M9.5 6.5h5M7.5 18v2.5M16.5 18v2.5"/>' + dot(8.7, 14.8) + dot(15.3, 14.8)) },
  // there is no sample of one, so it needs no words for the samples' window
  pharmacy: { name: 'Nhà thuốc', facts: ['Giờ mở cửa', 'Đánh giá'], about: '', tags: [],
     svg: icon('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.5v7M8.5 12h7"/>') }
};
// kind, lat, lng, name, district, then the kind's three facts in order
const ROWS = [
  ['coffee', 21.0591, 105.8409, 'Hiên Cà Phê', 'Tây Hồ', '7:00–22:30', '45.000đ', '4,7'],
  ['coffee', 21.0747, 105.8361, 'Cà phê Bến Sông', 'Tây Hồ', '6:30–22:00', '35.000đ', '4,5'],
  ['coffee', 21.0543, 105.8154, 'Mây Coffee', 'Tây Hồ', '8:00–23:00', '55.000đ', '4,8'],
  ['coffee', 21.0587, 105.8774, 'Cà phê Góc Phố', 'Long Biên', '6:00–21:30', '30.000đ', '4,4'],
  ['coffee', 20.9734, 105.7832, 'Tiệm Cà Phê Nắng', 'Hà Đông', '7:30–22:00', '40.000đ', '4,6'],
  ['coffee', 21.0159, 105.8737, 'Cà phê Gác Nhỏ', 'Hai Bà Trưng', '8:00–22:30', '45.000đ', '4,7'],
  ['coffee', 20.9799, 105.7995, 'Lá Coffee', 'Hà Đông', '7:00–22:00', '42.000đ', '4,3'],
  ['coffee', 21.0403, 105.8886, 'Cà phê Vườn Sau', 'Long Biên', '7:00–21:00', '38.000đ', '4,6'],
  ['coffee', 21.0343, 105.8208, 'Rang Xay Số 9', 'Ba Đình', '6:30–22:30', '50.000đ', '4,9'],
  ['coffee', 21.0822, 105.7777, 'Cà phê Đầu Ngõ', 'Bắc Từ Liêm', '6:00–21:00', '25.000đ', '4,2'],
  ['coffee', 21.0680, 105.8076, 'Sớm Coffee', 'Tây Hồ', '6:00–20:00', '48.000đ', '4,8'],
  ['coffee', 20.9823, 105.7865, 'Cà phê Mái Ngói', 'Hà Đông', '7:00–22:30', '35.000đ', '4,5'],
  ['coffee', 21.0020, 105.8724, 'Tiệm Nâu Đá', 'Hai Bà Trưng', '6:30–23:00', '29.000đ', '4,4'],
  ['bus', 21.0654, 105.8569, 'Trạm Ngọc Thụy', 'Long Biên', '14, 36', '5:05–21:00', '15 phút'],
  ['bus', 21.0778, 105.8254, 'Trạm Ven Hồ', 'Tây Hồ', '31, 41, 58', '5:00–21:30', '12 phút'],
  ['bus', 20.9666, 105.8011, 'Trạm Khu Đô Thị Nam', 'Hà Đông', '22, 39', '5:15–20:30', '20 phút'],
  ['bus', 20.9996, 105.8926, 'Trạm Bờ Đông', 'Long Biên', '47, 52', '5:30–20:00', '25 phút'],
  ['bus', 20.9792, 105.8234, 'Trạm Phía Nam', 'Hoàng Mai', '04, 12, 37', '5:00–21:00', '15 phút'],
  ['bus', 21.0559, 105.7907, 'Trạm Phía Bắc', 'Bắc Từ Liêm', '25, 45', '5:10–21:00', '18 phút'],
  ['bus', 21.0237, 105.7768, 'Trạm Phía Tây', 'Nam Từ Liêm', '05, 46, 50', '5:00–22:00', '10 phút'],
  ['bus', 21.0452, 105.8660, 'Trạm Đầu Cầu', 'Long Biên', '01, 03, 11', '5:00–22:30', '8 phút'],
  ['bus', 21.0338, 105.8797, 'Trạm Vườn Cây', 'Long Biên', '15, 17', '5:20–20:30', '20 phút'],
  ['market', 21.0328, 105.8055, 'Siêu thị Nhà Xanh', 'Cầu Giấy', '7:30–22:00', 'Miễn phí', 'Trong 2 giờ'],
  ['market', 21.0464, 105.8267, 'Siêu thị Bếp Nhà', 'Ba Đình', '8:00–22:00', '5.000đ', 'Trong ngày'],
  ['market', 21.0077, 105.8471, 'Siêu thị Chợ Mới', 'Hai Bà Trưng', '7:00–22:30', 'Miễn phí', 'Trong 2 giờ'],
  ['market', 21.0242, 105.7988, 'Siêu thị Tươi Mỗi Ngày', 'Cầu Giấy', '6:30–21:30', 'Miễn phí', 'Trong 1 giờ'],
  ['market', 20.9995, 105.8628, 'Siêu thị Gia Đình', 'Hai Bà Trưng', '8:00–21:30', '5.000đ', 'Trong ngày'],
  ['market', 21.0127, 105.8848, 'Siêu thị Vườn Rau', 'Long Biên', '7:00–21:00', 'Miễn phí', 'Trong 3 giờ'],
  ['gym', 21.0419, 105.7880, 'Phòng tập Sức Bật', 'Cầu Giấy', '5:30–22:00', '450.000đ', '600 m²'],
  ['gym', 21.0167, 105.8397, 'Phòng tập Nhịp Khỏe', 'Đống Đa', '6:00–22:30', '600.000đ', '850 m²'],
  ['gym', 21.0498, 105.8933, 'Phòng tập Bền', 'Long Biên', '5:00–21:30', '350.000đ', '400 m²'],
  ['gym', 20.9927, 105.7822, 'Phòng tập Vận Động', 'Nam Từ Liêm', '5:30–23:00', '500.000đ', '720 m²'],
  ['school', 21.0655, 105.8671, 'Trường Tiểu học Cây Bàng', 'Long Biên', 'Tiểu học', '7:30–16:30', '820'],
  ['school', 20.9965, 105.7725, 'Trường Đại học Phía Tây', 'Nam Từ Liêm', 'Đại học', '7:00–17:30', '9.500'],
  ['school', 21.0153, 105.8174, 'Trường THCS Hoa Sữa', 'Đống Đa', 'THCS', '7:15–17:00', '1.150']
];
// these are invented, so they are left out next to real listings. `sample` also lets the window describe them
export const PLACES = (import.meta.env?.VITE_API_URL ? [] : ROWS).map(([kind, lat, lng, name, area, ...facts]) => ({ kind, ll: [lat, lng], name, area, facts, sample: true }));
/** Swaps the samples for real places. Called once, before the first drawing. */
export function usePlaces(places) { PLACES.splice(0, PLACES.length, ...places); }

/** Metres between two points in a straight line. */
const metres = ([a, b], [c, d]) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
const far = m => (m < 950 ? Math.round(m / 50) * 50 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km');
/** The homes closest to a place, with how far they are. */
export const nearest = (place, homes, n = 3) => homes.map(home => ({ home, m: metres(place.ll, home.ll) })).sort((a, b) => a.m - b.m).slice(0, n).map(({ home, m }) => ({ home, far: far(m) }));
