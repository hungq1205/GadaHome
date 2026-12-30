"""Rules, then a look at the map: names are kept together only when they really lie near each other, and a bare
name that lies next to a numbered address, or far from the district the post names, is not taken as an address."""
import json, math, os, re
import rules, tagger, learn, picker

G = json.load(open(os.path.join(learn.HERE, 'geo.json')))
def bare_name(s): return ' '.join(t.bare for t in rules.tokens(s) if t.word or t.num)
NAMES, FULL = {}, {}
for group, kind in (('streets', 'street'), ('places', 'place'), ('buildings', 'building')):
    for name, pts in G[group].items():
        FULL.setdefault(bare_name(re.sub(r'\b(phố|đường)\b', ' ', name, flags=re.I)), []).extend(pts)
        NAMES.setdefault(bare_name(re.sub(rules.STRIP[kind], '', name, flags=re.I).strip()), []).extend(pts)
DISTRICT = {d: NAMES[d] for d in ('ba dinh', 'hoan kiem', 'dong da', 'hai ba trung', 'cau giay', 'tay ho', 'thanh xuan', 'hoang mai', 'long bien', 'ha dong', 'nam tu liem', 'bac tu liem', 'thanh tri', 'gia lam', 'dong anh', 'hoai duc') if d in NAMES}

def km(a, b): return 111 * math.hypot(a[0] - b[0], (a[1] - b[1]) * .933)
def gap(A, B): return min(km(a, b) for a in A for b in B)
def middle(P): return [sorted(x)[len(x) // 2] for x in zip(*P)]

def locate(address):
    """(names with their map points, the address after cutting off names that do not fit, a position or None, has a number)"""
    text, toks = tagger.prepare(address)
    hits = []
    for i, j, kind in rules.names(toks, True, True):
        words = ' '.join(t.bare for t in toks[i:j])
        P = NAMES.get(words) or (NAMES.get(' '.join(t.bare for t in toks[i:j])) if kind else None)
        if P and not (i and toks[i - 1].low in rules.LANE): hits.append((i, j, words, P))
    keep = hits[:1]
    for h in hits[1:]:
        if h[2] in DISTRICT or gap(keep[0][3], h[3]) <= 2.5: keep.append(h)
        else:
            text = text[:toks[h[0]].s].rstrip(' ,-–(|.'); break
    numbered = any(t.num for t in toks)
    where = None
    if keep:
        first = keep[0][3]
        m = re.search(r'(ngõ|ngách|hẻm)\s+(\d+[a-z]?(?:/\d+)*)', rules.bare(address), re.I) or re.search(r'(ngo|ngach|hem)\s+(\d+[a-z]?(?:/\d+)*)', rules.bare(address))
        exact = FULL.get(f'{m[1]} {m[2]} {keep[0][2]}') if m else None
        if exact: where = middle(exact)
        else:
            others = [h[3] for h in keep[1:]]
            best = [p for p in first if all(gap([p], o) <= 2.5 for o in others)] or first
            if max(km(best[0], p) for p in best) <= 2: where = middle(best)
    return keep, text, where, numbered

def addresses(text):
    """[(address, position or None)]"""
    found = [f for f in rules.find(text, 'typos', picker.COMMON)]
    said = [d for d in DISTRICT if re.search(r'(?<![a-z])' + d.replace(' ', r'[\s_]*') + r'(?![a-z])', rules.bare(text))]
    spots = [locate(f['text']) + (f,) for f in found if not f['near']]
    numbered = [s for s in spots if s[3] and s[0]]
    out, keys = [], []
    for hits, cut, where, has_number, f in spots:
        if hits and not has_number:
            P = hits[0][3]
            if any(gap(P, n[0][0][3]) <= 1.5 for n in numbered): continue        # a street or landmark beside the address
            if said and all(gap(P, DISTRICT[d]) > 7 for d in said) and hits[0][2] not in DISTRICT: continue
        k = re.sub(r'[\W_]', '', rules.bare(cut))
        if k and not any(k in o for o in keys): out.append((cut, where, f['at'])); keys.append(k)
    return [(a, w) for a, w, _ in out]
