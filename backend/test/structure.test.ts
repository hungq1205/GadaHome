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

test('every module and version in the code has its design files, and the other way round', async () => {
  const all = await modules();
  for (const { name, dir, index } of all) {
    const doc = new URL(name + '/', design), versions = await folders(dir);
    assert.ok(existsSync(new URL('MODULE.md', doc)), `design/${name}/MODULE.md is missing`);
    assert.deepEqual(await folders(doc), versions, `design/${name}/ and the code have different versions`);
    for (const v of versions) assert.ok(existsSync(new URL(v + '/DESIGN.md', doc)), `design/${name}/${v}/DESIGN.md is missing`);
    const rows = [...(await readFile(new URL('MODULE.md', doc), 'utf8')).matchAll(/^\| `([^`]+)` \| (yes|no) /gm)];
    assert.deepEqual(rows.map(r => r[1]).sort(), versions, `${name}: the Usage table must list each version once`);
    const code = await readFile(new URL(index, dir), 'utf8');
    const imported = [...new Set([...code.matchAll(/from '\.\/([^/']+)\//g)].map(m => m[1]))].sort();
    assert.deepEqual(imported, rows.filter(r => r[2] === 'yes').map(r => r[1]).sort(), `${name}: ${index} must import the versions marked used, and no others`);
  }
  const named = [...all.map(m => m.name), 'shared', 'web'].sort();
  assert.deepEqual(await folders(design), named, 'design/ has a folder with no code, or misses one');
});

test('modules are used only through their index file', async () => {
  const all = await modules(), wrong: string[] = [];
  for (const { at } of SRC) {
    for (const file of (await readdir(at, { recursive: true })).filter(f => /\.(ts|js|jsx)$/.test(f))) {
      const url = new URL(file, at);
      for (const [, path] of (await readFile(url, 'utf8')).matchAll(/from '(\.[^']+)'/g)) {
        const target = new URL(path, url).href;
        const into = all.find(m => target.startsWith(m.dir.href));
        if (into && !url.href.startsWith(into.dir.href) && target !== new URL(into.index, into.dir).href) wrong.push(`${file} imports ${path}`);
      }
    }
  }
  assert.deepEqual(wrong, []);
});
