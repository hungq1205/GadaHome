import { connect } from './shared/db.ts';
import { createServer } from './listings-search/index.ts';

const db = connect();
const origins = (process.env.WEB_ORIGINS ?? 'http://localhost:5180,http://127.0.0.1:5180').split(',');
const app = createServer(db, { origins, logger: true, trustProxy: process.env.TRUST_PROXY === '1' });
// Only this computer can reach it unless HOST says otherwise.
await app.listen({ host: process.env.HOST ?? '127.0.0.1', port: Number(process.env.PORT ?? 8400) });
