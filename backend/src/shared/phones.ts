// Phone numbers never belong in text a card shows.
// Digits may be split by spaces, punctuation or emoji, but not by letters or a sum's = and +.
const PHONE_LIKE = /(?<!\d)(?:\(?\+?84\)?|\(?0)(?:[\s\p{P}\p{So}|~\u2212\uFE0F]*\d){8,10}(?!\d)/gu;

/** The same value with anything shaped like a phone number taken out, however deep it sits. */
export const noPhones = (value: unknown): unknown =>
  typeof value === 'string' ? value.replace(PHONE_LIKE, '').trim()
    : Array.isArray(value) ? value.map(noPhones)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, noPhones(v)]))
    : value;
