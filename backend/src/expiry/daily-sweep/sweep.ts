// Once a day: listings whose newest post is too old leave the map. A newer post of the same words brings one back.
import type pg from 'pg';
import { expireOlderThan } from '../../listing-store/index.ts';

export const KEEP_DAYS = 30;
export const sweep = (db: pg.Pool, days = KEEP_DAYS) => expireOlderThan(db, days);
