// Which places get a marker. Every place drawn has one of its own, never grouped. A city has tens of thousands, and that
// many markers freeze the map, so only those in view are drawn, and a long list only once the map is close.
export const MANY = 300;             // up to this many, places show from further out
const FROM = { few: 12, many: 16 };  // the zoom where places start to show

/** `view` { zoom, west, south, east, north }. Gives the positions in `places` of those to draw. */
export function placePins(places, view) {
  if (view.zoom < (places.length > MANY ? FROM.many : FROM.few)) return [];
  return places.flatMap(({ ll: [lat, lon] }, i) => (lat < view.south || lat > view.north || lon < view.west || lon > view.east ? [] : [i]));
}
