// Goes through the group's feed one post at a time and reads each post.
globalThis.createCollector = ({ group, delay = [120, 260], isKnown, onPost, onProgress = () => {} }) => {
  const S = { running: false, stopped: null, seen: 0, added: 0, skipped: 0 };
  const done = new WeakSet();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pause = () => sleep(delay[0] + Math.random() * (delay[1] - delay[0]));
  const pad = n => String(n).padStart(2, '0');
  const until = async (test, ms, step = 60) => {
    for (const end = Date.now() + ms; ;) {
      const v = test();
      if (v || Date.now() > end) return v;
      await sleep(step);
    }
  };

  const MSG = '[data-ad-rendering-role=story_message],[data-ad-comet-preview=message],[data-ad-preview=message]';
  const MORE = /^(Xem thêm|See more)$/i;
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  // Facebook writes the full date as "24 Tháng 12, 2026 lúc 09:04", "24 December 2026 at 09:04" or "December 24, 2026 at 9:04 AM".
  const DAY_FIRST = /(\d{1,2}) (?:Tháng (\d{1,2})|([A-Z][a-z]+)),?\s*(\d{4}),? (?:lúc|at)\s(\d{1,2}):(\d{2})(?:\s*([AP]M))?/;
  const MONTH_FIRST = /([A-Z][a-z]+) (\d{1,2}),?\s*(\d{4}),? (?:lúc|at)\s(\d{1,2}):(\d{2})(?:\s*([AP]M))?/;
  const when = t => {
    let day, month, name, year, h, min, half, m;
    if ((m = t.match(DAY_FIRST))) [, day, month, name, year, h, min, half] = m;
    else if ((m = t.match(MONTH_FIRST))) [, name, day, year, h, min, half] = m;
    else return null;
    month = Number(month) || MONTHS.indexOf(name.toLowerCase()) + 1;
    if (!month) return null;
    h = half ? (Number(h) % 12) + (half === 'PM' ? 12 : 0) : Number(h);
    return `${year}-${pad(month)}-${pad(day)}T${pad(h)}:${min}:00+07:00`;
  };

  const feed = () => document.querySelector('[role=feed]');
  const onGroup = () => location.pathname.split('/')[2] === group;
  const warned = () => !!document.querySelector('iframe[src*="captcha"], input[name=pass]')
    || /tạm thời bị chặn|temporarily blocked|không thể dùng tính năng này|can't use this feature/i
      .test([...document.querySelectorAll('[role=dialog]')].map(d => d.textContent).join(' '));

  const messages = unit => {
    const all = [...unit.querySelectorAll(MSG)];
    return all.filter(e => !all.some(o => o !== e && o.contains(e)));
  };
  // Posts on a coloured background have no message element, so take the text after the date line.
  const fallbackText = unit => {
    const t = unit.innerText.split(/\n\s*·\s*\n/).slice(1).join('\n').split(/Bình luận dưới tên|Comment as/)[0];
    return t.split('\n').filter(l => l.trim() && l.trim() !== 'Facebook').join('\n');
  };
  const rendered = unit => !!unit.querySelector('[data-ad-rendering-role=like_button]');
  const count = (unit, name) => {
    const t = unit.querySelector(`[data-ad-rendering-role=${name}_button]`)?.closest('[role=button]')?.innerText.trim() || '';
    return /\d/.test(t) ? t : '0';
  };
  const clean = t => t.replace(/\s*(Ẩn bớt|See less)\s*$/i, '').trim();
  const postId = unit => {
    for (const a of unit.querySelectorAll('a[href]')) {
      const m = a.href.match(/\/groups\/[^/]+\/(?:posts|permalink)\/(\d+)/) || a.href.match(/set=(?:pcb|gm)\.(\d+)/);
      if (m) return m[1];
    }
    return null;
  };

  async function read(unit) {
    const more = () => messages(unit).flatMap(m => [...m.querySelectorAll('[role=button]')]).find(b => MORE.test(b.innerText.trim()));
    const button = more();
    if (button) { button.click(); await until(() => !more(), 1500); }
    if (!postId(unit)) {
      // Facebook fills in the post's own link only when its time label gets focus.
      const time = [...unit.querySelectorAll('a[href]')].find(a => /\/groups\/[^/]+\/?\?__cft__/.test(a.href) && !a.closest('h2,h3,h4'));
      if (time) {
        time.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
        await until(() => postId(unit), 600);
        time.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
      }
    }
    const id = postId(unit);
    const userLink = [...unit.querySelectorAll('a[href*="/user/"]')].find(a => a.innerText.trim());
    const who = userLink || unit.querySelector('[data-ad-rendering-role=profile_name]');
    const text = clean(messages(unit).map(m => m.innerText).join('\n')) || clean(fallbackText(unit));
    const photoLinks = [...unit.querySelectorAll('a[href*="/photo"]')];
    return {
      id,
      url: id ? `https://www.facebook.com/groups/${group}/posts/${id}/` : null,
      group,
      poster: who?.innerText.split('\n')[0].replace(/\s*·.*$/, '').trim() || null,
      poster_id: userLink?.href.match(/\/user\/(\d+)/)?.[1] || null,
      posted_at: when(unit.innerText),
      collected_at: new Date().toISOString(),
      text,
      truncated: /(Xem thêm|See more)$/.test(text),
      photos: photoLinks
        .map(a => ({ page: a.href.split('&__cft__')[0], image: a.querySelector('img')?.src || null, alt: a.querySelector('img')?.alt || null }))
        .filter(p => p.image && /set=(pcb|gm|p)\./.test(p.page)),
      more_photos: Number(photoLinks.map(a => a.innerText.match(/\+(\d+)/)?.[1]).find(Boolean) || 0),
      videos: [...new Set([...unit.querySelectorAll('a[href*="/videos/"],a[href*="/reel/"],a[href*="/watch/"]')].map(a => a.href.split(/[?&]__cft__/)[0]))],
      has_video: !!unit.querySelector('video'),
      reactions: count(unit, 'like'), comments: count(unit, 'comment'), shares: count(unit, 'share'),
    };
  }

  // Wait at the end of the feed until Facebook adds posts. Moving away and back restarts a stalled feed.
  async function loadMore() {
    for (let i = 0; i < 12 && !S.abort && onGroup(); i++) {
      const had = feed()?.children.length;
      if (i) { scrollBy(0, -1500); await sleep(300); }
      scrollTo(0, document.documentElement.scrollHeight);
      if (await until(() => (feed()?.children.length || 0) > had, 2500, 100)) return true;
    }
    return false;
  }

  // Facebook drops posts that scroll away, except the ones that were clicked or focused, as reading does.
  // Those pile up until the page crawls, so empty each one once it is well behind.
  const free = current => {
    const units = [...(feed()?.children || [])];
    units.slice(0, Math.max(0, units.indexOf(current) - 4)).forEach(u => {
      if (!done.has(u) || u.getElementsByTagName('*').length <= 50) return;
      u.style.minHeight = `${u.offsetHeight}px`;
      u.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
      u.querySelectorAll('img').forEach(img => img.removeAttribute('src'));
      u.replaceChildren();
      S.freed = (S.freed || 0) + 1;
    });
  };

  async function run(target) {
    if (S.running) return S.stopped;
    Object.assign(S, { running: true, stopped: null, abort: false, seen: 0, added: 0, skipped: 0 });
    try {
      while (!S.stopped) {
        if (S.abort) { S.stopped = 'stopped'; break; }
        if (!onGroup()) { S.stopped = 'left_group'; break; }
        if (warned()) { S.stopped = 'facebook_warning'; break; }
        if (S.added >= target) { S.stopped = 'target_reached'; break; }
        const units = [...(feed()?.children || [])];
        const unit = units.find(u => !done.has(u));
        if (!unit) {
          if (!await loadMore() && !S.abort && onGroup()) S.stopped = 'no_new_posts';
          continue;
        }
        free(unit);
        unit.scrollIntoView({ block: 'center' });
        // Facebook empties posts that are off screen and refills them when they come into view.
        const last = unit === units.at(-1);
        const ready = await until(() => rendered(unit) || (last && feed()?.lastElementChild !== unit), unit.offsetHeight ? 6000 : 150);
        if (!rendered(unit)) {
          if (ready && last) continue; // more posts arrived below a placeholder: look at it again
          done.add(unit);
          continue;
        }
        done.add(unit);
        if (!unit.querySelector('a[href*="/user/"]')) continue; // adverts have no group member as author
        const post = await read(unit);
        if (!onGroup()) { S.stopped = 'left_group'; break; }
        if (!post.text) continue;
        S.seen++;
        if (isKnown(post)) S.skipped++;
        else { S.added++; await onPost(post); }
        onProgress(S);
        await pause();
      }
    } catch (e) { S.stopped = 'error: ' + e.message; }
    S.running = false;
    onProgress(S);
    return S.stopped;
  }
  return { S, run, stop: () => { S.abort = true; } };
};
