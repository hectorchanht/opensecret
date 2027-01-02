// scripts/new-dossier.mjs against the real pages: a list that changed its wording must fail here, not at the next dossier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGISTERED, load, nextTicket, register, renderClaim, renderPage, swap, words } from '../scripts/new-dossier.mjs';

const last = JSON.parse(load(['dawn-chrome.json'])['dawn-chrome.json']).pages.at(-1);
const count = JSON.parse(load(['dawn-chrome.json'])['dawn-chrome.json']).pages.length - 1;
const claim = { id: 'first', kind: 'lore', h: ['One', '一'], p: [['Text $& here.', '文字。']], src: ['a'] };
const d = {
  slug: 'testling', name: ['Testling', '測試獸'], title: ['Testling dossier: is it real?', '測試獸檔案：真有其物嗎？'], question: ['Is the testling real?', '真有測試獸嗎？'],
  description: 'A testling for the test.', lede: ['No.', '沒有。'], note: ['Note.', '按語。'], being: ['a testling was there.', '測試獸存在。'],
  card: ['Why it is tested.', '為何測試。'], roadmap: ['the testling', '測試獸'], date: { iso: '2031-02-03', en: '3 February 2031', zh: '2031 年 2 月 3 日' },
  sources: { a: ['https://example.org/a', 'A source'] }, sections: [{ id: 'old-stories', h: ['Old', '舊'], intro: ['Intro.', '引言。'], claims: [claim] }],
  ticket: { model: 'a test', improve: 'nothing.' },
};
const files = load([...REGISTERED, last]);
const { html, old } = renderPage(files[last], d);

test('a new page carries its own words in the shared shell, and nothing of the page it was made from', () => {
  assert.equal(`${old.slug}.html`, last);
  const head = html.slice(0, html.indexOf('<main'));
  for (const s of [old.title[0], old.title[1], old.description, `/${old.slug}"`, `og-${old.slug}`]) assert.ok(!head.includes(s), s);
  for (const s of ['href="https://opensecret.dawnstudio.app/testling"', 'og-testling.png', '"datePublished": "2031-02-03"', 'data-zh="測試獸檔案：真有其物嗎？— OpenSecret"']) assert.ok(head.includes(s), s);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.ok(!main.replace(/<p data-en>Previous dossier:.*/, '').includes(old.slug), 'only the link back names the old page');
  assert.match(main, /not that a testling was there\.<\/span>[\s\S]*不證明測試獸存在。<\/span>/);
  assert.match(main, /Text \$& here\./);
  assert.match(main, new RegExp(`Previous dossier: <a href="/${old.slug}"`));
  assert.equal(main.match(/class="label"/g).length, 6, 'five in the key, one claim');
  assert.ok(html.endsWith(files[last].slice(files[last].indexOf('</main>'))));
});

test('a claim with an unknown label or source is refused', () => {
  assert.throws(() => renderClaim({ ...claim, kind: 'true' }, d.sources), /unknown kind/);
  assert.throws(() => renderClaim({ ...claim, src: ['b'] }, d.sources), /unknown source/);
});

test('every list names the new dossier, the counts move on, and a second run is refused', () => {
  const out = register(files, d, old), now = words(count + 1);
  for (const [p, text] of Object.entries(out)) assert.ok(text.includes('testling'), p);
  assert.ok(out['index.html'].includes(`第${now.zh}份檔案，測試獸。2031 年 2 月 3 日已發表。`));
  assert.ok(out['index.html'].includes(`The ${words(count + 2).ord} subject is not chosen yet`));
  assert.ok(out['README.md'].includes(`${now.zh}份檔案已於`));
  assert.equal(out['index.html'].split(`${now.zh}份檔案已`).length, 3, 'badge and STATUS');
  assert.equal(JSON.parse(out['dawn-chrome.json']).pages.at(-1), 'testling.html');
  assert.throws(() => register({ ...out, 'dawn-chrome.json': files['dawn-chrome.json'] }, d, old), /expected once/);
});

test('numbers in words', () => {
  assert.deepEqual(words(24), { en: 'twenty-four', ord: 'twenty-fourth', zh: '二十四' });
  assert.deepEqual(words(30), { en: 'thirty', ord: 'thirtieth', zh: '三十' });
  assert.throws(() => swap('a a', 'a', 'b'), /found 2/);
});

test('the follow-up ticket moves one step on and drops the result of the old one', () => {
  const t = nextTicket('# OpenSecret step 25: choose and publish the twenty-fourth dossier\n**Origin:** x\n## Step (roadmap item 25)\nChoose the twenty-fourth subject. Model: `a.html` for b. Link it from `a.html`.\n## Worth improving in earlier dossiers\n- A: b.\n- Repo drift todos d03.\n\n## RESULT\nDONE\n', d, 'abc');
  assert.match(t, /step 26: choose and publish the twenty-fifth dossier[\s\S]*step-25 session, 2031-02-03[\s\S]*@abc[\s\S]*item 26[\s\S]*Choose the twenty-fifth subject\. Model: `testling\.html` for a test; `a\.html`[\s\S]*Link it from `testling\.html`[\s\S]*- Testling: nothing\.\n- A: b\./);
  assert.doesNotMatch(t, /RESULT/);
});
