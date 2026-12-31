// Every design file answers the same five questions, and its IDs lead somewhere. See design/GUIDE.md.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url), design = new URL('design/', root);
const HEADINGS = ['What is it?', 'How does it flow?', 'What must be true?', 'What is it made of?', 'Why this way?'];
const STATUS = ['✅', '🟡', '❌'];
const ID = /\b[A-Z]{3,4}-[RMDT]\d+\b/g;

const files = (await readdir(design, { recursive: true })).filter(f => /(MODULE|DESIGN)\.md$/.test(f)).sort();
const text = new Map(await Promise.all(files.map(async f => [f, await readFile(new URL(f, design), 'utf8')] as const)));

/** Test IDs are the ones that start the title of a test in the code. */
async function testIds() {
  const found: string[] = [];
  for (const dir of ['backend/test/', 'web/test/']) {
    const at = new URL(dir, root);
    for (const f of (await readdir(at)).filter(f => /\.test\.(ts|js)$/.test(f))) {
      for (const [, id] of (await readFile(new URL(f, at), 'utf8')).matchAll(/\btest\('([A-Z]{3,4}-T\d+) /g)) found.push(id);
    }
  }
  return found;
}

/** The rows of every rules table: Rule, Must, Done by, Checked by, Why, Status. */
const rules = () => [...text].flatMap(([file, body]) =>
  [...body.matchAll(/^\| ([A-Z]{3,4}-[RM]\d+) \|(.*)\|$/gm)].map(([, id, rest]) => ({ file, id, cells: rest.split(' | ').map(c => c.trim()) })))
  .filter(r => r.cells.length === 5);   // the tables under "Not met yet" have fewer

test('SYS-T4 every design file has the five headings in order, and a diagram', () => {
  for (const [file, body] of text) {
    assert.deepEqual([...body.matchAll(/^## (.+)$/gm)].map(m => m[1]), HEADINGS, file);
    assert.match(body.split('## How does it flow?')[1].split('\n## ')[0], /```mermaid\nflowchart LR\n/, `${file}: no diagram`);
  }
});

test('SYS-T5 every ID is defined once, and every ID mentioned exists', async () => {
  const tests = await testIds();
  const defined = [...tests, ...rules().map(r => r.id), ...[...text.values()].flatMap(b => [...b.matchAll(/^### ([A-Z]{3,4}-D\d+) /gm)].map(m => m[1]))];
  assert.deepEqual(defined.filter((id, i) => defined.indexOf(id) !== i), [], 'defined twice');
  const known = new Set(defined);
  for (const [file, body] of text) {
    assert.deepEqual([...new Set(body.match(ID) ?? [])].filter(id => !known.has(id)), [], `${file} mentions IDs that do not exist`);
    for (const [, path] of body.matchAll(/\]\(([^)#:]+\.md)\)/g)) assert.ok(existsSync(new URL(path, new URL(file, design))), `${file}: broken link ${path}`);
  }
});

test('SYS-T6 a rule has a status, and says tested only with a real test', async t => {
  const tests = new Set(await testIds()), open: string[] = [];
  for (const { file, id, cells: [, , checked, , status] } of rules()) {
    assert.ok(STATUS.includes(status), `${file} ${id}: status must be one of ${STATUS.join(' ')}`);
    if (status === '✅') assert.ok((checked.match(ID) ?? []).some(x => tests.has(x)), `${file} ${id} says tested but names no test`);
    else open.push(`${status} ${id}`);
  }
  t.diagnostic(`${rules().length} rules, ${open.length} not tested or not met: ${open.join(', ')}`);
});
