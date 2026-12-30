# python3 lfm_report.py  -> lfm-page/index.html + data.json, from results/step2_full.json (written by the Colab run)
import json, os, re, shutil, unicodedata
import detect, learn, run
HERE = learn.HERE
PHONE = re.compile(r'(?<!\d)(?:\+?84|0|O)(?:[\W_]{0,3}[\dOo]){8,10}(?!\d)|\d{9,}')
mask = lambda t: PHONE.sub('[phone]', t)
def key(s): return re.sub(r'[^a-z0-9]', '', run.key(s))

def judge(answers, labels):
    """[(answer, 2 exact | 1 part | 0 wrong)] and the indexes of labels nobody matched, each label matched once."""
    K, L = [key(a) for a in answers], [key(l) for l in labels]
    got, used = [0] * len(K), set()
    for level, ok in ((2, lambda a, l: a == l), (1, lambda a, l: a and (a in l or l in a))):
        for i, a in enumerate(K):
            if got[i]: continue
            j = next((j for j, l in enumerate(L) if j not in used and ok(a, l)), None)
            if j is not None: got[i] = level; used.add(j)
    return list(zip(answers, got)), [j for j in range(len(L)) if j not in used]

def total(posts, rows):
    s = dict(labels=0, given=0, exact=0, part=0, full=0, posts=len(posts))
    for p in posts:
        r, L = rows[p['post']], detect.labels(p)
        s['labels'] += len(L); s['given'] += len(r['a'])
        s['exact'] += sum(k == 2 for _, k in r['a']); s['part'] += sum(k == 1 for _, k in r['a'])
        s['full'] += not r['m'] and all(k == 2 for _, k in r['a'])
    return s

def main():
    got = json.load(open(os.path.join(HERE, 'results', 'step2_full.json')))
    setup = json.load(open(os.path.join(HERE, 'results', 'step2_setup.json')))
    sent_in = json.load(open(os.path.join(HERE, 'results', 'step2_full_input.json')))
    new = learn.val + [p for p in learn.P if p['set'] == 'unlabelled']
    det = next(r for r in detect.build() if r['key'] == setup['detector'])
    sets = [('all', '231 new posts'), ('validation', '100 validation posts'), ('unlabelled', 'other 131 posts')]
    group = {k: [p for p in new if k in ('all', p['set'])] for k, _ in sets}
    methods = []
    for k, name, how in (('similar', '16 similar examples', 'Step 1 (rules + map) keeps the sentences with an address. LFM3 reads only those, after the 16 examples most like them.'),
                         ('fixed', '32 fixed examples', 'The same sentences from step 1, after the same 32 examples every time.'),
                         ('whole', 'Whole post', 'No step 1: LFM3 reads the whole post, after 32 example posts.')):
        A = {int(n): v for n, v in got.get(k, {}).items()}
        have = [p for p in new if p['post'] in A]
        if not have: continue
        rows = {}
        for p in have:
            a, m = judge(list(dict.fromkeys(A[p['post']])), detect.labels(p))
            rows[p['post']] = {'a': [[mask(x), y] for x, y in a], 'm': m}
        scores = {s: total([p for p in group[s] if p['post'] in A], rows) for s, _ in sets}
        if len(have) < len(new): name += f' ({len(have)} of 231 answered)'
        methods.append({'key': k, 'name': name, 'how': how, 'rows': rows, 'scores': scores, 'twostep': k != 'whole'})
    s = det['scores']['231']
    ids = {m['key']: set(m['rows']) for m in methods}
    posts = [{'n': p['post'], 'set': p['set'], 'text': mask(unicodedata.normalize('NFKC', p['text'])), 'labels': [mask(l) for l in detect.labels(p)],
              'f': mask(sent_in['flagged'][str(p['post'])])} for p in new if all(p['post'] in v for v in ids.values())]
    shots = [[mask(u), json.dumps([mask(x) for x in a], ensure_ascii=False)] for u, a in (sent_in['pairs'][f'f{n}'] for n in setup['fixed'][:8])]
    step1 = f"Step 1 alone keeps the right sentence for {s['caught']} of {s['labels']} addresses ({100 * s['caught'] / s['labels']:.1f}%), and passes on {100 * s['share']:.0f}% of the text. The two-step rows cannot find more than that."
    big = max(new, key=lambda p: len(detect.labels(p)))          # one long list post can swing the totals
    rest = {m['key']: total([p for p in group['all'] if p['post'] != big['post'] and p['post'] in m['rows']], m['rows']) for m in methods}
    step1 += (f" One list post, #{big['post']}, holds {len(detect.labels(big))} of the addresses. Without it, exactly right is "
              + ', '.join(f"{100 * rest[m['key']]['exact'] / rest[m['key']]['labels']:.1f}% for {m['name'].lower()}" for m in methods) + '.')
    os.makedirs(os.path.join(HERE, 'lfm-page'), exist_ok=True)
    json.dump({'methods': methods, 'posts': posts, 'sets': sets, 'system': sent_in['system'], 'shots': shots, 'step1': step1},
              open(os.path.join(HERE, 'lfm-page', 'data.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    shutil.copy(os.path.join(HERE, 'lfm-template.html'), os.path.join(HERE, 'lfm-page', 'index.html'))
    for m in methods:
        for k, _ in sets:
            x = m['scores'][k]
            print(f"{m['name']:34} {k:11} exact {x['exact']}/{x['labels']} part {x['part']} | answers {x['exact']}/{x['given']} | posts right {x['full']}/{x['posts']}")

if __name__ == '__main__':
    main()
