// Reads a free-text wish ("3 phòng ngủ ở Tây Hồ dưới 20 triệu, nuôi mèo") into the search page's filters.
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const AREAS = ['Tây Hồ', 'Long Biên', 'Hà Đông', 'Cầu Giấy'];
const WORDS = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5 };
export const LO = 10, HI = 25, MIN = 10, MAX = 40;
const num = s => parseFloat(s.replace(',', '.'));
const snap = v => Math.round(v * 2) / 2;

export function parse(text) {
  text = text.replace(/\s+/g, ' '); const t = plain(text), out = { room: null, am: {}, lo: null, hi: null, area: null };
  const r = t.match(/\b(\d+|mot|hai|ba|bon|nam)\s*(phong ngu|phong|pn|ngu)\b/);
  if (r) { const n = WORDS[r[1]] || Number(r[1]); if (n >= 1) out.room = n >= 4 ? '4+' : String(n); }

  const N = '(\\d+(?:[.,]\\d+)?)', U = '\\s*(?:trieu|tr)\\b';
  let m;
  if ((m = t.match(new RegExp(N + '\\s*(?:trieu|tr)?\\s*(?:-|–|den|toi)\\s*' + N + U)))) { out.lo = num(m[1]); out.hi = num(m[2]); }
  else if ((m = t.match(new RegExp('(?:tren|hon|tu)\\s*' + N + U)))) { out.lo = num(m[1]); out.hi = MAX; }
  else if ((m = t.match(new RegExp('(?:tam|khoang|co)\\s*' + N + U)))) { out.lo = num(m[1]) - 3; out.hi = num(m[1]) + 3; }
  else if ((m = t.match(new RegExp(N + U)))) { out.lo = MIN; out.hi = num(m[1]); }
  if (out.hi != null) {
    // the search page's price range is 10–40 triệu: a wish outside it is left alone rather than bent
    if (out.hi < MIN + 1 || out.lo > MAX - 1 || out.hi <= out.lo) out.lo = out.hi = null;
    else { out.lo = snap(Math.max(MIN, out.lo)); out.hi = snap(Math.min(MAX, out.hi)); }
  }

  if (/\b(thu cung|nuoi meo|nuoi cho|cho meo|meo|cun)\b/.test(t)) out.am.pet = true;
  if (/\b(noi that|full do|du do)\b/.test(t)) out.am.furn = true;
  if (/sân|vườn/.test(text.toLowerCase().normalize('NFC')) || /\bsan vuon\b/.test(t)) out.am.yard = true;
  if (/\b(de xe|do xe|dau xe|cho xe|gara|o to|oto)\b/.test(t)) out.am.park = true;
  out.area = AREAS.find(a => t.includes(plain(a))) || null;
  return out;
}
