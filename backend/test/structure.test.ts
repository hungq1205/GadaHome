// The code and design/ must match. A module is a folder with an index file; each folder inside it is one version.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url), design = new URL('design/', root);
const folders = async (url: URL) => (await readdir(url, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
const BACKEND = new URL('backend/src/', root), WEB = new URL('web/src/', root);
const SRC = [BACKEND, WEB];
// every folder of backend/src/modules/ is a module; in the web only the folders with an index file (the rest are screens)
const modules = async () => {
  const found: { name: string; dir: URL; index: string; doc: URL; backend: boolean }[] = [];
  for (const name of await folders(new URL('modules/', BACKEND)))
    found.push({ name, dir: new URL(`modules/${name}/`, BACKEND), index: 'index.ts', doc: new URL(`backend/modules/${name}/`, design), backend: true });
  for (const name of await folders(WEB)) {
    const dir = new URL(name + '/', WEB);
    if (existsSync(new URL('index.js', dir))) found.push({ name, dir, index: 'index.js', doc: new URL(`web/${name}/`, design), backend: false });
  }
  return found;
};
const madeOf = async (doc: URL) => (await readFile(new URL('MODULE.md', doc), 'utf8')).split('## What is it made of?')[1]?.split('\n## ')[0] ?? '';
const files = async (dir: URL) => (await readdir(dir, { withFileTypes: true })).filter(d => d.isFile() && d.name !== 'index.ts').map(d => d.name);

test('SYS-T1 every module and version in the code has its design files, and the other way round', async () => {
  const all = await modules();
  for (const { name, dir, index, doc, backend } of all) {
    assert.ok(existsSync(new URL('MODULE.md', doc)), `${name}: MODULE.md is missing under design/`);
    const versions = await folders(dir), parts = await madeOf(doc);
    assert.deepEqual(await folders(doc), versions, `${name}: design and code have different versions`);
    for (const v of versions) assert.ok(existsSync(new URL(v + '/DESIGN.md', doc)), `${name}/${v}: DESIGN.md is missing`);
    // a backend module's own files are all named in its MODULE.md
    if (backend) for (const file of await files(dir)) assert.ok(parts.includes('`' + file + '`'), `${name}: MODULE.md does not name ${file}`);
    const rows = [...parts.matchAll(/^\| `([^`]+)` \| (yes|no) /gm)];
    assert.deepEqual(rows.map(r => r[1]).sort(), versions, `${name}: the Usage table must list each version once`);
    const code = await readFile(new URL(index, dir), 'utf8');
    const imported = [...new Set([...code.matchAll(/from '\.\/([^/']+)\//g)].map(m => m[1]))].sort();
    assert.deepEqual(imported, rows.filter(r => r[2] === 'yes').map(r => r[1]).sort(), `${name}: ${index} must import the versions marked used, and no others`);
  }
  // nothing else at the top of the backend, and design/ mirrors both parts
  assert.deepEqual((await readdir(BACKEND)).sort(), ['main.ts', 'modules', 'shared']);
  assert.deepEqual(await folders(design), ['backend', 'web']);
  assert.deepEqual(await folders(new URL('backend/', design)), ['modules', 'shared']);
  assert.deepEqual(await folders(new URL('backend/modules/', design)), all.filter(m => m.backend).map(m => m.name));
  assert.deepEqual(await folders(new URL('web/', design)), all.filter(m => !m.backend).map(m => m.name));
  assert.ok(existsSync(new URL('web/MODULE.md', design)), 'the screens have no MODULE.md');
  const shared = await madeOf(new URL('backend/shared/', design));
  for (const file of await files(new URL('shared/', BACKEND))) assert.ok(shared.includes('`' + file + '`'), `shared: MODULE.md does not name ${file}`);
});

// Code every module may use. It may use nothing but itself.
const COMMON = [new URL('backend/src/shared/', root), new URL('web/src/lib/', root)];
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]/g;

/** Every import of one file by another, with the module each side belongs to (null: the start-up file or a screen). */
async function imports() {
  const all = await modules(), found: { file: string; path: string; from: string | null; to: string | null; index: boolean; common: [boolean, boolean] }[] = [];
  const of = (href: string) => all.find(m => href.startsWith(m.dir.href));
  const common = (href: string) => COMMON.some(c => href.startsWith(c.href));
  for (const at of SRC) {
    for (const file of (await readdir(at, { recursive: true })).filter(f => /\.(ts|js|jsx)$/.test(f))) {
      const url = new URL(file, at);
      for (const [, path] of (await readFile(url, 'utf8')).matchAll(IMPORT)) {
        const target = new URL(path, url).href, into = of(target);
        found.push({
          file, path, from: of(url.href)?.name ?? null, to: into?.name ?? null,
          index: !!into && target === new URL(into.index, into.dir).href, common: [common(url.href), common(target)],
        });
      }
    }
  }
  return found;
}

test('SYS-T2 a module is used only through its index file, and uses nothing but modules and shared code', async () => {
  const wrong: string[] = [];
  for (const i of await imports()) {
    const say = (why: string) => wrong.push(`${i.file} imports ${i.path}: ${why}`);
    if (i.to && i.to !== i.from && !i.index) say(`reaches inside ${i.to}`);
    if (i.from && !i.to && !i.common[1] && !i.path.endsWith('.css')) say('reaches into the screens or the start-up file');
    if (i.common[0] && !i.common[1]) say('shared code may use only shared code');
  }
  assert.deepEqual(wrong, []);
});

/** The first circle found in "who uses whom", as a list of names, or null. */
export function circle(uses: Map<string, Set<string>>): string[] | null {
  const done = new Set<string>();
  const walk = (name: string, path: string[]): string[] | null => {
    if (path.includes(name)) return [...path.slice(path.indexOf(name)), name];
    if (done.has(name)) return null;
    for (const next of uses.get(name) ?? []) { const found = walk(next, [...path, name]); if (found) return found; }
    done.add(name);
    return null;
  };
  for (const name of uses.keys()) { const found = walk(name, []); if (found) return found; }
  return null;
}

test('SYS-T3 modules do not depend on each other in a circle', async () => {
  const uses = new Map<string, Set<string>>();
  for (const { from, to } of await imports()) if (from && to && from !== to) uses.set(from, (uses.get(from) ?? new Set()).add(to));
  assert.equal(circle(uses)?.join(' -> '), undefined);
  assert.deepEqual(circle(new Map([['a', new Set(['b'])], ['b', new Set(['c'])], ['c', new Set(['a'])]])), ['a', 'b', 'c', 'a']);
});

// Which file may write each table.
const OWNS: Record<string, string> = {
  listings: 'modules/listings/store.ts', overrides: 'modules/listings/store.ts', media: 'modules/listings/photos.ts',
  reports: 'modules/moderation/reports.ts', blocked_phones: 'modules/moderation/reports.ts', jobs: 'shared/runner.ts',
  raw_posts: 'modules/intake/pipeline.ts', extractions: 'modules/intake/pipeline.ts', listing_sources: 'modules/intake/pipeline.ts',
  migrations: 'shared/migrate.ts',
};

test('SYS-T7 each table is written by one file only', async () => {
  const wrong: string[] = [], written = new Set<string>();
  for (const file of (await readdir(BACKEND, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    for (const [, table] of (await readFile(new URL(file, BACKEND), 'utf8')).matchAll(/\b(?:INSERT INTO|UPDATE|DELETE FROM|TRUNCATE)\s+([a-z_]+)\b/g)) {
      written.add(table);
      if (file !== OWNS[table]) wrong.push(`${file} writes ${table}, which belongs to ${OWNS[table] ?? 'no file'}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual([...written].sort(), Object.keys(OWNS).sort());
});
