// The honesty rules of a dossier, as checks: every claim is labelled, says what its label means, and can be traced.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const HOST = 'https://opensecret.dawnstudio.app';
const PAGES = JSON.parse(read('dawn-chrome.json')).pages; // a new page is covered as soon as it has the shared header
const DOSSIERS = PAGES.filter((p) => p !== 'index.html');
const claimsOf = (page) => [...page.matchAll(/<article class="claim" id="([^"]+)">([\s\S]*?)<\/article>/g)].map(([, id, body]) => ({
  id, body,
  kinds: [...body.matchAll(/class="label" data-kind="([^"]+)"/g)].map((m) => m[1]),
  sources: [...body.matchAll(/<a href="(https:\/\/[^"]+)"/g)].map((m) => m[1]),
}));
const WORDS = { lore: ['Lore', '傳說'], claimed: ['Claimed sighting', '聲稱目擊'], verified: ['Verified', '已核實'], hypothesis: ['Hypothesis', '假說'], open: ['Open question', '未解'] };

for (const file of DOSSIERS) {
  const page = read(file);
  const claims = claimsOf(page);

  test(`${file}: every claim carries exactly one known label, and every kind is used`, () => {
    assert.equal(claims.length, page.match(/<article/g).length);
    for (const c of claims) {
      assert.equal(c.kinds.length, 1, c.id);
      assert.ok(WORDS[c.kinds[0]], `${c.id}: ${c.kinds[0]}`);
    }
    assert.deepEqual([...new Set(claims.map((c) => c.kinds[0]))].sort(), Object.keys(WORDS).sort());
    assert.equal(new Set(claims.map((c) => c.id)).size, claims.length, 'ids are unique, so links to a claim work');
  });

  test(`${file}: the words on a label match its kind, in both languages`, () => {
    const labels = [...page.matchAll(/data-kind="([^"]+)"><span data-en>([^<]+)<\/span><span data-zh>([^<]+)</g)];
    assert.equal(labels.length, claims.length + Object.keys(WORDS).length, 'one per claim and one per line of the key');
    for (const [, kind, en, zh] of labels) assert.deepEqual([en, zh], WORDS[kind]);
  });

  test(`${file}: lore, claimed and verified items all name a source`, () => {
    for (const c of claims) if (['lore', 'claimed', 'verified'].includes(c.kinds[0])) assert.ok(c.sources.length, c.id);
  });

  test(`${file}: every hypothesis says what speaks against it, in both languages`, () => {
    for (const c of claims.filter((x) => x.kinds[0] === 'hypothesis')) {
      assert.match(c.body, /<b>Against:<\/b>/, c.id);
      assert.match(c.body, /<b>反對：<\/b>/, c.id);
    }
  });
}

/** One page's claims by id: the text of a claim, and a check that it cites a source. */
const lookup = (file) => {
  const html = read(file);
  const claim = (id) => claimsOf(html).find((c) => c.id === id);
  return { html, body: (id) => claim(id).body, cites: (id, re) => assert.ok(claim(id).sources.some((s) => re.test(s)), id) };
};
const kindOf = (file, id) => claimsOf(read(file)).find((c) => c.id === id)?.kinds[0];

test('the sky animal is a hypothesis and the missing photograph is open', () => {
  assert.equal(kindOf('dragon.html', 'h-sky-animal'), 'hypothesis');
  assert.equal(kindOf('dragon.html', 'no-photo'), 'open');
});

test('angels: whether they exist stays open, and scripture is never filed as verified or as a hypothesis', () => {
  assert.equal(kindOf('angels.html', 'do-angels-exist'), 'open');
  for (const id of ['abraham', 'seraphim', 'ezekiel', 'quran']) assert.equal(kindOf('angels.html', id), 'lore', id);
});

// OpenBible's stance rules (its GRILLING.md, Q3a): describe and attribute, never rule on a belief, no contempt.
test('angels: the page says it does not rule on belief, in both languages, and no word rules or mocks', () => {
  const html = read('angels.html');
  assert.match(html, /We do not rule on whether a belief is true/);
  assert.match(html, /不判斷信仰的真假/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /angels (do not|don.t|really|truly|actually|clearly) exist|no such thing|superstiti|debunk|delusion|hallucinat|ridiculous|absurd|laughable|gullible|primitive|silly|\bmyths?\b/i);
  assert.doesNotMatch(main, /天使(並|根本|其實)?不存在|天使(確實|真的|的確)存在|迷信|幻覺|荒謬|可笑|無知|愚昧|幼稚|神話/);
});

test('demons: whether they exist stays open, teachings are lore, and encounters stay claims', () => {
  assert.equal(kindOf('demons.html', 'do-demons-exist'), 'open');
  for (const id of ['gospels', 'jinn', 'mara']) assert.equal(kindOf('demons.html', id), 'lore', id);
  for (const id of ['socrates', 'antony', 'teresa', 'devon']) assert.equal(kindOf('demons.html', id), 'claimed', id);
});

test('demons: the page does not rule on belief, mock, frighten or teach a ritual', () => {
  const html = read('demons.html');
  assert.match(html, /We do not rule on whether a belief is true/);
  assert.match(html, /不判斷信仰的真假/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /demons (do not|don.t|really|truly|actually|clearly) exist|no such thing|superstiti|debunk|delusion|hallucinat|ridiculous|absurd|laughable|gullible|primitive|silly|\bmyths?\b/i);
  assert.doesNotMatch(main, /魔鬼(並|根本|其實)?不存在|魔鬼(確實|真的|的確)存在|迷信|幻覺|荒謬|可笑|無知|愚昧|幼稚|神話/);
  assert.doesNotMatch(main, /terrif|horrif|blood|nightmare|beware|\bsummon|\binvoke|incantation|\bchant|recite|\bspells?\b|how to (perform|cast|drive|expel)/i);
  assert.doesNotMatch(main, /恐怖|駭人|血腥|噩夢|召喚|咒語|唸咒|施法|作法/);
});

test('demons: illness and harm rest on medical and human-rights sources, and the page points to a doctor', () => {
  const html = read('demons.html');
  const claims = claimsOf(html);
  const cites = (id, re) => assert.ok(claims.find((c) => c.id === id).sources.some((s) => re.test(s)), id);
  cites('epilepsy', /who\.int/);
  cites('sleep', /nhs\.uk/);
  cites('diagnosis', /icd-11/);
  cites('harm', /digitallibrary\.un\.org/);
  const care = html.slice(html.indexOf('id="care"'), html.indexOf('id="explanations"'));
  for (const re of [/see a doctor/, /請看醫生/, /should not replace it/, /不應取代治療/, /emergency number/, /緊急電話/]) assert.match(care, re);
  assert.ok(html.indexOf('href="#care"') < html.indexOf('<article'), 'the pointer to care comes before the first item');
});

test('goblins: who first painted one green stays open, encounters stay claims, and no page text says a witness saw green', () => {
  const kind = (id) => kindOf('goblins.html', id);
  for (const id of ['first-green', 'borrowed']) assert.equal(kind(id), 'open', id);
  for (const id of ['hudemuhlen', 'bodfari', 'kelly']) assert.equal(kind(id), 'claimed', id);
  for (const id of ['h-games', 'h-comics', 'h-otherworld', 'h-clothes']) assert.equal(kind(id), 'hypothesis', id);
  const kelly = claimsOf(read('goblins.html')).find((c) => c.id === 'kelly').body;
  assert.match(kelly, /silvery/);
  assert.match(kelly, /銀色/);
});

// The ticket's rule: describe the hostile imagery with good sources, never repeat it.
test('goblins: the harm to Jewish people is named and sourced, and no image, feature list or slur repeats it', () => {
  const html = read('goblins.html');
  const claims = claimsOf(html);
  const cites = (id, re) => assert.ok(claims.find((c) => c.id === id).sources.some((s) => re.test(s)), id);
  cites('hostile-face', /ushmm\.org/);
  cites('knockers', /jhse\.org/);
  assert.match(claims.find((c) => c.id === 'hostile-face').body, /It was an invention, not a likeness/);
  assert.match(claims.find((c) => c.id === 'knockers').body, /no evidence/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  const section = main.slice(main.indexOf('id="real-people"'), main.indexOf('id="explanations"'));
  assert.ok(section.length > 1000);
  assert.doesNotMatch(section, /\bnoses?\b|hook|\bbeards?\b|greed|\bgold\b|Christ-?killer|crucifi|鼻|鬍|貪/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('mermaids: the early exception is on the page, encounters stay claims, and who changed the siren stays open', () => {
  const claims = claimsOf(read('mermaids.html'));
  const body = (id) => claims.find((c) => c.id === id).body;
  for (const id of ['who-changed-her', 'do-mermaids-exist']) assert.equal(kindOf('mermaids.html', id), 'open', id);
  for (const id of ['columbus', 'hudson', 'whitbourne']) assert.equal(kindOf('mermaids.html', id), 'claimed', id);
  for (const id of ['derceto', 'jiaoren', 'mami-wata', 'loting-fish']) assert.equal(kindOf('mermaids.html', id), 'lore', id);
  // The counter-example to "the tail is medieval", and the fact that we have not seen the object.
  assert.match(body('bowl'), /3rd century BC[\s\S]*have not seen it/);
  assert.match(body('bowl'), /公元前三世紀[\s\S]*未見原物/);
  assert.match(body('mami-wata'), /do not rule on it/);
});

// The Lo Ting tale was told about real families: the page says they are people, and uses no old insult for them.
test('mermaids: the boat people are named as people, with sources, and no insult or abuse is repeated', () => {
  const html = read('mermaids.html');
  const people = claimsOf(html).find((c) => c.id === 'boat-people');
  assert.match(people.body, /They are people, and always were/);
  assert.match(people.body, /他們是人，從來都是/);
  assert.ok(claimsOf(html).find((c) => c.id === 'loting-people').sources.some((s) => /嶺表錄異/.test(s)));
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /tanka|蜑|疍|蛋家|似人非人|獸形|savage|primitive|與之淫/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('vampires: the 1898 exception is on the page, encounters stay claims, and who was first stays open', () => {
  const claims = claimsOf(read('vampires.html'));
  const body = (id) => claims.find((c) => c.id === id).body;
  for (const id of ['who-first', 'do-vampires-exist']) assert.equal(kindOf('vampires.html', id), 'open', id);
  for (const id of ['noon', 'kisilova', 'medvedja']) assert.equal(kindOf('vampires.html', id), 'claimed', id);
  for (const id of ['cockcrow', 'jiangshi', 'carmilla', 'dracula']) assert.equal(kindOf('vampires.html', id), 'lore', id);
  // The counter-example to "Nosferatu invented it", with its limit, and the older works we could not see.
  assert.match(body('yand'), /1898[\s\S]*never a vampire/);
  assert.match(body('yand'), /從未稱為吸血鬼/);
  assert.match(body('who-first'), /could not read the play itself[\s\S]*is lost/);
  assert.match(body('who-first'), /未能讀到劇本[\s\S]*失傳/);
  assert.match(body('noon'), /from noon to midnight/);
});

// Sick and accused people were called vampires: the page says who they were, on medical and news sources.
test('vampires: the accused are named as people, patients are not vampires, and no word mocks them', () => {
  const { html, body, cites } = lookup('vampires.html');
  assert.match(body('mercy-brown'), /she harmed nobody/);
  assert.match(body('mercy-brown'), /從未害人/);
  assert.match(body('porphyria'), /patients, not vampires[\s\S]*a doctor can help/);
  assert.match(body('porphyria'), /是病人，不是吸血鬼[\s\S]*請看醫生/);
  assert.match(body('jb55'), /not a certain one/);
  cites('porphyria', /niddk\.nih\.gov/);
  cites('jb55', /mdpi\.com/);
  cites('malawi', /voanews\.com/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|hysteria|迷信|無知|愚昧|荒謬|可笑/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('werewolves: the full moon of 1846 and the new moon of 1212 are on the page, encounters stay claims, and who was first stays open', () => {
  const claims = claimsOf(read('werewolves.html'));
  const body = (id) => claims.find((c) => c.id === id).body;
  for (const id of ['who-first', 'do-werewolves-exist']) assert.equal(kindOf('werewolves.html', id), 'open', id);
  for (const id of ['gervase', 'calcevayra', 'thiess', 'bray-road']) assert.equal(kindOf('werewolves.html', id), 'claimed', id);
  for (const id of ['neuri', 'petronius', 'bisclavret', 'tigers']) assert.equal(kindOf('werewolves.html', id), 'lore', id);
  // The counter-example to "Hollywood invented it", and the limits of the older texts.
  assert.match(body('full-moon-1846'), /at each full moon/);
  assert.match(body('full-moon-1846'), /每逢滿月/);
  assert.match(body('gervase'), /does not say full moon/);
  assert.match(body('gervase'), /沒有說滿月/);
  assert.match(body('calcevayra'), /with the new moon/);
  assert.match(body('petronius'), /does not say that the moon changes him/);
  assert.match(body('film-1935'), /have not watched the film/);
});

// People were tortured as werewolves, and patients still carry the name: the page says who they were, and points to care.
test('werewolves: the accused and the patients are named as people, with a pointer to care, and no word mocks them', () => {
  const { html, body, cites } = lookup('werewolves.html');
  assert.match(body('stumpp'), /under torture[\s\S]*no reliable proof/);
  assert.match(body('stumpp'), /酷刑[\s\S]*並無可靠證據/);
  assert.match(body('hypertrichosis'), /are people, not werewolves[\s\S]*a doctor can help/);
  assert.match(body('hypertrichosis'), /是人，不是狼人[\s\S]*請看醫生/);
  assert.match(body('h-illness'), /wash the wound[\s\S]*see a doctor at once/);
  assert.match(body('h-illness'), /沖洗傷口[\s\S]*盡快求醫/);
  cites('hypertrichosis', /dermnetnz\.org/);
  cites('h-illness', /who\.int/);
  cites('h-illness', /nhs\.uk/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|hysteria|imbecil|idiot|迷信|無知|愚昧|荒謬|可笑|白痴/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('kraken: its older shapes and the limits of the squid are on the page, encounters stay claims, and who was first stays open', () => {
  const { body } = lookup('kraken.html');
  for (const id of ['who-first', 'does-kraken-exist']) assert.equal(kindOf('kraken.html', id), 'open', id);
  for (const id of ['fishermen', 'alstahaug', 'fredrikstad', 'dens']) assert.equal(kindOf('kraken.html', id), 'claimed', id);
  for (const id of ['hafgufa', 'crab-island', 'sciu-crak', 'egede']) assert.equal(kindOf('kraken.html', id), 'lore', id);
  assert.match(body('bishop'), /round, flat, and full of arms[\s\S]*does not say squid/);
  assert.match(body('bishop'), /沒有說是魷魚/);
  // The word "kraken" of about 1250 is the translator's, and the one of 1735 is a later reading.
  assert.match(body('hafgufa'), /The Norse text does not have it/);
  assert.match(body('hafgufa'), /原文則沒有/);
  assert.match(body('linnaeus'), /The word kraken is not there/);
  assert.match(body('linnaeus'), /沒有克拉肯一字/);
  assert.match(body('squid-1851'), /earliest text we found/);
  assert.match(body('h-squid'), /long and narrow/);
  assert.match(body('does-kraken-exist'), /not what the fishermen described/);
  assert.match(body('does-kraken-exist'), /並非漁民描述之物/);
});

// Sailors died in a hurricane and a book blamed octopuses: the page says what killed them, and the squid is no villain.
test('kraken: the dead of 1782 are given back their storm, the animal is not a monster, and no word mocks a witness', () => {
  const { html, body, cites } = lookup('kraken.html');
  assert.match(body('warships'), /It was also wrong[\s\S]*hurricane[\s\S]*They were real people/);
  assert.match(body('warships'), /猜錯了[\s\S]*颶風[\s\S]*他們是真實的人/);
  assert.match(body('real-animal'), /is an animal, not a villain/);
  cites('photo-2004', /PMC1559985/);
  cites('real-squid', /PMC4304853/);
  cites('linnaeus', /archive\.org/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|hysteria|迷信|無知|愚昧|荒謬|可笑/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('unicorns: the white body is old, the plain white horse is not, encounters stay claims, and who drew it first stays open', () => {
  const { body, cites } = lookup('unicorns.html');
  for (const id of ['who-first', 'do-unicorns-exist']) assert.equal(kindOf('unicorns.html', id), 'open', id);
  for (const id of ['polo', 'varthema', 'lobo']) assert.equal(kindOf('unicorns.html', id), 'claimed', id);
  for (const id of ['ctesias', 'pliny', 'bo', 'qilin', 'maiden']) assert.equal(kindOf('unicorns.html', id), 'lore', id);
  // The counter-examples to "the white horse is modern": Ctesias and the Shanhaijing.
  assert.match(body('ctesias'), /bodies are white, their heads dark red[\s\S]*The white horse is not/);
  assert.match(body('ctesias'), /但那不是白馬/);
  assert.match(body('bo'), /狀如馬而白身黑尾，一角/);
  assert.match(body('bo'), /Neither is a Western unicorn/);
  assert.match(body('tapestry'), /beard under the chin[\s\S]*split/);
  assert.match(body('tapestry'), /下巴有鬍[\s\S]*分成兩瓣/);
  assert.match(body('lobo'), /It is brown, not white/);
  assert.match(body('who-first'), /We did not find a dated work/);
  cites('ctesias', /livius\.org/);
  cites('bo', /山海經/);
  cites('tapestry', /metmuseum\.org/);
});

// The horn was a trade: the page names the people taken from Greenland, points the poisoned to help, and rules on no faith.
test('unicorns: the Inuit are named as people, the horn is no medicine, and no word mocks a believer', () => {
  const { html, body, cites } = lookup('unicorns.html');
  assert.match(body('greenlanders'), /Gabelou, Gunelle and Sigjo[\s\S]*Jhiob[\s\S]*They were people, not curiosities/);
  assert.match(body('greenlanders'), /他們是人，不是珍玩/);
  assert.match(body('medicine'), /call your local emergency number/);
  assert.match(body('medicine'), /致電當地緊急電話/);
  assert.match(body('bible'), /nothing against the faith/);
  assert.match(body('bible'), /與讀者的信仰無關/);
  assert.match(body('maiden'), /do not rule on it/);
  cites('greenlanders', /journal18\.org/);
  cites('narwhal', /fisheries\.noaa\.gov/);
  cites('rhino', /rhinos\.org/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|eskimo|ignoran|gullible|ridiculous|absurd|silly|迷信|無知|愚昧|荒謬|可笑|愛斯基摩/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('phoenix: the older tale has no fire, the ash and the first fire are dated, encounters stay claims, and who was first stays open', () => {
  const { body, cites } = lookup('phoenix.html');
  for (const id of ['who-first', 'does-phoenix-exist']) assert.equal(kindOf('phoenix.html', id), 'open', id);
  for (const id of ['egypt-34', 'rome-47', 'han']) assert.equal(kindOf('phoenix.html', id), 'claimed', id);
  for (const id of ['herodotus', 'benu', 'ovid-mela', 'fenghuang', 'clement']) assert.equal(kindOf('phoenix.html', id), 'lore', id);
  assert.match(body('herodotus'), /There is no fire, and nobody is reborn[\s\S]*does not believe it/);
  assert.match(body('herodotus'), /全文無火，亦無重生[\s\S]*明言不信/);
  // The counter-examples: fire at the parent's funeral, and ash before any rebirth from fire.
  assert.match(body('ovid-mela'), /Fire ends the funeral\. It does not start the life/);
  assert.match(body('ash'), /ash is older than the famous fire story/);
  assert.match(body('martial'), /earliest texts we found[\s\S]*probably older than they are/);
  assert.match(body('martial'), /就我們所見[\s\S]*很可能比他們更早/);
  assert.match(body('who-first'), /have not read the standard study/);
  cites('herodotus', /Herodotus/);
  cites('ash', /lucan6/);
  cites('martial', /martial/);
});

// Hong Kong readers know the fenghuang: the page keeps it apart from the phoenix and says when the two stories met.
test('phoenix: the fenghuang is another bird, its old link with fire is on the page, and the merger is dated', () => {
  const { body, cites } = lookup('phoenix.html');
  assert.match(body('fenghuang'), /the essence of fire[\s\S]*not its death/);
  assert.match(body('fenghuang'), /鳳，火精[\s\S]*並未提及鳳凰之死/);
  assert.match(body('guo'), /30 and 31 January 1920[\s\S]*not the first to join the names/);
  assert.match(body('guo'), /按此鳥殆即中國所謂鳳凰[\s\S]*並非第一人/);
  cites('fenghuang', /山海經/);
  cites('han', /漢書/);
});

test('phoenix: burned people and Aboriginal witnesses are treated as people, with first aid, and no word mocks a believer', () => {
  const { html, body, cites } = lookup('phoenix.html');
  assert.match(body('burns'), /Nobody else should ask a burned person to be a phoenix/);
  assert.match(body('burns'), /cool running water for 20 minutes[\s\S]*do not use ice[\s\S]*call your local emergency number/);
  assert.match(body('burns'), /流動清水沖洗傷處 20 分鐘，切勿用冰[\s\S]*致電當地緊急電話/);
  assert.match(body('firehawks'), /rests on witnesses[\s\S]*received none that they could use/);
  assert.match(body('clement'), /do not rule on it/);
  assert.match(body('job'), /nothing against the faith/);
  cites('burns', /who\.int/);
  cites('burns', /nhs\.uk/);
  cites('firehawks', /10\.2993\/0278-0771-37\.4\.700/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|aborigine\b|迷信|無知|愚昧|荒謬|可笑|土著/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('fairies: the first wings are dated to 1714 and belong to sylphs, encounters stay claims, and who was first stays open', () => {
  const { body, cites } = lookup('fairies.html');
  for (const id of ['who-first', 'do-fairies-exist']) assert.equal(kindOf('fairies.html', id), 'open', id);
  for (const id of ['seers', 'blake-funeral', 'sligo', 'census']) assert.equal(kindOf('fairies.html', id), 'claimed', id);
  for (const id of ['portunes', 'shakespeare', 'kirk-lore', 'sylphs', 'yuren']) assert.equal(kindOf('fairies.html', id), 'lore', id);
  assert.match(body('shakespeare'), /never says that a fairy has a pair of its own/);
  // The counter-example to "Stothard, 1798", with its limit, and the wrong year that many pages repeat.
  assert.match(body('plates-1714'), /two small patterned wings[\s\S]*do not prove that anyone then drew a village fairy with wings/);
  assert.match(body('plates-1714'), /不能證明當時已有人把鄉間的仙子畫成有翼/);
  assert.match(body('sylphs'), /still missing from that version/);
  assert.match(body('sylphs'), /翅膀屬於 1714 年的增訂本/);
  assert.match(body('stothard'), /was not the first with wings/);
  assert.match(body('sligo'), /That is light, not a pair of wings/);
  assert.match(body('census'), /only a rough count[\s\S]*not a sample of everyone/);
  cites('plates-1714', /archive\.org\/details\/.*_1714$/);
  cites('sylphs', /gutenberg\.org\/ebooks\/9800/);
  cites('cottingley', /scienceandmediamuseum/);
});

// The Chinese word for fairy borrows 仙: the page keeps the winged immortals apart, and quotes the writer who doubted the pictures.
test('fairies: the Chinese immortals are another being, and their wings are older than Pope', () => {
  const { body, cites } = lookup('fairies.html');
  assert.match(body('yuren'), /are not fairies/);
  assert.match(body('yuren'), /中國的仙人不是英國的仙子/);
  assert.match(body('yuren'), /此虛圖也/);
  cites('yuren', /論衡/);
  cites('yuren', /楚辭/);
});

test('fairies: people called changelings are named as people, with a pointer to help, and no word mocks a believer', () => {
  const { html, body, cites } = lookup('fairies.html');
  assert.match(body('bridget-cleary'), /no fairy and no witch[\s\S]*you are not to blame[\s\S]*call your local emergency number/);
  assert.match(body('bridget-cleary'), /一位需要照顧的病人[\s\S]*錯不在你[\s\S]*致電當地緊急電話/);
  assert.match(body('children'), /They were their parents’ own children[\s\S]*talk to a doctor or nurse/);
  assert.match(body('children'), /他們就是父母的親生孩子[\s\S]*請向醫生或護士查詢/);
  assert.match(body('do-fairies-exist'), /do not rule on it/);
  cites('bridget-cleary', /nhs\.uk/);
  cites('children', /pitt\.edu/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|handicapped|retard|imbecil|迷信|無知|愚昧|荒謬|可笑|弱智|白痴/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('ghosts: the shroud and the white sheet are dated apart, encounters stay claims, and who was first stays open', () => {
  const { body, cites } = lookup('ghosts.html');
  for (const id of ['who-first', 'do-ghosts-exist']) assert.equal(kindOf('ghosts.html', id), 'open', id);
  for (const id of ['veal', 'hammersmith', 'brown-lady', 'widowed']) assert.equal(kindOf('ghosts.html', id), 'claimed', id);
  for (const id of ['samuel', 'romans', 'pranksters', 'map', 'hamlet', 'china', 'yulan']) assert.equal(kindOf('ghosts.html', id), 'lore', id);
  // The shroud of the 1180s and the limits of that text: a walking body, and no colour.
  assert.match(body('map'), /foul and ragged shroud[\s\S]*does not say that the cloth is white/);
  assert.match(body('map'), /沒有說布是白色/);
  assert.match(body('de-lisle'), /painted brown, not white/);
  assert.match(body('de-lisle'), /褐色，並非白色/);
  assert.match(body('scot'), /knave in a white sheete[\s\S]*earliest text we found/);
  // The counter-example to "the sheet came to the stage in the 19th century".
  assert.match(body('play-1599'), /The sheet was there much earlier[\s\S]*“foul”, not white/);
  assert.match(body('pranksters'), /black palls and skull-masks/);
  assert.match(body('who-first'), /We do not know/);
  cites('map', /denugiscurialiummrjames/);
  cites('scot', /gutenberg\.org\/ebooks\/60766/);
  cites('play-1599', /archive\.org/);
});

// Hong Kong readers know other ghosts: the page keeps them apart, and gives Wang Chong the question Cruikshank claimed.
test('ghosts: the Chinese ghosts wear red and armour, and Wang Chong asked first why ghosts are dressed', () => {
  const { body, cites } = lookup('ghosts.html');
  assert.match(body('china'), /keep them apart from European ghosts/);
  assert.match(body('china'), /朱衣冠[\s\S]*夢伯有介而行/);
  assert.match(body('naked'), /衣服無精神/);
  assert.match(body('naked'), /Wang Chong had asked it in China in the 1st century/);
  assert.match(body('yulan'), /we do not rule on it/);
  cites('china', /墨子/);
  cites('china', /左傳|春秋左氏傳/);
  cites('naked', /論衡/);
});

test('ghosts: the dead man in white, the people the Klan attacked and the bereaved are treated as people', () => {
  const { html, body, cites } = lookup('ghosts.html');
  assert.match(body('millwood'), /no ghost and no trickster[\s\S]*a man walking home/);
  assert.match(body('millwood'), /只是一個走路回家的人/);
  assert.match(body('klan'), /That is wrong[\s\S]*I did not believe it[\s\S]*not of ghosts/);
  assert.match(body('klan'), /並非事實[\s\S]*怕的卻不是鬼/);
  assert.match(body('widowed'), /do not rule on it[\s\S]*far from alone[\s\S]*to a doctor[\s\S]*call your local emergency number/);
  assert.match(body('widowed'), /不作判斷[\s\S]*絕不孤單[\s\S]*請教醫生[\s\S]*致電當地緊急電話/);
  assert.match(body('do-ghosts-exist'), /do not rule on it/);
  cites('klan', /splcenter\.org/);
  cites('widowed', /pubmed/);
  cites('widowed', /nhs\.uk/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|credulous|negro|迷信|無知|愚昧|荒謬|可笑/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('yeti: the dark hair and the white hair are dated apart, sightings stay claims, and who was first stays open', () => {
  const { body, cites } = lookup('yeti.html');
  for (const id of ['who-first', 'do-yetis-exist']) assert.equal(kindOf('yeti.html', id), 'open', id);
  for (const id of ['hodgson', 'tombazi', 'mingma', 'shennongjia']) assert.equal(kindOf('yeti.html', id), 'claimed', id);
  for (const id of ['waddell', 'tale-1921', 'porters-1936', 'sherpa', 'dorje', 'china']) assert.equal(kindOf('yeti.html', id), 'lore', id);
  assert.match(body('hodgson'), /covered with long dark hair, and had no tail[\s\S]*does not call it a yeti/);
  assert.match(body('hodgson'), /沒有稱牠為 yeti/);
  assert.match(body('sherpa'), /reddish-brown and black hair[\s\S]*below the snow line/);
  // The nearest older text to a white yeti gives white skin and no hair colour.
  assert.match(body('porters-1936'), /The skin is white\. The colour of the hair is not given/);
  assert.match(body('porters-1936'), /白的是皮膚，毛是甚麼顏色則沒有說/);
  // The counter-example to "the cartoon of 1961 turned it white", with the limits of the evidence.
  assert.match(body('man-beast'), /We found an earlier one[\s\S]*pale yellow would look the same[\s\S]*not seen a record from the makers/);
  assert.match(body('who-first'), /We do not know[\s\S]*we have not searched them/);
  cites('hodgson', /journalofasiatic18asia/);
  cites('sherpa', /2015\.149169/);
  cites('porters-1936', /2015\.54880/);
  cites('man-beast', /archive\.org\/details\/man-beast-1956/);
});

test('yeti: the DNA result covers nine samples and no more, and the Chinese wild man is kept apart', () => {
  const { body, cites } = lookup('yeti.html');
  assert.match(body('dna'), /Eight were from bears[\s\S]*from a dog[\s\S]*does not test every story/);
  assert.match(body('dna'), /並未檢驗每則故事/);
  assert.match(body('china'), /keep them apart from the yeti[\s\S]*黑身有毛/);
  assert.match(body('shennongjia'), /not a yeti[\s\S]*nothing conclusive/);
  cites('dna', /PMC5740279/);
  cites('china', /山海經/);
  cites('china', /本草綱目/);
});

test('yeti: Sherpas, the temple and the person whose finger was taken are treated with respect', () => {
  const { html, body, cites } = lookup('yeti.html');
  assert.match(body('dorje'), /living place of worship, and we do not rule/);
  assert.match(body('scalp'), /no reason to call it a fake/);
  assert.match(body('finger'), /He said that the lamas agreed\. Others say that he stole it[\s\S]*part of somebody’s body[\s\S]*no picture/);
  assert.match(body('finger'), /他說喇嘛同意；亦有人說是偷走[\s\S]*某個人的遺骸/);
  assert.match(body('bears'), /critically endangered/);
  cites('finger', /traffickingculture\.org/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|credulous|coolie|filthy|dirty|迷信|無知|愚昧|荒謬|可笑|野蠻|骯髒/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('zombies: the hunger is dated piece by piece, encounters stay claims, and who was first stays open', () => {
  const { html, body, cites } = lookup('zombies.html');
  for (const id of ['who-first', 'do-zombies-exist']) assert.equal(kindOf('zombies.html', id), 'open', id);
  for (const id of ['cyrillia', 'cane-field', 'ennery', 'narcisse']) assert.equal(kindOf('zombies.html', id), 'claimed', id);
  for (const id of ['ishtar', 'martinique', 'salt', 'wandering-soul', 'china-brains', 'jiangshi']) assert.equal(kindOf('zombies.html', id), 'lore', id);
  // The counter-example to "the film of 1968 made zombies hungry", with the limit that this zombi is no corpse.
  assert.match(body('martinique'), /will gobble thee up[\s\S]*this zombi is not a walking corpse/);
  assert.match(body('martinique'), /這種 zombi 並非行屍/);
  assert.match(body('salt'), /must never be permitted to taste salt or meat/);
  assert.match(body('comic-1953'), /human flesh[\s\S]*Two limits[\s\S]*a living man in make-up/);
  assert.match(body('comic-1953'), /化了妝的活人/);
  assert.match(body('night'), /the word zombie is not in it[\s\S]*did not invent a corpse that eats/);
  assert.match(body('who-first'), /We do not know[\s\S]*We searched only a little/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /usually named as the start[\s\S]*1890/);
  cites('martinique', /gutenberg\.org\/ebooks\/6381/);
  cites('salt', /magicisland00seab/);
  cites('word-1697', /lezombidugrandp/);
  cites('night', /NightOfTheLivingDead/);
});

test('zombies: Chinese corpses are kept apart, and the brains of 1791 are not said to be eaten', () => {
  const { body, cites } = lookup('zombies.html');
  assert.match(body('china-brains'), /does not say that she ate them[\s\S]*not a zombie, and we found no link/);
  assert.match(body('china-brains'), /腦破漿空而死[\s\S]*原文沒有說她吃腦/);
  assert.match(body('jiangshi'), /we keep it apart from the zombie[\s\S]*食人小兒/);
  cites('china-brains', /夜譚隨錄/);
  cites('jiangshi', /gutenberg\.org\/ebooks\/25245/);
});

test('zombies: patients, Vodou and forced labour are treated with respect, and the poison stays disputed', () => {
  const { html, body, cites } = lookup('zombies.html');
  assert.match(body('patient'), /X-ray showed no old fracture[\s\S]*We do not show it\. She was a patient/);
  assert.match(body('patient'), /她是病人/);
  assert.match(body('vodou'), /living faith, and we do not rule on it/);
  assert.match(body('vodou'), /不對其信仰作判斷/);
  assert.match(body('lancet'), /two of them were not the relatives[\s\S]*not the paper itself/);
  assert.match(body('narcisse'), /rests on his word and on the family/);
  assert.match(body('h-stranger'), /the drug is disputed/);
  cites('patient', /Mars-1945/);
  cites('h-stranger', /pubmed\.ncbi\.nlm\.nih\.gov\/3775790/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, '');
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|credulous|hysteria|idiot|demented|lunatic|negro|迷信|無知|愚昧|荒謬|可笑|野蠻|白痴|瘋子|歇斯底里/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('nessie: the neck is dated piece by piece, sightings stay claims, and who was first stays open', () => {
  const { html, body, cites } = lookup('nessie.html');
  for (const id of ['first-neck', 'does-nessie-exist']) assert.equal(kindOf('nessie.html', id), 'open', id);
  for (const id of ['swan-neck', 'valhalla', 'stiell', 'spicer', 'cormorants']) assert.equal(kindOf('nessie.html', id), 'claimed', id);
  for (const id of ['columba', 'water-horse', 'tianchi']) assert.equal(kindOf('nessie.html', id), 'lore', id);
  assert.match(body('courier-may'), /its body resembling that of a whale[\s\S]*There is no neck in the report/);
  assert.match(body('courier-may'), /身軀如鯨[\s\S]*報道沒有提及頸/);
  assert.match(body('spicer'), /oldest printed report we found/);
  // The counter-example to "the neck was born in 1933", with the limit that it was at sea.
  assert.match(body('swan-neck'), /neck moving like that of a swan[\s\S]*known at sea/);
  assert.match(body('kong'), /Nobody wrote down whether Spicer saw the film before his drive or after it/);
  assert.match(body('surgeon'), /toy submarine[\s\S]*did not invent the long neck/);
  assert.match(body('counted'), /Only about 20%/);
  assert.match(body('stiell'), /We do not think that he lied[\s\S]*first written down/);
  assert.match(body('first-neck'), /We did not search the Highland newspapers before 1933 ourselves/);
  cites('courier-may', /inverness-courier\.co\.uk/);
  cites('columba', /fordham\.edu/);
  cites('swan-neck', /greatseaserpenth00oude/);
  cites('surgeon', /pbs\.org/);
});

test('nessie: the Chinese lake dragon is kept apart, and the DNA study keeps its limit', () => {
  const { body, cites } = lookup('nessie.html');
  assert.match(body('tianchi'), /We keep it apart from Nessie[\s\S]*as others quote it, not in the book itself/);
  assert.match(body('tianchi'), /長頸多鬚[\s\S]*並非原書/);
  assert.match(body('dna'), /does not show a giant eel[\s\S]*something could have been missed/);
  assert.match(body('dna'), /不證明有巨鰻[\s\S]*或有遺漏/);
  cites('dna', /cordis\.europa\.eu/);
});

test('nessie: witnesses, a living belief and a dead man are treated with respect', () => {
  const { html, body, cites } = lookup('nessie.html');
  assert.match(body('laughed'), /Nobody has shown that he lied/);
  assert.match(body('okanagan'), /living belief, and we do not rule on it[\s\S]*do not count him among the monsters/);
  assert.match(body('okanagan'), /我們不作判斷，亦不把他列為怪物/);
  assert.match(body('cobb'), /Nothing points to an animal/);
  assert.match(body('police'), /It is not evidence of an animal/);
  cites('okanagan', /learn\.syilx\.org/);
  cites('police', /scottisharchivesforschools\.org/);
  const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<p class="src">.*<\/p>/g, '').replace(/<[^>]+>/g, ''); // a cited book title is not our wording
  assert.doesNotMatch(text, /superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|credulous|hysteria|delusion|drunk|debunk|\bmyths?\b|迷信|無知|愚昧|荒謬|可笑|野蠻|幻覺|歇斯底里/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('leprechauns: the coat is dated book by book, sightings stay claims, and who was first stays open', () => {
  const { html, body, cites } = lookup('leprechauns.html');
  for (const id of ['first-green', 'do-leprechauns-exist']) assert.equal(kindOf('leprechauns.html', id), 'open', id);
  for (const id of ['molly', 'liverpool', 'carlingford', 'crichton']) assert.equal(kindOf('leprechauns.html', id), 'claimed', id);
  for (const id of ['water', 'scarlet', 'wilde', 'hewen']) assert.equal(kindOf('leprechauns.html', id), 'lore', id);
  assert.match(body('croker-1825'), /drab-coloured coat with big buttons[\s\S]*We found no green coat on him in this book/);
  assert.match(body('grimm-1826'), /erbsenfarbigen Rock[\s\S]*That was not green[\s\S]*pale buff/);
  assert.match(body('grimm-1826'), /豌豆色[\s\S]*並非綠色/);
  assert.match(body('croker-1828'), /pea-green coat is adorned with large buttons[\s\S]*oldest green coat on a leprechaun that we found/);
  // The counter-example to "red until the twentieth century", and the corrected date of the red coat.
  assert.match(body('copies'), /green coat of antique cut[\s\S]*long before the greeting cards/);
  assert.match(body('lover-1834'), /searched a scan of the 1831 book and did not find the word[\s\S]*printed in 1834/);
  assert.match(body('first-green'), /cannot say that it was the first[\s\S]*did not search newspapers/);
  assert.match(body('first-green'), /不能斷言是首次/);
  cites('croker-1825', /fairylegendsand00crokgoog/);
  cites('grimm-1826', /11257161bsb/);
  cites('grimm-1826', /dwds\.de\/wb\/dwb/);
  cites('croker-1828', /fairylegendstrad03crok/);
  cites('lover-1834', /legendsandstori02lovegoog/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /seems to have come from a translation/);
});

test('leprechauns: the translation slip is our own hypothesis, and the Chinese tale is kept apart', () => {
  const { body, cites } = lookup('leprechauns.html');
  assert.equal(kindOf('leprechauns.html', 'h-translation'), 'hypothesis');
  assert.match(body('h-translation'), /may have chosen green on purpose[\s\S]*our own reading of the pages/);
  assert.match(body('h-translation'), /是我們對照原頁所得/);
  assert.match(body('hewen'), /we do not call the coins green[\s\S]*We keep them apart from the leprechaun/);
  assert.match(body('hewen'), /不能逕稱綠衣[\s\S]*分開處理/);
  cites('hewen', /太平廣記/);
});

test('leprechauns: the Irish, people with dwarfism and the neighbours in Crichton are treated with respect', () => {
  const { html, body, cites } = lookup('leprechauns.html');
  assert.match(body('caricature'), /do not show it: it is a slander, not a likeness/);
  assert.match(body('dwarfism'), /is still not a costume/);
  assert.match(body('dwarfism'), /並不是戲服/);
  assert.match(body('neighbours'), /We repeat no jokes about them/);
  assert.match(body('eu-law'), /The otter is there\. The leprechaun is not/);
  cites('dwarfism', /blogs\.lse\.ac\.uk/);
  cites('eu-law', /eur-lex\.europa\.eu/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  const text = main.replace(/<p class="src">.*<\/p>/g, '').replace(/<[^>]+>/g, ''); // a cited book title is not our wording
  assert.doesNotMatch(text, /midget|crackhead|superstiti|primitive|savage|ignoran|gullible|ridiculous|absurd|silly|credulous|hysteria|delusion|drunk|debunk|\bmyths?\b|迷信|無知|愚昧|荒謬|可笑|野蠻|幻覺|歇斯底里|矮人/i);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('genies: the count is dated page by page, sightings stay claims, and who was first stays open', () => {
  const { html, body, cites } = lookup('genies.html');
  for (const id of ['who-first', 'do-genies-exist']) assert.equal(kindOf('genies.html', id), 'open', id);
  for (const id of ['cook', 'lawsuit']) assert.equal(kindOf('genies.html', id), 'claimed', id);
  for (const id of ['quran', 'jars', 'she-devil', 'folet', 'fisherman', 'aladdin', 'gourd']) assert.equal(kindOf('genies.html', id), 'lore', id);
  assert.match(body('fisherman'), /a promise that ran out[\s\S]*The fisherman gets no wish/);
  assert.match(body('fisherman'), /漁夫沒有得到任何願望/);
  assert.match(body('aladdin'), /Nobody counts[\s\S]*There is one refusal/);
  assert.match(body('galland'), /every day three requests[\s\S]*Three a day is not three in all/);
  assert.match(body('cairo'), /We have not read its Arabic/);
  // The counter-example to "a film of 1940 made the rule".
  assert.match(body('harpers'), /19 January 1861[\s\S]*They only give THREE WISHES[\s\S]*it is probably older than this page/);
  assert.match(body('harpers'), /規矩很可能比這一頁更早/);
  assert.match(body('bagdad'), /The pages above are older/);
  assert.match(body('who-first'), /oldest plain statement that we found[\s\S]*did not search stage plays/);
  cites('harpers', /sim_harpers-weekly_1861-01-19/);
  cites('ring-boys', /withmyfriendstal00mattiala/);
  cites('ring-limit', /colliers-the-national-weekly_1909-07-10/);
  cites('she-devil', /researchesrespec00comp/);
  cites('fisherman', /gutenberg\.org\/ebooks\/34206/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /January 1861/);
});

test('genies: jinn belong to a living faith, which the page describes and never rules on, and the Chinese tale is kept apart', () => {
  const { html, body, cites } = lookup('genies.html');
  assert.match(html, /We do not rule on whether a belief is true/);
  assert.match(html, /不判斷信仰的真假/);
  assert.match(body('do-genies-exist'), /a matter of faith, and we do not rule on it/);
  assert.match(body('gourd'), /we keep them apart/);
  assert.match(body('gourd'), /分開處理/);
  cites('quran', /quran\.com/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<p class="src">.*<\/p>/g, ''); // a cited title is not our wording
  assert.doesNotMatch(main, /(jinn|genies) (do not|don.t|really|truly|actually|clearly) exist|no such thing|superstiti|debunk|delusion|hallucinat|ridiculous|absurd|laughable|gullible|credulous|primitive|savage|ignoran|silly|\bmyths?\b/i);
  assert.doesNotMatch(main, /精靈(並|根本|其實)?不存在|精靈(確實|真的|的確)存在|迷信|幻覺|荒謬|可笑|無知|愚昧|幼稚|野蠻|神話/);
  assert.doesNotMatch(main, /\bsummon|\binvoke|incantation|recite|\bspells?\b|召喚|咒語|施法/i);
});

test('genies: patients are sent to a doctor, and the people who were hurt or cheated are treated with respect', () => {
  const { html, body, cites } = lookup('genies.html');
  for (const re of [/please see a doctor/, /請看醫生/, /should not replace it/, /不應取代治療/]) assert.match(body('patients'), re);
  cites('patients', /cambridge\.org/);
  assert.match(body('harm'), /no basis in ordinary Muslim practice/);
  assert.doesNotMatch(html.replace(/<p class="src">.*<\/p>/g, ''), /Metwally|Wilson|Laeek|Khan/);
  assert.match(body('lamp-fraud'), /we do not laugh at him/);
  assert.match(body('diyab'), /Hanna Diyab/);
  assert.doesNotMatch(html.slice(html.indexOf('<main'), html.indexOf('</main>')), /<(img|picture|svg|video)\b/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('trolls: what the sun does is dated text by text, and the swap of endings is shown against its original', () => {
  const { html, body, cites } = lookup('trolls.html');
  for (const id of ['who-first', 'do-trolls-exist']) assert.equal(kindOf('trolls.html', id), 'open', id);
  for (const id of ['asbjorn', 'sven']) assert.equal(kindOf('trolls.html', id), 'claimed', id);
  for (const id of ['bragi', 'alviss', 'hrimgerd', 'bardardal', 'night-trolls', 'hestmannen', 'olaf', 'goats', 'waiting-stone']) assert.equal(kindOf('trolls.html', id), 'lore', id);
  // The poems are quoted for what they say, not for what editors add.
  assert.match(body('bragi'), /does not fear the sun; she eats it/);
  assert.match(body('alviss'), /It does not say what happens to him[\s\S]*a dwarf, not a troll/);
  assert.match(body('alviss'), /並無交代他的下場/);
  assert.match(body('hrimgerd'), /1270s[\s\S]*these lines do not call her a troll/);
  assert.match(body('bardardal'), /Grettir says that she leapt[\s\S]*in the likeness of a woman/);
  assert.match(body('goats'), /never mentions the sun/);
  assert.match(body('olaf'), /not daylight/);
  // In the best-known Norwegian tales they burst; the stone in "East of the Sun" came in 1912.
  assert.match(body('burst'), /sprakk[\s\S]*He does not say stone/);
  assert.match(body('retold'), /There is no sunrise[\s\S]*1912[\s\S]*the whole pack of trolls turned to stone/);
  assert.match(body('retold'), /全無日出/);
  assert.match(body('h-merge'), /does not say why she changed it[\s\S]*does not prove a general drift/);
  assert.match(body('who-first'), /oldest text we found[\s\S]*Several searches failed/);
  cites('burst', /gutenberg\.org\/ebooks\/8933/);
  cites('retold', /eastosunwestomoo00thor_0/);
  cites('retold', /no\.wikisource\.org/);
  cites('one-kind', /Islenzkarthjodso/);
  cites('oxonian', /TheOxonianinIcel/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /Not always[\s\S]*They burst/);
});

test('trolls: the condemned, the child and the farmhand are treated with respect, and the Chinese tale is kept apart', () => {
  const { html, body, cites } = lookup('trolls.html');
  assert.match(body('vardo'), /ninety-one people[\s\S]*Sámi[\s\S]*They were not trolls or witches/);
  assert.match(body('vardo'), /不是山妖，也不是女巫/);
  cites('vardo', /snl\.no/);
  assert.match(body('changeling'), /nobody’s exchange[\s\S]*please see a doctor/);
  assert.match(body('changeling'), /請看醫生/);
  cites('changeling', /pitt\.edu/);
  assert.match(body('sven'), /not a troll by name[\s\S]*is not confirmed[\s\S]*We do not laugh at him/);
  assert.match(body('waiting-stone'), /we keep them apart/);
  assert.match(body('waiting-stone'), /分開處理/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|delusion|hallucinat|ridiculous|gullible|primitive|savage|ignoran|deformed|\bLapp/i);
  assert.doesNotMatch(main, /迷信|幻覺|荒謬|可笑|無知|愚昧|野蠻|畸形/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('medusa: the curse is dated text by text, and what each text leaves out is said', () => {
  const { html, body, cites } = lookup('medusa.html');
  for (const id of ['who-first', 'do-gorgons-exist']) assert.equal(kindOf('medusa.html', id), 'open', id);
  for (const id of ['marius', 'hanno', 'procles']) assert.equal(kindOf('medusa.html', id), 'claimed', id);
  for (const id of ['homer', 'hesiod', 'pindar', 'ovid', 'apollodorus', 'pausanias', 'cunliu']) assert.equal(kindOf('medusa.html', id), 'lore', id);
  assert.match(body('hesiod'), /no temple, no angry goddess and no change of shape/);
  assert.match(body('hesiod'), /沒有神廟/);
  assert.match(body('pindar'), /beautiful and snake-haired at once/);
  assert.match(body('ovid'), /oldest text we found[\s\S]*does not call her a priestess/);
  assert.match(body('ovid'), /沒有稱她為女祭司/);
  cites('ovid', /thelatinlibrary\.com/);
  // A translation that turned the assault into love is shown against the Latin.
  assert.match(body('softened'), /vitiasse[\s\S]*deflowered her[\s\S]*attained her love[\s\S]*The Latin does not say so/);
  cites('softened', /gutenberg\.org\/ebooks\/21765/);
  // The priestess rests on a narrow search, and the page says so.
  assert.match(body('priestess'), /1981[\s\S]*only as search extracts[\s\S]*Older examples may well exist/);
  assert.match(body('priestess'), /更早的例子很可能存在/);
  assert.match(body('h-ovid'), /He may be repeating an older tale/);
  assert.match(body('who-first'), /Several searches of scanned books failed/);
  cites('jar', /metmuseum\.org/);
  assert.match(body('cunliu'), /we keep them apart/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /No\.[\s\S]*in the texts we found/);
});

test('medusa: survivors and patients are pointed to help, and no word blames or describes', () => {
  const { html, body, cites } = lookup('medusa.html');
  assert.match(body('survivors'), /it was not your fault/);
  assert.match(body('survivors'), /這不是你的錯/);
  cites('survivors', /nhs\.uk/);
  assert.match(body('caput'), /please see a doctor soon[\s\S]*emergency number/);
  assert.match(body('caput'), /請盡快看醫生[\s\S]*緊急電話/);
  cites('caput', /nhs\.uk/);
  assert.match(body('procles'), /a person taken from home/);
  assert.match(body('hanno'), /If they were people, this is a report of a killing/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /seduc|ravish|superstiti|debunk|ridiculous|gullible|primitive|savage/i);
  assert.doesNotMatch(main, /勾引|誘惑|迷信|荒謬|可笑|無知|愚昧|野蠻/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('golem: the tale is dated text by text, and Prague enters late', () => {
  const { html, body, cites } = lookup('golem.html');
  for (const id of ['who-first', 'in-the-attic', 'did-he-make-it']) assert.equal(kindOf('golem.html', id), 'open', id);
  for (const id of ['emden', 'landau', 'schneersohn', 'new']) assert.equal(kindOf('golem.html', id), 'claimed', id);
  for (const id of ['psalm', 'rava', 'chelm', 'grimm', 'kohn', 'auerbach', 'yanshi']) assert.equal(kindOf('golem.html', id), 'lore', id);
  assert.match(body('chelm'), /1674[\s\S]*Elijah of Chełm, in Poland/);
  assert.match(body('grimm'), /names no rabbi and no city/);
  assert.match(body('grimm'), /更無布拉格/);
  cites('grimm', /archive\.org/);
  // The servant of 1834 is not the guardian of 1909.
  assert.match(body('kohn'), /oldest text we found[\s\S]*the golem defends nobody/);
  assert.match(body('kohn'), /沒有保護任何人/);
  cites('kohn', /projekt-gutenberg\.org/);
  assert.match(body('rosenberg'), /Rosenberg wrote it himself[\s\S]*early printed tales never speak of it/);
  assert.match(body('copied'), /not always two witnesses/);
  assert.match(body('yanshi'), /we keep them apart/);
  // The limits of the search are said.
  assert.match(body('who-first'), /Our search was narrow[\s\S]*only in search extracts[\s\S]*modern edition/);
  assert.match(body('who-first'), /搜尋範圍有限/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /no sign of it from his own time[\s\S]*oldest text we found/);
});

test('golem: a living faith is respected, and the accusation is called false in both languages', () => {
  const { html, body, cites } = lookup('golem.html');
  assert.match(body('did-he-make-it'), /Silence is not proof[\s\S]*we do not rule on a belief/);
  assert.match(body('did-he-make-it'), /不對信仰作出判斷/);
  assert.match(body('rosenberg'), /a false and deadly accusation/);
  assert.match(body('rosenberg'), /致命誣告/);
  assert.match(body('accused'), /It was never true/);
  assert.match(body('accused'), /從來不是事實/);
  cites('accused', /ushmm\.org/);
  cites('names', /jewishmuseum\.cz/);
  assert.match(body('in-the-attic'), /do not try to climb it/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|ridiculous|gullible|primitive|delusion|\bmyths?\b/i);
  assert.doesNotMatch(main, /迷信|荒謬|可笑|無知|愚昧|神話/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('cyclops: the elephant skull is dated to 1914, and no ancient text is claimed for it', () => {
  const { html, body, cites } = lookup('cyclops.html');
  for (const id of ['who-first', 'empedocles-source', 'which-first', 'did-one-live']) assert.equal(kindOf('cyclops.html', id), 'open', id);
  for (const id of ['trapani', 'malta', 'sermon', 'columbus']) assert.equal(kindOf('cyclops.html', id), 'claimed', id);
  for (const id of ['homer', 'hesiod', 'arimaspians', 'euripides', 'servius', 'tale', 'yimuguo']) assert.equal(kindOf('cyclops.html', id), 'lore', id);
  assert.equal(kindOf('cyclops.html', 'h-elephant'), 'hypothesis');
  assert.match(body('homer'), /never says outright that he has only one[\s\S]*does not name the land as Sicily/);
  assert.match(body('homer'), /從未明言他只有一隻/);
  assert.match(body('abel'), /in 1914[\s\S]*Elephas mnaidriensis/);
  cites('abel', /archive\.org/);
  // The witness: older than Abel, a hippopotamus at first, and without a text.
  assert.match(body('empedocles'), /quotes no text[\s\S]*Abel did not write that[\s\S]*35 years earlier[\s\S]*1879[\s\S]*hippopotamus, not elephant/);
  assert.match(body('empedocles'), /河馬骨，不是象骨/);
  cites('empedocles', /wikisource\.org/);
  assert.match(body('trapani'), /nobody mentions a single eye hole/);
  assert.match(body('sermon'), /It is a forgery/);
  assert.match(body('yimuguo'), /we keep them apart/);
  assert.match(body('h-elephant'), /no ancient text that links a Cyclops with bones/);
  assert.match(body('who-first'), /oldest we found[\s\S]*Our search was narrow/);
  assert.match(body('who-first'), /搜尋範圍有限/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /nobody has shown it[\s\S]*oldest text we found[\s\S]*1914/);
});

test('cyclops: families and the Kalinago are treated as people, in both languages and without pictures', () => {
  const { html, body, cites } = lookup('cyclops.html');
  assert.match(body('babies'), /not a sign, a punishment or a monster\. It is a baby/);
  assert.match(body('babies'), /更不是怪物，而是一個嬰兒/);
  assert.match(body('babies'), /a doctor or a genetic counsellor/);
  assert.match(body('babies'), /醫生或遺傳輔導員/);
  cites('babies', /medlineplus\.gov/);
  assert.match(body('kalinago'), /1547[\s\S]*still debated[\s\S]*still here/);
  cites('kalinago', /cambridge\.org/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /deform|freak|superstiti|debunk|ridiculous|gullible|primitive|savage/i);
  assert.doesNotMatch(main, /畸胎|怪胎|迷信|荒謬|可笑|無知|愚昧|野蠻/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('basilisk: the old books have a weasel, and each mirror is dated without overclaiming', () => {
  const { html, body, cites } = lookup('basilisk.html');
  for (const id of ['who-first', 'song-or-shield', 'warsaw-what', 'did-one-live']) assert.equal(kindOf('basilisk.html', id), 'open', id);
  for (const id of ['pergamum', 'warsaw', 'england', 'vienna']) assert.equal(kindOf('basilisk.html', id), 'claimed', id);
  for (const id of ['pliny', 'after-pliny', 'scripture', 'first-look', 'baopuzi']) assert.equal(kindOf('basilisk.html', id), 'lore', id);
  assert.match(body('pliny'), /weasel[\s\S]*Pliny has no mirror/);
  assert.match(body('pliny'), /沒有提到鏡子/);
  cites('pliny', /penelope\.uchicago\.edu/);
  // The oldest killing mirror is not yet a basilisk's.
  assert.match(body('stone-book'), /middle of the 9th century[\s\S]*does not call them basilisks/);
  assert.match(body('stone-book'), /並未稱為 basilisk/);
  cites('stone-book', /archive\.org/);
  assert.match(body('love-song'), /1190 and 1221[\s\S]*may be the oldest[\s\S]*no exact date/);
  assert.match(body('love-song'), /沒有確切年份/);
  assert.match(body('alexander'), /1218 to 1236/);
  assert.match(body('glass'), /no reflection in this version/);
  assert.match(body('baopuzi'), /it does not kill[\s\S]*we keep them apart/);
  assert.match(body('h-cobra'), /does not explain the mirror/);
  assert.match(body('who-first'), /We do not know[\s\S]*Our search was narrow/);
  assert.match(body('who-first'), /搜尋範圍有限/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /<span data-en>No\.[\s\S]*a weasel kills it[\s\S]*does not call them basilisks[\s\S]*oldest texts we found/);
});

test('basilisk: in the Warsaw report no mirror kills, and the legend of 1925 is told apart from it', () => {
  const { body, cites } = lookup('basilisk.html');
  assert.match(body('warsaw'), /never says that the mirrors killed it[\s\S]*1605[\s\S]*have not seen it/);
  assert.match(body('warsaw'), /從未說牠死於鏡子/);
  cites('warsaw', /unnaturalhistory01golduoft/);
  assert.match(body('warsaw-1925'), /children come out alive[\s\S]*In the older account the children are dead/);
  assert.match(body('warsaw-1925'), /孩童已死/);
  cites('warsaw-1925', /pl\.wikisource\.org/);
  assert.match(body('vienna'), /We have not found one/);
});

test('basilisk: the dead, women and Jews are treated as people, and the advice keeps a rescuer out', () => {
  const { html, body, cites } = lookup('basilisk.html');
  assert.match(body('cellar'), /do not go in\. Call the emergency number/);
  assert.match(body('cellar'), /切勿入內，應立即致電緊急電話/);
  cites('cellar', /cdc\.gov/);
  assert.match(body('likened'), /It is false[\s\S]*slander on real people[\s\S]*do not repeat his words/);
  assert.match(body('likened'), /此說並不屬實[\s\S]*誣衊/);
  cites('likened', /who\.int/);
  assert.match(body('scripture'), /we do not rule on it/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|ridiculous|gullible|primitive|savage|unclean/i);
  assert.doesNotMatch(main, /迷信|荒謬|可笑|無知|愚昧|野蠻|不潔/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('pegasus: Bellerophon rides in the old books, and each text that mounts Perseus is dated without overclaiming', () => {
  const { html, body, cites } = lookup('pegasus.html');
  for (const id of ['who-first', 'ovid-meant', 'clay-which', 'did-one-live']) assert.equal(kindOf('pegasus.html', id), 'open', id);
  for (const id of ['ethiopia', 'horse-ears', 'new-jersey']) assert.equal(kindOf('pegasus.html', id), 'claimed', id);
  for (const id of ['hesiod', 'bellerophon', 'sandals', 'two-flyers', 'tianma']) assert.equal(kindOf('pegasus.html', id), 'lore', id);
  assert.match(body('hesiod'), /does not wait for him[\s\S]*Bellerophon/);
  assert.match(body('sandals'), /winged sandals[\s\S]*does not put Perseus on his back[\s\S]*no horse is there/);
  assert.match(body('sandals'), /沒有讓柏修斯騎上去/);
  cites('sandals', /ovid\.met4/);
  // The two ancient witnesses against the short answer are told, each with its limit.
  assert.match(body('clay-horse'), /The horse has no wings[\s\S]*have not seen the relief itself/);
  assert.match(body('clay-horse'), /這匹馬沒有翅膀[\s\S]*未曾親見浮雕/);
  assert.match(body('ovid-line'), /poets made up[\s\S]*only ancient text that Hannig accepted/);
  assert.match(body('ovid-line'), /只此一行/);
  cites('ovid-line', /ovid\.amor3/);
  assert.match(body('one-name'), /875 and 1075[\s\S]*who is also Perseus/);
  assert.match(body('bersuire'), /oldest text we found[\s\S]*printing of 1515[\s\S]*rests on Wikipedia/);
  assert.match(body('bersuire'), /依據維基百科/);
  assert.match(body('boccaccio'), /before her head is cut off/);
  assert.match(body('tianma'), /we keep them apart/);
  assert.match(body('who-first'), /We do not know[\s\S]*Our search was narrow/);
  assert.match(body('who-first'), /搜尋範圍有限/);
  assert.match(body('ovid-meant'), /leave the question open/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /<span data-en>Mostly no\.[\s\S]*Bellerophon[\s\S]*one line of the Roman poet Ovid[\s\S]*horse without wings[\s\S]*<span data-zh>大致沒有。[\s\S]*貝勒羅豐[\s\S]*奧維德有一行詩[\s\S]*無翼的馬/);
});

test('pegasus: Andromeda and the peoples south of Egypt are treated as people, in both languages', () => {
  const { html, body, cites } = lookup('pegasus.html');
  assert.match(body('andromeda'), /dark with the colour of her homeland[\s\S]*That was prejudice, and it was wrong/);
  assert.match(body('andromeda'), /那是偏見，而且是錯的/);
  cites('andromeda', /ovid\.her15/);
  cites('andromeda', /bbc\.com/);
  assert.match(body('aethiopia'), /repeating hearsay\. Real people lived there[\s\S]*do not repeat what such books said/);
  assert.match(body('aethiopia'), /真實的人[\s\S]*不予轉述/);
  assert.match(body('new-jersey'), /faked some of the prints/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|ridiculous|gullible|primitive|savage|whitewash|noseless/i);
  assert.doesNotMatch(main, /迷信|荒謬|可笑|無知|愚昧|野蠻|黑鬼/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('hydra: each text keeps its own number of new heads, and the oldest "two" is dated without overclaiming', () => {
  const { html, body, cites } = lookup('hydra.html');
  for (const id of ['who-first', 'euripides-word', 'fire-on-vase', 'did-one-live']) assert.equal(kindOf('hydra.html', id), 'open', id);
  for (const id of ['two-headed-snake', 'venice', 'hamburg']) assert.equal(kindOf('hydra.html', id), 'claimed', id);
  for (const id of ['hesiod', 'library', 'hyginus', 'servius', 'xiangliu']) assert.equal(kindOf('hydra.html', id), 'lore', id);
  for (const id of ['h-springs', 'h-fort', 'h-brood', 'h-east']) assert.equal(kindOf('hydra.html', id), 'hypothesis', id);
  assert.match(body('hesiod'), /unpitying sword[\s\S]*no head that grows back, and no fire/);
  assert.match(body('hesiod'), /沒有斷頭重生，也沒有火/);
  assert.match(body('servius'), /one head was cut off, three grew[\s\S]*斬去一個頭，便長出三個/);
  assert.match(body('euripides'), /power to grow again[\s\S]*does not say that two come for one/);
  assert.match(body('euripides'), /沒有說斬一生二/);
  assert.match(body('plato'), /Many, not two[\s\S]*不是「兩個」/);
  assert.match(body('palaephatus'), /oldest text we found with the number two[\s\S]*date are uncertain[\s\S]*from Wikipedia[\s\S]*somebody said it before him/);
  assert.match(body('palaephatus'), /依據維基百科/);
  cites('palaephatus', /tlg1553/);
  assert.match(body('trembley'), /seven new ones: one for each, not two/);
  assert.match(body('trembley'), /斬一生一，不是生二/);
  cites('trembley', /mmoirespourservi01trem/);
  assert.match(body('comic-1965'), /Cut off a limb[\s\S]*rests on Wikipedia/);
  assert.match(body('xiangliu'), /We keep them apart/);
  assert.match(body('who-first'), /We do not know[\s\S]*Our search was narrow[\s\S]*搜尋範圍有限/);
  assert.match(body('euripides-word'), /Wikipedia, which cites Ogden[\s\S]*We leave it open/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /<span data-en>No, not always\.[\s\S]*no head grows back[\s\S]*“many”[\s\S]*has three[\s\S]*one head for one[\s\S]*<span data-zh>並非一向如此。[\s\S]*沒有一個頭重生[\s\S]*「許多」[\s\S]*三個[\s\S]*只長一頭/);
});

test('hydra: people who were called a Hydra are treated as people, in both languages', () => {
  const { html, body, cites } = lookup('hydra.html');
  assert.match(body('saramaka'), /They were not a monster\. They were men, women and children[\s\S]*live in Suriname today/);
  assert.match(body('saramaka'), /他們不是怪物[\s\S]*今天仍居於蘇里南/);
  cites('saramaka', /many-headed-hydra/);
  assert.match(body('multitude'), /We do not use it that way[\s\S]*我們不這樣使用它/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|ridiculous|laughable|gullible|primitive|savage|runaway/i);
  assert.doesNotMatch(main, /迷信|荒謬|可笑|無知|愚昧|野蠻|黑奴/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('sphinx: the ancient riddle has no time of day, and the oldest "morning, noon and evening" is dated without overclaiming', () => {
  const { html, body, cites } = lookup('sphinx.html');
  for (const id of ['who-first', 'oldest-riddle', 'did-one-live']) assert.equal(kindOf('sphinx.html', id), 'open', id);
  for (const id of ['thutmose', 'pliny', 'philostorgius']) assert.equal(kindOf('sphinx.html', id), 'claimed', id);
  for (const id of ['hesiod', 'asclepiades', 'diodorus', 'two-sisters', 'french-devil', 'mafu']) assert.equal(kindOf('sphinx.html', id), 'lore', id);
  for (const id of ['h-evening', 'h-spoken', 'h-name', 'h-pirate']) assert.equal(kindOf('sphinx.html', id), 'hypothesis', id);
  assert.match(body('hesiod'), /does not say that she asks anything[\s\S]*沒有說她問過甚麼/);
  assert.match(body('asclepiades'), /No time of day is named[\s\S]*沒有提及時辰/);
  assert.match(body('diodorus'), /Neither says morning, noon or evening[\s\S]*都沒有說早晨、中午或黃昏/);
  cites('asclepiades', /tlg0008/);
  // The one ancient riddle that does have day and night is told, and kept apart.
  assert.match(body('two-sisters'), /in a different riddle[\s\S]*屬另一則謎語/);
  assert.match(body('despauterius'), /oldest text we found[\s\S]*mane quadrupes, meridie bipes, vespere tripes[\s\S]*1531 and 1537[\s\S]*rests on Wikipedia[\s\S]*not seen a printing from his lifetime/);
  assert.match(body('despauterius'), /依據維基百科[\s\S]*未曾得見/);
  cites('despauterius', /bub_gb_YV2bsd1iDKAC/);
  assert.match(body('gautruche'), /Older English books may well have it/);
  assert.match(body('french-devil'), /on four feet “like a bear”, then on three, then on two, then on three, and at last on four/);
  assert.match(body('mafu'), /we keep them apart/);
  assert.match(body('philostorgius'), /his own conclusion[\s\S]*他自己的推論/);
  assert.match(body('mandrill'), /does not prove[\s\S]*不能證明/);
  assert.match(body('who-first'), /We do not know[\s\S]*Our search was narrow[\s\S]*搜尋範圍有限/);
  assert.match(html.slice(html.indexOf('class="lede"'), html.indexOf('id="labels"')), /<span data-en>Not in the ancient texts we read\.[\s\S]*only counts feet[\s\S]*oldest book we found[\s\S]*died in 1520[\s\S]*do not know who said it first[\s\S]*<span data-zh>在我們所讀的古代文本中，沒有。[\s\S]*只數腳[\s\S]*卒於 1520 年[\s\S]*我們不知道/);
});

test('sphinx: people who move in another way are treated as people, in both languages', () => {
  const { html, body, cites } = lookup('sphinx.html');
  assert.match(body('not-all-crawl'), /4\.3%[\s\S]*All of them are the answer to the riddle too[\s\S]*他們同樣是謎底/);
  cites('not-all-crawl', /16817682/);
  assert.match(body('hands-and-feet'), /That was wrong[\s\S]*They are people, not a riddle and not a proof\. We do not name the family/);
  assert.match(body('hands-and-feet'), /這是錯的[\s\S]*他們是人，不是謎語/);
  cites('hands-and-feet', /pone\.0101758/);
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.doesNotMatch(main, /<(img|picture|svg|video)\b/);
  assert.doesNotMatch(main, /\bUlas\b/);
  assert.doesNotMatch(main.replace(/<p class="src">.*<\/p>/g, ''), /superstiti|debunk|ridiculous|gullible|primitive|savage|cripple|retard|devolution|missing link/i);
  assert.doesNotMatch(main, /迷信|荒謬|可笑|無知|愚昧|野蠻|殘廢|智障/);
  assert.ok(html.indexOf('href="#real-people"') < html.indexOf('<article'), 'the note comes before the first item');
});

test('every link to a claim lands on one, within a page and between pages', () => {
  for (const file of PAGES) for (const [, path, id] of read(file).matchAll(/href="(\/[a-z]*)?#([a-z-]+)"/g)) {
    const target = !path ? file : path === '/' ? 'index.html' : path.slice(1) + '.html';
    assert.ok(read(target).includes(`id="${id}"`), `${file}: ${path ?? ''}#${id}`);
  }
});

for (const file of PAGES) {
  const path = file === 'index.html' ? '/' : '/' + file.replace('.html', '');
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

test('the home page status names every published dossier and links to it', () => {
  const html = read('index.html');
  const status = html.slice(html.indexOf('class="status"'));
  for (const f of DOSSIERS) assert.ok(status.includes(`href="/${f.replace('.html', '')}"`), f);
  assert.doesNotMatch(html, /in preparation|準備中/);
});

test('no page says there are no trackers while it loads analytics', () => {
  for (const f of PAGES) assert.doesNotMatch(read(f), /No trackers|零追蹤/);
});
