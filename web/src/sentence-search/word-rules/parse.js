// Reads a free-text wish ("phòng trọ Cầu Giấy dưới 4tr, nuôi mèo") into the search page's filters. Plain rules, no model.
import { rangeOf } from '../../search/data.js';

const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const DISTRICTS = ['Nam Từ Liêm', 'Bắc Từ Liêm', 'Hai Bà Trưng', 'Ba Đình', 'Hoàn Kiếm', 'Đống Đa', 'Cầu Giấy', 'Tây Hồ', 'Thanh Xuân',
  'Hoàng Mai', 'Long Biên', 'Hà Đông', 'Thanh Trì', 'Gia Lâm', 'Đông Anh', 'Hoài Đức'];
const WORDS = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5 };
// words that are never part of a street's name. With accents, so that "Đội Cấn" is not mistaken for "cần"
const FILLER = new Set(('ở tại gần tìm thuê cho cần muốn mình em nhà phòng trọ ngõ ngách đường phố quận giá triệu tr dưới trên tầm khoảng từ đến tới ' +
  'có không và hoặc với để xe nuôi mèo chó thú cưng nội thất sân vườn ngủ riêng đẹp rộng mới thoáng mát yên tĩnh khu vực tháng hà nội ' +
  'thue tim nha phong gia duoi tren tam khoang trieu').split(' '));
const ROAD = new Set(['đường', 'phố', 'ngõ', 'ngách', 'duong', 'pho', 'ngo', 'ngach']);
const num = s => parseFloat(s.replace(',', '.'));
const snap = v => Math.round(v * 2) / 2;
const N = '(\\d+(?:[.,]\\d+)?)', U = '\\s*(?:trieu|tr|cu)\\b';
const PRICE = [
  [new RegExp(N + '\\s*(?:trieu|tr|cu)?\\s*(?:-|–|den|toi)\\s*' + N + U), 'between'],
  [new RegExp('(?:tren|hon|tu|it nhat)\\s*' + N + U), 'over'],
  [new RegExp('(?:tam|khoang|co|gan)\\s*' + N + U), 'around'],
  [new RegExp('(?:(?:duoi|toi da|khong qua)\\s*)?' + N + U), 'under'],
];

/**
 * `names`  addresses of the loaded listings (name and district); a street is only believed when one of them has it
 * `kinds`  the kinds already chosen, used when the sentence names none
 * Gives    { types, room, am, lo, hi, area, street }. `types` is set only when the sentence names a kind, or when its price
 *          fits none of `kinds` and both kinds have to be searched. null = the sentence did not say.
 */
export function parse(text, { names = [], kinds = ['house'] } = {}) {
  const said = text.replace(/\s+/g, ' ').trim().normalize('NFC'), t = plain(said);
  const out = { types: null, room: null, am: {}, lo: null, hi: null, area: null, street: null };
  let rest = t;                                    // what no rule has used yet; used parts become blanks, so places keep
  const use = m => { const at = rest.indexOf(m); if (at >= 0) rest = rest.slice(0, at) + '|'.repeat(m.length) + rest.slice(at + m.length); };
  const take = re => { const m = rest.match(re); if (m) use(m[0]); return m; };

  const room = /\b(?:phong tro|nha tro|phong cho thue|thue phong|tim phong|phong (?=gia|duoi|tam|khoang|khep kin))\b|^phong\b(?! ngu)/.test(t);
  const house = /\b(nha rieng|nguyen can|ca nha|thue nha(?! tro)|tim nha(?! tro))\b/.test(t);
  if (room || house) out.types = [...(house ? ['house'] : []), ...(room ? ['room'] : [])];

  const r = rest.match(/\b(\d+|mot|hai|ba|bon|nam)\s*(phong ngu|pn|ngu|phong(?! tro| cho))\b/);
  // "thuê 1 phòng" asks for a room to rent, not for one bedroom
  if (r && !(r[2] === 'phong' && /(thue|tim|can) $/.test(t.slice(0, r.index)))) {
    const n = WORDS[r[1]] || Number(r[1]);
    if (n >= 1) { out.room = n >= 4 ? '4+' : String(n); use(r[0]); }
  }

  // "3tr5" and "3 triệu rưỡi" are 3.5
  rest = rest.replace(/(\d+) ?(?:trieu|tr|cu) ?ruoi\b/g, (m, a) => `${a}.5tr`.padEnd(m.length, ' '))
    .replace(/(\d+)(?:trieu|tr|cu)(\d)\b/g, (m, a, b) => `${a}.${b}tr`.padEnd(m.length, ' '));
  for (const [re, how] of PRICE) {
    const m = take(re);
    if (!m) continue;
    const a = num(m[1]), b = m[2] === undefined ? null : num(m[2]);
    // a price no chosen kind can have means the other kind was meant too
    const fits = k => (how === 'over' ? a >= rangeOf(k).min && a < rangeOf(k).max : (b ?? a) > rangeOf(k).min && a < rangeOf(k).max);
    if (!out.types && !fits(kinds)) out.types = ['house', 'room'];
    const { min, max } = rangeOf(out.types || kinds), near = a <= 10 ? 1 : 3;
    let [lo, hi] = how === 'between' ? [a, b] : how === 'over' ? [a, max] : how === 'around' ? [a - near, a + near] : [min, a];
    if (hi > min && lo < max && hi > lo) { out.lo = snap(Math.max(min, lo)); out.hi = snap(Math.min(max, hi)); }
    break;
  }

  if (take(/\b(thu cung|nuoi meo|nuoi cho|cho meo|meo|cun)\b/)) out.am.pet = true;
  if (take(/\b(noi that|full do|du do)\b/)) out.am.furn = true;
  if (/sân|vườn/.test(said.toLowerCase()) || /\bsan vuon\b/.test(t)) { out.am.yard = true; take(/\bsan( vuon)?\b|\bvuon\b/); }
  if (take(/\b(de xe|do xe|dau xe|cho xe|gara|o to|oto)\b/)) out.am.park = true;

  out.area = DISTRICTS.find(a => rest.includes(plain(a))) || null;
  if (out.area) use(plain(out.area));
  out.street = street(said, rest, names);
  return out;
}

/** The longest run of unused words that some listing's address has. One word is enough only after "đường", "phố" or "ngõ". */
function street(said, rest, names) {
  if (!names.length) return null;
  const known = names.map(n => ` ${plain(n).replace(/[^a-z0-9]+/g, ' ').trim()} `);
  const words = [...said.matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]+/gu)].map(m => ({ w: m[0].toLowerCase(), at: m.index, end: m.index + m[0].length }));
  const free = x => /^[\p{L}\p{N}]+$/u.test(x.w) && !FILLER.has(x.w) && !rest.slice(x.at, x.end).includes('|');
  for (let size = 4; size >= 1; size--) {
    for (let i = 0; i + size <= words.length; i++) {
      const run = words.slice(i, i + size);
      if (!run.every(free) || (size === 1 && !ROAD.has(words[i - 1]?.w))) continue;
      const phrase = ` ${run.map(x => plain(x.w)).join(' ')} `;
      if (phrase.trim().length >= 3 && known.some(n => n.includes(phrase))) return said.slice(run[0].at, run.at(-1).end);
    }
  }
  return null;
}
