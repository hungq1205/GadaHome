"""Rule-based address finder for Hanoi rental posts, using the OpenStreetMap names in names.json.
   find(text, mode) returns the places found, best first. No model, nothing written for a particular post."""
import json, os, re, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
TONES = '\u0300\u0301\u0303\u0309\u0323'

def bare(w):                      # no accents at all
    return ''.join(c for c in unicodedata.normalize('NFD', w.lower()) if not unicodedata.combining(c)).replace('đ', 'd')
def canon(w):                     # "hoà" and "hòa" become the same word
    d = unicodedata.normalize('NFD', w.lower())
    return ''.join(c for c in d if c not in TONES) + ''.join(sorted(c for c in d if c in TONES))

class Tok:
    __slots__ = 's', 'e', 't', 'low', 'can', 'bare', 'num', 'word', 'cap'
    def __init__(self, s, e, t):
        self.s, self.e, self.t = s, e, t
        self.low, self.can, self.bare = t.lower(), canon(t), bare(t)
        self.num, self.word = t[0].isdigit(), t[0].isalpha()
        self.cap = self.word and t[0].isupper()

TOKEN = re.compile(r'\d+(?:[A-Za-z](?![^\W\d_]))?(?:/\d+(?:[A-Za-z](?![^\W\d_]))?)*|[^\W\d_]+|[^\w\s]|\n')
def tokens(text):
    out = []
    for m in TOKEN.finditer(text.replace('_', ' ')):
        t = m[0]; last = 0
        for k in range(1, len(t)):          # HoàngQuốcViệt -> Hoàng Quốc Việt
            if t[k].isupper() and t[k - 1].islower(): out.append(Tok(m.start() + last, m.start() + k, t[last:k])); last = k
        out.append(Tok(m.start() + last, m.end(), t[last:]))
    return out

# ---------- names from OpenStreetMap ----------
STRIP = {
    'street': r'^((phố|đường|đ\.|ngõ|ngách|hẻm)\s+(\d[\w/]*\s+)?)+',
    'place': r'^(phường|xã|làng|thôn|xóm)\s+',
    'building': r'^(chung cư|tòa nhà|toà nhà|tòa|toà|khu tập thể|nhà tập thể|tập thể|khu đô thị|khu chung cư)\s+',
}
ENGLISH = re.compile(r'\b(road|street|lane|trail|loop|bridge|highway|expressway)\b', re.I)
def gazetteer():
    N = json.load(open(os.path.join(HERE, 'names.json')))
    exact, plain, glued = {}, {}, {}
    for key, kind in (('buildings', 'building'), ('places', 'place'), ('streets', 'street')):
        for name in N[key]:
            name = re.sub(STRIP[kind], '', unicodedata.normalize('NFC', name).strip(), flags=re.I).strip()
            words = [t for t in tokens(name) if t.word or t.num]
            if not words or ENGLISH.search(name) or len(words) > 6 or not any(t.word and len(t.t) > 1 for t in words): continue
            exact[tuple(t.can for t in words)] = kind
            plain[tuple(t.bare for t in words)] = kind
            if len(words) > 1 and all(t.word for t in words): glued[''.join(t.bare for t in words)] = kind
    return exact, plain, glued
EXACT, PLAIN, GLUED = gazetteer()

# ---------- word lists the rules rely on ----------
LANE = {'ngõ', 'ngách', 'hẻm', 'kiệt', 'ngo', 'ngach'}
HOUSE = {'số', 'sn', 'nhà'}
WAY = {('đường',), ('đg',), ('phố',), ('duong',), ('pho',), ('mp',), ('mặt', 'phố'), ('mặt', 'đường')}
AREA = {('phường',), ('p',), ('xã',), ('làng',), ('thôn',), ('xóm',), ('khu',), ('tổ',), ('phuong',)}
BUILD = {('chung', 'cư'), ('cc',), ('toà',), ('tòa',), ('tòa', 'nhà'), ('toà', 'nhà'), ('tập', 'thể'), ('kđt',), ('khu', 'đô', 'thị'), ('khu', 'tập', 'thể'), ('ktt',)}
ANCHORS = sorted(WAY | AREA | BUILD, key=len, reverse=True)
DISTRICTS = {tuple(d.split()) for d in ('ba dinh', 'hoan kiem', 'dong da', 'hai ba trung', 'cau giay', 'tay ho', 'thanh xuan', 'hoang mai', 'long bien', 'ha dong', 'nam tu liem', 'bac tu liem', 'tu liem', 'thanh tri', 'gia lam', 'dong anh', 'hoai duc', 'ha noi', 'hn', 'quan', 'tp')}
NOT_A_LANE = {'m', 'gác', 'tạ', 'tấn', 'bánh', 'ô', 'oto', 'met', 'mét', 'xe', 'phút', 'tầng', 'ngủ', 'pn', 'vs', 'wc'}
# words that describe a post and never belong to a name that OpenStreetMap does not know
FILLER = set('cho thuê nhà phòng giá full nội thất diện tích gần liên hệ có ở và hoặc rộng đẹp mới giờ tầng ngõ ngách số đường phố phường quận căn hộ studio trọ đầy đủ tiện nghi chỉ còn trống vào ngay luôn điện nước dịch vụ sạch thoáng ô tô xe máy thang gác ban công khép kín đồ cao cấp mini chung cư lh zalo ib alo tr triệu nghìn k thiết kế vị trí địa mặt sát cạnh đối cách ra khu vực kinh doanh'.split())
NEAR = {'gần', 'cách', 'sát', 'cạnh', 'thông', 'sang', 'đến', 'tới', 'lân', 'ra', 'đi', 'gan', 'cach', 'view', 'ngắm'}
BEFORE_SCHOOL = {'đh', 'học', 'trường', 'viện', 'chợ', 'bv', 'cđ', 'siêu', 'vincom', 'aeon'}

def common_phrases(posts, least=4):
    """Names that the posts themselves mostly write in small letters ("an ninh", "tự do") are ordinary words."""
    seen = {}
    for p in posts:
        toks = tokens(unicodedata.normalize('NFKC', p))
        if sum(t.cap for t in toks) < .03 * max(1, sum(t.word for t in toks)): continue   # a post with no capitals says nothing
        for i, j, _ in names(toks, False):
            if j - i < 2: continue
            k = tuple(t.can for t in toks[i:j]); a = seen.setdefault(k, [0, 0])
            a[0] += all(t.low == t.t for t in toks[i:j]); a[1] += 1
    return {k for k, (low, n) in seen.items() if n >= least and low / n > .5}

def one_off(word):
    return {word[:i] + word[i + 1:] for i in range(len(word))} | {word}
NEARLY = None
def nearly(phrase):
    """An OpenStreetMap name that differs from the phrase by one letter (accents aside)."""
    global NEARLY
    if NEARLY is None:
        NEARLY = {}
        for words, kind in PLAIN.items():
            w = ' '.join(words)
            if len(words) > 1 and len(w) >= 8 and w.replace(' ', '').isalpha():
                for v in one_off(w): NEARLY.setdefault(v, []).append((w, kind))
    for v in one_off(phrase):
        for w, kind in NEARLY.get(v, ()):
            if w.count(' ') == phrase.count(' ') and abs(len(w) - len(phrase)) <= 1: return kind

def names(toks, loose, typos=False):
    """(start, end, kind) of every OpenStreetMap name, longest first at each position. loose also reads text without accents."""
    i = 0
    while i < len(toks):
        hit = None
        for n in range(min(6, len(toks) - i), 0, -1):
            part = toks[i:i + n]
            if not all(t.word or t.num for t in part) or not any(t.word for t in part): continue
            if part[0].num and n > 1: continue
            kind = EXACT.get(tuple(t.can for t in part))
            if not kind and loose and all(t.low == t.bare for t in part) and sum(len(t.t) for t in part) > 5: kind = PLAIN.get(tuple(t.bare for t in part))
            if kind: hit = (i, i + n, kind); break
        if not hit and typos:
            for n in (4, 3, 2):
                part = toks[i:i + n]
                if len(part) == n and all(t.word and t.cap and t.low not in FILLER for t in part):
                    kind = nearly(' '.join(t.bare for t in part))
                    if kind: hit = (i, i + n, kind); break
        if not hit and loose and toks[i].word and len(toks[i].t) > 6 and toks[i].bare in GLUED: hit = (i, i + 1, GLUED[toks[i].bare])
        if hit: yield hit; i = hit[1]
        else: i += 1

def anchor_at(toks, i):
    for a in ANCHORS:
        if tuple(t.low for t in toks[i:i + len(a)]) == a: return len(a), 'way' if a in WAY else 'area' if a in AREA else 'building'
    return 0, None

def elements(toks, mode, common):
    """The pieces an address is made of: lane or house numbers, names, building codes."""
    use_names, use_anchors, loose = mode != 'anchors', mode != 'names', mode in ('all', 'typos')
    known = {i: (j, k) for i, j, k in names(toks, loose, mode == 'typos')} if use_names else {}
    out, i, n = [], 0, len(toks)
    def next_word(k): return toks[k].low if k < n else ''
    while i < n:
        t = toks[i]
        if use_anchors and (t.low in LANE or t.low in HOUSE):
            k = i + 1
            while k < n and (toks[k].low in (':', '.', 'nhà') or t.low == 'ngõ' and toks[k].low == 'số'): k += 1
            if k < n and toks[k].num and next_word(k + 1) not in NOT_A_LANE and not (t.low == 'nhà' and '/' not in toks[k].t):
                out.append(('lane' if t.low in LANE else 'house', i, k + 1)); i = k + 1; continue
        if use_anchors and t.num and '/' in t.t and i + 1 < n and (i + 1 in known or toks[i + 1].cap or next_word(i + 1) in LANE or anchor_at(toks, i + 1)[0]):
            out.append(('house', i, i + 1)); i += 1; continue
        if use_anchors:
            size, what = anchor_at(toks, i)
            if size:
                k = i + size
                while k < n and toks[k].low in (':', '.'): k += 1
                if k in known and not (what == 'area' and known[k][0] - k < 1):
                    out.append((what + '+name', i, known[k][0])); i = known[k][0]; continue
                j = free_name(toks, k)
                if j > k and what != 'area': out.append((what + '+new', i, j)); i = j; continue
                if what == 'building' and k < n and re.fullmatch(r'[A-Z]{0,4}\d+[A-Z]?', toks[k].t): out.append(('building+new', i, k + 1)); i = k + 1; continue
        if i in known:
            j, kind = known[i]; part = toks[i:j]
            before = next_word(i - 1) if i else ''
            numbered = bool(out) and out[-1][0] in ('lane', 'house') and out[-1][2] == i
            if use_anchors and not numbered and i and toks[i - 1].num and before and next_word(i - 2) not in ('giá', 'tầng', 'p') and j - i > 1:
                out.append(('house', i - 1, i)); numbered = True                      # "999 Minh Khai"
            after_lane = before in LANE                                               # "ngõ Thổ Quan"
            if mode == 'names' or numbered or after_lane: out.append(('name', i, j))
            else:
                key = tuple(x.can for x in part)
                if (j - i > 1 or len(part[0].t) > 6 and part[0].bare in GLUED) and key not in common: out.append(('name', i, j))
            i = j; continue
        if use_anchors and out and out[-1][0] in ('lane', 'house') and out[-1][2] == i:
            j = free_name(toks, i)
            if j > i: out.append(('new', i, j)); i = j; continue
        i += 1
    return out

def free_name(toks, i):
    """Capitalised words that follow an anchor, for names OpenStreetMap does not have."""
    j = i
    while j < len(toks) and j - i < 4 and toks[j].word and toks[j].cap and toks[j].low not in FILLER: j += 1
    return j

JOIN = {',', '-', '–', '—', '.', '/', '(', '|', 'phường', 'đường', 'phố', 'khu', 'p', 'quận', 'q'}
def chains(toks, els):
    out = []
    for el in els:
        if out:
            gap = toks[out[-1][-1][2]:el[1]]
            if len(gap) <= 2 and all(t.low in JOIN for t in gap): out[-1].append(el); continue
        out.append([el])
    return out

def is_district(toks, el):
    words = [t.bare for t in toks[el[1]:el[2]] if t.word]
    if words[:1] == ['quan'] and len(words) > 1: words = words[1:]
    return tuple(words) in DISTRICTS or ''.join(words) in {''.join(d) for d in DISTRICTS}

def find(text, mode='all', common=frozenset()):
    """mode: 'names' = only OpenStreetMap names, 'anchors' = only the words around an address, 'rules' = both,
       'all' = both, plus names typed without accents or glued together,
       'typos' = 'all' plus names with one letter wrong."""
    text = unicodedata.normalize('NFKC', text)
    toks = tokens(text)
    found = []
    for chain in chains(toks, elements(toks, mode, common)):
        if mode != 'names':
            # a district at the end is not part of the address, unless a lane number points at it ("999 Cầu Giấy")
            while chain and chain[-1][0] in ('name', 'new') and is_district(toks, chain[-1]) and not (len(chain) > 1 and chain[-2][0] in ('lane', 'house') and chain[-2][2] == chain[-1][1]):
                chain = chain[:-1]
            while chain and chain[0][0] == 'name' and is_district(toks, chain[0]) and len(chain) == 1: chain = chain[1:]
            if not chain: continue
        a, b = chain[0][1], chain[-1][2]
        kinds = [c[0] for c in chain]
        near = False
        if mode != 'names':
            k = a - 1; seen = 0
            while k >= 0 and toks[k].low not in ('\n', ':', '!', '?', '•', '*', '+', ';') and seen < 14:
                if toks[k].low in NEAR or toks[k].low in BEFORE_SCHOOL and a - k <= 3: near = True; break
                k -= 1; seen += 1
        line = text.rfind('\n', 0, toks[a].s) + 1
        tag = '#' in text[max(line, toks[a].s - 2):toks[a].s]
        score = 4 * any(x in ('lane', 'house') for x in kinds) + 3 * any('name' in x for x in kinds) + any('+' in x for x in kinds) - 10 * near - 5 * tag
        found.append({'text': re.sub(r'\s+', ' ', text[toks[a].s:toks[b - 1].e]), 'near': near, 'score': score, 'at': toks[a].s})
    found.sort(key=lambda f: (-f['score'], f['at']))
    return found

def addresses(text, mode='all', common=frozenset()):
    """The places the post offers: what is only mentioned as nearby is left out, and repeats are dropped."""
    out, keys = [], []
    for f in find(text, mode, common):
        k = re.sub(r'[\W_]', '', bare(f['text']))
        if f['near'] or any(k in o for o in keys): continue
        out.append(f['text']); keys.append(k)
    return out
