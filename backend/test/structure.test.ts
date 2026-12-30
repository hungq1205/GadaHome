// A module is a folder. Other modules may only import its index.ts. "shared" is open to all.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('modules import each other only through index.ts', async () => {
  const src = new URL('../src/', import.meta.url), wrong: string[] = [];
  for (const file of (await readdir(src, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    const code = await readFile(new URL(file, src), 'utf8');
    for (const [, path] of code.matchAll(/from '(\.[^']+)'/g)) {
      const target = new URL(path, new URL(file, src)).href.slice(src.href.length);
      const [mod, rest] = target.split('/'), own = file.split('/')[0];
      if (rest && mod !== own && mod !== 'shared' && rest !== 'index.ts') wrong.push(`${file} imports ${target}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('every module folder has DESIGN.md and DECISIONS.md', async () => {
  const src = new URL('../src/', import.meta.url);
  for (const dir of (await readdir(src, { withFileTypes: true })).filter(d => d.isDirectory())) {
    const files = await readdir(new URL(dir.name + '/', src));
    for (const need of ['DESIGN.md', 'DECISIONS.md']) assert.ok(files.includes(need), `${dir.name} has no ${need}`);
  }
});
