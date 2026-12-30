"""A probabilistic address grammar. An address is a chain of parts (lane word, number, street name, ward name ...).
How likely each part is to start, follow another and end an address is counted from the labelled posts, and so is how
likely an address is to begin after a given kind of word. Each post is then split into address and other text in the
most probable way."""
import collections, math, re, unicodedata
import rules, tagger

def options(toks):
    """What each position could be: [[(kind of part, end)]]."""
    known = {}
    for i, j, kind in rules.names(toks, True, True): known[i] = (j, kind)
    out = []
    for i, t in enumerate(toks):
        o = []
        if t.t == '\n': out.append(o); continue
        if t.low in rules.LANE: o.append(('lane word', i + 1))
        if t.low in ('số', 'sn', 'so'): o.append(('house word', i + 1))
        if t.num: o.append(('number', i + 1))
        size, what = rules.anchor_at(toks, i)
        if size: o.append((what + ' word', i + size))
        if i in known:
            j, kind = known[i]
            o.append(('district name' if rules.is_district(toks, ('name', i, j)) else kind + ' name', j))
        if t.t in ',-–—./(|': o.append(('separator', i + 1))
        if t.word and t.cap: o.append(('capitalised word', i + 1))
        if not o: o.append(('other word', i + 1))
        out.append(o)
    return out

def context(toks, i):
    """The kind of word an address would start after."""
    k = i - 1
    if k < 0 or toks[k].t == '\n': return 'start of a line'
    low = toks[k].low
    if low in rules.NEAR: return 'after gần, cách …'
    if low in ('tại', 'ở', 'chỉ', 'trí', 'đc', 'tai', 'o'): return 'after tại, ở, địa chỉ, vị trí'
    if low in rules.BEFORE_SCHOOL: return 'after a school or market word'
    if low == ':': return 'after a colon'
    if low in ',-–—(|•*+.': return 'after punctuation'
    if low in ('thuê', 'nhà', 'phòng', 'hộ', 'thue', 'nha', 'phong'): return 'after thuê, nhà, phòng'
    return 'after another word'

def word(toks, i, j): return ' '.join(toks[k].bare for k in range(i, j)) if not toks[i].num else 'N' * min(4, len(toks[i].t))

def parse_label(toks, opts):
    """The longest-part reading of a labelled address."""
    out, i = [], 0
    while i < len(toks):
        if not opts[i]: i += 1; continue
        kind, j = max(opts[i], key=lambda o: (o[1] - i, o[0] != 'capitalised word'))
        out.append((kind, i, j)); i = j
    return out

def train(examples):
    start, step, end, emit = collections.Counter(), collections.Counter(), collections.Counter(), collections.defaultdict(collections.Counter)
    seen_ctx, start_ctx, back = collections.Counter(), collections.Counter(), collections.Counter()
    for text, labels in examples:
        text, toks = tagger.prepare(text)
        tags = tagger.marks(toks, text, labels); opts = options(toks)
        i = 0
        while i < len(toks):
            if tags[i] == 'B':
                j = i + 1
                while j < len(toks) and tags[j] == 'I': j += 1
                sub = toks[i:j]; parts = parse_label(sub, options(sub))
                if parts:
                    start[parts[0][0]] += 1; end[parts[-1][0]] += 1
                    for n, (kind, a, b) in enumerate(parts):
                        emit[kind][word(sub, a, b)] += 1
                        if n: step[parts[n - 1][0], kind] += 1
                start_ctx[context(toks, i)] += 1; seen_ctx[context(toks, i)] += 1
                i = j; continue
            if toks[i].t != '\n': seen_ctx[context(toks, i)] += 1; back[toks[i].bare] += 1
            i += 1
    return dict(start=start, step=step, end=end, emit=emit, seen_ctx=seen_ctx, start_ctx=start_ctx, back=back)

KINDS = ['lane word', 'house word', 'number', 'way word', 'area word', 'building word', 'street name', 'place name', 'building name', 'district name', 'capitalised word', 'separator']

def tables(G):
    ns = sum(G['start'].values())
    total = {k: sum(G['step'][k, u] for u in KINDS) + G['end'][k] for k in KINDS}
    first = {k: math.log((G['start'][k] + .1) / (ns + .1 * len(KINDS))) for k in KINDS}
    follow = {(a, b): math.log((G['step'][a, b] + .1) / (total[a] + .1 * (len(KINDS) + 1))) for a in KINDS for b in KINDS}
    stop = {k: math.log((G['end'][k] + .1) / (total[k] + .1 * (len(KINDS) + 1))) for k in KINDS}
    go = {k: math.log(max(1e-6, 1 - math.exp(stop[k]))) for k in KINDS}
    begin = {c: (G['start_ctx'][c] + .5) / (n + 50) for c, n in G['seen_ctx'].items()}
    nb = sum(G['back'].values()); vb = len(G['back']) + 1
    return first, follow, stop, go, begin, nb, vb

MAP_SIZE = {'street name': 3800, 'place name': 800, 'building name': 1150, 'district name': 16}
def part_cost(G, kind, w):
    """log P(these words | this kind of part)"""
    seen = G['emit'].get(kind, {}); n = sum(seen.values())
    if kind in MAP_SIZE: return math.log(.5 * seen.get(w, 0) / max(1, n) + .5 / MAP_SIZE[kind])
    if kind == 'number': return math.log((seen.get(w, 0) + .1) / (n + 1) / {1: 10, 2: 90, 3: 900, 4: 9000}[len(w)])
    if kind == 'capitalised word': return math.log((seen.get(w, 0) + .02) / (n + .02 * 30000))
    return math.log((seen.get(w, 0) + .1) / (n + 2))

def parse(G, text):
    """The most probable split: [(address text, [(kind, words)])]"""
    text, toks = tagger.prepare(text)
    n = len(toks)
    if not n: return []
    T = G.setdefault('tables', tables(G)); first, follow, stop, go, begin, nb, vb = T
    back = lambda i: math.log((G['back'].get(toks[i].bare, 0) + .1) / (nb + .1 * vb)) if toks[i].t != '\n' else 0.0
    opts = options(toks)
    # best[i]["out"]: best score of the first i tokens ending outside an address; best[i][kind]: inside, last part = kind
    best = [dict() for _ in range(n + 1)]; best[0]['out'] = (0.0, None)
    def offer(i, state, score, how):
        if state not in best[i] or score > best[i][state][0]: best[i][state] = (score, how)
    for i in range(n + 1):
        for state, (score, _) in list(best[i].items()):
            if state != 'out': offer(i, 'out', score + stop[state], (i, state, None))
        if i == n: break
        if 'out' in best[i]:
            s = best[i]['out'][0]
            if toks[i].t == '\n': offer(i + 1, 'out', s, (i, 'out', None))
            else:
                p = begin.get(context(toks, i), .01)
                offer(i + 1, 'out', s + math.log(1 - p) + back(i), (i, 'out', None))
                for kind, j in opts[i]:
                    if kind in ('separator', 'other word'): continue
                    offer(j, kind, s + math.log(p) + first[kind] + part_cost(G, kind, word(toks, i, j)), (i, 'out', kind))
        for state, (score, _) in list(best[i].items()):
            if state == 'out': continue
            for kind, j in opts[i]:
                if kind == 'other word': continue
                offer(j, kind, score + go[state] + follow[state, kind] + part_cost(G, kind, word(toks, i, j)), (i, state, kind))
    found, i, state, parts, last = [], n, 'out', [], None
    while i > 0 or state != 'out':
        j, before, kind = best[i][state][1]
        if state == 'out' and before != 'out': last = i; parts = []        # an address ends here
        elif state != 'out':
            parts.append((state, j, i))
            if before == 'out':
                found.append((j, last, parts[::-1]))
        i, state = j, before
    out, keys = [], []
    for a, b, parts in sorted(found):
        while parts and parts[-1][0] in ('separator', 'district name') and len(parts) > 1: b = parts[-1][1]; parts = parts[:-1]
        if all(k in ('district name', 'separator', 'way word', 'area word', 'building word', 'lane word', 'house word', 'number') for k, *_ in parts): continue
        s = re.sub(r'\s+', ' ', text[toks[a].s:toks[b - 1].e]).strip(' ,-–./(|'); k = re.sub(r'[\W_]', '', rules.bare(s))
        if k and not any(k in o for o in keys): out.append((s, [(kind, ' '.join(t.t for t in toks[x:y])) for kind, x, y in parts])); keys.append(k)
    return out

def addresses(G, text): return [s for s, _ in parse(G, text)]
