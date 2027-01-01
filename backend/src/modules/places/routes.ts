// The public request for places. The server it is added to keeps the request limit.
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { PLACES_FORMAT, VERSION } from '../../shared/feed.ts';
import { shownPlaces } from './store.ts';

export function placeRoutes(app: FastifyInstance, db: pg.Pool) {
  app.get('/places', async () => ({ format: PLACES_FORMAT, version: VERSION, places: await shownPlaces(db) }));
}
