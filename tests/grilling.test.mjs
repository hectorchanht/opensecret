// The decision record (GRILLING.md): every decision has a state, and the pages say the same as the record.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const record = read('GRILLING.md');
const lines = record.split('\n').filter((l) => /^- \*\*Q\d/.test(l));
const decisions = lines.map((l) => l.match(/^- \*\*(Q\d[a-z]) — [^*]+\*\* \*\*(AUTO|OPEN|SETTLED)\b/)).filter(Boolean);
const facts = [...record.matchAll(/^- (F\d+)\. /gm)].map((m) => m[1]);

test('every decision carries a state, and the three questions are all there', () => {
  assert.ok(lines.length > 0);
  assert.equal(decisions.length, lines.length);
  const ids = decisions.map((d) => d[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const q of ['Q1', 'Q2', 'Q3']) assert.ok(ids.some((id) => id.startsWith(q)), q);
});

test('every OPEN decision gives the founder a recommendation', () => {
  const open = lines.filter((l) => l.includes('**OPEN**'));
  assert.ok(open.length > 0);
  for (const l of open) assert.match(l, /Recommended: /, l.slice(0, 60));
});

test('every fact and decision that is cited exists', () => {
  const ids = decisions.map((d) => d[1]);
  for (const [f] of record.matchAll(/\bF\d+\b/g)) assert.ok(facts.includes(f), f);
  for (const [q] of record.matchAll(/\bQ\d[a-z]\b/g)) assert.ok(ids.includes(q), q);
});

test('every dossier anchor the record names is on the page', () => {
  const anchors = [...record.matchAll(/`dragon\.html#([a-z-]+)`/g)].map((m) => m[1]);
  assert.ok(anchors.length > 0);
  for (const id of anchors) assert.ok(read('dragon.html').includes(`id="${id}"`), id);
});

test('the intake is closed: the pages say so and no page has a way to submit', () => {
  const home = read('index.html');
  assert.match(home.slice(home.indexOf('class="status"')), /Sighting reports are not open yet/);
  for (const f of JSON.parse(read('dawn-chrome.json')).pages) assert.doesNotMatch(read(f), /<(form|input|textarea)\b/, f);
});

test('the dossier says a report alone is not proof, in both languages', () => {
  const claim = read('dragon.html').match(/id="change-our-mind">([\s\S]*?)<\/article>/)[1];
  assert.match(claim, /a report alone can never count as proof/);
  assert.match(claim, /單憑一份報告，永遠不能算作證據/);
});
