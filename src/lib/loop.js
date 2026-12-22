// Animation that also goes on while the tab is in the background. Browsers stop animation frames there and slow timers down, but not in a
// worker, so a tiny worker keeps the beat. If the browser puts the whole tab to sleep, the time it missed is run through on return.
const STEP = 1000 / 30;
let worker = null; const waiting = new Set();
const beat = () => waiting.forEach(f => f());
function heart(on) {
  if (on && !worker) try { const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' })); worker = new Worker(url); worker.onmessage = beat; URL.revokeObjectURL(url); } catch { const id = setInterval(beat, 1000); worker = { terminate: () => clearInterval(id) }; }
  if (!on && worker) { worker.terminate(); worker = null; }
}

/** Calls f(now, away) for every frame until f returns false or the returned function is called. `away` is true for steps nobody sees;
 *  they come in small, even steps of time, and at most `most` ms of them are made up for at once. */
export function loop(f, most = 30000) {
  let raf = 0, last = performance.now(), hidden = document.hidden, live = true;
  const stop = () => { live = false; cancelAnimationFrame(raf); waiting.delete(missed); if (!waiting.size) heart(false); document.removeEventListener('visibilitychange', turn); };
  const step = (t, away) => { if (live && f(t, away) === false) stop(); };
  function missed() { const now = performance.now(); for (last = Math.max(last, now - most); live && last + STEP <= now;) step(last += STEP, true); }
  const frame = now => { if (hidden) return; last = Math.max(last, now); step(now, false); if (live) raf = requestAnimationFrame(frame); };
  const turn = () => {
    if (document.hidden === hidden) return; hidden = document.hidden; cancelAnimationFrame(raf);
    if (hidden) { last = performance.now(); waiting.add(missed); heart(true); } else { missed(); waiting.delete(missed); if (!waiting.size) heart(false); if (live) raf = requestAnimationFrame(frame); }
  };
  document.addEventListener('visibilitychange', turn);
  if (hidden) { waiting.add(missed); heart(true); } else raf = requestAnimationFrame(frame);
  return stop;
}
