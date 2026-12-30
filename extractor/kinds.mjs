// A small word-count classifier for the kind of post, learned from labelled posts. It knows no rules, only which words came with which kind.
import { plain } from './text.mjs';
import { TYPES } from './fields.mjs';
const features = text => {
  const w = plain(text).replace(/\d+/g, '0').match(/[a-z]+|0/g) ?? [];
  return [...new Set([...w, ...w.slice(1).map((x, i) => `${w[i]} ${x}`)])];
};
const vector = (words, text) => {
  const v = features(text).filter(f => f in words).map(f => words[f]), n = Math.hypot(...v.map(x => x[1])) || 1;
  return v.map(([i, x]) => [i, x / n]);
};
// Log probability of each kind. The model is plain JSON: { words: { word: [column, rarity] }, weights, bias }.
export function guess({ words, weights, bias }, text) {
  const v = vector(words, text), z = TYPES.map((_, c) => bias[c] + v.reduce((s, [i, x]) => s + weights[c][i] * x, 0)), m = Math.max(...z);
  const all = m + Math.log(z.reduce((s, x) => s + Math.exp(x - m), 0));
  return z.map(x => x - all);
}
// `rows` are { text, ok: [kinds] }. Logistic regression by gradient descent; about a second for 150 posts.
export function learn(rows, { steps = 150, rate = 0.5, decay = 0.01, balance = 0 } = {}) {
  const seen = {};
  for (const r of rows) for (const f of features(r.text)) seen[f] = (seen[f] ?? 0) + 1;
  const words = Object.fromEntries(Object.entries(seen).filter(([, n]) => n > 1).map(([f, n], i) => [f, [i, Math.log(rows.length / n)]])), size = Object.keys(words).length;
  const X = rows.map(r => vector(words, r.text)), weights = TYPES.map(() => new Array(size).fill(0)), bias = TYPES.map(() => 0);
  // Kinds with few examples count for more, so the classifier does not simply answer with the most common kind.
  const often = Object.fromEntries(TYPES.map(t => [t, rows.filter(r => r.ok.includes(t)).length])), heavy = rows.map(r => often[r.ok[0]] ** -balance), scale = rows.length / heavy.reduce((x, y) => x + y, 0);
  for (let e = 0; e < steps; e++) {
    const G = TYPES.map(() => new Float64Array(size)), g = TYPES.map(() => 0);
    rows.forEach((r, k) => {
      const z = TYPES.map((_, c) => bias[c] + X[k].reduce((s, [i, x]) => s + weights[c][i] * x, 0)), m = Math.max(...z), sum = z.reduce((s, x) => s + Math.exp(x - m), 0);
      TYPES.forEach((t, c) => {
        const d = scale * heavy[k] * ((r.ok.includes(t) ? 1 / r.ok.length : 0) - Math.exp(z[c] - m) / sum);
        g[c] += d;
        for (const [i, x] of X[k]) G[c][i] += d * x;
      });
    });
    TYPES.forEach((_, c) => { bias[c] += rate * 5 * g[c] / rows.length; for (let i = 0; i < size; i++) weights[c][i] += rate * (20 * G[c][i] / rows.length - decay * weights[c][i]); });
  }
  return { words, weights, bias };
}
