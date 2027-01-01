// What `npm run load:homes -- <homes.json>` runs.
import { readFile } from 'node:fs/promises';
import { connect } from '../../shared/db.ts';
import { KEEP_DAYS, sweep } from '../listings/index.ts';
import { loadHomes } from './load.ts';

const path = process.argv[2];
if (!path) throw new Error('Give the homes file: npm run load:homes -- homes.json');
const db = connect();
console.log(await loadHomes(db, JSON.parse(await readFile(path, 'utf8'))));
console.log(`hidden as older than ${KEEP_DAYS} days: ${await sweep(db)}`);
await db.end();
