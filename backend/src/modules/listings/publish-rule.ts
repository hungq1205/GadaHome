// Publish rule. By itself a listing goes on the map only with a pin, a price and a way to reach someone.
// The owner may also publish one without a price.
export interface Known { pinned: boolean; priced: boolean; phones: string[]; posterUrl: string | null; postUrl: string | null }
export type Missing = 'location' | 'price' | 'contact';

export const missing = (l: Known): Missing[] => [
  ...(l.pinned ? [] : ['location' as const]),
  ...(l.priced ? [] : ['price' as const]),
  ...(l.phones.length || l.posterUrl || l.postUrl ? [] : ['contact' as const]),
];
export const publishStatus = (l: Known) => (missing(l).length ? 'review' : 'published');
/** What keeps even the owner from publishing it. */
export const inTheWay = (l: Omit<Known, 'priced'>) => missing({ ...l, priced: true })[0] ?? null;
