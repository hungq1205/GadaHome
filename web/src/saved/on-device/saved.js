// Saved listings, kept in this browser. Nothing is sent anywhere.
import { useEffect, useState } from 'react';
import { read, write } from './store.js';

/** `[saved, setSaved]` like useState, where saved is { id: true }. `first` is used only when nothing was ever kept. */
export function useSaved(key, first = {}) {
  const [saved, setSaved] = useState(() => read(key) ?? first);
  useEffect(() => write(key, saved), [saved]);
  useEffect(() => {                                       // another tab saved or removed one
    const on = e => { if (e.key === key) setSaved(read(key) ?? {}); };
    addEventListener('storage', on); return () => removeEventListener('storage', on);
  }, []);
  return [saved, setSaved];
}
