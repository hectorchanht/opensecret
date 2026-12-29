// scripts/dawn-chrome.mjs is a CI gate: it must never pass when the shared component did not run.
// The real script runs in a child process whose fetch() returns a fake component (no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/dawn-chrome.mjs', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');

function run(component, { args = ['check'], status = 200 } = {}) {
  const stub = `globalThis.fetch = async () => new Response(${JSON.stringify(component)}, { status: ${status} });`;
  return spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub), script, ...args], { encoding: 'utf8' });
}

test('passes when the component says OK, and hands it the command and repo root', () => {
  const r = run('console.log("dawn-chrome: OK", JSON.stringify(process.argv.slice(2)))');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes(JSON.stringify(['check', root])), r.stdout);
});

test('no argument means check', () => {
  assert.match(run('console.log("dawn-chrome: OK", process.argv[2])', { args: [] }).stdout, /OK check/);
});

test('fails when the component exits 0 without saying OK', () => {
  const r = run('');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /component did not run/);
});

test('fails when the component reports drift, keeping its exit code and message', () => {
  const r = run('console.error("index.html drifted"); process.exit(3)');
  assert.equal(r.status, 3);
  assert.match(r.stderr, /index\.html drifted/);
});

test('fails when the component cannot be fetched', () => {
  const r = run('console.log("dawn-chrome: OK")', { status: 503 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /HTTP 503/);
});

test('sync does not need the OK line', () => {
  assert.equal(run('', { args: ['sync'] }).status, 0);
});
