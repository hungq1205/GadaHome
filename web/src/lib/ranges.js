// The price slider of each kind of home, in triệu: how far it goes, and where it starts. Used by the screens and by Sentence search.
export const RANGE = { house: { min: 10, max: 40, lo: 10, hi: 25 }, room: { min: 1, max: 15, lo: 1, hi: 15 } };
/** The range for the kinds ticked (none ticked means all). Two kinds share one wide open range, so neither hides the other. */
export function rangeOf(types = []) {
  const of = (types.length ? types : Object.keys(RANGE)).map(t => RANGE[t]).filter(Boolean);
  if (of.length < 2) return of[0] || RANGE.house;
  const min = Math.min(...of.map(r => r.min)), max = Math.max(...of.map(r => r.max));
  return { min, max, lo: min, hi: max };
}
