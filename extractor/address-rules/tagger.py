"""A small learned tagger (CRF, python-crfsuite) that marks the address words of a post.
   It learns from the 621 hand-labelled posts and their copies (see learn.py), with the OpenStreetMap names as hints."""
import os, re, tempfile, unicodedata
import pycrfsuite
import rules

def prepare(text):
    text = unicodedata.normalize('NFKC', text)
    return text, rules.tokens(text)

def shape(t):
    if t.num: return 'num/' if '/' in t.t else 'num'
    if not t.word: return t.t
    return 'UP' if t.t.isupper() else 'Cap' if t.cap else 'low'

def features(toks):
    osm = ['O'] * len(toks)
    for i, j, kind in rules.names(toks, True, True):
        osm[i] = 'B-' + kind
        for k in range(i + 1, j): osm[k] = 'I-' + kind
    cue, seen = [''] * len(toks), ''
    for i, t in enumerate(toks):                 # the last telling word earlier on the same line
        if t.t == '\n': seen = ''
        cue[i] = seen
        if t.low in rules.NEAR: seen = 'near'
        elif t.low in rules.LANE: seen = 'lane'
        elif t.t == ':': seen = ''
    base = [{'w': t.low, 'b': t.bare, 's': shape(t), 'osm': osm[i]} if t.t != '\n' else {'w': 'NEWLINE', 'b': 'NEWLINE', 's': 'NEWLINE', 'osm': 'O'} for i, t in enumerate(toks)]
    out = []
    for i, t in enumerate(toks):
        f = {**base[i], 'cue': cue[i], 'sfx': t.bare[-3:] if t.t != '\n' else 'NEWLINE', 'first': i == 0 or toks[i - 1].t == '\n'}
        for d in (-3, -2, -1, 1, 2, 3):
            if 0 <= i + d < len(toks):
                for k, v in base[i + d].items():
                    if abs(d) < 3 or k == 'w': f[f'{d}{k}'] = v
        out.append([f'{k}={v}' for k, v in f.items()])
    return out

def marks(toks, text, labels):
    """BIO tags for every place in the text where a labelled address is written."""
    y = ['O'] * len(toks)
    for a in sorted(labels, key=len, reverse=True):
        a = unicodedata.normalize('NFKC', a)
        pat = r'[\s_]+'.join(map(re.escape, a.split()))
        for m in re.finditer(pat, text, re.I):
            inside = [i for i, t in enumerate(toks) if t.s >= m.start() and t.e <= m.end()]
            if inside and all(y[i] == 'O' for i in inside):
                y[inside[0]] = 'B'
                for i in inside[1:]: y[i] = 'I'
    return y

def train(examples):
    """examples: (text, addresses) pairs."""
    T = pycrfsuite.Trainer(verbose=False)
    for text, labels in examples:
        text, toks = prepare(text)
        T.append(features(toks), marks(toks, text, labels))
    T.set_params({'c1': 0.05, 'c2': 0.01, 'max_iterations': 150, 'feature.possible_transitions': True})
    path = os.path.join(tempfile.mkdtemp(), 'address.crf')
    T.train(path)
    tagger = pycrfsuite.Tagger(); tagger.open(path)
    return tagger

def spans(text, toks, tags):
    """The addresses a row of B / I / O tags marks, repeats dropped."""
    found, start = [], None
    for i, tag in enumerate(list(tags) + ['O']):
        if start is not None and tag != 'I': found.append((start, i)); start = None
        if tag != 'O' and start is None: start = i
    out, keys = [], []
    for i, j in found:
        s = re.sub(r'\s+', ' ', text[toks[i].s:toks[j - 1].e]).strip(' |.,-')
        k = re.sub(r'[\W_]', '', rules.bare(s))
        if k and not any(k in o for o in keys): out.append(s); keys.append(k)
    return out

def predict(tagger, text):
    text, toks = prepare(text)
    return spans(text, toks, tagger.tag(features(toks))) if toks else []
