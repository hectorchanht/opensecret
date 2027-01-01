// The honesty rules of a dossier, as checks: every claim is labelled, says what its label means, and can be traced.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const HOST = 'https://opensecret.dawnstudio.app';
const page = read('dragon.html');
const claims = [...page.matchAll(/<article class="claim" id="([^"]+)">([\s\S]*?)<\/article>/g)].map(([, id, body]) => ({
  id, body,
  kinds: [...body.matchAll(/class="label" data-kind="([^"]+)"/g)].map((m) => m[1]),
  sources: [...body.matchAll(/<a href="(https:\/\/[^"]+)"/g)].map((m) => m[1]),
}));
const WORDS = { lore: ['Lore', '傳說'], claimed: ['Claimed sighting', '聲稱目擊'], verified: ['Verified', '已核實'], hypothesis: ['Hypothesis', '假說'], open: ['Open question', '未解'] };

test('every claim carries exactly one known label, and every kind is used', () => {
  assert.equal(claims.length, page.match(/<article/g).length);
  for (const c of claims) {
    assert.equal(c.kinds.length, 1, c.id);
    assert.ok(WORDS[c.kinds[0]], `${c.id}: ${c.kinds[0]}`);
  }
  assert.deepEqual([...new Set(claims.map((c) => c.kinds[0]))].sort(), Object.keys(WORDS).sort());
  assert.equal(new Set(claims.map((c) => c.id)).size, claims.length, 'ids are unique, so links to a claim work');
});

test('the words on a label match its kind, in both languages', () => {
  const labels = [...page.matchAll(/data-kind="([^"]+)"><span data-en>([^<]+)<\/span><span data-zh>([^<]+)</g)];
  assert.equal(labels.length, claims.length + Object.keys(WORDS).length, 'one per claim and one per line of the key');
  for (const [, kind, en, zh] of labels) assert.deepEqual([en, zh], WORDS[kind]);
});

test('lore, claimed and verified items all name a source', () => {
  for (const c of claims) if (['lore', 'claimed', 'verified'].includes(c.kinds[0])) assert.ok(c.sources.length, c.id);
});

test('every hypothesis says what speaks against it, in both languages', () => {
  for (const c of claims.filter((x) => x.kinds[0] === 'hypothesis')) {
    assert.match(c.body, /<b>Against:<\/b>/, c.id);
    assert.match(c.body, /<b>反對：<\/b>/, c.id);
  }
});

test('the sky animal is a hypothesis and the missing photograph is open', () => {
  const kind = (id) => claims.find((c) => c.id === id)?.kinds[0];
  assert.equal(kind('h-sky-animal'), 'hypothesis');
  assert.equal(kind('no-photo'), 'open');
});

for (const [file, path] of [['index.html', '/'], ['dragon.html', '/dragon']]) {
  const html = read(file);
  const attr = (re) => html.match(re)?.[1];

  test(`${file}: every English text has a Chinese one`, () => {
    const body = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    const order = [...body.matchAll(/ data-(en|zh)>/g)].map((m) => m[1]);
    assert.ok(order.length > 10);
    order.forEach((l, i) => assert.equal(l, i % 2 ? 'zh' : 'en', `text ${i}`));
  });

  test(`${file}: the head, link card and structured data agree on the address`, () => {
    assert.equal(attr(/<link rel="canonical" href="([^"]+)"/), HOST + path);
    assert.equal(attr(/property="og:url" content="([^"]+)"/), HOST + path);
    assert.ok(attr(/name="description" content="([^"]+)"/).length > 20);
    assert.equal(JSON.parse(attr(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)).url, HOST + path);
    const card = fs.readFileSync(new URL('..' + new URL(attr(/property="og:image" content="([^"]+)"/)).pathname, import.meta.url));
    assert.deepEqual([card.readUInt32BE(16), card.readUInt32BE(20)], [1200, 630]);
    assert.ok(read('sitemap.xml').includes(`<loc>${HOST + path}</loc>`));
  });
}

test('the home page status names the published dossier and links to it', () => {
  const html = read('index.html');
  const status = html.slice(html.indexOf('class="status"'));
  assert.match(status, /href="\/dragon"/);
  assert.doesNotMatch(html, /in preparation|準備中/);
});

test('no page says there are no trackers while it loads analytics', () => {
  for (const f of ['index.html', 'dragon.html']) assert.doesNotMatch(read(f), /No trackers|零追蹤/);
});
