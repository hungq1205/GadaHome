"""python dedupe.py OUT.json FILE.json [FILE.json ...]
Keeps one copy of each post. Two posts are the same when the cosine similarity of their TF-IDF word vectors is above LIMIT (default 0.8).
Earlier files win, so list the posts already collected first. Each kept post gets its source file and position."""
import collections, json, math, os, re, sys, unicodedata
LIMIT = float(os.environ.get('LIMIT', 0.8))
def words(t):
    return re.findall(r'\w+', unicodedata.normalize('NFKC', t or '').lower())
def vectors(texts):
    counts = [collections.Counter(words(t)) for t in texts]
    seen = collections.Counter(w for c in counts for w in c)
    out = []
    for c in counts:
        v = {w: n * (math.log((1 + len(texts)) / (1 + seen[w])) + 1) for w, n in c.items()}
        size = math.sqrt(sum(x * x for x in v.values())) or 1
        out.append({w: x / size for w, x in v.items()})
    return out
def same(a, b):
    if len(a) > len(b): a, b = b, a
    return sum(x * b.get(w, 0) for w, x in a.items())
def split(posts):
    vs, keep, drop = vectors([p.get('text') for p in posts]), [], []
    for i, v in enumerate(vs):
        best = max(((same(v, vs[k]), k) for k in keep), default=(0, None)) if v else (0, None)
        if best[0] > LIMIT: drop.append((i, best[1], round(best[0], 3)))
        else: keep.append(i)
    return keep, drop
if __name__ == '__main__':
    posts = []
    for f in sys.argv[2:]:
        d = json.load(open(f, encoding='utf8')); d = d.get('posts', d) if isinstance(d, dict) else d
        posts += [{**p, 'from': [os.path.basename(f), i]} for i, p in enumerate(d)]
    keep, drop = split(posts)
    json.dump([posts[i] for i in keep], open(sys.argv[1], 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(len(posts), 'posts,', len(keep), 'different,', len(drop), 'repeats')
    for i, k, s in drop: print(s, posts[i]['from'], 'repeats', posts[k]['from'])
