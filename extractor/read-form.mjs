// Reads a pasted post into the fields of the posting form. The free version: word rules, no model.
// A field is given only when the text says it plainly; the person checks everything before sending.
import { areas, clean, districts, fees, moveIns, phones, plain, prices, toDate } from './text.mjs';

const amount = (line, most = 2e6) => fees(line).find(f => f.v <= most)?.v ?? prices(line)[0]?.lo;

/** The first line that has one of the words, without accents. */
const lineWith = (lines, re) => lines.find(l => re.test(plain(l)));

export function readFields(raw, today = new Date()) {
  const text = clean(String(raw)), lines = text.split('\n'), all = plain(text), home = {};
  const has = re => re.test(all);
  const set = (key, value) => { if (value !== undefined && value !== null && value !== '') home[key] = value; };
  const yesNo = (key, no, yes) => { if (has(no)) home[key] = false; else if (has(yes)) home[key] = true; };
  const count = (key, re, most) => { const n = Number(all.match(re)?.[1]); if (n >= 1 && n <= most) home[key] = n; };

  if (has(/nha nguyen can|nguyen can|cho thue (ca )?nha\b|nha rieng|nha \d+ tang/)) home.type = 'house';
  else if (has(/o ghep|giuong tang|sleepbox|ktx|ky tuc/)) home.type = 'shared_bed';
  else if (has(/phong|studio|ccmn|can ho|chung cu/)) home.type = 'room';

  const found = phones(text);
  if (found.length) home.phones = found.slice(0, 3);

  // fee lines are not the rent
  const parts = lines.flatMap(l => l.split(/;|\||,(?!\d)|\.\s|\s-\s/));
  const rent = prices(parts.filter(l => !/(^|\W)(dien|nuoc|mang|internet|wifi|dich vu|dv|gui xe|coc)(\W|$)/.test(plain(l)) || /gia|thue/.test(plain(l))).join('\n'))[0];
  if (rent) { set('price_from', rent.lo); if (rent.hi > rent.lo) set('price_to', rent.hi); }
  set('area_m2', areas(text)[0]?.v);
  const where = districts(text);
  if (where.length === 1) home.district = where[0];
  const address = lineWith(lines, /(^|\W)(ngo|ngach|hem|so nha|duong|pho|dia chi|dc)(\W)/);
  if (address) {
    const from = address.match(/(số\s*(nhà\s*)?\d|ngõ|ngách|hẻm|đường|phố|địa chỉ|đc)[\s\S]*/iu)?.[0];
    // the address runs on while each part after a comma still names a place
    const parts = from?.replace(/^(địa chỉ|đc)\s*[:\-]?\s*/iu, '').split(/[.;!|]|\s+(?:giá|dt|diện tích|liên hệ|lh)\b|0\d{9}/iu)[0].split(/,|\s-\s/) ?? [];
    const stop = parts.findIndex((p, i) => i > 0 && !/(^|\W)(ngo|ngach|hem|so|duong|pho|phuong|khu|toa|lang|xom|thon|tap the|chung cu|kdt)(\W|$)/.test(plain(p)));
    const kept = parts.slice(0, stop < 0 ? parts.length : stop).join(',').trim().replace(/[,:\-]+$/, '').trim();
    if (kept) home.address = kept.slice(0, 200);
  }

  count('bedrooms', /(\d{1,2})\s*(?:pn\b|phong ngu|ngu\b)/, 30);
  count('bathrooms', /(\d{1,2})\s*(?:wc\b|vs\b|ve sinh|phong tam)/, 30);
  count('floors', /(\d{1,2})\s*tang\b/, 30);
  count('on_floor', /(?:^|\W)(?:o )?tang\s*(\d{1,2})\b/, 50);
  count('max_people', /(?:toi da|max)\s*(\d)\s*nguoi/, 20);
  count('deposit_months', /coc\s*(\d{1,2})(?!\d|[.,]\d|\s*(?:tr|trieu|k)\b)/, 12);          // "cọc 2tr" is money, not months
  count('pay_months', /(?<!hop )dong\s*(\d{1,2})(?!\d|[.,]\d|\s*(?:tr|trieu|k)\b)/, 12);     // "đóng 3", not "hợp đồng 6"
  count('contract_months', /hop dong\s*(?:toi thieu\s*)?(\d{1,2})\s*thang/, 60);

  yesNo('private_bathroom', /(wc|vs|ve sinh) chung|\bvsc\b/, /khep kin|vskk|(wc|vs|ve sinh) rieng/);
  yesNo('private_kitchen', /bep chung/, /bep rieng/);
  yesNo('elevator', /khong( co)? thang may/, /thang may/);
  yesNo('balcony_or_yard', /khong( co)? ban ?cong/, /ban ?cong|san phoi|logia|lo gia/);
  yesNo('motorbike_parking', /khong( co)? (cho )?(de|gui) xe/, /(cho|ham|nha) (de|gui) xe|de xe (free|mien phi|rong)/);
  yesNo('landlord_free', /(?<!khong )chung chu(?! de)/, /khong chung chu/);
  yesNo('pets', /(khong|cam) (duoc )?(nuoi )?(pet|cho meo|thu cung)/, /(cho|duoc) (nuoi )?(pet|cho meo|thu cung)|nuoi pet (ok|thoai mai)/);
  if (has(/thuong luong|co bot|fix nhe/)) home.negotiable = true;
  if (has(/pass (phong|lai|hd|hop dong)|nhuong (phong|lai)/)) home.lease_takeover = true;
  if (has(/ngan han|theo ngay|theo tuan/)) home.short_stay = true;

  if (has(/full (do|noi that)|day du (do|noi that)|du do\b/)) home.furnishing = 'full';
  else if (has(/do co ban|noi that co ban/)) home.furnishing = 'basic';
  else if (has(/nha trong|phong trong khong do|khong do\b/)) home.furnishing = 'empty';
  if (has(/may giat chung/)) home.washer = 'shared';
  else if (has(/may giat rieng/)) home.washer = 'private';
  if (has(/o to vao (tan )?nha|gara o ?to/)) home.car_access = 'inside';
  else if (has(/o to (do|dau) cua/)) home.car_access = 'door';

  if (has(/studio/)) home.layout = 'studio';
  else if (has(/1n1k|1 ngu 1 khach/)) home.layout = '1n1k';
  else if (has(/2n1k|2 ngu 1 khach/)) home.layout = '2n1k';
  else if (has(/gac xep|gac lung/)) home.layout = 'loft';
  if (has(/ccmn|chung cu mini/)) home.building = 'ccmn';
  else if (has(/tap the/)) home.building = 'tap_the';
  else if (has(/chung cu/)) home.building = 'chung_cu';
  else if (has(/nha tro|day tro/)) home.building = 'nha_tro';

  if (has(/chi (cho )?(ban )?nu\b|\bnu o\b/)) home.tenants = 'female_only';
  else if (has(/chi (cho )?nam\b/)) home.tenants = 'male_only';
  else if (has(/(cho )?ho gia dinh/)) home.tenants = 'family_only';

  const fee = (key, re, per) => {
    const line = lineWith(lines, re);
    if (!line) return;
    // only what follows the word, up to the next fee
    const p = plain(line), at = p.search(re), part = line.length === p.length ? line.slice(at).split(/[,;|]|\s-\s/)[0] : line;
    set(key, amount(part));
    if (per && home[key] !== undefined) set(key + '_per', per(plain(part)));
  };
  const per = p => /\/\s*(1?\s*nguoi|ng\b|1ng)/.test(p) ? 'person' : /\/\s*(khoi|m3|1n)|m³/.test(p) ? 'm3' : /\/\s*(1\s*)?phong/.test(p) ? 'room' : undefined;
  fee('electricity', /(^|\W)dien(\W|$)(?!\s*tich)/);
  fee('water', /(^|\W)nuoc(\W|$)/, per);
  fee('internet', /(^|\W)(mang|internet|wifi)(\W|$)/);
  fee('service', /(^|\W)(dich vu|dv)(\W|$)/, per);
  fee('parking_fee', /(^|\W)(gui xe|phi xe)(\W|$)/);

  const when = moveIns(lineWith(lines, /vao o|trong tu|nhan phong|chuyen vao|don vao/) ?? '')[0];
  if (has(/vao o (ngay|luon)|o ngay|o luon|co san phong|phong trong san/)) home.available = 'now';
  else if (when) set('available', toDate(when.raw, today));

  return home;
}

export const readForm = async text => ({ by: 'rules', home: readFields(text) });
