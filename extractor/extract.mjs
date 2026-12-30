// node extract.mjs posts.json out.json   (needs llama-server running, see README.md)
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { UNIT, SCHEMAS, TYPES, TYPE_GUIDE, TYPE_GUIDE_VI, TYPE_WORDS, answer, quoteAnswer, offerAnswer, say, hear, stored } from './fields.mjs';
import { SORT, OFFERS, FILL, SAYS } from './examples.mjs';
import { guess } from './kinds.mjs';
import { clean, plain, phones, prices, toDate } from './text.mjs';

const SERVER = process.env.LLAMA_URL || 'http://127.0.0.1:8080', PARALLEL = Number(process.env.PARALLEL || 4);
// How much less likely "null" is made while looking for a quote. A wrong quote does little harm, since its reader can still say null.
const NULL_BIAS = Number(process.env.NULL_BIAS || 2);
async function call(path, body) {
  const r = await fetch(SERVER + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
  return r.json();
}
const tokens = async (content, special = false) => (await call('/tokenize', { content, add_special: false, parse_special: special })).tokens;
const lessNull = async by => (by ? [[(await tokens(' null'))[0], -by]] : undefined);

const list = fields => fields.map(f => `- ${f.key}: ${f.hint}`).join('\n');
const SORT_SYSTEM = `You read Vietnamese Facebook posts from Hanoi rental groups. Each post is a different one.
First copy the words that say what is being offered or looked for, then choose the type.
${TYPE_GUIDE}`;
const typeSystem = (lang, what) => (lang === 'en'
  ? `You read ${what === 'post' ? 'a Vietnamese rental post' : 'one short phrase from a Vietnamese rental post'} and choose what is being offered. Each one is from a different post.\n${TYPE_GUIDE}`
  : `Bạn đọc ${what === 'post' ? 'một bài đăng' : 'một câu ngắn trích từ bài đăng'} trong nhóm cho thuê nhà ở Hà Nội và cho biết người đăng cho thuê loại nào. Mỗi câu là của một bài khác nhau.\n${TYPE_GUIDE_VI}`);
const fillSystem = type => `Bạn đọc bài đăng cho thuê ở Hà Nội và điền thông tin vào JSON. Loại bài: ${SCHEMAS[type].about}.
Chỉ dùng thông tin có trong bài. Bài không nói đến thì điền null; phần lớn các mục là null.
Nếu bài có nói, điền ["câu chép nguyên văn từ bài", giá trị].
Viết tắt: pn/ngủ = phòng ngủ, wc/vs = vệ sinh, đh = điều hòa, nl = nóng lạnh, tr = triệu, vskk = vệ sinh khép kín, CCMN = chung cư mini.
${SCHEMAS[type].units ? `- units: mỗi phòng hoặc địa chỉ có giá riêng là một mục; thường chỉ có một\n${list(UNIT)}\n` : ''}${list(SCHEMAS[type].fields)}`;

const byKey = Object.fromEntries(Object.values(SCHEMAS).flatMap(s => s.fields).map(f => [f.key, f]));
// How a quote is read: the same question in two languages, with the examples in either order. Their scores are added up.
const NONE = 'chưa rõ', READERS = (process.env.READERS || 'vi0,vi1').split(','), HABIT = Number(process.env.HABIT || 0.3);
const readSystem = (key, lang) => (lang === 'en'
  ? `You read one short phrase from a Vietnamese rental post and report what it says about "${key}": ${byKey[key].hint}.
Each phrase is from a different post. If the phrase says nothing about it, answer "${NONE}".`
  : `Bạn đọc một câu ngắn trích từ bài đăng cho thuê nhà ở Hà Nội và cho biết câu đó nói gì về mục "${key}": ${byKey[key].hint}.
Mỗi câu là của một bài khác nhau. Nếu câu đó không nói đến mục này thì trả lời "${NONE}".`);

const asks = (f, rec, post) => !f.ask || f.ask(rec, post);
// An example's answer, written exactly as the loop below would write it.
function shown(type, post, answer) {
  const fill = (fields, from) => {
    const rec = {}, out = [];
    for (const f of fields) if (asks(f, rec, post)) { const a = from[f.key] ?? null, v = Array.isArray(a) ? a[1] : a; out.push(`"${f.key}": ${f.quote && a ? `[${JSON.stringify(a[0])}, ${JSON.stringify(say(f, v))}]` : JSON.stringify(v)},`); rec[f.key] = v === null ? null : f.read ? f.read(v, rec, post) : v; }
    return out.join(' ');
  };
  const units = SCHEMAS[type].units ? `"units": [${answer.units.map(u => `{${fill(UNIT, u)}}`).join(', ')}], ` : '';
  return `{${units}${fill(SCHEMAS[type].fields, answer)}}`;
}

// Each prompt (instructions and examples) is read once and its state saved, so long prompts cost nothing per post.
const HOLE = '\u241f', prefixes = new Map();
function turnsOf(name) {
  if (name === 'sort') return [SORT_SYSTEM, SORT.map(([p, q, t]) => [clean(p), `{"quote": ${JSON.stringify(q)}, "type": "${t}"}`])];
  if (name.startsWith('type-')) {
    const [, lang, back, what] = name.match(/^type-(..)(.)-(.*)$/), shots = what === 'post' ? SORT.map(([p, , t]) => [p, t]) : [...SORT.map(([, q, t]) => [q, t]), ...OFFERS];
    return [typeSystem(lang, what), (back === '1' ? shots.toReversed() : shots).map(([p, t]) => [clean(p), `{"type": "${lang === 'en' ? t : TYPE_WORDS[t]}"}`])];
  }
  if (FILL[name]) return [fillSystem(name), FILL[name].map(([p, a]) => [clean(p), shown(name, clean(p), a)])];
  const [, lang, back, key] = name.match(/^read-(..)(.)-(.*)$/), says = back === '1' ? SAYS[key].toReversed() : SAYS[key];
  return [readSystem(key, lang), says.map(([p, v]) => [clean(p), `{"${key}": "${v === null ? NONE : say(byKey[key], v)}"}`])];
}
function prefix(name) {
  if (!prefixes.has(name)) prefixes.set(name, (async () => {
    const [system, turns] = turnsOf(name);
    const { prompt } = await call('/apply-template', {
      messages: [{ role: 'system', content: system },
        ...turns.flatMap(([p, a]) => [{ role: 'user', content: p }, { role: 'assistant', content: a }]), { role: 'user', content: HOLE }],
      chat_template_kwargs: { enable_thinking: false },
    });
    const [head, tail] = prompt.split(HOLE);
    // The file name changes with the prompt, so a saved state is reused by later runs and never goes stale.
    const file = `gada-${name}-${createHash('sha1').update(head).digest('hex').slice(0, 10)}.bin`;
    return { head: await tokens(head, true), tail: await tokens(tail, true), file, saved: null };
  })());
  return prefixes.get(name);
}

// The conversation only ever grows. Text we already know is sent as prompt, and the model writes just the values.
// It is kept as token ids because LFM3 cannot rewind its state: re-tokenizing would shift a boundary and force a full re-read.
const value = s => JSON.parse(s.trim().replace(/[,}]$/, ''));
class Session {
  constructor(post, slot, stats) { Object.assign(this, { post, slot, stats, ctx: [], pending: '' }); }
  async start(name) {
    const p = await prefix(name);
    const slot = action => call(`/slots/${this.slot}?action=${action}`, { filename: p.file });
    const build = () => call('/completion', { prompt: p.head, n_predict: 0, id_slot: this.slot, cache_prompt: true }).then(() => slot('save'));
    if (!p.saved) await (p.saved = slot('restore').catch(build));
    else { await p.saved; await slot('restore'); }
    this.ctx = [...p.head, ...await tokens(this.post), ...p.tail];
  }
  add(text) { this.pending += text; }
  // Asks for one answer. Whatever is certain but not yet written becomes part of the next prompt.
  async write({ grammar, options, stop, bias }, max = 48) {
    this.ctx.push(...await tokens(this.pending));
    this.pending = '';
    const a = await call('/completion', {
      prompt: this.ctx, grammar, stop, n_predict: max, temperature: 0, repeat_penalty: 1, cache_prompt: true, id_slot: this.slot, return_tokens: true, logit_bias: bias,
    });
    if (this.stats) { this.stats.asked++; this.stats.read += a.timings.prompt_n; this.stats.wrote += a.tokens.length; }
    this.ctx.push(...a.tokens);
    const { content: written } = await call('/detokenize', { tokens: a.tokens });
    // The last token can be missing from `tokens`, so the choice is read from the text and the rest is counted from the tokens.
    const text = a.content + (a.stop_type === 'word' ? a.stopping_word : '');
    let full = options ? options.filter(o => text.startsWith(o) || o.startsWith(text)).sort((x, y) => y.length - x.length)[0] : text.replace(/,$/, '');
    if (a.stop_type === 'limit' && !options) full = full.replace(/["\s]*$/, '') + '"';
    this.add(`${full},`.slice(written.length));
    return full;
  }
  // Closes the list of rooms, or leaves it open when the model wants to add another one.
  async more() {
    const [stop, next] = await this.odds(['}],', '},']);
    if (process.env.DEBUG) console.log('more', (next - stop).toFixed(1), this.post.slice(0, 40).replace(/\n/g, ' '));
    const open = next > stop + 1;
    this.add(open ? '}, ' : '}],');
    return open;
  }
  // How likely each word is to come next, as log probabilities. The words must start with different tokens.
  async odds(words) {
    this.ctx.push(...await tokens(this.pending));
    this.pending = '';
    const a = await call('/completion', { prompt: this.ctx, n_predict: 1, n_probs: 300, temperature: 0, cache_prompt: true, id_slot: this.slot });
    if (this.stats) { this.stats.asked++; this.stats.read += a.timings.prompt_n; this.stats.wrote++; }
    const seen = new Map(a.completion_probabilities[0].top_logprobs.map(x => [x.id, x.logprob]));
    const p = await Promise.all(words.map(async w => Math.exp(seen.get((await tokens(w))[0]) ?? -20)));
    const sum = p.reduce((x, y) => x + y);
    return p.map(x => Math.log(x / sum + 1e-6));
  }
  async fromQuote(f, rec, raw) {
    let quote = f.of && raw.quotes?.[f.of];
    if (quote) this.add(` [${JSON.stringify(quote)},`);
    else quote = value((await this.write({ ...quoteAnswer(this.post), bias: await lessNull(NULL_BIAS) })).replace('[', ''));
    if (quote === null) return null;
    (raw.quotes ??= {})[f.key] = quote;
    const v = await read(f, rec, quote, this.slot + PARALLEL, this.stats);
    this.add(` ${JSON.stringify(v)}],`);
    return hear(f, v);
  }
  // `raw` keeps the model's own answers; the result holds the values as they are stored.
  async fill(fields, raw) {
    const rec = {};
    for (const f of fields) {
      if (!asks(f, rec, this.post)) { rec[f.key] ??= null; continue; }
      this.add(`${Object.keys(raw).length ? ' ' : ''}"${f.key}":`);
      const v = raw[f.key] = f.quote ? await this.fromQuote(f, rec, raw) : value(await this.write(answer(f, rec, this.post)));
      rec[f.key] = v === null ? null : f.read ? f.read(v, rec, this.post) : v;
    }
    return rec;
  }
}

// Log probability of each option, walking down the tokens they share.
async function weigh(name, phrase, options, slot, stats, key = name.slice(9)) {
  const s = new Session(phrase, slot, stats);
  await s.start(name);
  s.ctx.push(...await tokens(`{"${key}": "`));
  const T = await Promise.all(options.map(o => tokens(`${o}"`))), out = options.map(() => 0);
  const walk = async (ids, at) => {
    if (ids.length < 2) return;
    const a = await call('/completion', { prompt: [...s.ctx, ...T[ids[0]].slice(0, at)], n_predict: 1, n_probs: 400, temperature: 0, cache_prompt: true, id_slot: slot });
    if (stats) { stats.asked++; stats.read += a.timings.prompt_n; stats.wrote++; }
    const p = new Map(a.completion_probabilities[0].top_logprobs.map(x => [x.id, x.logprob])), groups = Map.groupBy(ids, i => T[i][at]);
    for (const [t, g] of groups) for (const i of g) out[i] += p.get(t) ?? -15;
    // Only branches that can still win are worth another question.
    for (const g of groups.values()) if (out[g[0]] > Math.max(...out) - 6) await walk(g, at + 1);
  };
  await walk(options.map((_, i) => i), 0);
  return out;
}
// What the model answers when the phrase says nothing at all. Part of this habit is taken off every real answer.
const BLANK = ['...', 'Liên hệ', 'Chào cả nhà'], habits = new Map();
async function habit(name, options, slot, key) {
  const id = name + options.join('|');
  if (!habits.has(id)) {
    const all = [];
    for (const b of BLANK) all.push(await weigh(name, b, options, slot, undefined, key));
    habits.set(id, options.map((_, i) => all.reduce((x, y) => x + y[i], 0) / all.length));
  }
  return habits.get(id);
}
async function read(f, rec, quote, slot, stats) {
  const values = [null, ...f.rule(rec, quote).options.map(o => JSON.parse(o))], options = values.map(v => (v === null ? NONE : String(v)));
  if (values.length < 2) return null;
  const total = options.map(() => 0);
  for (const r of READERS) {
    const name = `read-${r}-${f.key}`, now = await weigh(name, quote, options, slot, stats), usual = HABIT ? await habit(name, options, slot) : [];
    now.forEach((x, i) => { total[i] += x - (HABIT ? HABIT * usual[i] : 0); });
  }
  return values[total.indexOf(Math.max(...total))];
}

// The type is judged from one quote (three ways), from every line, and by the word classifier. The scores are added up.
const KINDS = JSON.parse(fs.readFileSync(new URL('./kinds.json', import.meta.url), 'utf8'));
const VI_TYPES = TYPES.map(t => TYPE_WORDS[t]), WORDS_COUNT = 7;
const even = v => { const m = Math.log(v.reduce((s, x) => s + Math.exp(x), 0)); return v.map(x => x - m); };
async function sort(post, slot, stats) {
  const s = new Session(post, slot, stats), alone = slot + PARALLEL;
  await s.start('sort');
  s.add('{"quote":');
  const quote = value(await s.write(offerAnswer(post), 40));
  s.add(' "type": "');
  const views = [await s.odds(TYPES), await weigh('type-vi0-quote', quote, VI_TYPES, alone, stats, 'type'), await weigh('type-en0-quote', quote, TYPES, alone, stats, 'type')];
  // With the model's habit taken off, a line that says nothing about the type counts for nothing.
  const usual = await habit('type-vi0-quote', VI_TYPES, alone, 'type');
  const parts = post.split('\n').flatMap(l => (l.length > 160 ? l.split(/(?<=[.!?;])\s+/) : [l])).filter(l => /\p{L}+\P{L}+\p{L}+/u.test(l)).slice(0, 9);
  for (const l of parts) views.push(even((await weigh('type-vi0-quote', l.slice(0, 200), VI_TYPES, alone, stats, 'type')).map((x, i) => x - usual[i])));
  views.push(guess(KINDS, post).map(x => x * WORDS_COUNT));
  const score = TYPES.map((_, i) => views.reduce((x, v) => x + v[i], 0));
  return TYPES[score.indexOf(Math.max(...score))];
}

// First the model picks the type, then it fills that type's own schema.
// One post gives a list of listings: usually one, more if it offers several rooms, none if it is not about renting.
export async function extract(text, { postedAt, slot = 0, stats, trace, type } = {}) {
  const post = clean(text);
  type ??= await sort(post, slot, stats);
  const schema = SCHEMAS[type];
  if (!schema) { trace?.(type, {}); return []; }

  const s = new Session(post, slot, stats), units = [], raw = {};
  await s.start(type);
  s.add('{');
  if (schema.units) {
    s.add('"units": [');
    raw.units = [];
    const rents = prices(post).reduce((n, c) => n + post.split(c.raw).length - 1, 0);
    let open;
    do {
      const answers = {};
      s.add('{');
      units.push(await s.fill(UNIT, answers));
      if (units.at(-1).price_to) answers.price_to = units.at(-1).price_to / 1e6;
      raw.units.push(answers);
      // Every room needs its own price in the post, so one price can only be one room.
      open = units.length < rents && await s.more();
      if (!open && units.length >= rents) s.add('}],');
    } while (open);
  }
  const rec = await s.fill(schema.fields, raw);
  trace?.(type, raw);

  if (rec.available && rec.available !== 'now') rec.available = toDate(rec.available, postedAt);
  const contact = { phones: phones(post) };
  if (!schema.units) return [{ type, ...rec, ...contact }];
  return units.map(({ address, price_from, price_to, area_m2 }) => ({ type, address, price_from, price_to, area_m2, ...rec, ...contact }));
}

if (process.argv[1]?.endsWith('extract.mjs')) {
  const [, , src, dst] = process.argv, data = JSON.parse(fs.readFileSync(src, 'utf8')), posts = Array.isArray(data) ? data : data.posts;
  const seen = new Map(), queue = [];
  posts.forEach((p, i) => { const k = plain(clean(p.text)).replace(/\s+/g, ' '); if (seen.has(k)) seen.get(k).copies.push(i); else { const job = { p, i, copies: [] }; seen.set(k, job); queue.push(job); } });
  const out = [], stats = { asked: 0, read: 0, wrote: 0 }, t0 = Date.now();
  await Promise.all(Array.from({ length: PARALLEL }, async (_, slot) => {
    for (let job; (job = queue.shift());) {
      const id = job.p.id ?? job.i, repeated_by = job.copies.map(c => posts[c].id ?? c);
      try {
        const found = await extract(job.p.text, { postedAt: job.p.posted_at, slot, stats });
        out[job.i] = found.map((r, n) => ({ listing: found.length > 1 ? `${id}-${n + 1}` : `${id}`, post: id, repeated_by, ...r }));
      } catch (e) { out[job.i] = [{ post: id, error: e.message }]; }
    }
  }));
  const listings = out.flat();
  fs.writeFileSync(dst, JSON.stringify(stored(listings), null, 1));
  const n = seen.size, s = (Date.now() - t0) / 1000;
  console.log(`${posts.length} posts, ${n} different, ${listings.length} listings, ${listings.filter(o => o.error).length} errors, ${s.toFixed(1)}s, per post: ${(stats.asked / n).toFixed(1)} questions, ${(stats.read / n).toFixed(0)} tokens read, ${(stats.wrote / n).toFixed(0)} written`);
}

export { Session, weigh, habit };
