// Two posts whose words match above 80% by TF-IDF count as the same post.
globalThis.createMatcher = (limit = 0.8) => {
  const docs = [], df = new Map(), hashes = new Set();
  const hash = t => {
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  const textHash = t => hash(t.replace(/\s+/g, ''));
  // Words are kept as fingerprints, so known.js holds no readable post text.
  const words = t => {
    const m = new Map();
    for (const w of t.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}_]+/gu) || []) {
      const k = hash(w);
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  };
  const add = d => {
    docs.push(d);
    for (const w of d.keys()) df.set(w, (df.get(w) || 0) + 1);
  };
  return {
    knownHashes: list => list.forEach(h => hashes.add(h)),
    // One string per post: "word word:2 word".
    knownPosts: list => list.forEach(s => add(new Map(s.split(' ').map(x => {
      const [w, n] = x.split(':');
      return [w, Number(n || 1)];
    })))),
    fingerprint: text => ({ hash: textHash(text), words: [...words(text)].map(([w, n]) => (n > 1 ? `${w}:${n}` : w)).join(' ') }),
    learn(text) {
      hashes.add(textHash(text));
      add(words(text));
    },
    isRepeat(text) {
      if (hashes.has(textHash(text))) return true;
      const N = docs.length + 1, a = words(text), cache = new Map();
      const idf = w => {
        if (!cache.has(w)) cache.set(w, Math.log((1 + N) / (1 + (df.get(w) || 0) + (a.has(w) ? 1 : 0))) + 1);
        return cache.get(w);
      };
      const norm = d => { let s = 0; for (const [w, n] of d) s += (n * idf(w)) ** 2; return Math.sqrt(s); };
      const na = norm(a);
      return docs.some(d => {
        let dot = 0;
        for (const [w, n] of a) if (d.has(w)) dot += n * d.get(w) * idf(w) ** 2;
        return dot > 0 && dot / (na * norm(d)) > limit;
      });
    },
  };
};
