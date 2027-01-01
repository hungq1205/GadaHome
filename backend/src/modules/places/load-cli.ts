// What `npm run load:places -- <places.json>` runs.
import { readFile } from 'node:fs/promises';
import { connect } from '../../shared/db.ts';
import { loadPlaces } from './load.ts';

const path = process.argv[2];
if (!path) throw new Error('Give the places file: npm run load:places -- places.json');
const db = connect();
console.log(await loadPlaces(db, JSON.parse(await readFile(path, 'utf8'))));
await db.end();
