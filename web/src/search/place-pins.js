// Which places get a marker. A city has tens of thousands, and that many markers freeze the map, so a long list is
// drawn only where it is looked at, and thinned until the map is close.
export const MANY = 300;            // up to this many, every place in view is drawn, from further out
const FROM = { few: 12, many: 14 };  // the zoom where places start to show
const ALL = 17;                     // from this zoom a view holds few enough to draw every one
const PATCH = 100;                  // px: below that, a long list gets one marker for each square of this size

/**
 * `view`  { zoom, west, south, east, north }
 * `at`    place => { x, y } in pixels of the whole world at this zoom, so the same places stay while the map moves
 * Gives the positions in `places` of those to draw.
 */
export function placePins(places, view, at) {
  const many = places.length > MANY;
  if (view.zoom < (many ? FROM.many : FROM.few)) return [];
  const taken = new Set(), shown = [];
  places.forEach(({ ll: [lat, lon] }, i) => {
    if (lat < view.south || lat > view.north || lon < view.west || lon > view.east) return;
    if (many && view.zoom < ALL) {
      const p = at(places[i]), patch = Math.floor(p.x / PATCH) + ':' + Math.floor(p.y / PATCH);
      if (taken.has(patch)) return;
      taken.add(patch);
    }
    shown.push(i);
  });
  return shown;
}
