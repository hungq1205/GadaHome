// The map draws its pins from strings, so anything that came from a post is escaped here.
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** The pin of one home. `pin` is the fixed drawing for its kind. */
export const homePin = (d, pin) =>
  `<div class="mk${d.match === 'district' ? ' rough' : ''}" data-id="${esc(d.id)}"><div class="pw"><button class="pp" aria-label="Xem ${esc(d.name)} trên bản đồ">${pin}<b class="more" hidden></b></button></div></div>`;
