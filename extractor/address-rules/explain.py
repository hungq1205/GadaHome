"""The "how it works" text of the page. Every worked example is produced by running the real code on it."""
import json, os, re, unicodedata
import collections
import rules, tagger, learn, picker, mapcheck, ranking, grammar, run
HERE = learn.HERE
# made-up posts: no real post, house or number
EX1 = 'Cho thuê phòng 999 ngõ 999 Chiến Thắng, Văn Quán, Hà Đông\nCách chợ 300m, ra Trần Phú 5 phút'
EX2 = 'con phong o dinh cong, gan truong\nnha so 999 Hoàng Quốc Viêt #kimgiang'
EX3 = 'Còn phòng ở ngõ 999 Chiến Thắng\nTừ đây qua Trần Phú 5 phút'
KIND = {'street': 'street on the map', 'place': 'ward or village on the map', 'building': 'building on the map', 'lane': 'lane number',
        'house': 'house number', 'name': 'map name', 'new': 'capitalised words'}
mask = lambda t: re.sub(r'(?<!\d)0(?:[\W_]{0,3}\d){8,10}(?!\d)', '[phone]', unicodedata.normalize('NFKC', t))

def build(found, extra):
    N = json.load(open(os.path.join(HERE, 'names.json')))
    common = picker.COMMON
    examples = [v for p in learn.train for v in learn.versions(p)]
    T, K = tagger.train(examples), picker.train(examples)
    said = lambda toks, i, j: ' '.join(t.t for t in toks[i:j])
    answer = lambda L, k='address': [{'t': a, 'k': k} for a in L]
    def chips(text):
        toks = rules.tokens(text)
        return [{'t': said(toks, e[1], e[2]), 'k': KIND.get(e[0], e[0].replace('+name', ' word + map name').replace('+new', ' word + capitalised words'))} for e in rules.elements(toks, 'typos', common)]
    def result(text):
        return [{'t': f['text'], 'k': 'left out: only nearby' if f['near'] else 'address', 'x': f['near']} for f in rules.find(text, 'typos', common)]
    step = lambda title, c: {'title': title, 'chips': c}
    M = {}

    toks = rules.tokens(EX1)
    joined = [{'t': re.sub(r'\s+', ' ', EX1[toks[c[0][1]].s:toks[c[-1][2] - 1].e])} for c in rules.chains(toks, rules.elements(toks, 'typos', common))]
    M['rules'] = {'idea': 'An address is a name from the Hanoi map together with the words and numbers around it. Fixed rules join them and remove what does not belong. Names typed without accents, glued together or with one letter wrong are still found.',
        'code': 'pieces = lane and house numbers + map names (also without accents, glued, or one letter off)\njoin pieces that touch (a comma or dash between them is fine)\ndrop a district name at the end\ndrop a group that comes after gần, cách, ra … in the same sentence',
        'source': 'Dictionary lookup plus hand-written patterns, both standard. The rules themselves are mine. The one-letter tolerance uses the delete-a-letter idea of the SymSpell spelling corrector.',
        'examples': [{'title': 'The district is dropped, and the road that is only nearby is left out', 'input': EX1,
                      'steps': [step('1. Pieces found', chips(EX1)), step('2. Touching pieces joined', joined), step('3. District dropped, nearby places marked', result(EX1))]},
                     {'title': 'Loose spelling: no accents, a missing dot, a glued hashtag', 'input': EX2, 'steps': [step('Answer', result(EX2))]}]}

    one = EX1.split('\n')[0]
    text, toks = tagger.prepare(one)
    TAG = {'B': 'starts an address', 'I': 'inside the address', 'O': 'not address'}
    def words(toks, tags): return [{'t': t.t if t.t != '\n' else '↵', 'k': TAG[y], 'x': y == 'O'} for t, y in zip(toks, tags)]
    def clue(a):
        k, _, v = a.partition('=')
        m = re.fullmatch(r'(-?\d)?(\w+)', k)
        if not m: return None
        d, what = int(m[1] or 0), m[2]
        who = {0: 'this word', -1: 'the word before', -2: '2 words before', -3: '3 words before', 1: 'the next word', 2: '2 words after', 3: '3 words after'}[d]
        if what in ('w', 'b'): return f'{who} is "{v}"' if v != 'NEWLINE' else f'{who} is a line break'
        if v == 'NEWLINE': return f'{who} is a line break'
        if what == 's': return f'{who} is ' + {'num': 'a number', 'num/': 'a number with a slash', 'UP': 'in capitals', 'Cap': 'capitalised', 'low': 'in small letters'}.get(v, f'the sign "{v}"')
        if what == 'osm': return f'{who} is not a map name' if v == 'O' else f'{who} {"starts" if v[0] == "B" else "continues"} a map {v[2:]} name'
        if what == 'cue': return {'near': 'gần, cách … came earlier on the line', 'lane': 'ngõ, ngách … came earlier on the line', '': 'no telling word earlier on the line'}[v]
        if what == 'first': return 'first word of a line' if v == 'True' else 'not the first word of a line'
        return f'{who} ends in "{v}"'
    learned = sorted(T.info().state_features.items(), key=lambda x: -x[1])
    def top(label):
        out = []
        for (attr, l), w in learned:
            c = clue(attr)
            if l == label and c and c not in [o['t'] for o in out]: out.append({'t': c, 'k': f'weight {w:.1f}'})
            if len(out) == 8: break
        return out
    M['tagger'] = {'idea': 'Write no rules. A small statistical model looks at every word and decides whether it is part of an address, using clues it weighted from the labelled posts.',
        'code': 'training: for every word of the labelled posts, note its clues (the word, neighbours, capitals,\n          map match, gần or ngõ earlier) and whether it is inside a labelled address\n          -> learn a weight for every clue\nusing:    for every word of a new post, add up the weights and pick start / inside / not address',
        'source': 'Conditional random field (Lafferty, McCallum and Pereira, 2001), library python-crfsuite. Loose spelling is learned from accent-free copies of the posts and helped by the loose map lookup. It trains on a CPU.',
        'examples': [{'title': 'What it decides for each word', 'input': one, 'steps': [step('1. A tag for every word', words(toks, T.tag(tagger.features(toks)))), step('2. Answer', answer(tagger.predict(T, one))),
                      step('Strongest clues it learned for the first word of an address', top('B')), step('Strongest clues it learned for the words inside an address', top('I'))]},
                     {'title': 'Loose spelling', 'input': EX2, 'steps': [step('Answer', answer(tagger.predict(T, EX2)))]}]}

    def judged(text):
        model, vec, tidy = K
        C = picker.candidates(text)
        P = model.predict_proba(vec.transform([tidy(f) for *_, f in C]))[:, 1]
        return [{'t': s, 'k': f'{100 * p:.0f}% an address', 'x': bool(p < .5)} for p, s in sorted(zip(P, (c[0] for c in C)), key=lambda x: -x[0])]
    M['picker'] = {'idea': 'Rules propose, a learned filter decides. The rules list every stretch that could be an address, including shorter and longer cuts. A small model, taught by the labelled posts, scores each whole stretch and keeps the best ones.',
        'code': 'candidates = every run of touching pieces, and every shorter cut of it\nfor each candidate: clues = length, pieces in it, words before and after, gần before it, line, district …\n                    p = classifier(clues)\nkeep the candidates with p over 50%, best first, never two that overlap',
        'source': 'The usual "candidate generation, then ranking" design. The classifier is scikit-learn gradient boosted trees. It judges a whole stretch at once, where a tagger judges word by word.',
        'examples': [{'title': 'Every candidate with its score', 'input': EX1, 'steps': [step('Candidates, best first', judged(EX1)), step('Answer', answer(picker.predict(K, EX1)))]},
                     {'title': 'Loose spelling', 'input': EX2, 'steps': [step('Answer', answer(picker.predict(K, EX2)))]}]}

    def positions(text):
        out = []
        for f in rules.find(text, 'typos', common):
            hits, cut, where, numbered = mapcheck.locate(f['text'])
            out.append({'t': f['text'], 'k': ('has a number' if numbered else 'bare name') + (f', at {where[0]:.4f}, {where[1]:.4f}' if where else ', no single position')})
        return out
    hits = [mapcheck.NAMES[n] for n in ('chien thang', 'tran phu')]
    M['mapcheck'] = {'idea': 'Use where things really are. Names are kept together only if they lie near each other on the map, and a bare street right next to a numbered address is read as a landmark, even without a word like gần.',
        'code': 'start from the answer of Rules + map\ninside one address: cut at the first name that lies over 2.5 km from the first one\nacross the post:   drop a name with no number if it is within 1.5 km of a numbered address,\n                   or over 7 km from every district the post mentions\nif the position is clear, give it',
        'source': 'My own use of OpenStreetMap coordinates. Address parsers that check a geographic database follow the same principle.',
        'examples': [{'title': '"Từ đây qua" is not one of the nearby words, so plain rules keep Trần Phú', 'input': EX3,
                      'steps': [step('Rules + map', result(EX3)), step('Where each one is', positions(EX3)),
                                step('Nearest points of the two streets', [{'t': f'{mapcheck.gap(*hits):.2f} km apart', 'k': 'Chiến Thắng and Trần Phú'}]),
                                step('After the map check', answer(a for a, _ in mapcheck.addresses(EX3)))]}]}

    M['hybrid'] = {'idea': 'Combine the two that do best. The learned tagger is usually right when it answers but sometimes stays silent, so the rules fill the silence.',
        'code': 'answer = tagger(post)\nif answer is empty: answer = rules(post)',
        'source': 'A plain fallback, a common way to combine two methods.',
        'examples': [{'title': 'The rules answer when the tagger finds nothing', 'input': EX2,
                      'steps': [step('Tagger', answer(tagger.predict(T, EX2))), step('Rules as backup', answer(rules.addresses(EX2, 'typos', common)))]}]}

    def ranks(text):
        _, _, kept = ranking.ranked(text)
        toks = tagger.prepare(text)[1]
        return [{'t': name, 'k': f'{s:.2f} for "{said(toks, i, j)}"', 'x': bool(s < th)} for s, name, i, j in kept[:10]]
    ranked = {p['post']: ranking.ranked(p['text']) for p in learn.train}
    th = ranking.fit(learn.train, ranked, run.score)
    M['ranking'] = {'idea': 'Treat it like a search. Every name on the map is ranked by how much it looks like some stretch of the post, and the best ones are taken. Spelling does not have to be exact.',
        'code': f'cut every map name and every run of 1 to 5 words into pieces of 2 and 3 letters (accents removed)\nscore = how alike the pieces are (TF-IDF cosine) x how rarely those words are written in small letters\nkeep the matches scoring over {th:.2f} and add the lane or house number just before',
        'source': 'TF-IDF over letter groups, the standard way to do fuzzy search, with scikit-learn. The only learned value is the cut-off score, chosen on labelled posts.',
        'examples': [{'title': 'The map names ranked for one post', 'input': EX1, 'steps': [step('Ranked matches (names shown without accents)', ranks(EX1)), step('Answer', answer(ranking.pick(EX1, ranking.ranked(EX1), th)))]},
                     {'title': 'Loose spelling', 'input': EX2, 'steps': [step('Ranked matches', ranks(EX2)), step('Answer', answer(ranking.pick(EX2, ranking.ranked(EX2), th)))]}]}

    G = grammar.train(examples)
    def parts(text): return [step(f'Parts of "{a}"', [{'t': w, 'k': k} for k, w in p]) for a, p in grammar.parse(G, text)] or [step('Answer', [])]
    def odds(counter, total, n=8): return [{'t': k, 'k': f'{100 * v / total:.0f}%'} for k, v in counter.most_common(n)]
    after = collections.Counter({c: round(1000 * G['start_ctx'][c] / n) for c, n in G['seen_ctx'].items()})
    follows = collections.Counter({b: v for (a, b), v in G['step'].items() if a == 'lane word'})
    M['grammar'] = {'idea': 'Describe what an address looks like as a chain of parts, such as lane word, number, street name, ward name, and learn how likely each link is. Then split the whole post into "address" and "other text" in the most probable way.',
        'code': 'from the labelled posts count: which part starts an address, which follows which, which ends it,\n          and how often an address begins after each kind of word\nfor a new post: try every split into parts and keep the most probable one (dynamic programming)',
        'source': 'A probabilistic grammar, the classic approach of address parsers before neural models (a hidden Markov model over address parts). Written here without a library.',
        'examples': [{'title': 'How it reads two posts', 'input': EX1, 'steps': parts(EX1)},
                     {'title': 'Loose spelling', 'input': EX2, 'steps': parts(EX2)},
                     {'title': 'What it counted from the labelled posts', 'input': 'learned odds', 'steps': [
                         step('An address starts with', odds(G['start'], sum(G['start'].values()))),
                         step('After a lane word (ngõ, ngách) comes', odds(follows, sum(follows.values()))),
                         step('An address ends with', odds(G['end'], sum(G['end'].values()))),
                         step('Chance that an address begins here', [{'t': c, 'k': f'{v / 10:.1f}%'} for c, v in after.most_common()])]}]}

    cleaned = {}
    for k in rules.EXACT.values(): cleaned[k] = cleaned.get(k, 0) + 1
    G = mapcheck.G
    sample = [s for s in N['streets'] if re.match(r'(Ngõ|Ngách) \d', s) and 'Chiến Thắng' in s][:3] or N['streets'][:3]
    data = [
        {'what': 'Map names', 'where': 'OpenStreetMap, Hanoi only, downloaded on 24 December through the Overpass API. © OpenStreetMap contributors, ODbL licence.',
         'size': f"{len(N['streets']):,} street and alley names, {len(N['buildings']):,} building names, {len(N['places']):,} ward and village names. After cleaning: {cleaned.get('street', 0):,} streets, {cleaned.get('building', 0):,} buildings, {cleaned.get('place', 0):,} places.",
         'file': 'extractor/address-rules/names.json (download script: fetch_names.py)'},
        {'what': 'Map positions', 'where': 'The same source, downloaded again today with the centre point of every item.',
         'size': f"{sum(map(len, G['streets'].values())):,} street pieces, {sum(map(len, G['buildings'].values())):,} buildings, {sum(map(len, G['places'].values())):,} places. Used by the map location check.",
         'file': 'extractor/address-rules/geo.json'},
        {'what': 'Posts and labels', 'where': 'The Facebook posts you collected. I wrote the labels by hand, and you have not checked them.',
         'size': f"{len(learn.train)} labelled posts to learn from, {len(learn.val)} labelled validation posts kept apart, {len(learn.P) - len(learn.train) - len(learn.val)} more new posts, labelled later to test step 1 (labels/addresses-131.json).",
         'file': 'extractor/labels/posts-852.json'},
        {'what': 'What the learned methods learn from', 'where': 'The 621 posts, plus copies of them.',
         'size': f"{len(examples):,} texts: the posts, {len(learn.COPIES)} copies with other Hanoi street names swapped in, and every third post again without accents. Each of the 621 is answered by a model that never saw it or its copies.",
         'file': 'extractor/address-rules/learn.py'},
        {'what': 'Code', 'where': 'Written for this comparison.', 'size': 'rules.py, tagger.py, picker.py, mapcheck.py, ranking.py, grammar.py, run.py (scores), page.py and explain.py (this page). No language model is used and everything runs on a CPU.', 'file': 'extractor/address-rules/'},
    ]
    clean = [{'t': s, 'k': '→ ' + re.sub(rules.STRIP['street'], '', s, flags=re.I)} for s in sample]
    return M, data, clean

def two_step(step2, flagged):
    """The text for the two-step tabs, with one real validation post as the worked example."""
    setup = json.load(open(os.path.join(HERE, 'results', 'step2_setup.json')))
    byn = {p['post']: p for p in learn.P}
    shown = next(p for p in learn.val if len(run.labelled(p)) == 1 and 200 < len(p['text']) < 600 and len(flagged[p['post']]) < 160)
    n = shown['post']; real = mask(shown['text'])
    step = lambda title, c: {'title': title, 'chips': c}
    answer = lambda L: [{'t': a, 'k': 'address'} for a in L]
    examples = [{'t': mask(flagged[m]) + '  →  ' + json.dumps(run.labelled(byn[m]), ensure_ascii=False), 'k': 'example'} for m in setup['fixed'][:4]]
    steps = lambda key: [step('Step 1 passes on only these sentences', [{'t': mask(flagged[n]), 'k': ''}]), step('Step 2: LFM3 answers', answer(step2[key].get(str(n), [])))]
    how = {}
    for key, idea, code in (
        ('similar', 'These answers were produced with the earlier step 1 (any address clue), not rules + map. It keeps a sentence for any map name, lane or house number, or word like ngõ or đường. Step 2 shows LFM3 the 16 examples whose sentences look most like this post, then asks for the address. It may only copy words from the sentences.',
         'step 1: keep every sentence that has an address clue\nstep 2: pick the 16 most similar labelled examples (letter groups, TF-IDF)\n        prompt = instruction + examples + sentences\n        grammar: a list of strings copied from the sentences, or []'),
        ('fixed', 'Also run on the earlier step 1. The same two steps, but LFM3 is always shown the same 32 examples: 21 with one address, 5 with several, 6 where the flagged sentences hold none.',
         'step 1: keep every sentence that has an address clue\nstep 2: prompt = instruction + the same 32 examples + sentences\n        grammar: a list of strings copied from the sentences, or []'),
        ('whole', 'For comparison, step 1 is skipped: LFM3 reads the whole post, with the 32 fixed examples given as whole posts.',
         'prompt = instruction + 32 example posts and their addresses + the post\ngrammar: a list of strings copied from the post, or []')):
        ex = {'title': f'A real validation post, #{n}', 'input': real, 'steps': steps(key) if key != 'whole' else [step('LFM3 answers', answer(step2[key].get(str(n), [])))]}
        more = [{'title': 'A few of the fixed examples', 'input': 'learned odds', 'steps': [step('Sentences  →  answer', examples)]}] if key == 'fixed' else []
        how[key] = {'idea': idea, 'code': code, 'examples': [ex] + more,
                    'note': 1, 'source': 'LiquidAI/LFM3-1.7B (QAD-Q4_0) in llama.cpp, not fine-tuned here: it only sees examples. The examples come from the 621 posts, never from the 100 validation posts.'}
    return how

KEEP = {
    'clues': ('Keep every sentence that has any hint of an address. Nothing is learned and no language model is used.',
              'for every line or sentence of the post:\n    keep it if it has a map name (accents or not), a lane or house number,\n    or a word such as ngõ, ngách, đường, phố, chung cư, địa chỉ'),
    'rules+tagger+grammar': ('Three methods read the post. A sentence is kept if any one of them found an address in it.',
              'keep a sentence if rules + map, the learned tagger\nor the address grammar found an address in it'),
    'all': ('Every hint counts: a sentence is kept if it has any address clue, or the learned tagger or the address grammar found an address in it.',
              'keep a sentence if it has any address clue,\nor the learned tagger or the address grammar found an address in it'),
    'rules+tagger+grammar+1': ('As "rules, tagger and grammar together", and each kept sentence also brings the one before it and the one after it.',
              'keep = sentences where rules + map, tagger or grammar found an address\nalso keep the sentence before and after each of them'),
    'all+1': ('As "everything together", and each kept sentence also brings the one before it and the one after it.',
              'keep = sentences with any address clue, or found by tagger or grammar\nalso keep the sentence before and after each of them'),
}

def keep_how(key, det, mask):
    """The text for a tab that only keeps sentences, with one real validation post as the worked example."""
    import detect
    shown = next(p for p in learn.val if len(run.labelled(p)) == 1 and 300 < len(p['text']) < 600 and len(detect.segments(p['text'])) > 6)
    text = unicodedata.normalize('NFKC', shown['text']); keep = det['keep'][shown['post']]
    chips = [{'t': mask(text[a:b]), 'k': 'kept' if i in keep else 'dropped', 'x': i not in keep} for i, (a, b) in enumerate(detect.segments(text))]
    idea, code = KEEP[key]
    return {'idea': idea + ' Below, each post is shown with the kept sentences marked.', 'code': code,
            'source': 'A way of choosing sentences only: it does not say what the exact address is, so there is no exact score.',
            'examples': [{'title': f'A real validation post, #{shown["post"]}', 'input': mask(text), 'steps': [{'title': 'Each sentence, kept or dropped', 'chips': chips}]}]}

def detect_how():
    """The text for the step 1 tab."""
    import detect
    text = EX1 + '\nGiá 3tr5, điện 4k, nước 100k/người\nLiên hệ để xem phòng'
    hits = rules.addresses(text, 'typos', picker.COMMON)
    keep, S = detect.flagged(text, [s for a in hits for s in detect.where(text, a)])
    steps = [{'title': '1. Rules + map reads the post and finds addresses', 'chips': [{'t': h} for h in hits]},
             {'title': '2. Every sentence holding one is kept, the rest is dropped', 'chips': [{'t': text[a:b], 'k': 'kept' if i in keep else 'dropped', 'x': i not in keep} for i, (a, b) in enumerate(S)]}]
    return {'idea': 'Run the rules + map method, then keep every sentence where it found an address. Its exact boundaries do not matter here, only that the right sentence is kept. No language model is used. Below, each post is shown with the kept sentences marked.',
            'code': 'for every line or sentence of the post:\n    keep it if rules + map found an address in it\n    (map names with loose spelling, lane and house numbers, words such as ngõ or đường)',
            'source': 'Dictionary lookup with the OpenStreetMap names plus address rules. Chosen over "any address clue", which kept too much text.',
            'examples': [{'title': 'What is kept of one post', 'input': text, 'steps': steps}]}
