(() => {
  if (globalThis.gadaPanel) { globalThis.gadaPanel(); return; } // already in this tab
  const KEY = 'posts';
  const SPEEDS = { fast: [120, 260], normal: [700, 1200] };
  const REASONS = {
    target_reached: 'Done', stopped: 'Stopped', left_group: 'Stopped: the page left the group',
    facebook_warning: 'Stopped: Facebook shows a warning or a login page', no_new_posts: 'Stopped: Facebook loaded no more posts',
  };
  const currentGroup = () => (location.pathname.match(/^\/groups\/([^/]+)/) || [])[1];
  const isGroup = g => g && !['feed', 'discover', 'joins', 'create'].includes(g);

  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; position: fixed; right: 16px; bottom: 16px; z-index: 2147483000; }
      .card { width: 232px; padding: 14px; border-radius: 14px; background: #fff; color: #1c2b4a;
        font: 13px/1.4 system-ui, sans-serif; box-shadow: 0 6px 24px rgba(0,0,0,.28); }
      b { font-size: 14px; }
      .row { display: flex; gap: 8px; align-items: center; justify-content: space-between; margin-top: 8px; }
      input, select { width: 92px; box-sizing: border-box; padding: 5px 7px; border: 1px solid #c5cede; border-radius: 8px; font: inherit; color: inherit; background: #fff; }
      button { flex: 1; padding: 8px; border: 0; border-radius: 9px; font: 600 13px system-ui, sans-serif; background: #e8edf7; color: #1c2b4a; cursor: pointer; }
      button.main { background: #2457d6; color: #fff; }
      button:disabled { opacity: .5; cursor: default; }
      #status { margin-top: 10px; min-height: 36px; }
    </style>
    <div class="card">
      <b>Gada post collector</b> <small>skips the 852</small>
      <div class="row"><label for="target">New posts</label><input id="target" type="number" min="1" max="2000" value="250"></div>
      <div class="row"><label for="speed">Scrolling</label><select id="speed"><option value="fast">Fast</option><option value="normal">Normal</option></select></div>
      <div class="row"><button id="start" class="main">Start</button><button id="export">Export JSON</button></div>
      <div class="row"><button id="clear">Clear saved posts</button></div>
      <div id="status" role="status"></div>
    </div>`;
  const $ = id => root.getElementById(id);

  let posts = [], collector = null, clearing = false;
  const load = async () => { posts = (await chrome.storage.local.get(KEY))[KEY] || []; };
  const store = () => chrome.storage.local.set({ [KEY]: posts });
  const idle = note => { $('status').textContent = `${note ? note + '. ' : ''}${posts.length} posts saved, ready to export.`; };

  async function start() {
    if (collector?.S.running) { collector.stop(); return; }
    const group = currentGroup(), target = Math.max(1, Number($('target').value) || 250);
    await load();
    const matcher = createMatcher(), ids = new Set(posts.map(p => p.id));
    matcher.knownHashes(globalThis.KNOWN_POSTS || []);
    matcher.knownPosts(globalThis.KNOWN_WORDS || []);
    posts.forEach(p => matcher.learn(p.text));
    collector = createCollector({
      group, delay: SPEEDS[$('speed').value],
      isKnown: p => (p.id && ids.has(p.id)) || matcher.isRepeat(p.text),
      onPost: async p => {
        ids.add(p.id); matcher.learn(p.text); posts.push(p);
        if (posts.length % 25 === 0) await store();
      },
      onProgress: s => { $('status').textContent = `${s.added} of ${target} new posts. Skipped ${s.skipped} repeats.`; },
    });
    $('start').textContent = 'Stop'; $('export').disabled = $('clear').disabled = true;
    $('status').textContent = 'Collecting. Keep this tab visible. Posts already read are cleared from the page.';
    const why = await collector.run(target);
    await store();
    $('start').textContent = 'Start'; $('export').disabled = $('clear').disabled = false;
    idle(`${REASONS[why] || why}, ${collector.S.added} new, ${collector.S.skipped} repeats skipped. Reload the page to browse it again`);
  }

  async function exportJson() {
    await load();
    if (!posts.length) return idle();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(posts, null, 1)], { type: 'application/json' }));
    a.download = `facebook-posts-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    idle('Exported');
  }

  async function clear() {
    if (!clearing) { // a second click within four seconds confirms
      clearing = true; $('clear').textContent = 'Click again to delete';
      setTimeout(() => { clearing = false; $('clear').textContent = 'Clear saved posts'; }, 4000);
      return;
    }
    posts = []; await store(); idle('Cleared');
  }

  $('start').onclick = start; $('export').onclick = exportJson; $('clear').onclick = clear;
  // Facebook changes pages without reloading, so show the panel whenever a group is open.
  const show = () => {
    const wanted = isGroup(currentGroup()) || collector?.S.running;
    if (wanted && !host.isConnected) document.documentElement.append(host);
    if (!wanted && host.isConnected) host.remove();
  };
  globalThis.gadaPanel = show;
  load().then(() => { idle(); show(); setInterval(show, 1000); });
})();
