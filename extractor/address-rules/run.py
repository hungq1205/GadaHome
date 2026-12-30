# python3 run.py  -> runs every method, scores it against the hand labels, writes results/found.json
# Everything runs on a CPU. No language model is used.
import json, os, re, sys, time, unicodedata
import rules, tagger, learn
from learn import P, train, val, labelled
HERE = learn.HERE

def key(s):
    return re.sub(r'[^a-z0-9.]', '', rules.bare(unicodedata.normalize('NFKC', s)))
def same(pred, lab):          # the rule the model was scored with
    a, b = key(pred), key(lab)
    return bool(a and b and (a == b or b in a and len(a) < len(b) + 60 or a in b and len(a) >= .7 * len(b)))
def street(lab):
    """The OpenStreetMap names inside a label, used to tell a partly right answer from a miss."""
    toks = rules.tokens(unicodedata.normalize('NFKC', lab))
    return [''.join(t.bare for t in toks[i:j]) for i, j, _ in rules.names(toks, True) if j - i > 1 or len(toks[i].t) > 3 and toks[i].low not in rules.LANE]
def score(posts, answers):
    s = dict(labels=0, right=0, partly=0, given=0, given_right=0, none_posts=0, none_clean=0, single=0, single_right=0)
    for p in posts:
        L, A = labelled(p), answers[p['post']]
        if not L: s['none_posts'] += 1; s['none_clean'] += not A
        for l in L:
            s['labels'] += 1
            if any(same(a, l) for a in A): s['right'] += 1
            elif any(x in key(a) for x in street(l) for a in A): s['partly'] += 1
        for a in A:
            s['given'] += 1; s['given_right'] += any(same(a, l) for l in L)
        if len(L) == 1 and len(p['listings']) == 1: s['single'] += 1; s['single_right'] += bool(A) and same(A[0], L[0])
    return s
def show(name, s):
    pc = lambda a, b: f'{100 * a / b:.1f}%' if b else '-'
    print(f"{name:14} found {s['right']}/{s['labels']} {pc(s['right'], s['labels'])} | answers right {s['given_right']}/{s['given']} {pc(s['given_right'], s['given'])} | one-place {pc(s['single_right'], s['single'])} | empty kept {s['none_clean']}/{s['none_posts']}")

def main():
    import picker, mapcheck, ranking, grammar
    plain = {p['post']: learn.strip_accents(learn.nfkc(p['text'])) for p in val}      # the validation posts typed without accents
    out, loose, where = {}, {}, {}
    out['rules'] = {p['post']: rules.addresses(p['text'], 'typos', picker.COMMON) for p in P}
    loose['rules'] = {n: rules.addresses(t, 'typos', picker.COMMON) for n, t in plain.items()}
    spots = {p['post']: mapcheck.addresses(p['text']) for p in P}
    out['mapcheck'] = {n: [a for a, _ in v] for n, v in spots.items()}
    where = {n: [w for _, w in v] for n, v in spots.items()}
    loose['mapcheck'] = {n: [a for a, _ in mapcheck.addresses(t)] for n, t in plain.items()}
    for name, fit_on, ask in (('tagger', tagger.train, tagger.predict), ('picker', picker.train, picker.predict), ('grammar', grammar.train, grammar.addresses)):
        t = time.time(); out[name], loose[name] = {}, {}
        for fit, answer in learn.folds():
            model = fit_on([v for p in fit for v in learn.versions(p)])
            for p in answer:
                out[name][p['post']] = ask(model, p['text'])
                if p['set'] == 'validation': loose[name][p['post']] = ask(model, plain[p['post']])
        print(name, f'{time.time() - t:.0f} s', flush=True)
    # similarity ranking: only its threshold is learned
    ranked = {p['post']: ranking.ranked(p['text']) for p in P}
    ranked_plain = {n: ranking.ranked(t) for n, t in plain.items()}
    out['ranking'], loose['ranking'] = {}, {}
    for fit, answer in learn.folds():
        th = ranking.fit(fit, ranked, score)
        for p in answer:
            n = p['post']; out['ranking'][n] = ranking.pick(p['text'], ranked[n], th)
            if p['set'] == 'validation': loose['ranking'][n] = ranking.pick(plain[n], ranked_plain[n], th)
    out['hybrid'] = {n: out['tagger'][n] or out['rules'][n] for n in out['rules']}
    loose['hybrid'] = {n: loose['tagger'][n] or loose['rules'][n] for n in plain}
    spoil = {}
    for name, answers in out.items():
        if all(p['post'] in answers for p in train): show(name + ' 621', score(train, answers))
        show(name + ' val', score(val, answers))
        if name in loose:
            s = score(val, loose[name]); spoil[name] = [s['right'], s['labels'], s['given_right'], s['given']]; show(name + ' no-accent', s)
    json.dump(out, open(os.path.join(HERE, 'results', 'found.json'), 'w'), ensure_ascii=False)
    json.dump({'loose': spoil, 'where': where}, open(os.path.join(HERE, 'results', 'extra.json'), 'w'))

if __name__ == '__main__': main()
