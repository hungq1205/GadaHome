/**
 * A Hanoi address taken apart, for finding it among addresses already known. It is compared by its parts, because
 * numbers must be right ("ngõ 82" is not "ngõ 28") while a street's name may be typed without accents or misspelt.
 */

/** No accents, no capitals, no punctuation but the slash of "72/5". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();

/** `lanes` from the outermost: ngõ, then ngách, then hẻm. `street` may still hold words that follow the name. */
export interface Parts { house: string | null; lanes: string[]; street: string; areas: string[] }

const LEVEL: Record<string, number> = { ngo: 0, ng: 0, ngach: 1, nghach: 1, ngh: 1, hem: 2 };
/** "7x" is a number with its last digit or digits left out. */
const NUMBER = /^\d+([a-z]|x+)?$/;
const CHAIN = /^\d+([a-z]|x+)?(\/\d+([a-z]|x+)?)+$/;
/** Words before an address that are not part of it. */
const LEAD = new Set(['so', 'sn', 'nha', 'gan', 'tai', 'o', 'dia', 'chi', 'doi', 'dien', 'canh', 'khu', 'vuc', 'cuoi', 'dau', 'mat']);
const ROAD = new Set(['pho', 'duong', 'dg', 'p', 'd']);
const CITY = /( (ha noi|viet nam|vietnam|hanoi|\d{5,6}))+$/;

/** Numbers written onto a word or apart by dots: "168KimGiang", "sn41", "Bình7", "ngõ 40.9.10". */
const spaced = (s: string) => s
  // a location code, such as "2QCC+H3V", is no part of an address
  .replace(/(?<![\p{L}\d])[23456789CFGHJMPQRVWX]{4}\+[23456789CFGHJMPQRVWX]{2,3}(?![\p{L}\d])/giu, ' ')
  .replace(/(\d{2})(?=\p{L}{2})(?!(tr|th|k|m2?|x+)(?!\p{L}))/giu, '$1 ')
  .replace(/(\p{L}{3}|(?<!\p{L})(sn|số|so))(?=\d)/giu, '$1 ')
  .replace(/\d+(\.\d+){2,}|\b\d{2,}\.\d{2,}\b|(?<=\b(ngõ|ngo|ngách|ngach|hẻm|hem) )\d+\.\d+/giu, (n) => n.replaceAll('.', '/'));
const tidy = (s: string) => ` ${fold(s)}`.replace(CITY, '').replace(/\/+(?!\d)/g, ' ').replace(/ +/g, ' ').trim();

/** One comma part: the house number and lanes it starts with, and the words after them. */
function piece(text: string) {
  const t = tidy(text).split(' ').filter(Boolean);
  const lanes: [number, string][] = [];
  let house: string | null = null, i = 0;
  // "Tầng 3 nhà G7 ngõ 477": what stands before the alley is a building's, or the street written first
  const lane = t.findIndex((w, n) => w in LEVEL && (NUMBER.test(t[n + 1] ?? '') || CHAIN.test(t[n + 1] ?? '')));
  const before = lane > 0 && !t.slice(0, lane).every((w) => LEAD.has(w) || NUMBER.test(w) || CHAIN.test(w)) ? t.splice(0, lane) : [];
  while (i < t.length) {
    const w = t[i], next = t[i + 1];
    if (w in LEVEL && next && (NUMBER.test(next) || CHAIN.test(next))) {
      // "ngõ 72/5" is ngõ 72, ngách 5
      next.split('/').forEach((n, at) => lanes.push([LEVEL[w] + at, n])); i += 2;
    } else if (house && !lanes.length && CHAIN.test(w)) {
      // "số 3 132/72": the house, then its ngõ and ngách
      w.split('/').forEach((n, at) => lanes.push([at, n])); i++;
    } else if (!house && /^\d+[a-z]\/\d+$/.test(w)) {
      // "28a/41": a number with a letter is a house, so this one is written from the house outward
      const [h, n] = w.split('/'); house = h; lanes.push([0, n]); i++;
    } else if (!house && CHAIN.test(w)) {
      const all = w.split('/'); house = all.pop()!; all.forEach((n, at) => lanes.push([at, n])); i++;
    } else if (!house && NUMBER.test(w)) { house = w; i++; }
    else if (LEAD.has(w)) i++;
    else if (w === 'lo' && NUMBER.test(next ?? '')) i += 2;
    else break;
  }
  while (i < t.length && ROAD.has(t[i])) i++;
  const plain = (n: string) => n.replace(/^0+(?=\d)/, '');
  const rest = (t.slice(i).join(' ') || before.filter((w) => !LEAD.has(w) && !NUMBER.test(w)).join(' ')).replace(/^ng /, 'ngo ');
  return { house: house && plain(house), lanes: lanes.map(([level, n]): [number, string] => [level, plain(n)]), rest };
}

export function parse(address: string): Parts {
  // a dash with a space on either side parts two things; \"Đình-Thôn\" does not
  const parts = spaced(address.normalize('NFC')).split(/[,;()|]|\s+[-–—]\s*|\s*[-–—]\s+/).map((s) => s.trim()).filter((s) => tidy(s));
  const pieces = parts.map(piece);
  // the part that starts with a number is the address; "Tầng 2" or a building's name may come before it
  let at = pieces.findIndex((p) => p.house || p.lanes.length);
  if (at < 0) at = 0;
  const main = pieces[at];
  if (!main) return { house: null, lanes: [], street: '', areas: [] };
  let after = at + 1, street = main.rest, house = main.house;
  const lanes = [...main.lanes];
  // "12 ngõ 5, Láng Hạ", and "số 12, ngách 99, ngõ 43 Trung Kính": the smallest first, each in its own part
  while (!street && pieces[after]) {
    const next = pieces[after++];
    lanes.push(...next.lanes);
    // "số 3, 132/72": with the house already said, the last of the chain is a lane too
    if (house && next.house && next.lanes.length) lanes.push([next.lanes.length, next.house]); else house ??= next.house;
    street = next.rest;
  }
  // "Xuân Đỉnh, ngõ 207": the street was said first
  street ||= pieces.slice(0, at).reverse().find((p) => p.rest && !/\d/.test(p.rest))?.rest ?? '';
  return { house, lanes: lanes.sort((a, b) => a[0] - b[0]).map(([, n]) => n), street, areas: parts.slice(after).map(tidy).filter(Boolean) };
}

/** Names of districts: on their own they say where, not which street. */
export const DISTRICT = new Set(['ba dinh', 'hoan kiem', 'dong da', 'hai ba trung', 'cau giay', 'tay ho', 'thanh xuan', 'hoang mai', 'long bien', 'ha dong', 'nam tu liem', 'bac tu liem', 'tu liem', 'thanh tri', 'gia lam', 'dong anh', 'hoai duc']);
/** Districts a street is named after too: "ngõ 68 Cầu Giấy" is an alley of that street, "ngõ 68, Cầu Giấy" only somewhere in the district. */
const ALSO_STREET = new Set(['cau giay', 'hoang mai', 'hai ba trung', 'long bien', 'tay ho', 'hoan kiem']);
/** Words that say a kind of thing and not which one. */
const KIND = new Set([...Object.keys(LEVEL), ...ROAD, 'so', 'sn', 'nha', 'tai', 'o', 'dia', 'chi', 'khu', 'vuc', 'to', 'cum', 'phong', 'tang', 'q', 'quan', 'huyen', 'phuong', 'xa', 'thon', 'xom', 'doi', 'va', 'hoac', 'voi']);

/**
 * A house or alley number with no street said: "Ngõ 204", "số 5 ngõ 2, Ba Đình". The city has hundreds of each, so it is
 * no address. `mapped`: written by a map, which ends with the ward, so "1 Ngõ 59, Ô Chợ Dừa" has no street either.
 */
export function nameless(address: string, mapped = false): boolean {
  const parts = spaced(address.normalize('NFC')).split(/[,;()|]|\s+[-–—]\s*|\s*[-–—]\s+/).map((s) => tidy(s).split(' ').filter(Boolean)).filter((t) => t.length);
  const number = (w: string) => /\d/.test(w) && !/[a-z]{3}/.test(w);
  // it has to begin as an address does: "CT2" and "Nhà B1" are buildings
  if (!parts.some((t) => { const at = t.findIndex((w) => !KIND.has(w)); return at >= 0 && (NUMBER.test(t[at]) || CHAIN.test(t[at])); })) return false;
  const last = mapped && parts.length > 1 && !parts.at(-1)!.some(number) ? parts.length - 1 : parts.length;
  return !parts.slice(0, last).some((t) => {
    // what is called a road is one, also by a number: "Đường 800A", "QL6", and so is an alley with a name: "Ngõ Huyện"
    if (t.some((w, i) => {
      const next = t[i + 1];
      if (/^(ql|tl|dt)\d{1,3}[a-z]?$/.test(w)) return true;
      return !!next && !ROAD.has(next) && !(next in LEVEL) && (ROAD.has(w) || (w in LEVEL && !number(next) && next !== 'so'));
    })) return true;
    const words = t.filter((w) => !number(w)), said = words.filter((w) => !KIND.has(w)).join(' ');
    if (!said) return false;
    return !DISTRICT.has(said) || (ALSO_STREET.has(said) && t.some(number) && !words.some((w) => w === 'quan' || w === 'q' || w === 'to'));
  });
}

/** The same, said of an alley. A shop may be called "50", but nothing is called "Ngõ 71". */
export const alleyOnly = (name: string) => /(^| )(ngo|ng|ngach|nghach|ngh|hem) (so )?\d/.test(fold(spaced(name.normalize('NFC')))) && !/ngô/i.test(name.normalize('NFC')) && nameless(name);
