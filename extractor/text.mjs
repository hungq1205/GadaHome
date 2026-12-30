// Reads amounts, areas, districts and phones out of a post, so the grammar can offer only values the post contains.
export const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
export const clean = t => t.normalize('NFKC').replace(/["\\]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ *\n[\s]*/g, '\n').trim();

const uniq = (list, key = c => c.raw) => [...new Map(list.map(c => [key(c), c])).values()];
const num = s => parseFloat(s.replace(',', '.'));
const tail = d => d ? Number(d) / 10 ** d.length : 0;                 // 3tr8 -> .8, 3tr65 -> .65
const END = '(?![\\p{L}\\d]|[.,]\\d)', START = '(?<![\\p{L}\\d.,])';
const TR = '(?:triệu|triêu|trieu|tr)';

// Monthly rents in VND. "5x" and "2,xtr" hide the exact figure, so `hidden` keeps them as written; lo and hi then only order them.
export function prices(text) {
  const out = [], add = (raw, lo, hi = lo, hidden) => { if (lo >= 8e5 && lo <= 3e8) out.push({ raw: raw.trim(), lo: Math.round(lo), hi: Math.round(hi), ...(hidden && { hidden }) }); };
  const each = (re, fn) => { for (const m of text.matchAll(new RegExp(re, 'giu'))) fn(m); };
  each(`${START}(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*(?:-|–|đến|tới)\\s*\\d{1,3}(?:[.,]\\d{1,2})?\\s*${TR}`, m => add(m[1], num(m[1]) * 1e6));
  each(`${START}(\\d{1,3})\\s*tr(\\d{1,3})${END}`, m => add(m[0], (Number(m[1]) + tail(m[2])) * 1e6));
  each(`${START}(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*${TR}${END}`, m => add(m[0], num(m[1]) * 1e6));
  each(`${START}(\\d{1,3}(?:[.,]\\d{3}){2})(?:\\s*(?:đ|vnđ|vnd|đồng))?${END}`, m => add(m[0], Number(m[1].replace(/[.,]/g, ''))));
  each(`(?<!(?:ngõ|ngách|số|hẻm)\\s*)${START}((\\d{1,2})[.,]?x{1,3})(?:tr|triệu)?${END}`, m => add(m[0], m[2] * 1e6, undefined, m[1]));
  const found = uniq(out).sort((a, b) => text.indexOf(a.raw) - text.indexOf(b.raw));
  // "4 triệu - 4.5 triệu" is one price with a range, not two prices.
  return found.reduce((all, c) => {
    const last = all.at(-1), from = last && text.indexOf(last.raw) + last.raw.length, gap = last && text.slice(from, text.indexOf(c.raw, from));
    if (last && !last.hidden && !c.hidden && last.hi === last.lo && c.lo > last.lo && /^\s*(?:-|–|đến|tới)[\s#]*$/.test(gap)) all[all.length - 1] = { raw: `${last.raw}${gap}${c.raw}`, lo: last.lo, hi: c.hi };
    else all.push(c);
    return all;
  }, []);
}

// Fee amounts in VND: 4k, 4k2, 3.5k, 4.000đ, 100/1n, 35/khối.
export function fees(text) {
  const out = [], add = (raw, v) => { if (v >= 1e3 && v <= 1e6) out.push({ raw: raw.trim(), v: Math.round(v) }); };
  const each = (re, fn) => { for (const m of text.matchAll(new RegExp(re, 'giu'))) fn(m); };
  each(`${START}(\\d{1,3})k(\\d)${END}`, m => add(m[0], (Number(m[1]) + tail(m[2])) * 1e3));
  each(`${START}(\\d{1,3}(?:[.,]\\d)?)\\s*(?:k|n|nghìn|ngàn)${END}`, m => add(m[0], num(m[1]) * 1e3));
  each(`${START}(\\d{1,3}[.,]\\d{3})(?:\\s*(?:đ|vnđ|vnd|đồng))?${END}`, m => add(m[0], Number(m[1].replace(/[.,]/g, ''))));
  each(`${START}(\\d{2,3})\\s*(?=/\\s*(?:1n|khối|m3|m³|người|phòng))`, m => add(m[1], m[1] * 1e3));
  return uniq(out);
}

export function areas(text) {
  const out = [], add = (raw, v) => { if (v >= 8 && v <= 1000) out.push({ raw, v }); };
  const each = (re, fn) => { for (const m of text.matchAll(new RegExp(re, 'giu'))) fn(m); };
  each(`${START}(\\d{1,4})m(\\d)(?=\\s*x)`, m => m[2] === '2' ? add(m[1], +m[1]) : add(`${m[1]}.${m[2]}`, +`${m[1]}.${m[2]}`));
  each(`(?<![\\d.,])(\\d{1,4}(?:[.,]\\d)?)\\s*(?:m2|m²|m\\s*vuông|mét vuông|m)(?=x|${END})`, m => add(m[1].replace(',', '.'), num(m[1])));
  each(`(?:dt|diện tích)[^\\d\\n]{0,10}(\\d{2,4}(?:[.,]\\d)?)`, m => add(m[1].replace(',', '.'), num(m[1])));
  return uniq(out);
}

const DISTRICTS = {
  'Ba Đình': ['ba dinh', 'badinh'], 'Hoàn Kiếm': ['hoan kiem', 'hoankiem'], 'Đống Đa': ['dong da', 'dongda'],
  'Hai Bà Trưng': ['hai ba trung', 'haibatrung', 'hbt'], 'Cầu Giấy': ['cau giay', 'caugiay'], 'Tây Hồ': ['tay ho', 'tayho'],
  'Thanh Xuân': ['thanh xuan', 'thanhxuan'], 'Hoàng Mai': ['hoang mai', 'hoangmai'], 'Long Biên': ['long bien', 'longbien'],
  'Hà Đông': ['ha dong', 'hadong'], 'Nam Từ Liêm': ['nam tu liem', 'namtuliem'], 'Bắc Từ Liêm': ['bac tu liem', 'bactuliem'],
  'Thanh Trì': ['thanh tri', 'thanhtri'], 'Gia Lâm': ['gia lam', 'gialam'], 'Đông Anh': ['dong anh', 'donganh'], 'Hoài Đức': ['hoai duc', 'hoaiduc'],
};
export const districts = text => {
  const t = plain(text).replace(/_/g, ' ');
  return Object.keys(DISTRICTS).filter(d => DISTRICTS[d].some(a => new RegExp(`(?<![a-z])${a}(?![a-z])`).test(t)));
};

export function phones(text) {
  const words = { MỘT: 1, HAI: 2, BA: 3, BỐN: 4, NĂM: 5, SÁU: 6, BẢY: 7, TÁM: 8, CHÍN: 9, KHÔNG: 0 };
  const t = text.replace(/(?<!\p{L})(MỘT|HAI|BA|BỐN|NĂM|SÁU|BẢY|TÁM|CHÍN|KHÔNG)(?!\p{L})/gu, w => words[w]);
  return [...new Set([...t.matchAll(/(?<!\d)0(?:[ .]?\d){9}(?!\d)/g)].map(m => m[0].replace(/\D/g, '')))];
}

export const moveIns = text => uniq([
  ...[...text.matchAll(/(?<![\d/])(\d{1,2})[/_](\d{1,2})(?:[/_]\d{2,4})?(?![\d/])/g)].filter(m => +m[1] <= 31 && +m[2] <= 12 && m[0] !== '24/7'),
  ...text.matchAll(/(?:đầu|giữa|cuối)\s+tháng(?:\s*\d{1,2}(?:\/\d{4})?)?/giu),
].map(m => ({ raw: m[0] })));

// "15/1", "cuối tháng" -> a date, counted from the day the post was made.
export function toDate(raw, postedAt) {
  const p = postedAt ? new Date(postedAt) : new Date(), pad = n => String(n).padStart(2, '0');
  const at = (y, m, d) => { const last = new Date(y, m, 0).getDate(); return m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(m)}-${pad(Math.min(d, last))}` : null; };
  const year = (y, m) => y ? (y < 100 ? 2000 + y : y) : p.getFullYear() + (m < p.getMonth() + 1 - 6 ? 1 : 0);
  let m = raw.match(/^(\d{1,2})[/_](\d{1,2})(?:[/_](\d{2,4}))?$/);
  if (m) return at(year(+m[3] || 0, +m[2]), +m[2], +m[1]);
  m = raw.toLowerCase().match(/^(đầu|giữa|cuối)\s+tháng(?:\s*(\d{1,2})(?:\/(\d{4}))?)?$/);
  if (!m) return null;
  const mo = +m[2] || p.getMonth() + 1;
  return at(year(+m[3] || 0, mo), mo, { đầu: 1, giữa: 15, cuối: 31 }[m[1]]);
}
