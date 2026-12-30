/** Lower case with the Vietnamese accents taken off, so typed words match however they were typed. */
export const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
