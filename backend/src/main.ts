// Start-up file: the one place that puts the modules together.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { readForm } from '../../extractor/read-form.mjs';
import { connect } from './shared/db.ts';
import { readKnown } from './shared/known.ts';
import { createServer, sweep } from './modules/listings/index.ts';
import { createLocator } from './modules/locator/index.ts';
import { placeRoutes } from './modules/places/index.ts';
import { reportRoutes, reviewRoutes, TOKEN_LENGTH } from './modules/moderation/index.ts';
import { localTestUser, noOne, postingRoutes } from './modules/posting/index.ts';
import { start } from './shared/runner.ts';

const db = connect();
const origins = (process.env.WEB_ORIGINS ?? 'http://localhost:5180,http://127.0.0.1:5180').split(',');
const app = createServer(db, { origins, logger: true, trustProxy: process.env.TRUST_PROXY === '1' });

// without the map names the review page still works, but a corrected address does not move the pin
// the owner's known addresses make the points closer; without their files the map names answer alone
const names = await readFile(process.env.MAP_NAMES ?? new URL('../../extractor/address-rules/geo.json', import.meta.url), 'utf8').catch(() => null);
const map = names ? { ...JSON.parse(names), ...readKnown() } : undefined;
const host = process.env.HOST ?? '127.0.0.1', port = Number(process.env.PORT ?? 8400);
placeRoutes(app, db);
reportRoutes(app, db);
// Posting has no sign-in yet, so it is on only when no other computer can reach this server.
const local = (host === '127.0.0.1' || host === 'localhost' || host === '::1') && process.env.TRUST_PROXY !== '1';
postingRoutes(app, db, {
  who: local ? localTestUser(origins) : noOne,
  map: map ?? { streets: {}, buildings: {}, places: {} },
  photoDir: process.env.GADA_PHOTOS ?? fileURLToPath(new URL('../../../collected/posted-photos', import.meta.url)),
  address: `http://127.0.0.1:${port}`,
  read: readForm,
});
if (!reviewRoutes(app, db, { token: process.env.ADMIN_TOKEN, locate: map ? createLocator(map) : undefined }))
  app.log.info(`Review page is off. Set ADMIN_TOKEN (${TOKEN_LENGTH} characters or more) to turn it on.`);

const runner = start(db, { expire: async () => app.log.info(`expired ${await sweep(db)} listings`) }, { daily: ['expire'] });
app.addHook('onClose', async () => runner.stop());

// Only this computer can reach it unless HOST says otherwise.
await app.listen({ host, port });
