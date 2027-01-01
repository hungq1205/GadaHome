// Puts a places data file into the database. Safe to run again.
import type pg from 'pg';
import { checkPlaces } from '../../shared/feed.ts';
import { savePlace } from './store.ts';

export async function loadPlaces(db: pg.Pool, file: unknown) {
  const { items, rejected } = checkPlaces(file);
  const count = { added: 0, updated: 0, rejected };
  for (const place of items) count[await savePlace(db, place)]++;
  return count;
}
