// Default-deny publishing: functions/_middleware.js + _routes.json + dawn-publish.json.
// Run: node --test "tests/*.test.mjs"   (Node 22.15+; no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const FIXTURE = {
  '_routes.json': { exclude: ['/', '/play', '/assets/*'] },
  'dawn-publish.json': { functions: ['/api/*', '/hook'] },
};
// The Pages bundler accepts a bare JSON import and Node does not, so serve JSON as a module.
// A middleware imported with ?fixture gets the FIXTURE rules instead of the repo's own files.
registerHooks({
  resolve(spec, ctx, next) {
    const r = next(spec, ctx);
    const fixture = spec.endsWith('.json') && ctx.parentURL?.endsWith('?fixture');
    return fixture ? { ...r, url: r.url + '?fixture' } : r;
  },
  load(url, ctx, next) {
    const u = new URL(url);
    if (!u.pathname.endsWith('.json')) return next(url, ctx);
    const json = u.search === '?fixture'
      ? JSON.stringify(FIXTURE[u.pathname.split('/').pop()])
      : fs.readFileSync(fileURLToPath(u.origin === 'null' ? 'file://' + u.pathname : u), 'utf8');
    return { format: 'module', source: 'export default ' + json, shortCircuit: true };
  },
});
const real = await import('../functions/_middleware.js');
const fixture = await import('../functions/_middleware.js?fixture');

async function ask(mod, path, method = 'GET') {
  const seen = { next: 0, assets: [] };
  const res = await mod.onRequest({
    request: new Request('https://opensecret.dawnstudio.app' + path, { method }),
    env: { ASSETS: { fetch: async (u) => { seen.assets.push(String(u)); return new Response('NOT FOUND PAGE'); } } },
    next: () => { seen.next++; return new Response('SERVED'); },
  });
  return { res, seen };
}

test('repo-only files are not public, in any spelling', () => {
  for (const p of ['/README.md', '/README.en.md', '/_routes.json', '/dawn-publish.json', '/functions/_middleware.js',
    '/scripts/dawn-chrome.mjs', '/.smoke/check-site.py', '/.smoke/RESULTS.md', '/.github/workflows/smoke.yml',
    '/.git/config', '/tests/middleware.test.mjs', '/README.md/', '/README.md.html', '/README', '/og.png.bak', '/OG.PNG']) {
    assert.equal(real.isPublic(p), false, p);
  }
});

test('every allowlisted path is public and exists in the repo', () => {
  const { exclude } = JSON.parse(fs.readFileSync(new URL('../_routes.json', import.meta.url), 'utf8'));
  for (const p of exclude) {
    assert.equal(real.isPublic(p), true, p);
    const file = p === '/' ? '/index.html' : /\.\w+$/.test(p) ? p : p + '.html';
    assert.ok(fs.existsSync(new URL('..' + file, import.meta.url)), `${p} -> ${file}`);
  }
});

test('spellings that Pages redirects to a public page stay public', () => {
  for (const p of ['/index', '/index.html', '/404.html', '/404/']) assert.equal(real.isPublic(p), true, p);
  for (const p of ['/play', '/play/', '/play.html', '/play/index.html']) assert.equal(fixture.isPublic(p), true, p);
});

test('a wildcard covers its folder and nothing beside it', () => {
  assert.equal(fixture.isPublic('/assets/a/b.png'), true);
  assert.equal(fixture.isPublic('/assets-private/a.png'), false);
  assert.equal(fixture.isPublic('/player'), false);
});

test('a private path answers 404 with the site page and never reaches the asset', async () => {
  const { res, seen } = await ask(real, '/README.md?x=1');
  assert.equal(res.status, 404);
  assert.equal(await res.text(), 'NOT FOUND PAGE');
  assert.equal(seen.next, 0);
  assert.deepEqual(seen.assets, ['https://opensecret.dawnstudio.app/404']);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('HEAD on a private path is a 404 with no body', async () => {
  const { res } = await ask(real, '/README.md', 'HEAD');
  assert.equal(res.status, 404);
  assert.equal(res.body, null);
});

test('public paths and declared functions pass through', async () => {
  for (const [mod, p] of [[real, '/index.html'], [fixture, '/api/v1'], [fixture, '/hook']]) {
    const { res, seen } = await ask(mod, p);
    assert.equal(await res.text(), 'SERVED', p);
    assert.equal(seen.next, 1, p);
  }
  assert.equal((await ask(fixture, '/hook/extra')).res.status, 404);
});
