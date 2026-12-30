"""Similarity ranking: every name on the map is ranked by how much it looks like some stretch of the post.
Looks are compared by the letter groups the two share (TF-IDF of 2 and 3 letters, accents aside), so loose spelling and
typos need no extra rule. A name made of words that are ordinary in the posts counts for less."""
import collections, math, re, unicodedata
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
import rules, tagger, learn, picker

def bare_words(toks): return ' '.join(t.bare for t in toks)
NAMES = sorted({' '.join(w) for w in rules.PLAIN if any(not x.isdigit() for x in w) and len(' '.join(w)) >= 5 and tuple(w) not in rules.DISTRICTS})
VEC = TfidfVectorizer(analyzer='char_wb', ngram_range=(2, 3), sublinear_tf=True)
M = VEC.fit_transform(NAMES).T.tocsr()
# how often each word is written in small letters in the posts: ordinary words are, names mostly are not (no labels used)
DF = collections.Counter()
for p in learn.P:
    if p['set'] != 'validation': DF.update({t.bare for t in rules.tokens(unicodedata.normalize('NFKC', p['text'])) if t.word and t.low == t.t})
N = sum(1 for p in learn.P if p['set'] != 'validation')
def rarity(words): return max(math.log(N / (1 + DF[w])) for w in words) / math.log(N)

def windows(toks):
    """Every run of 1 to 5 words on one line."""
    for i, t in enumerate(toks):
        if not t.word: continue
        for n in range(1, 6):
            part = toks[i:i + n]
            if len(part) < n or not all(x.word or x.num for x in part): break
            if part[-1].word and len(''.join(x.t for x in part)) >= 5: yield i, i + n

def ranked(text):
    """[(score, name on the map, first token, end token)] best first, one entry per stretch of the post."""
    text, toks = tagger.prepare(text)
    W = list(windows(toks))
    if not W: return text, toks, []
    S = (VEC.transform([bare_words(toks[i:j]) for i, j in W]) @ M).tocsr()
    out = []
    for n, (i, j) in enumerate(W):
        row = S.getrow(n)
        if not row.nnz: continue
        best = row.data.argmax(); name = NAMES[row.indices[best]]; sim = float(row.data[best])
        if sim < .6: continue
        out.append((sim * rarity([t.bare for t in toks[i:j] if t.word]), name, i, j))
    out.sort(key=lambda x: (-x[0], -(x[3] - x[2])))
    used, kept = set(), []
    for s, name, i, j in out:
        if used.isdisjoint(range(i, j)): kept.append((s, name, i, j)); used.update(range(i, j))
    return text, toks, kept

def pick(text, ranking, threshold):
    """The stretches that rank above the threshold, with the lane or house number just before; touching ones are joined."""
    text, toks, kept = ranking
    spans = []
    for s, name, i, j in sorted((k for k in kept if k[0] >= threshold), key=lambda k: k[2]):
        a = i
        while a >= 1 and (toks[a - 1].num or toks[a - 1].low in rules.LANE | {'số', 'sn'}): a -= 1
        if spans and a - spans[-1][1] <= 1 and '\n' not in text[toks[spans[-1][1] - 1].e:toks[a].s]: spans[-1][1] = j
        else: spans.append([a, j])
    out, keys = [], []
    for a, b in spans:
        s = re.sub(r'\s+', ' ', text[toks[a].s:toks[b - 1].e]); k = re.sub(r'[\W_]', '', rules.bare(s))
        if k and not any(k in o for o in keys): out.append(s); keys.append(k)
    return out

def fit(posts, rankings, score):
    """The one number that is learned: the threshold that does best on these labelled posts."""
    def f1(t):
        s = score(posts, {p['post']: pick(p['text'], rankings[p['post']], t) for p in posts})
        r, q = s['right'] / s['labels'], s['given_right'] / max(1, s['given']); return 2 * r * q / max(r + q, 1e-9)
    return max((x / 100 for x in range(30, 91, 2)), key=f1)
