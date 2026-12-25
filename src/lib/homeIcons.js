// The icon each kind of home carries on its marker: the same drawings as the filter's tabs. Both markers use them,
// the map's (search/map.js) and the one a search turns into (home/marker.js), so the two look alike when one takes over.
const ICONS = {   // type: [size, line width, drawing in a 24 × 24 box]
  house: [22, 2, '<path d="M3 11l9-7 9 7v9H3zM10 20v-6h4v6"/>'],
  apt: [24, 1.83, '<path d="M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3"/>'],
  room: [25, 1.76, '<path d="M6 21V4h12v17M4 21h16M14.5 12v1.5"/>'],
  share: [23, 1.91, '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>']
};
export const homeIcon = type => {
  const [s, w, d] = ICONS[type] || ICONS.house;
  return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
};
