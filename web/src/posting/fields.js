// The form's fields, and how what is typed becomes what the backend keeps.
export const DISTRICTS = ['Ba Đình', 'Bắc Từ Liêm', 'Cầu Giấy', 'Đống Đa', 'Đông Anh', 'Gia Lâm', 'Hà Đông', 'Hai Bà Trưng', 'Hoài Đức', 'Hoàn Kiếm',
  'Hoàng Mai', 'Long Biên', 'Nam Từ Liêm', 'Tây Hồ', 'Thanh Trì', 'Thanh Xuân'];
export const TYPES = [['house', 'Nhà nguyên căn'], ['room', 'Phòng'], ['shared_bed', 'Giường ở ghép']];

// kind: 'rent' is typed in millions, 'money' in dong, 'count' and 'size' are numbers, 'yes' is yes, no or not said
const rent = (key, label) => ({ key, label, kind: 'rent', unit: 'triệu/tháng' });
const money = (key, label, unit) => ({ key, label, kind: 'money', unit });
const count = (key, label) => ({ key, label, kind: 'count' });
const yes = (key, label) => ({ key, label, kind: 'yes' });
const pick = (key, label, options) => ({ key, label, kind: 'pick', options });
const PER = [['person', '/người'], ['m3', '/m³'], ['room', '/phòng']];

export const GROUPS = [
  ['Giá thuê', [rent('price_from', 'Giá'), rent('price_to', 'Giá cao nhất'), yes('negotiable', 'Thương lượng được')]],
  ['Nhà', [{ key: 'area_m2', label: 'Diện tích', kind: 'size', unit: 'm²' }, count('bedrooms', 'Phòng ngủ'), count('bathrooms', 'Phòng tắm'),
    count('floors', 'Số tầng của nhà'), count('on_floor', 'Ở tầng'), count('max_people', 'Số người tối đa'),
    pick('layout', 'Kiểu', [['studio', 'Studio'], ['1n1k', '1 ngủ 1 khách'], ['2n1k', '2 ngủ 1 khách'], ['loft', 'Gác xép'], ['duplex', 'Duplex']]),
    pick('building', 'Loại nhà', [['ccmn', 'Chung cư mini'], ['chung_cu', 'Chung cư'], ['tap_the', 'Tập thể'], ['nha_tro', 'Nhà trọ']]),
    pick('furnishing', 'Nội thất', [['full', 'Đầy đủ'], ['basic', 'Cơ bản'], ['empty', 'Không có']]),
    pick('washer', 'Máy giặt', [['private', 'Riêng'], ['shared', 'Chung']]),
    pick('car_access', 'Ô tô', [['inside', 'Vào nhà'], ['door', 'Đỗ cửa'], ['near', 'Đỗ gần'], ['none', 'Không vào được']])]],
  ['Tiện nghi', [yes('private_bathroom', 'WC riêng'), yes('private_kitchen', 'Bếp riêng'), yes('elevator', 'Thang máy'), yes('balcony_or_yard', 'Ban công / sân'),
    yes('motorbike_parking', 'Chỗ để xe máy'), yes('landlord_free', 'Không chung chủ'), yes('pets', 'Nuôi thú cưng')]],
  ['Chi phí', [money('electricity', 'Điện', 'đ/số'), money('water', 'Nước', 'đ'), pick('water_per', 'Nước tính theo', PER),
    money('internet', 'Internet', 'đ/tháng'), money('service', 'Dịch vụ', 'đ'), pick('service_per', 'Dịch vụ tính theo', [...PER.filter(p => p[0] !== 'm3'), ['m2', '/m²']]),
    money('parking_fee', 'Gửi xe (0 = miễn phí)', 'đ/tháng')]],
  ['Hợp đồng', [count('deposit_months', 'Cọc (tháng)'), count('pay_months', 'Đóng mỗi lần (tháng)'), count('contract_months', 'Hợp đồng (tháng)'),
    { key: 'available', label: 'Vào ở từ', kind: 'date' },
    pick('tenants', 'Chỉ cho thuê', [['female_only', 'Nữ'], ['male_only', 'Nam'], ['family_only', 'Hộ gia đình']]),
    pick('use', 'Dùng được làm', [['office', 'Văn phòng'], ['shop', 'Cửa hàng'], ['any', 'Mọi mô hình']]),
    yes('lease_takeover', 'Nhượng hợp đồng'), yes('short_stay', 'Thuê ngắn hạn')]],
];
const ALL = GROUPS.flatMap(g => g[1]);

export const EMPTY = { type: 'room', phone: '', address: '', district: '' };

export const phonesOf = typed => typed.split(/[,;/]/).map(p => p.replace(/[\s.()-]/g, '').replace(/^\+?84/, '0')).filter(Boolean);
const number = typed => Number(String(typed).trim().replace(',', '.'));

/** What is typed, as the backend takes it. An empty or unreadable field is left out: it means "not said". */
export function toHome(form) {
  const home = { type: form.type, phones: phonesOf(form.phone) };
  for (const key of ['address', 'district']) if (form[key]?.trim()) home[key] = form[key].trim();
  for (const { key, kind } of ALL) {
    const v = form[key];
    if (v === undefined || v === '' || v === null) continue;
    if (kind === 'yes' || kind === 'pick' || kind === 'date') home[key] = v;
    else if (kind === 'rent') { if (number(v) > 0) home[key] = Math.round(number(v) * 1e6); }
    else if (kind === 'money') home[key] = Number(v);
    else if (kind === 'size') { if (number(v) > 0) home[key] = number(v); }
    else if (Number.isInteger(number(v))) home[key] = number(v);
  }
  return home;
}

/** What the reader gave, as the form holds it. A hidden price such as "5x" is left for the person to type. */
export function fromHome(home) {
  const form = {};
  if (home.type) form.type = home.type;
  if (home.phones?.length) form.phone = home.phones.join(', ');
  for (const key of ['address', 'district']) if (home[key]) form[key] = home[key];
  for (const { key, kind } of ALL) {
    const v = home[key];
    if (v === undefined || v === null) continue;
    if (kind === 'rent') { if (typeof v === 'number') form[key] = String(v / 1e6); }
    else if (kind === 'money' || kind === 'count' || kind === 'size') { if (typeof v === 'number') form[key] = String(v); }
    else form[key] = v;
  }
  return form;
}
