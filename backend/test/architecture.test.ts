// The rules in openspec/specs/architecture/spec.md. A module is a folder with an index file.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url), SPECS = new URL('openspec/specs/', root);
const folders = async (url: URL) => (await readdir(url, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => d.name).sort();
const BACKEND = new URL('backend/src/', root), WEB = new URL('web/src/', root);
const SRC = [BACKEND, WEB];
// every folder of backend/src/modules/ is a module; in the web only the folders with an index file (the rest are screens)
const modules = async () => {
  const found: { name: string; dir: URL; index: string }[] = [];
  for (const name of await folders(new URL('modules/', BACKEND))) found.push({ name, dir: new URL(`modules/${name}/`, BACKEND), index: 'index.ts' });
  for (const name of await folders(WEB)) {
    const dir = new URL(name + '/', WEB);
    if (existsSync(new URL('index.js', dir))) found.push({ name, dir, index: 'index.js' });
  }
  return found;
};

/** Every spec, by its path under openspec/specs/, with its requirement names. */
const specs = async () => new Map(await Promise.all((await readdir(SPECS, { recursive: true })).filter(f => f.endsWith('spec.md')).sort()
  .map(async f => [f.slice(0, -'/spec.md'.length), [...(await readFile(new URL(f, SPECS), 'utf8')).matchAll(/^### Requirement: (.+)$/gm)].map(m => m[1].trim())] as const)));

// also: ARC-01 Backend code is in modules
// also: ARC-03 Every spec has its code
test('ARC-02 Every module has a spec: and every spec a module and a note', async () => {
  assert.deepEqual((await readdir(BACKEND)).sort(), ['main.ts', 'modules', 'shared']);
  const inCode = [
    'architecture', 'backend/shared',
    ...(await folders(new URL('modules/', BACKEND))).map(m => 'backend/' + m),
    ...(await folders(WEB)).filter(f => f !== 'lib' && f !== 'lab').map(m => 'web/' + m),   // lib is shared code, lab is for trying designs
  ].sort();
  const written = [...(await specs()).keys()].sort();
  assert.deepEqual(written, inCode);
  for (const spec of written) assert.ok(existsSync(new URL(`docs/${spec}.md`, root)), `docs/${spec}.md is missing`);
});

test('ARC-04 Requirements have tests: or are listed as not tested', async () => {
  // a test names its requirement at the start of its title; "// also: <requirement>" above it names more
  const tested = new Set<string>();
  for (const dir of ['backend/test/', 'web/test/']) {
    const at = new URL(dir, root);
    for (const f of (await readdir(at)).filter(f => /\.test\.(ts|js)$/.test(f))) {
      const code = await readFile(new URL(f, at), 'utf8');
      for (const [, , title] of code.matchAll(/^\s*test\((['"])((?:(?!\1).)+)\1/gm)) tested.add(title.split(': ')[0]);
      for (const [, name] of code.matchAll(/^\s*\/\/ also: (.+)$/gm)) tested.add(name.trim());
    }
  }
  const all = await specs(), names = [...all.values()].flat(), wrong: string[] = [];
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], 'a requirement name is used twice');
  for (const name of tested) if (!names.includes(name)) wrong.push(`a test names "${name}", which no spec has`);
  for (const [spec, wanted] of all) {
    const note = await readFile(new URL(`docs/${spec}.md`, root), 'utf8');
    const listed = [...(note.split('\n## Not tested\n')[1]?.split('\n## ')[0] ?? '').matchAll(/^- ([^:\n]+)/gm)].map(m => m[1].trim());
    for (const name of listed) if (!wanted.includes(name)) wrong.push(`docs/${spec}.md lists "${name}", which its spec does not have`);
    for (const name of wanted) {
      if (!tested.has(name) && !listed.includes(name)) wrong.push(`${spec}: "${name}" has no test and is not listed as not tested`);
      if (tested.has(name) && listed.includes(name)) wrong.push(`${spec}: "${name}" has a test now, take it off the not tested list`);
    }
  }
  assert.deepEqual(wrong, []);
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

// also: ARC-06 Modules use only modules and shared code
test('ARC-05 Modules are used through their index: and use nothing but modules and shared code', async () => {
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

test('ARC-07 No circles: modules do not depend on each other in a circle', async () => {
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
  places: 'modules/places/store.ts',
  posts: 'modules/posting/store.ts', photos: 'modules/posting/store.ts',
};

test('ARC-08 One writer for each table: each table is written by one file only', async () => {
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
