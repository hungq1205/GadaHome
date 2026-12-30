// Pins closer than NEAR on screen become one. No map library here, only points.
export const NEAR = 44;   // px

/**
 * `ids`  the homes, in the list's order, so a group stays the same while the pointer moves
 * `at`   id => { x, y } on screen at the current zoom
 * Gives  one list of ids per pin; the first of each list is where the group sits.
 */
export function group(ids, at) {
  const cells = new Map(), made = [];
  for (const id of ids) {
    const p = at(id), cx = Math.floor(p.x / NEAR), cy = Math.floor(p.y / NEAR);
    let into = null;
    for (let x = cx - 1; x <= cx + 1 && !into; x++) for (let y = cy - 1; y <= cy + 1 && !into; y++) into = cells.get(x + ':' + y)?.find(g => Math.hypot(g.p.x - p.x, g.p.y - p.y) < NEAR);
    if (into) { into.ids.push(id); continue; }
    const g = { p, ids: [id] }, key = cx + ':' + cy;
    if (cells.has(key)) cells.get(key).push(g); else cells.set(key, [g]);
    made.push(g);
  }
  return made.map(g => g.ids);
}
