// The map draws its pins from strings, so anything that came from a post is escaped here.
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** The pin of one home. `pin` is the fixed drawing for its kind. */
export const homePin = (d, pin) =>
  `<div class="mk${d.match === 'district' ? ' rough' : ''}" data-id="${esc(d.id)}"><div class="pw"><button class="pp" aria-label="Xem ${esc(d.name)} trên bản đồ">${pin}</button></div></div>`;

/** Makes the pin stand for `n` homes. From two on, their number takes the place of the icon. */
export const countPin = (mk, n, name) => {
  mk.classList.toggle('many', n > 1);
  mk.classList.toggle('lots', n > 99);   // three digits need smaller text
  mk.querySelector('.hs-pin-count').textContent = n > 1 ? n : '';
  mk.querySelector('.pp').setAttribute('aria-label', n > 1 ? `${n} chỗ ở tại đây` : `Xem ${name} trên bản đồ`);
};
