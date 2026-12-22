import { CSS, reduce } from '../lib/motion.js';

// The homes go up behind the text box while someone writes, one after another: a dip, then a quick jump. Afterwards they drop out again.
// y is how far up the box's middle is from a card's normal place.
const t = (y, a = 1, b = 1) => `translateY(${y}px) scale(${a},${b})`;
const kf = (...L) => L.map(([transform, offset, easing]) => ({ transform, ...(offset != null && { offset }), ...(easing && { easing }) }));
const MOVES = {
  hide: (y, i) => ({ frames: kf([t(0), 0, CSS.out], [t(13, 1.07, .88), .28, CSS.heavy], [t(y, .95, 1.06)]), duration: 280, delay: i * 25 }),
  show: (y, i, n) => ({ frames: kf([t(y, .95, 1.06), 0, CSS.heavy], [t(8, .96, 1.1), .38, CSS.out], [t(12, 1.08, .86), .54, CSS.out], [t(-7, .98, 1.03), .76, CSS.out], [t(0)]), duration: 540, delay: (n - 1 - i) * 45 })
};

/** hide() and show() on the front page `home`. Either one can interrupt the other and starts from where the cards are. */
export function createTuck(home) {
  let last = [], token = 0, out = false;
  const run = (way, done) => {
    const cards = [...home.querySelectorAll('.pc:not(.off)')], mine = ++token, moving = last.length > 0, from = cards.map(c => getComputedStyle(c).transform);
    home.classList.add('tucking'); home.classList.remove('tucked'); if (moving) last.forEach(a => a.cancel()); last = [];
    const b = home.querySelector('.cp-box').getBoundingClientRect();
    // (the box itself slides down 26px while they go up, see .focused .composer)
    const Y = cards.map(c => { const r = c.getBoundingClientRect(); return b.top + b.height / 2 + (way === 'hide' ? 26 : 0) - r.top - r.height / 2; });
    last = cards.map((c, i) => {
      const { frames, duration, delay } = MOVES[way](Y[i], i, cards.length);
      if (moving && from[i] !== 'none') frames[0] = { ...frames[0], transform: from[i] };
      return c.animate(frames, { duration, delay: moving ? 0 : delay, fill: 'both' });
    });
    Promise.all(last.map(a => a.finished)).then(() => { if (mine === token) { last.forEach(a => a.cancel()); last = []; done(); } }, () => {});
  };
  const end = cls => () => { home.classList.remove('tucking'); home.classList.toggle('tucked', cls); };
  return {
    hide() { if (out) return; out = true; if (reduce) end(true)(); else run('hide', end(true)); },
    show() { if (!out) return; out = false; if (reduce) end(false)(); else run('show', end(false)); }
  };
}
