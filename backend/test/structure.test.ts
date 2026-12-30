// The code and design/ must match. A module is a folder with an index file; each folder inside it is one version.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url), design = new URL('design/', root);
const folders = async (url: URL) => (await readdir(url, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
const SRC = [{ at: new URL('backend/src/', root), index: 'index.ts' }, { at: new URL('web/src/', root), index: 'index.js' }];
// every folder of the backend is a module except shared; in the web only those with an index file (the rest are screens)
const modules = async () => {
  const found: { name: string; dir: URL; index: string }[] = [];
  for (const { at, index } of SRC) {
    for (const name of await folders(at)) {
      const dir = new URL(name + '/', at);
      if (name !== 'shared' && (at.pathname.endsWith('backend/src/') || existsSync(new URL(index, dir)))) found.push({ name, dir, index });
    }
  }
  return found;
};

test('SYS-T1 every module and version in the code has its design files, and the other way round', async () => {
  const all = await modules();
  for (const { name, dir, index } of all) {
    const doc = new URL(name + '/', design), versions = await folders(dir);
    assert.ok(existsSync(new URL('MODULE.md', doc)), `design/${name}/MODULE.md is missing`);
    assert.deepEqual(await folders(doc), versions, `design/${name}/ and the code have different versions`);
    for (const v of versions) assert.ok(existsSync(new URL(v + '/DESIGN.md', doc)), `design/${name}/${v}/DESIGN.md is missing`);
    const parts = (await readFile(new URL('MODULE.md', doc), 'utf8')).split('## What is it made of?')[1]?.split('\n## ')[0] ?? '';
    const rows = [...parts.matchAll(/^\| `([^`]+)` \| (yes|no) /gm)];
    assert.deepEqual(rows.map(r => r[1]).sort(), versions, `${name}: the Usage table must list each version once`);
    const code = await readFile(new URL(index, dir), 'utf8');
    const imported = [...new Set([...code.matchAll(/from '\.\/([^/']+)\//g)].map(m => m[1]))].sort();
    assert.deepEqual(imported, rows.filter(r => r[2] === 'yes').map(r => r[1]).sort(), `${name}: ${index} must import the versions marked used, and no others`);
  }
  const named = [...all.map(m => m.name), 'shared', 'web'].sort();
  assert.deepEqual(await folders(design), named, 'design/ has a folder with no code, or misses one');
});

// Code every module may use. It may use nothing but itself.
const COMMON = [new URL('backend/src/shared/', root), new URL('web/src/lib/', root)];
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]+)['"]/g;

/** Every import of one file by another, with the module each side belongs to (null: the start-up file or a screen). */
async function imports() {
  const all = await modules(), found: { file: string; path: string; from: string | null; to: string | null; index: boolean; common: [boolean, boolean] }[] = [];
  const of = (href: string) => all.find(m => href.startsWith(m.dir.href));
  const common = (href: string) => COMMON.some(c => href.startsWith(c.href));
  for (const { at } of SRC) {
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

// Which module may write each table.
const OWNS: Record<string, string> = {
  listings: 'listing-store', overrides: 'listing-store', media: 'photos', reports: 'reports', blocked_phones: 'reports',
  jobs: 'runner', raw_posts: 'pipeline', extractions: 'pipeline', listing_sources: 'pipeline', migrations: 'shared',
};

test('SYS-T7 each table is written by one module only', async () => {
  const src = new URL('backend/src/', root), wrong: string[] = [], written = new Set<string>();
  for (const file of (await readdir(src, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    for (const [, table] of (await readFile(new URL(file, src), 'utf8')).matchAll(/\b(?:INSERT INTO|UPDATE|DELETE FROM|TRUNCATE)\s+([a-z_]+)\b/g)) {
      written.add(table);
      if (!file.startsWith(OWNS[table] + '/')) wrong.push(`${file} writes ${table}, which belongs to ${OWNS[table] ?? 'no module'}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual([...written].sort(), Object.keys(OWNS).sort());
});
