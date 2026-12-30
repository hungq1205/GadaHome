// Collects posts from the Facebook group open in this tab, by scrolling it.
// Paste into the page's console, then: gada.run(100), then gada.save() to download the JSON.
// Two posts whose words match above 80% by TF-IDF count as the same post, and the repeat is skipped.
// Exact repeats are skipped as well; gada.skip([...hashes]) also skips posts from earlier runs.
// Progress is backed up in this browser's localStorage under gada_<group>; gada.clear() removes it.
// It stops by itself if the tab leaves the group or Facebook shows a warning.
window.gada?.stop();
window.gada = (() => {
  const GROUP = (location.pathname.match(/^\/groups\/([^/]+)/) || [])[1];
  const S = { group: GROUP, posts: new Map(), running: false, stopped: null, scrolls: 0, skipped: 0, seen: 0, texts: new Set() };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const jitter = (a, b) => sleep(a + Math.random() * (b - a));
  const pad = n => String(n).padStart(2, '0');
  const MSG = '[data-ad-rendering-role=story_message],[data-ad-comet-preview=message],[data-ad-preview=message]';
  const MORE = /^(Xem thêm|See more)$/i;
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  // "24 Tháng 12, 2026 lúc 09:04" or "24 December, 2026 lúc 09:04"; Facebook mixes the two.
  const DATE = /(\d{1,2}) (?:Tháng (\d{1,2})|([A-Z][a-z]+)),?\s*(\d{4}) (?:lúc|at) (\d{1,2}):(\d{2})/;
  const when = t => {
    const m = t.match(DATE), month = m && (Number(m[2]) || MONTHS.indexOf(m[3].toLowerCase()) + 1);
    return month ? `${m[4]}-${pad(month)}-${pad(m[1])}T${pad(m[5])}:${m[6]}:00+07:00` : null;
  };
  const onGroup = () => location.pathname.startsWith('/groups/' + GROUP);
  const warned = () => !!document.querySelector('iframe[src*="captcha"], input[name=pass]')
    || /tạm thời bị chặn|temporarily blocked|không thể dùng tính năng này|can't use this feature/i
      .test([...document.querySelectorAll('[role=dialog]')].map(d => d.innerText).join(' '));

  const messages = unit => {
    const all = [...unit.querySelectorAll(MSG)];
    return all.filter(e => !all.some(o => o !== e && o.contains(e)));
  };
  // Posts on a coloured background have no message element, so take the text after the date line.
  const fallbackText = unit => {
    const t = unit.innerText.split(/\n\s*·\s*\n/).slice(1).join('\n').split(/Bình luận dưới tên|Comment as/)[0];
    return t.split('\n').filter(l => l.trim() && l.trim() !== 'Facebook').join('\n');
  };
  const isPost = unit => !!unit.querySelector('[data-ad-rendering-role=like_button]') && !!unit.querySelector('a[href*="/user/"]');
  const count = (unit, name) => {
    const t = unit.querySelector(`[data-ad-rendering-role=${name}_button]`)?.closest('[role=button]')?.innerText.trim() || '';
    return /\d/.test(t) ? t : '0';
  };
  const clean = t => t.replace(/\s*(Ẩn bớt|See less)\s*$/i, '').trim();

  const hash = t => {
    let h = 5381; t = t.replace(/\s+/g, '');
    for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  const words = t => {
    const m = new Map();
    for (const w of t.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []) m.set(w, (m.get(w) || 0) + 1);
    return m;
  };
  const docs = [], df = new Map();
  const learn = t => { const d = words(t); docs.push(d); for (const w of d.keys()) df.set(w, (df.get(w) || 0) + 1); };
  const isRepeat = (t, limit = 0.8) => {
    const N = docs.length + 1, a = words(t);
    const idf = w => Math.log((1 + N) / (1 + (df.get(w) || 0) + (a.has(w) ? 1 : 0))) + 1;
    const norm = d => Math.sqrt([...d].reduce((s, [w, n]) => s + (n * idf(w)) ** 2, 0));
    const na = norm(a);
    return docs.some(d => {
      let dot = 0;
      for (const [w, n] of a) if (d.has(w)) dot += n * d.get(w) * idf(w) ** 2;
      return dot / (na * norm(d) || 1) > limit;
    });
  };
  const KEY = 'gada_' + GROUP;
  const backup = () => { try { localStorage.setItem(KEY, JSON.stringify([...S.posts.values()])); S.backed = S.posts.size; } catch (e) { S.backupError = e.message; } };

  async function read(unit) {
    for (const b of messages(unit).flatMap(m => [...m.querySelectorAll('[role=button]')]))
      if (MORE.test(b.innerText.trim())) { b.click(); await jitter(250, 450); }
    // Facebook fills in the post's own link only when its time label gets focus.
    const time = [...unit.querySelectorAll('a[href]')].find(a =>
      /\/groups\/[^/]+\/?\?__cft__/.test(a.href) && !a.closest('h2,h3,h4'));
    if (time) {
      time.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      await sleep(150);
      time.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    }
    let id = null;
    for (const a of unit.querySelectorAll('a[href]')) {
      const m = a.href.match(/\/groups\/[^/]+\/(?:posts|permalink)\/(\d+)/) || a.href.match(/set=(?:pcb|gm)\.(\d+)/);
      if (m) { id = m[1]; break; }
    }
    const who = unit.querySelector('[data-ad-rendering-role=profile_name]');
    const userLink = [...unit.querySelectorAll('a[href*="/user/"]')].find(a => a.innerText.trim());
    const text = clean(messages(unit).map(m => m.innerText).join('\n')) || clean(fallbackText(unit));
    return {
      id,
      url: id ? `https://www.facebook.com/groups/${GROUP}/posts/${id}/` : null,
      group: GROUP,
      poster: (userLink || who)?.innerText.split('\n')[0].replace(/\s*·.*$/, '').trim() || null,
      poster_id: userLink?.href.match(/\/user\/(\d+)/)?.[1] || null,
      posted_at: when(unit.innerText),
      collected_at: new Date().toISOString(),
      text,
      truncated: /(Xem thêm|See more)$/.test(text),
      photos: [...unit.querySelectorAll('a[href*="/photo"]')]
        .map(a => ({ page: a.href.split('&__cft__')[0], image: a.querySelector('img')?.src || null, alt: a.querySelector('img')?.alt || null }))
        .filter(p => p.image && /set=(pcb|gm|p)\./.test(p.page)),
      more_photos: Number([...unit.querySelectorAll('a[href*="/photo"]')].map(a => a.innerText.match(/\+(\d+)/)?.[1]).find(Boolean) || 0),
      videos: [...new Set([...unit.querySelectorAll('a[href*="/videos/"],a[href*="/reel/"],a[href*="/watch/"]')].map(a => a.href.split(/[?&]__cft__/)[0]))],
      reactions: count(unit, 'like'), comments: count(unit, 'comment'), shares: count(unit, 'share'),
      has_video: !!unit.querySelector('video'),
    };
  }

  async function run(target = 100, maxScrolls = 1500) {
    if (S.running) return;
    S.running = true; S.stopped = null; S.abort = false;
    let idle = 0; const end = S.scrolls + maxScrolls;
    try {
      while (!S.stopped) {
        const before = S.seen;
        for (const unit of [...(document.querySelector('[role=feed]')?.children || [])]) {
          if (!onGroup()) { S.stopped = 'left_group'; break; }
          if (warned()) { S.stopped = 'facebook_warning'; break; }
          if (S.abort) { S.stopped = 'aborted'; break; }
          if (S.posts.size >= target) { S.stopped = 'target_reached'; break; }
          const r = unit.getBoundingClientRect();
          if (!r.height || r.bottom < -300 || r.top > innerHeight + 600 || unit.__done || !isPost(unit)) continue;
          const post = await read(unit);
          if (!onGroup()) { S.stopped = 'left_group'; break; }
          if (!post.text) continue;
          unit.__done = true;
          S.seen++;
          const key = post.id || post.text.slice(0, 200), h = hash(post.text);
          if (S.posts.has(key) || S.texts.has(h) || isRepeat(post.text)) { S.skipped++; continue; }
          S.texts.add(h); learn(post.text); S.posts.set(key, post);
          if (S.posts.size % 25 === 0) backup();
        }
        if (S.stopped) break;
        idle = S.seen === before ? idle + 1 : 0;
        if (idle > 60) S.stopped = 'no_new_posts';
        else if (S.scrolls >= end) S.stopped = 'scroll_limit';
        else if (idle > 5) { // the feed can stall while the tab is hidden; moving away and back reloads it
          scrollBy({ top: -1500 }); await jitter(500, 800);
          scrollTo({ top: document.documentElement.scrollHeight }); S.scrolls++; await jitter(2000, 3000);
        } else { scrollBy({ top: 500 + Math.random() * 300 }); S.scrolls++; await jitter(600, 1100); }
      }
    } catch (e) { S.stopped = 'error: ' + e.message; }
    backup();
    S.running = false;
  }
  function save() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify([...S.posts.values()], null, 1)], { type: 'application/json' }));
    a.download = `facebook-${GROUP}.json`;
    a.click();
  }
  return { S, run, save, skip: hs => hs.forEach(h => S.texts.add(h)), learn: ts => ts.forEach(learn), clear: () => localStorage.removeItem(KEY), stop: () => { S.abort = true; }, result: () => [...S.posts.values()] };
})();
