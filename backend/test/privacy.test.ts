// The rules that keep phone numbers and the owner's page safe. No database needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import { reviewRoutes } from '../src/modules/moderation/index.ts';

const src = new URL('../src/', import.meta.url);

test('ARC-09 Local by default: started with no HOST, the server can be reached from this computer only', async () => {
  const { HOST, ADMIN_TOKEN, MAP_NAMES, ...env } = process.env;
  // a database address where nothing answers: listening does not need one
  const server = spawn(process.execPath, [fileURLToPath(new URL('main.ts', src))], { env: { ...env, PORT: '0', DATABASE_URL: 'postgres://nobody:none@127.0.0.1:1/none' } });
  try {
    const said = await new Promise<string>((resolve, reject) => {
      let out = '';
      const late = setTimeout(() => reject(new Error('the server did not start:\n' + out)), 20_000);
      server.stderr.on('data', d => { out += d; });
      server.stdout.on('data', d => {
        out += d;
        if (out.includes('Server listening at')) setTimeout(() => { clearTimeout(late); resolve(out); }, 200);   // one line per address
      });
    });
    const addresses = [...said.matchAll(/Server listening at (http:\/\/[^"\s]+)/g)].map(m => new URL(m[1]).hostname);
    assert.deepEqual(addresses, ['127.0.0.1']);
  } finally { server.kill(); }
});

test('LOC-25 Nothing sent out: the Locator asks nobody: its code uses no package and no network', async () => {
  const dir = new URL('modules/locator/', src);
  for (const file of (await readdir(dir, { recursive: true })).filter(f => f.endsWith('.ts'))) {
    const code = await readFile(new URL(file, dir), 'utf8');
    assert.doesNotMatch(code, /\bfetch\s*\(|WebSocket|XMLHttpRequest|process\.env|import\s*\(/, file);
    for (const [, from] of code.matchAll(/\bfrom\s*'([^']+)'/g)) assert.ok(from.startsWith('.'), `${file} imports ${from}`);
  }
});

test('MOD-10 Wrong tokens wait: after a hundred wrong tokens in a day, even the right one waits', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const app = Fastify(), token = 'a-made-up-token-for-tests';
  reviewRoutes(app, {} as never, { token });
  const ask = (given: string) => app.inject({ url: '/review/queue', headers: { authorization: 'Bearer ' + given } });
  for (let minute = 0; minute < 10; minute++) {
    for (let i = 0; i < 10; i++) assert.equal((await ask('wrong')).statusCode, 401, `minute ${minute}, try ${i}`);
    t.mock.timers.tick(61_000);
  }
  const refused = await ask(token);
  assert.equal(refused.statusCode, 429);
  assert.ok(Number(refused.headers['retry-after']) > 3600, 'it is the day limit that holds');
  await app.close();
});

test('MOD-14 Post text never runs: the review page puts post text on screen as text only', async () => {
  const code = await readFile(new URL('modules/moderation/page.js', src), 'utf8');
  assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|new Function|setAttribute|srcdoc/);
  assert.match(code, /textContent: l\.text/);
  assert.match(code, /\/\^https:\\\/\\\/\/\.test/);            // a link from a post must be https
});
