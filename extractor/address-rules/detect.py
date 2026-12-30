"""Step 1 of the two-step extraction: which sentences of a post hold an address? Tuned to miss as few as possible.
It is judged on whether the labelled address lies inside the flagged sentences, not on exact boundaries."""
import json, os, re, unicodedata
import rules, picker, learn
HERE = learn.HERE
BREAK = re.compile(r'\n|(?<![\s.(][^\s\d.])(?<![\s.(][^\s\d.]{2})(?<=[.!?;])\s+|\s*[•|✅📍🏠🔹🔸▪️👉☎📞💰]+\s*')

def segments(text):
    """[(start, end)] of the lines and sentences of a post."""
    out, at = [], 0
    for m in BREAK.finditer(text):
        if m.start() > at: out.append((at, m.start()))
        at = m.end()
    if at < len(text): out.append((at, len(text)))
    return [(a, b) for a, b in out if text[a:b].strip()]

def where(text, phrase):
    pat = r'[\s_]+'.join(map(re.escape, unicodedata.normalize('NFKC', phrase).split()))
    return [(m.start(), m.end()) for m in re.finditer(pat, text, re.I)] if pat else []

def clues(text):
    """Anything that hints at an address: a map name, a lane or house number, or a word like ngõ, đường, chung cư."""
    toks = rules.tokens(text)
    spans = [(toks[e[1]].s, toks[e[2] - 1].e) for e in rules.elements(toks, 'typos', frozenset())]
    for i, t in enumerate(toks):
        if t.low in rules.LANE or rules.anchor_at(toks, i)[1] in ('way', 'building') or t.low in ('sn', 'địa', 'đc'): spans.append((t.s, t.e))
    return spans

def flagged(text, spans, around=0):
    """Indexes of the segments the spans touch, with `around` neighbouring segments on each side."""
    S = segments(text)
    hit = {i for i, (a, b) in enumerate(S) for s, e in spans if s < b and a < e}
    return sorted({j for i in hit for j in range(i - around, i + around + 1) if 0 <= j < len(S)}), S

def passed(text, spans, around=0):
    """The flagged sentences, one per line: what step 2 gets to read."""
    keep, S = flagged(text, spans, around)
    return '\n'.join(text[S[i][0]:S[i][1]].strip() for i in keep)

DETECTORS = [
    ('rules', 'Rules + map', ['rules'], 0),
    ('tagger', 'Learned tagger', ['tagger'], 0),
    ('picker', 'Rules + learned filter', ['picker'], 0),
    ('hybrid', 'Tagger + rules', ['hybrid'], 0),
    ('mapcheck', 'Map location check', ['mapcheck'], 0),
    ('ranking', 'Similarity ranking', ['ranking'], 0),
    ('grammar', 'Address grammar', ['grammar'], 0),
    ('clues', 'Any address clue', ['clues'], 0),
    ('rules+tagger+grammar', 'Rules, tagger and grammar together', ['rules', 'tagger', 'grammar'], 0),
    ('all', 'Everything together', ['clues', 'tagger', 'grammar'], 0),
    ('rules+tagger+grammar+1', 'Rules, tagger and grammar, with the sentence before and after', ['rules', 'tagger', 'grammar'], 1),
    ('all+1', 'Everything, with the sentence before and after', ['clues', 'tagger', 'grammar'], 1),
]

EXTRA = json.load(open(os.path.join(HERE, '..', 'labels', 'addresses-131.json')))      # the other 131 new posts, labelled later
def labels(p): return EXTRA[str(p['post'])] if p['set'] == 'unlabelled' else learn.labelled(p)
def full(p):                                  # the post with its label filled in, for the scoring in run.py
    return {**p, 'listings': [{'address': a} for a in labels(p)]} if p['set'] == 'unlabelled' else p

def build():
    import run
    found = json.load(open(os.path.join(HERE, 'results', 'found.json')))
    texts = {p['post']: unicodedata.normalize('NFKC', p['text']) for p in learn.P}
    spans = {m: {n: [s for a in found[m][str(n)] for s in where(t, a)] for n, t in texts.items()} for m in found}
    spans['clues'] = {n: clues(t) for n, t in texts.items()}
    out = []
    for key, name, parts, around in DETECTORS:
        sent = {n: passed(t, [s for m in parts for s in spans[m][n]], around) for n, t in texts.items()}
        row = {'key': key, 'name': name, 'scores': {}}
        for title, group in (('231', learn.other), ('621', learn.train), ('100', learn.val), ('131', [p for p in learn.P if p['set'] == 'unlabelled'])):
            caught = total = chars = whole = empty = 0
            for p in group:
                t = texts[p['post']]
                keep, S = flagged(t, [s for m in parts for s in spans[m][p['post']]], around)
                chars += sum(S[i][1] - S[i][0] for i in keep); whole += sum(b - a for a, b in S); empty += not keep
                for l in labels(p):
                    places = where(t, l)
                    if not places: continue
                    total += 1
                    # caught when one occurrence of the address lies wholly inside the flagged sentences
                    caught += any(all(any(S[i][0] <= c < S[i][1] for i in keep) for c in range(a, b) if not t[c].isspace()) for a, b in places)
            exact = None
            if len(parts) == 1 and parts[0] in found and not around:      # one method: did it also extract the address itself?
                exact = sum(any(run.same(a, l) for a in found[parts[0]][str(p['post'])]) for p in group for l in labels(p) if where(texts[p['post']], l))
            row['scores'][title] = {'exact': exact, 'caught': caught, 'labels': total, 'share': chars / whole, 'posts_with_nothing': empty, 'posts': len(group)}
        row['sent'] = sent
        row['keep'] = {n: flagged(t, [s for m in parts for s in spans[m][n]], around)[0] for n, t in texts.items()}
        out.append(row)
    return out

if __name__ == '__main__':
    for r in build():
        print(f"{r['name']:62}", ' | '.join(f"{k}: caught {s['caught']}/{s['labels']} {100 * s['caught'] / s['labels']:.1f}%, passes on {100 * s['share']:.0f}% of the text" for k, s in r['scores'].items()))
