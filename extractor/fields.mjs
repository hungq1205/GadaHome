// One schema per type of post, in the order the model fills it. A field has a hint and a grammar for its value.
// Nothing here decides an answer: code only limits numbers and copied text to what the post contains.
import { plain, prices, fees, areas, moveIns } from './text.mjs';

const q = s => JSON.stringify(s);                                     // a GBNF literal
// Values are written the way LFM3 writes JSON by itself: a space before and a comma after. Without these it picks worse answers.
const oneOf = values => ({ options: [...new Set(values)].map(v => JSON.stringify(v)) });

// Posts often forget the space after a comma or a full stop ("Hoa Thám,Ba Đình"), so a word also ends there, unless a digit follows (3.5tr).
const WORD = /[\p{L}\p{N}](?:(?:[^\s,.;:!?()]|[,.;:](?=\p{N}))*[\p{L}\p{N}])?/gu;
// Any run of words from one line of the post, so the model can copy but not invent. Capitals are free: the model writes
// "giường" where the post has "Giường", and a strict grammar would push it into another word that starts the same ("giấc").
const anyCase = s => s.split(/(\p{L})/u).filter(Boolean).map(c => (c.toLowerCase() === c.toUpperCase() ? q(c) : `[${c.toLowerCase()}${c.toUpperCase()}]`)).join(' ');
export const asWritten = (quote, post) => { const at = post.toLowerCase().indexOf(quote.toLowerCase()); return at < 0 ? quote : post.slice(at, at + quote.length); };
function copy(post) {
  const rules = [], starts = [];
  post.split('\n').forEach((line, l) => {
    const words = [...line.matchAll(WORD)].filter(m => m[0].replace(/\D/g, '').length < 9);  // never a phone number
    words.forEach((m, i) => {
      starts.push(`w${l}x${i}`);
      const next = words[i + 1], gap = next && line.slice(m.index + m[0].length, next.index), on = next && !/\d{8}/.test(gap);
      rules.push(`w${l}x${i} ::= ${anyCase(m[0])}${on ? ` (${q(gap)} w${l}x${i + 1})?` : ''}`);
    });
  });
  return `copy ::= "\\"" (${starts.join(' | ') || '"?"'}) "\\""\n${rules.join('\n')}`;
}

// What the model may write for one answer. `rule` is a list of options, a number pattern, or 'copy'.
// `stop` ends the answer as soon as only one option is left, so the model never writes what is already certain.
export function answer(f, rec, post) {
  const rule = f.rule(rec, post);
  if (rule.options) {
    const options = ['null', ...rule.options].map(o => ` ${o}`);
    const stop = options.map(o => {
      for (let n = 2; n <= o.length; n++) if (!options.some(x => x !== o && x.startsWith(o.slice(0, n)))) return o.slice(0, n);
      return `${o},`;
    });
    return { grammar: `root ::= (${options.map(q).join(' | ')}) ","`, options, stop };
  }
  if (rule === 'copy') return { grammar: `root ::= " " ("null" | copy) ","\n${copy(post)}`, stop: [' null', '",'] };
  return { grammar: `root ::= " " ("null" | ${rule}) ","`, stop: [' null', ','] };
}
// A field with `quote` is answered in two steps: the model copies the words that say so, then those words are read on their own.
export const quoteAnswer = post => ({ grammar: `root ::= " " ("null," | "[" copy ",")\n${copy(post)}`, stop: [' null', '",'] });
export const offerAnswer = post => ({ grammar: `root ::= " " copy ","\n${copy(post)}`, stop: ['",'] });

// The model answers in everyday Vietnamese words ("khép kín"), which are then stored as plain values (true).
const pick = (key, words, hint) => ({ key, hint, quote: true, words, rule: () => oneOf(Object.keys(words)) });
const yesNo = (key, yes, no, hint) => pick(key, { [yes]: true, [no]: false }, hint);
const count = (key, max, hint) => ({ key, hint, quote: true, rule: () => oneOf(Array.from({ length: max }, (_, i) => i + 1)) });
const copied = (key, hint) => ({ key, hint, rule: () => 'copy', read: (v, r, post) => asWritten(v, post) });

const million = c => c.hidden ?? c.lo / 1e6, amount = c => c.hidden ?? c.lo, rentOf = (v, post) => prices(post).find(c => million(c) === v);
// In a list of rooms, a price on the same line as the address is the price of that room.
const beside = (r, post) => { const own = r.address ? prices(post.split('\n').find(l => l.includes(r.address)) ?? '') : []; return own.length ? own : prices(post); };
const rent = (key, hint, above = () => 0) => ({ key, hint,
  ask: (r, post) => above(r) !== null && beside(r, post).some(c => c.lo > above(r)),
  rule: (r, post) => oneOf(beside(r, post).filter(c => c.lo > above(r)).map(million)),
  read: (v, r, post) => amount(rentOf(v, post)) });
const fee = (key, hint) => ({ key, hint, quote: true, ask: (r, post) => fees(post).length > 0, rule: (r, post) => oneOf(fees(post).map(c => c.v)) });
const per = (key, of, values, hint) => ({ ...pick(key, values, hint), of, ask: r => r[of] != null });

// Stored value to the word the model writes, and back.
export const say = (f, v) => Object.entries(f.words ?? {}).find(([, x]) => x === v)?.[0] ?? v;
export const hear = (f, w) => (w !== null && f.words && w in f.words ? f.words[w] : w);

const DISTRICTS = ['Ba Đình', 'Hoàn Kiếm', 'Đống Đa', 'Hai Bà Trưng', 'Cầu Giấy', 'Tây Hồ', 'Thanh Xuân', 'Hoàng Mai', 'Long Biên', 'Hà Đông',
  'Nam Từ Liêm', 'Bắc Từ Liêm', 'Thanh Trì', 'Gia Lâm', 'Đông Anh', 'Hoài Đức'];

// The districts a post names, with or without accents and spaces, or by initials. As with prices, the model can only choose among these.
// A spelled-out name must stand as whole words: "đông dân" is not Đống Đa. A capital may follow, since posts lose line breaks ("Cầu GiấyGiá").
const named = post => {
  const bare = post.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'), words = new Set(post.match(/\p{L}+/gu));
  const spelled = d => [...bare.matchAll(new RegExp(plain(d).split(' ').join('[^a-z0-9]*'), 'gi'))].some(m => {
    const before = bare[m.index - 1] ?? ' ', after = bare[m.index + m[0].length] ?? ' ';
    return !(/[a-z0-9]/.test(before) && /[a-z]/.test(m[0][0])) && !/[a-z0-9]/.test(after) && !(/[A-Z]/.test(after) && /[A-Z]/.test(m[0].at(-1)));
  });
  return DISTRICTS.filter(d => spelled(d) || words.has(plain(d).split(' ').map(w => w[0]).join('').toUpperCase()));
};

// Repeated for every room or address on offer. Each one becomes its own listing.
export const UNIT = [
  copied('address', 'chép nguyên văn từ số nhà đến phường (ngõ, ngách, đường, khu, tòa nhà), không lấy quận, giá, diện tích; chỉ nêu quận thì null'),
  { ...rent('price_from', 'giá thuê một tháng, tính bằng triệu (3tr8 = 3.8); nếu có khoảng giá thì lấy giá thấp nhất'),
    read: (v, r, post) => { const c = rentOf(v, post); if (c.hi > c.lo) r.price_to = c.hi; return amount(c); } },
  { ...rent('price_to', 'giá cao nhất, chỉ khi phòng này có khoảng giá', r => r.price_to ? null : r.price_from) },
  { key: 'area_m2', hint: 'diện tích, không phải khoảng cách hay độ rộng ngõ', ask: (r, post) => areas(post).length > 0, rule: (r, post) => oneOf(areas(post).map(c => c.v)) },
];

const F = Object.fromEntries([
  { key: 'district', hint: 'quận/huyện của địa chỉ', ask: (r, post) => named(post).length > 0, rule: (r, post) => oneOf(named(post)) },
  count('floors', 20, 'nhà có mấy tầng'),
  count('on_floor', 50, 'phòng/căn hộ ở tầng mấy'),
  count('bedrooms', 30, 'tổng số phòng ngủ (bài có thể ghi PN, ngủ hoặc chỉ ghi phòng); cộng lại nếu bài kể từng tầng'),
  count('bathrooms', 30, 'tổng số WC/vệ sinh; cộng lại nếu bài kể từng tầng'),
  yesNo('private_bathroom', 'khép kín', 'chung', 'nhà vệ sinh trong phòng (khép kín, vskk) hay dùng chung (vsc)'),
  pick('furnishing', { 'đầy đủ': 'full', 'cơ bản': 'basic', 'nhà trống': 'empty' }, 'nội thất: đầy đủ (full đồ), cơ bản (chỉ vài món như điều hòa, nóng lạnh), hay nhà trống'),
  pick('washer', { 'riêng': 'private', 'chung': 'shared' }, 'máy giặt riêng hay chung'),
  yesNo('elevator', 'có', 'không', 'thang máy'),
  yesNo('balcony_or_yard', 'có', 'không', 'ban công, sân phơi, sân riêng hoặc lô gia'),
  pick('car_access', { 'vào nhà': 'inside', 'đỗ cửa': 'door', 'đỗ gần': 'near', 'không vào được': 'none' }, 'ô tô để ở đâu: vào nhà (có slot, hầm), đỗ cửa, đỗ gần, hay không vào được'),
  yesNo('motorbike_parking', 'có', 'không', 'chỗ để xe máy'),
  yesNo('landlord_free', 'không chung chủ', 'chung chủ', 'có ở chung với chủ nhà không'),
  yesNo('pets', 'được nuôi', 'không được', 'nuôi chó mèo, pet'),
  yesNo('electric_bikes', 'nhận', 'không nhận', 'xe điện'),
  yesNo('business_use', 'được', 'không được', 'kinh doanh, làm văn phòng'),
  count('max_people', 9, 'ở tối đa mấy người'),
  pick('tenants', { 'chỉ hộ gia đình': 'family_only', 'chỉ nữ': 'female_only' }, 'chỉ khi bài ghi rõ chỉ cho hộ gia đình, hoặc chỉ cho nữ thuê'),
  count('pay_months', 12, 'mỗi lần đóng mấy tháng: "đóng 3 cọc 1" = 3'),
  count('deposit_months', 12, 'cọc mấy tháng: "đóng 3 cọc 1" = 1'),
  { key: 'available', hint: 'khi nào vào ở được: ngay, hoặc chép ngày trong câu', quote: true, words: { 'ngay': 'now' }, rule: (r, post) => oneOf(['ngay', ...moveIns(post).map(c => c.raw)]) },
  pick('state_price', { 'giá dân': true }, 'điện nước tính giá dân, giá nhà nước'),
  fee('electricity', 'tiền điện một số, tính bằng đồng'),
  fee('water', 'tiền nước, tính bằng đồng'),
  per('water_per', 'water', { 'khối': 'm3', 'người': 'person', 'phòng': 'room' }, 'tiền nước tính theo khối, người hay phòng'),
  fee('service', 'phí dịch vụ, tính bằng đồng'),
  per('service_per', 'service', { 'người': 'person', 'phòng': 'room', 'm2': 'm2' }, 'phí dịch vụ tính theo người, phòng hay m2'),
  fee('internet', 'tiền mạng riêng, tính bằng đồng'),
].map(f => [f.key, f]));
const only = (...keys) => keys.map(k => F[k]);
const TERMS = ['pay_months', 'deposit_months', 'available'], FEES = ['state_price', 'electricity', 'water', 'water_per', 'service', 'service_per', 'internet'];

// `about` tells the model what kind of post it is filling in; `units` marks a list of rooms or addresses.
export const SCHEMAS = {
  house: { about: 'cho thuê cả căn nhà: nhà nguyên căn, nhà riêng, nhà nhiều tầng', units: true,
    fields: only('district', 'floors', 'bedrooms', 'bathrooms', 'furnishing', 'elevator', 'balcony_or_yard', 'car_access', 'motorbike_parking', 'business_use', 'tenants', ...TERMS, 'state_price') },
  apartment: { about: 'cho thuê căn hộ có phòng ngủ riêng: chung cư, tập thể, căn 2 ngủ', units: true,
    fields: only('district', 'on_floor', 'bedrooms', 'bathrooms', 'furnishing', 'washer', 'elevator', 'balcony_or_yard', 'car_access', 'pets', 'business_use', ...TERMS, ...FEES) },
  room: { about: 'cho thuê hoặc nhượng lại một phòng: phòng trọ, studio, CCMN, phòng khép kín', units: true,
    fields: only('district', 'on_floor', 'private_bathroom', 'furnishing', 'washer', 'elevator', 'balcony_or_yard', 'motorbike_parking', 'landlord_free', 'pets', 'electric_bikes', 'max_people', 'tenants', ...TERMS, ...FEES) },
  shared_bed: { about: 'cho thuê giường hoặc box trong phòng ở chung: giường tầng, sleepbox, ký túc xá', units: true,
    fields: only('district', 'on_floor', 'furnishing', 'washer', 'elevator', 'motorbike_parking', 'landlord_free', 'tenants', ...TERMS, ...FEES) },
  business: { about: 'cho thuê văn phòng, mặt bằng, cửa hàng, không để ở', units: true,
    fields: [pick('use', { 'văn phòng': 'office', 'cửa hàng': 'shop', 'mọi mô hình': 'any' }, 'dùng làm gì'),
      ...only('district', 'on_floor', 'furnishing', 'elevator', 'car_access', ...TERMS, ...FEES)] },
  wanted: { about: 'người đăng đang cần tìm chỗ thuê', units: false,
    fields: [pick('looking_for', { 'nhà nguyên căn': 'house', 'căn hộ': 'apartment', 'phòng trọ': 'room', 'giường': 'shared_bed' }, 'muốn thuê loại nào'), copied('wanted_areas', 'các khu vực muốn thuê, chép đúng trong bài'),
      rent('budget_max', 'trả tối đa bao nhiêu triệu một tháng'), count('people', 9, 'mấy người ở'),
      ...only('private_bathroom', 'washer', 'elevator', 'balcony_or_yard', 'motorbike_parking', 'pets', 'electric_bikes', 'available')] },
};
export const TYPES = [...Object.keys(SCHEMAS), 'other'];
export const TYPE_GUIDE = `- house: a whole house, all floors (nhà nguyên căn, nhà riêng)
- apartment: a flat with separate bedrooms (chung cư, tập thể, căn hộ 2PN)
- room: one single room or studio (phòng trọ, studio, CCMN, khép kín)
- shared_bed: a bed in a shared room (giường tầng, sleepbox)
- business: office or shop space (văn phòng, mặt bằng)
- wanted: the writer is looking for a place (cần tìm, cần thuê)
- other: nothing for rent (food, movers, goods, notices)`;
export const TYPE_WORDS = { house: 'nhà nguyên căn', apartment: 'căn hộ', room: 'phòng trọ', shared_bed: 'giường ở ghép', business: 'mặt bằng', wanted: 'tìm thuê', other: 'việc khác' };
export const TYPE_GUIDE_VI = `- nhà nguyên căn: cả một căn nhà, nhiều tầng, thuê hết
- căn hộ: chung cư, tập thể hoặc căn có 1, 2, 3 phòng ngủ riêng
- phòng trọ: một phòng, studio, phòng khép kín, phòng trong CCMN
- giường ở ghép: giường tầng, sleepbox, ký túc xá, chỗ ngủ trong phòng ở chung
- mặt bằng: văn phòng, cửa hàng, chỗ để kinh doanh, không để ở
- tìm thuê: người đăng đang đi tìm chỗ thuê
- việc khác: không cho thuê nhà (đồ ăn, chuyển nhà, bán đồ, thông báo)`;

// How a listing is saved: a field with no value is left out, so a missing field always means null. false and 0 are real answers and stay.
export const stored = v => (Array.isArray(v) ? v.map(stored)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => [k, stored(x)])) : v);
