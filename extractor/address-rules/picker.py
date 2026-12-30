"""Rules propose, a classifier decides. The rules list every stretch of the post that could be an address, also the
shorter and longer cuts of it; a small classifier (gradient boosted trees) learned from the labelled posts keeps some."""
import collections, json, math, os, re
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.feature_extraction import DictVectorizer
import rules, tagger, learn

FREQ = collections.Counter()
for name, pts in json.load(open(os.path.join(learn.HERE, 'geo.json')))['streets'].items():
    FREQ[rules.bare(re.sub(rules.STRIP['street'], '', name, flags=re.I))] += len(pts)
COMMON = rules.common_phrases([p['text'] for p in learn.P if p['set'] != 'validation'])
key = lambda s: re.sub(r'[^a-z0-9.]', '', rules.bare(s))

def candidates(text):
    """[(text of the stretch, first token, end token, clues)]"""
    text, toks = tagger.prepare(text)
    chains = rules.chains(toks, rules.elements(toks, 'typos', COMMON))
    cuts = {}
    for n, c in enumerate(chains):
        for i in range(len(c)):
            for j in range(i + 1, min(len(c), i + 6) + 1):
                cuts.setdefault((c[i][1], c[j - 1][2]), (n, c, i, j))
        if c[0][1] and toks[c[0][1] - 1].num: cuts.setdefault((c[0][1] - 1, c[-1][2]), (n, c, 0, len(c)))
    keys = collections.Counter(key(text[toks[a].s:toks[b - 1].e]) for a, b in cuts)
    lines = text.count('\n') + 1
    low = lambda k: ('\n' if toks[k].t == '\n' else toks[k].low) if 0 <= k < len(toks) else 'EDGE'
    out = []
    for (a, b), (n, c, i, j) in cuts.items():
        s = re.sub(r'\s+', ' ', text[toks[a].s:toks[b - 1].e])
        part = c[i:j]; kinds = [p[0] for p in part]
        near, k = 0, a - 1
        while k >= 0 and toks[k].low not in ('\n', ':', '!', '?', '•', '*', '+', ';') and a - k <= 14:
            if toks[k].low in rules.NEAR or toks[k].low in rules.BEFORE_SCHOOL and a - k <= 3: near = a - k; break
            k -= 1
        line = text.count('\n', 0, toks[a].s)
        words = [t for t in toks[a:b] if t.word]
        f = {'elements': j - i, 'words': len(words), 'chars': len(s), 'cut_left': i, 'cut_right': len(c) - j,
             'first=' + kinds[0]: 1, 'last=' + kinds[-1]: 1,
             'lane': any(x == 'lane' for x in kinds), 'house': any(x == 'house' for x in kinds) or toks[a].num, 'name': sum('name' in x for x in kinds),
             'last_district': rules.is_district(toks, part[-1]), 'first_district': rules.is_district(toks, part[0]), 'near': near,
             'line': min(line, 20), 'line_share': line / lines, 'hashtag': '#' in text[max(0, toks[a].s - 2):toks[a].s],
             'seen': keys[key(s)], 'chain_no': n, 'chains': len(chains), 'map_size': math.log1p(max([FREQ[rules.bare(' '.join(t.t for t in toks[p[1]:p[2]]))] for p in part] + [0])),
             'capital': sum(t.cap for t in words) / max(1, len(words)),
             'w-1': low(a - 1), 'w-2': low(a - 2), 'w-3': low(a - 3), 'w+1': low(b), 'w+2': low(b + 1), 'start': low(a) if not toks[a].num else 'NUM', 'end': low(b - 1) if not toks[b - 1].num else 'NUM'}
        out.append((s, a, b, f))
    return out

def answers(examples):
    """Marks the stretch that fits each labelled address best."""
    X, y = [], []
    for text, labels in examples:
        C = candidates(text); good = [0] * len(C)
        for l in labels:
            L = key(l); fit = []
            for s, a, b, f in C:
                k = key(s)
                fit.append(1 - abs(len(k) - len(L)) / max(len(k), len(L), 1) if k and (L in k and len(k) < len(L) + 60 or k in L and len(k) >= .7 * len(L)) else 0)
            best = max(fit, default=0)
            for n, v in enumerate(fit):
                if best and v == best: good[n] = 1
        X += [f for *_, f in C]; y += good
    return X, y

def train(examples):
    X, y = answers(examples)
    seen = collections.Counter((k, v) for f in X for k, v in f.items() if isinstance(v, str))
    known = {kv for kv, n in seen.items() if n >= 8}
    tidy = lambda f: {k: (v if not isinstance(v, str) or (k, v) in known else 'OTHER') for k, v in f.items()}
    vec = DictVectorizer(sparse=False)
    model = HistGradientBoostingClassifier(max_iter=250, learning_rate=0.08, max_leaf_nodes=31, random_state=1).fit(vec.fit_transform([tidy(f) for f in X]), y)
    return model, vec, tidy

def predict(picker, text):
    model, vec, tidy = picker
    C = candidates(text)
    if not C: return []
    p = model.predict_proba(vec.transform([tidy(f) for *_, f in C]))[:, 1]
    out, keys, used = [], [], []
    for n in sorted(range(len(C)), key=lambda n: (-p[n], C[n][1])):
        s, a, b, _ = C[n]
        if p[n] < .5 or any(a < v and u < b for u, v in used): continue
        used.append((a, b))
        if not any(key(s) in k for k in keys): out.append((a, s)); keys.append(key(s))
    return [s for a, s in sorted(out)]
