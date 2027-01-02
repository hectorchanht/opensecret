// Real-browser tests for the seams a visitor depends on. BASE_URL=https://… runs them on a live site.
// The local server serves only what _routes.json publishes, so a site file missing from it is red here too.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright-core';

const root = new URL('../../', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', xml: 'application/xml', png: 'image/png', webmanifest: 'application/manifest+json', txt: 'text/plain' };
let base = process.env.BASE_URL?.replace(/\/$/, '');
let server, browser;

before(async () => {
  if (!base) {
    const open = JSON.parse(await readFile(new URL('_routes.json', root), 'utf8')).exclude;
    server = http.createServer(async (req, res) => {
      const { pathname } = new URL(req.url, 'http://x');
      const found = open.includes(pathname);
      const file = !found ? '404.html' : pathname === '/' ? 'index.html' : pathname.includes('.') ? pathname.slice(1) : pathname.slice(1) + '.html';
      res.writeHead(found ? 200 : 404, { 'content-type': TYPES[file.split('.').pop()] }).end(await readFile(new URL(file, root)));
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    base = `http://127.0.0.1:${server.address().port}`;
  }
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.close(); });

/** A fresh visitor on a 320 px phone. Analytics is off, so tests never count as visits. */
async function visit(t, path) {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
  t.after(() => context.close());
  await context.addInitScript(() => localStorage.setItem('dawn-analytics-off', '1'));
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(base + path);
  return page;
}
const lang = (page) => page.evaluate(() => document.documentElement.lang);
const shown = (page, l) => page.locator(`main [data-${l}]:visible`).count();

describe('site', { concurrency: 4 }, () => {
  for (const path of ['/', '/dragon', '/angels', '/demons', '/goblins', '/mermaids', '/vampires', '/werewolves', '/kraken', '/unicorns', '/phoenix', '/fairies', '/ghosts', '/yeti', '/zombies', '/nessie', '/leprechauns', '/genies', '/trolls', '/medusa', '/golem', '/cyclops', '/basilisk', '/pegasus', '/hydra', '/sphinx']) {
    test(`${path} shows one language at a time and fits a 320 px phone in both`, async (t) => {
      const page = await visit(t, path);
      for (const [on, off] of [['en', 'zh'], ['zh', 'en']]) {
        if (on === 'zh') await page.click('#langToggle');
        assert.ok(await shown(page, on) > 10, on);
        assert.equal(await shown(page, off), 0, off);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 320, `${on} overflows`);
      }
      assert.equal(await lang(page), 'zh-Hant-HK');
      assert.equal(new URL(page.url()).searchParams.get('lang'), 'zh');
      assert.deepEqual(page.errors, []);
    });
  }

  test('a shared ?lang=zh link opens in Chinese', async (t) => {
    const page = await visit(t, '/dragon?lang=zh');
    await page.locator('h1 [data-zh]').waitFor();
    assert.equal(await lang(page), 'zh-Hant-HK');
    assert.match(await page.title(), /龍檔案/);
  });

  for (const name of ['dragon', 'angels', 'demons', 'goblins', 'mermaids', 'vampires', 'werewolves', 'kraken', 'unicorns', 'phoenix', 'fairies', 'ghosts', 'yeti', 'zombies', 'nessie', 'leprechauns', 'genies', 'trolls', 'medusa', 'golem', 'cyclops', 'basilisk', 'pegasus', 'hydra', 'sphinx']) test(`home leads to ${name} and keeps the language`, async (t) => {
    const page = await visit(t, '/');
    await page.click('#langToggle');
    await page.click(`#dossiers a[href="/${name}"]`);
    await page.waitForURL(new RegExp(`/${name}`));
    await page.locator('h1 [data-zh]').waitFor();
    assert.ok(await page.locator('.claim').count() > 10);
  });

  test('each evidence label looks different from the others, in both themes', async (t) => {
    const page = await visit(t, '/dragon');
    for (const theme of ['dark', 'light']) {
      const looks = await page.evaluate((th) => {
        document.documentElement.setAttribute('data-theme', th);
        return [...document.querySelectorAll('.key .label')].map((el) => { const s = getComputedStyle(el); return [s.borderTopColor, s.borderTopStyle + s.borderRadius + s.backgroundColor]; });
      }, theme);
      assert.equal(looks.length, 5);
      for (const i of [0, 1]) assert.equal(new Set(looks.map((l) => l[i])).size, 5, `${theme}: ${i ? 'shape' : 'colour'}`);
    }
  });

  test('a link to one claim lands on it', async (t) => {
    const page = await visit(t, '/dragon#yingkou');
    await page.waitForFunction(() => { const y = document.getElementById('yingkou').getBoundingClientRect().top; return y >= 0 && y < 200; });
  });
});
