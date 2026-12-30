// Reading and writing the kept list. Storage that is blocked, full or damaged never breaks the page.

/** `{ id: true }`, or null when nothing usable was kept. */
export const read = key => {
  try { const ids = JSON.parse(localStorage.getItem(key)); return Array.isArray(ids) ? Object.fromEntries(ids.map(id => [id, true])) : null; }
  catch { return null; }                                  // storage blocked or damaged: start empty
};

export const write = (key, saved) => {
  try { localStorage.setItem(key, JSON.stringify(Object.keys(saved).filter(id => saved[id]))); } catch { /* private window or full: lasts for this visit */ }
};
