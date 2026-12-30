"""What the learned methods learn from: the 621 labelled posts, the copies with another street swapped in
(built earlier for the language model), and accent-free copies so that typing without accents is covered.
Also the five-way split that keeps every method from being scored on a post it learned from."""
import json, os, random, re, unicodedata
import rules
HERE = os.path.dirname(os.path.abspath(__file__))
P = json.load(open(os.path.join(HERE, '..', 'labels', 'posts-852.json')))
train = [p for p in P if p['set'] == 'train']
val = [p for p in P if p['set'] == 'validation']
other = [p for p in P if p['set'] != 'train']
COPIES = {d['post'] - 1000: d for d in json.load(open(os.path.join(HERE, '..', 'tune', 'all-621-swapped', 'data.json'))) if d['post'] > 1000}

nfkc = lambda t: unicodedata.normalize('NFKC', t)
def strip_accents(t):                       # same length as t, so the labels still line up
    return ''.join('d' if c == 'đ' else 'D' if c == 'Đ' else (unicodedata.normalize('NFD', c)[0] if unicodedata.category(c)[0] == 'L' else c) for c in t)
def labelled(p): return list(dict.fromkeys(l['address'] for l in p['listings'] if l.get('address')))

def versions(p):
    """(text, addresses) of every version of one labelled post that may be learned from."""
    L = [nfkc(a) for a in labelled(p)]
    out = [(nfkc(p['text']), L)]
    c = COPIES.get(p['post'])
    if c: out.append((nfkc(c['text']), list(dict.fromkeys(nfkc(u['address']) for u in c['units'] or [] if u.get('address')))))
    if p['post'] % 3 == 0: out.append((strip_accents(nfkc(p['text'])), [strip_accents(a) for a in L]))
    return out

def folds():
    """[(posts to learn from, posts to answer)]: five parts of the 621, then everything for the posts outside them."""
    order = list(train); random.Random(1).shuffle(order)
    out = []
    for f in range(5):
        held = order[f::5]; ids = {p['post'] for p in held}
        out.append(([p for p in order if p['post'] not in ids], held))
    out.append((order, other))
    return out
