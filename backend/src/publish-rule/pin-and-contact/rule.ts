// Publish rule: a listing goes on the map by itself only when it can be pinned and the reader can reach someone.
export const publishStatus = (l: { pinned: boolean; phones: string[]; posterUrl: string | null; postUrl: string | null }) =>
  l.pinned && (l.phones.length || l.posterUrl || l.postUrl) ? 'published' : 'review';
