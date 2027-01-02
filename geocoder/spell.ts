/** How alike two spellings are. */
/** Letters added, dropped, changed or swapped to turn one into the other, given up past `most`. */
export function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let two: number[] = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j - 1] + 1, one[j] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    two = one; one = row;
  }
  return one[b.length];
}
export const ONSET = /^(ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdghklmnpqrstvx])?/;
/** First sounds that are written for one another. */
export const SWAPPED = new Set(['tr ch', 's x', 'l n', 'd gi', 'd r', 'gi r', 'ng ngh', 'g gh', 'c k', 'n ng'].flatMap((p) => [p, p.split(' ').reverse().join(' ')]));
