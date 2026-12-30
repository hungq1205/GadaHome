// The only way into the Importer, and what `npm run import` runs. Which version loads is chosen here.
//   node src/importer/index.ts [extractions.json] [collected-posts.json] [map-names.json]
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { connect } from '../shared/db.ts';
import { KEEP_DAYS, sweep } from '../expiry/index.ts';
import { importPosts } from './labelled-file/import.ts';
export { importPosts, type Collected, type Extraction } from './labelled-file/import.ts';

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const here = (p: string) => new URL(p, import.meta.url);
  const [a, b, c] = process.argv.slice(2);
  const read = async (path: string | URL) => JSON.parse(await readFile(path, 'utf8'));
  const db = connect();
  const count = await importPosts(db,
    await read(a ?? here('../../../extractor/labels/extractions-621.json')),
    await read(b ?? here('../../../crawler/merged/facebook-posts-merged.json')),
    await read(c ?? here('../../../extractor/address-rules/geo.json')));
  console.log(count);
  console.log(`hidden as older than ${KEEP_DAYS} days: ${await sweep(db)}`);
  await db.end();
}
