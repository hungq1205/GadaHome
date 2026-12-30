import json, os, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
D = json.load(open('/content/step2.json'))
serve('lfm3', slots=4, each=8192)
def call(path, body):
    r = urllib.request.Request('http://127.0.0.1:8300' + path, json.dumps(body).encode(), {'content-type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=600))
WORD = re.compile(r'[^\W_](?:(?:[^\s,.;:!?()]|[,.;:](?=\d))*[^\W_])?')
q = lambda s: json.dumps(s, ensure_ascii=False)
def any_case(w): return ' '.join(q(c) if c.lower() == c.upper() or len(c.upper()) != 1 or len(c.lower()) != 1 else f'[{c.lower()}{c.upper()}]' for c in w)
def grammar(text):      # only runs of words copied from one line of the text
    rules, starts = [], []
    for l, line in enumerate(text.split('\n')):
        words = [m for m in WORD.finditer(line) if len(re.sub(r'\D', '', m[0])) < 9]
        for i, m in enumerate(words):
            starts.append(f'w{l}x{i}')
            nxt = words[i + 1] if i + 1 < len(words) else None
            rules.append(f'w{l}x{i} ::= {any_case(m[0])}' + (f' ({q(line[m.end():nxt.start()])} w{l}x{i + 1})?' if nxt else ''))
    if not starts: return 'root ::= "[]"'
    return 'root ::= "[]" | "[" copy (", " copy)* "]"\ncopy ::= "\\"" (' + ' | '.join(starts) + ') "\\""\n' + '\n'.join(rules)
def ask(item):
    variant, n, shots, text = item
    if not text: return variant, n, [], 0
    messages = [{'role': 'system', 'content': D['system']}]
    for s in shots:
        u, a = D['pairs'][s]
        messages += [{'role': 'user', 'content': u}, {'role': 'assistant', 'content': json.dumps(a, ensure_ascii=False)}]
    messages.append({'role': 'user', 'content': text})
    try:
        prompt = call('/apply-template', {'messages': messages, 'chat_template_kwargs': {'enable_thinking': False}})['prompt']
        r = call('/completion', {'prompt': prompt, 'grammar': grammar(text), 'n_predict': 1200, 'temperature': 0, 'repeat_penalty': 1, 'cache_prompt': True})
        return variant, n, re.findall(r'"([^"]*)"', r['content']), r['timings'].get('prompt_ms', 0) + r['timings'].get('predicted_ms', 0)
    except Exception as e:
        print(variant, n, 'failed', str(e)[:200], flush=True); return variant, n, None, 0
got = json.load(open('/content/out2.json')) if os.path.exists('/content/out2.json') else {}
todo = [i for i in D['items'] if str(i[1]) not in got.get(i[0], {})]
t0 = time.time(); ms = {}
with ThreadPoolExecutor(4) as pool:
    for k, (variant, n, a, took) in enumerate(pool.map(ask, todo)):
        if a is not None: got.setdefault(variant, {})[str(n)] = a; ms.setdefault(variant, []).append(took)
        if k % 50 == 49 or k == len(todo) - 1:
            json.dump(got, open('/content/out2.tmp', 'w'), ensure_ascii=False); os.replace('/content/out2.tmp', '/content/out2.json')
            json.dump({v: sum(x) / len(x) for v, x in ms.items()}, open('/content/ms2.json', 'w'))
            print('answered', k + 1, 'of', len(todo), f'{time.time() - t0:.0f} s', flush=True)
stop(); print('DONE')
