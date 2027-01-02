/** Lower case with the Vietnamese accents taken off, so typed words match however they were typed. */
export const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const inWords = t => ` ${plain(t).split(/[^a-z0-9]+/).filter(Boolean).join(' ')} `;
/** True when `phrase` stands in `text` as whole words, whatever the accents and punctuation: "Tây Hồ" is not in "phố Tây Sơn". */
export const holds = (text, phrase) => inWords(text).includes(inWords(phrase));
