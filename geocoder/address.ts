/**
 * A Hanoi address taken apart, for finding it among addresses already known. It is compared by its parts, because
 * numbers must be right ("ngõ 82" is not "ngõ 28") while a street's name may be typed without accents or misspelt.
 */

/** No accents, no capitals, no punctuation but the slash of "72/5". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();

/** `lanes` from the outermost: ngõ, then ngách, then hẻm. `street` may still hold words that follow the name. */
export interface Parts { house: string | null; lanes: string[]; street: string; areas: string[] }

const LEVEL: Record<string, number> = { ngo: 0, ng: 0, ngach: 1, nghach: 1, hem: 2 };
const NUMBER = /^\d+[a-z]?$/;
const CHAIN = /^\d+[a-z]?(\/\d+[a-z]?)+$/;
/** Words before an address that are not part of it. */
const LEAD = new Set(['so', 'sn', 'nha', 'gan', 'tai', 'o', 'dia', 'chi', 'doi', 'dien', 'canh', 'khu', 'vuc', 'cuoi', 'dau', 'mat']);
const ROAD = new Set(['pho', 'duong', 'dg', 'p', 'd']);
const CITY = /( (ha noi|viet nam|vietnam|hanoi|\d{5,6}))+$/;

const tidy = (s: string) => ` ${fold(s)}`.replace(CITY, '').trim();

/** One comma part: the house number and lanes it starts with, and the words after them. */
function piece(text: string) {
  const t = tidy(text).split(' ').filter(Boolean);
  const lanes: [number, string][] = [];
  let house: string | null = null, i = 0;
  while (i < t.length) {
    const w = t[i], next = t[i + 1];
    if (w in LEVEL && next && (NUMBER.test(next) || CHAIN.test(next))) {
      // "ngõ 72/5" is ngõ 72, ngách 5
      next.split('/').forEach((n, at) => lanes.push([LEVEL[w] + at, n])); i += 2;
    } else if (!house && CHAIN.test(w)) {
      const all = w.split('/'); house = all.pop()!; all.forEach((n, at) => lanes.push([at, n])); i++;
    } else if (!house && NUMBER.test(w)) { house = w; i++; }
    else if (LEAD.has(w)) i++;
    else break;
  }
  while (i < t.length && ROAD.has(t[i])) i++;
  const plain = (n: string) => n.replace(/^0+(?=\d)/, '');
  return { house: house && plain(house), lanes: lanes.sort((a, b) => a[0] - b[0]).map(([, n]) => plain(n)), rest: t.slice(i).join(' ') };
}

export function parse(address: string): Parts {
  // a dash with a space on either side parts two things; \"Đình-Thôn\" does not
  const parts = address.split(/[,;()|]|\s+[-–—]\s*|\s*[-–—]\s+/).map((s) => s.trim()).filter((s) => tidy(s));
  const pieces = parts.map(piece);
  // the part that starts with a number is the address; "Tầng 2" or a building's name may come before it
  let at = pieces.findIndex((p) => p.house || p.lanes.length);
  if (at < 0) at = 0;
  const main = pieces[at];
  if (!main) return { house: null, lanes: [], street: '', areas: [] };
  let after = at + 1, street = main.rest;
  if (!street && pieces[after]) street = pieces[after++].rest;          // "12 ngõ 5, Láng Hạ"
  return { house: main.house, lanes: main.lanes, street, areas: parts.slice(after).map(tidy).filter(Boolean) };
}
