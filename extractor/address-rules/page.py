# python3 run.py && python3 page.py  -> page/index.html + page/data.json, built from results/
import json, os, re, unicodedata
import run, explain, learn, detect
HERE = learn.HERE
found = json.load(open(os.path.join(HERE, 'results', 'found.json')))
extra = json.load(open(os.path.join(HERE, 'results', 'extra.json')))
PHONE = re.compile(r'(?<!\d)(?:\+?84|0|O)(?:[\W_]{0,3}[\dOo]){8,10}(?!\d)|\d{9,}')
mask = lambda t: PHONE.sub('[phone]', t)
METHODS = [('rules', 'Rules + map'), ('tagger', 'Learned tagger'), ('picker', 'Rules + learned filter'), ('hybrid', 'Tagger + rules'),
           ('mapcheck', 'Map location check'), ('ranking', 'Similarity ranking'), ('grammar', 'Address grammar')]
TWO_STEP = [('similar', 'Two-step: 16 similar examples'), ('fixed', 'Two-step: 32 fixed examples'), ('whole', 'LFM3 on the whole post')]
METHODS = TWO_STEP + METHODS

posts = []
for p in run.P:
    labels = detect.labels(p)
    posts.append({'n': p['post'], 'set': p['set'], 'text': mask(unicodedata.normalize('NFKC', p['text'])),
                  'labels': [mask(l) for l in labels]})
how, data, cleaned = explain.build(found, extra)
# the two-step method: step 1's flagged sentences, then LFM3's answers from Colab
detectors = detect.build()
flagged = next(r for r in detectors if r['key'] == 'clues')['sent']          # what step 2 was given
CHOSEN = 'rules'
def spans_of(p, t): return [s for a in found[CHOSEN][str(p['post'])] for s in detect.where(t, a)]
for q in posts: q['f'] = mask(flagged[q['n']])
# every post cut into gap, sentence, gap, sentence, ..., so a tab only has to say which sentences it keeps
for p, q in zip(run.P, posts):
    t = unicodedata.normalize('NFKC', p['text']); at, q['g'] = 0, []
    for a, b in detect.segments(t):
        q['g'] += [mask(t[at:a]), mask(t[a:b])]; at = b
    q['g'].append(mask(t[at:]))

def kept_rows(det):
    rows = {}
    for p in run.P:
        t = unicodedata.normalize('NFKC', p['text']); S = detect.segments(t); keep = det['keep'][p['post']]
        labels = [l for l in detect.labels(p) if detect.where(t, l)]
        inside = [int(any(all(any(S[i][0] <= c < S[i][1] for i in keep) for c in range(a, b) if not t[c].isspace()) for a, b in detect.where(t, l))) for l in labels]
        rows[p['post']] = {'a': [[mask(l), ok] for l, ok in zip(labels, inside)], 'm': [i for i, ok in enumerate(inside) if not ok], 'k': keep}
    return rows

STEP2 = os.path.join(HERE, 'results', 'step2.json')          # written once the Colab run is done
step2 = json.load(open(STEP2)) if os.path.exists(STEP2) else {}
found.update(step2)
if step2: how.update(explain.two_step(step2, flagged))
METHODS = [m for m in METHODS if m[0] in found]
methods = []
for key, name in METHODS:
    answers = {int(k): v for k, v in found[key].items()}
    rows, scores = {}, []
    for p in run.P:
        if p['post'] not in answers: continue
        A = answers[p['post']]
        L = detect.labels(p)
        row = {'a': [[mask(a), int(any(run.same(a, l) for l in L))] for a in A],
               'm': [i for i, l in enumerate(L) if not any(run.same(a, l) for a in A)]}
        if key == 'mapcheck': row['w'] = extra['where'][str(p['post'])]
        rows[p['post']] = row
    new = [detect.full(p) for p in run.P if p['set'] != 'train']
    for title, group in (('231 new posts (100 + 131)', new), ('100 validation posts', run.val), ('other 131 new posts', [p for p in new if p['set'] == 'unlabelled']), ('621 posts', run.train)):
        if key in step2 and title not in ('100 validation posts', '621 posts'): continue          # LFM3 did not finish the other 131
        if key not in step2 and not all(p['post'] in answers for p in group): continue
        have = [p for p in group if p['post'] in answers]
        if not have: continue
        if len(have) < len(group): title += f' ({len(have)} scored)'
        s = run.score(have, answers)
        if title.startswith(('231', 'other')): s['single'] = s['single_right'] = 0           # the 131 have no per-listing labels
        scores.append({'set': title, 'found': [s['right'], s['labels']], 'right': [s['given_right'], s['given']],
                       'single': [s['single_right'], s['single']], 'empty': [s['none_clean'], s['none_posts']]})
    methods.append({'key': key, 'name': name, 'scores': scores, 'rows': rows, 'how': how[key], 'loose': extra['loose'].get(key), 'sentences': key in ('similar', 'fixed')})

os.makedirs(os.path.join(HERE, 'page'), exist_ok=True)
by = {r['key']: r for r in detectors}
def keep_tab(key, name, det, how): return {'key': key, 'name': name, 'detect': True, 'scores': det['scores'], 'rows': kept_rows(det), 'how': how, 'loose': None, 'sentences': False}
methods.insert(0, keep_tab('detect', 'Step 1: what it catches', by[CHOSEN], explain.detect_how()))
for key in ('clues', 'rules+tagger+grammar', 'all', 'rules+tagger+grammar+1', 'all+1'):          # the rows that only keep sentences
    methods.append(keep_tab('keep-' + key.replace('+', '-'), by[key]['name'], by[key], explain.keep_how(key, by[key], mask)))
for r in detectors: del r['sent'], r['keep']
json.dump({'posts': posts, 'methods': methods, 'data': data, 'cleaned': cleaned, 'detectors': detectors}, open(os.path.join(HERE, 'page', 'data.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, 'page', 'index.html'), 'w').write(open(os.path.join(HERE, 'template.html')).read())
print(os.path.getsize(os.path.join(HERE, 'page', 'data.json')), 'bytes of data,', len(posts), 'posts,', len(methods), 'methods')
