// Start-up file: the one place that puts the modules together.
import { readFile } from 'node:fs/promises';
import { connect } from './shared/db.ts';
import { sweep } from './expiry/index.ts';
import { createServer } from './listings-search/index.ts';
import { createLocator } from './locator/index.ts';
import { reportRoutes } from './reports/index.ts';
import { reviewRoutes, TOKEN_LENGTH } from './review/index.ts';
import { start } from './runner/index.ts';

const db = connect();
const origins = (process.env.WEB_ORIGINS ?? 'http://localhost:5180,http://127.0.0.1:5180').split(',');
const app = createServer(db, { origins, logger: true, trustProxy: process.env.TRUST_PROXY === '1' });

// without the map names the review page still works, but a corrected address does not move the pin
const names = await readFile(process.env.MAP_NAMES ?? new URL('../../extractor/address-rules/geo.json', import.meta.url), 'utf8').catch(() => null);
reportRoutes(app, db);
if (!reviewRoutes(app, db, { token: process.env.ADMIN_TOKEN, locate: names ? createLocator(JSON.parse(names)) : undefined }))
  app.log.info(`Review page is off. Set ADMIN_TOKEN (${TOKEN_LENGTH} characters or more) to turn it on.`);

const runner = start(db, { expire: async () => app.log.info(`expired ${await sweep(db)} listings`) }, { daily: ['expire'] });
app.addHook('onClose', async () => runner.stop());

// Only this computer can reach it unless HOST says otherwise.
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 8400) });
