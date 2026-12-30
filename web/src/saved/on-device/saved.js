// Saved listings, kept in this browser. Nothing is sent anywhere.
import { useEffect, useState } from 'react';

const read = key => {
  try { const ids = JSON.parse(localStorage.getItem(key)); return Array.isArray(ids) ? Object.fromEntries(ids.map(id => [id, true])) : null; }
  catch { return null; }                                  // storage blocked or damaged: start empty
};

/** `[saved, setSaved]` like useState, where saved is { id: true }. `first` is used only when nothing was ever kept. */
export function useSaved(key, first = {}) {
  const [saved, setSaved] = useState(() => read(key) ?? first);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(Object.keys(saved).filter(id => saved[id]))); } catch { /* private window or full: lasts for this visit */ }
  }, [saved]);
  useEffect(() => {                                       // another tab saved or removed one
    const on = e => { if (e.key === key) setSaved(read(key) ?? {}); };
    addEventListener('storage', on); return () => removeEventListener('storage', on);
  }, []);
  return [saved, setSaved];
}
