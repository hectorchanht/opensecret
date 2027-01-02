#!/usr/bin/env node
// Publish the next dossier: page, link card, every list that names it, source links, follow-up ticket.
//   node scripts/new-dossier.mjs page <content.mjs>     write <slug>.html and register it everywhere
//   node scripts/new-dossier.mjs card <content.mjs>     draw og-<slug>.png (needs npm ci --prefix tests/browser)
//   node scripts/new-dossier.mjs links <slug>           every source link must answer 200
//   node scripts/new-dossier.mjs ticket <content.mjs> <old ticket> <new ticket> <commit sha>
// The shape of <content.mjs> is in .claude/skills/publish-dossier/SKILL.md. Every [en, zh] pair is HTML.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const HOST = 'https://opensecret.dawnstudio.app';
export const LABELS = { lore: ['Lore', '傳說'], claimed: ['Claimed sighting', '聲稱目擊'], verified: ['Verified', '已核實'], hypothesis: ['Hypothesis', '假說'], open: ['Open question', '未解'] };
const KEY_BEING = ['<span data-en>Backed by a text or a study that can be checked. It proves what was written or found, not that ', '<span data-zh>有文獻或研究可查。它證明有人這樣寫、有這樣的發現，不證明'];

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
/** 20 to 99 in words: the home page and the READMEs count the dossiers this way. */
export const words = (n) => {
  if (!(n >= 20 && n <= 99)) throw new Error(`no words for ${n}`);
  const t = TENS[Math.floor(n / 10)], o = n % 10, d = '〇一二三四五六七八九';
  return { en: o ? `${t}-${ONES[o]}` : t, ord: o ? `${t}-${ORD[o]}` : t.replace(/y$/, 'ieth'), zh: `${d[Math.floor(n / 10)]}十${o ? d[o] : ''}` };
};

/** Replace text that must be there exactly once: a silent miss would leave a list behind. */
export const swap = (s, a, b, where = '') => {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`${where}: expected once, found ${n}: ${a.slice(0, 80)}`);
  return s.replace(a, () => b);
};
const between = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`missing ${a}`); return s.slice(i + a.length, j); };
const spans = ([en, zh]) => `<span data-en>${en}</span><span data-zh>${zh}</span>`;
const para = ([en, zh]) => `<p data-en>${en}</p><p data-zh>${zh}</p>`;

export function renderClaim(c, sources) {
  if (!LABELS[c.kind]) throw new Error(`${c.id}: unknown kind ${c.kind}`);
  const links = (c.src || []).map((k) => { if (!sources[k]) throw new Error(`${c.id}: unknown source ${k}`); return `<a href="${sources[k][0]}">${sources[k][1]}</a>`; });
  return [`<article class="claim" id="${c.id}">`, `<h3>${spans(c.h)}</h3>`, `<span class="label" data-kind="${c.kind}">${spans(LABELS[c.kind])}</span>`,
    ...c.p.map(para), ...(links.length ? [`<p class="src">${spans(['Sources:', '來源：'])} ${links.join(' ')}</p>`] : []), '</article>'].join('\n');
}

/** The new page, made from the previous dossier: its head, header, label key and footer are the shared shell. */
export function renderPage(prev, d) {
  const old = {
    slug: between(prev, `<link rel="canonical" href="${HOST}/`, '"'),
    title: [between(prev, '<title data-en="', '— OpenSecret"').trimEnd(), between(prev, 'data-zh="', '— OpenSecret"').trimEnd()],
    description: between(prev, '<meta name="description" content="', '"'),
    question: [between(prev, '<h1><span data-en>', '</span>'), between(between(prev, '<h1>', '</h1>'), '<span data-zh>', '</span>')],
  };
  const at = prev.indexOf('<main'), end = prev.indexOf('</main>');
  let head = prev.slice(0, at);
  for (const [a, b] of [[old.title[0], d.title[0]], [old.title[1], d.title[1]], [old.description, d.description], [`og-${old.slug}.png`, `og-${d.slug}.png`], [`${HOST}/${old.slug}"`, `${HOST}/${d.slug}"`]]) {
    if (!head.includes(a)) throw new Error(`head: missing ${a}`);
    head = head.replaceAll(a, () => b);
  }
  head = head.replace(/"(datePublished|dateModified)": "[^"]+"/g, (_, k) => `"${k}": "${d.date.iso}"`);
  const key = prev.slice(prev.indexOf('<dl class="key">'), prev.indexOf('</dl>') + 5)
    .split('\n').map((l) => KEY_BEING.reduce((s, k, i) => s.includes(k) ? s.replace(k + between(s, k, '</span>'), () => k + d.being[i]) : s, l)).join('\n');
  const time = (t) => `<time datetime="${d.date.iso}">${t}</time>`;
  const main = ['<main class="wrap dossier">', '<div class="hero">', `<h1>${spans(d.question)}</h1>`, `<p class="lede">${spans(d.lede)}</p>`,
    `<p class="meta">${spans([`${d.name[0]} dossier, version 1. Published ${time(d.date.en)}.`, `${d.name[1]}檔案第一版，${time(d.date.zh)}發表。`])}</p>`, '</div>',
    '<section id="labels">', `<h2>${spans(['How to read the labels', '標籤怎樣看'])}</h2>`,
    para(['Every item below carries one of five labels. An item never borrows the weight of another label.', '以下每項都附五種標籤之一。任何一項都不借用另一種標籤的份量。']), para(d.note), key, '</section>',
    ...d.sections.map((s, i) => [`<section id="${s.id}">`, `<h2>${spans(s.h)}</h2>`, para(s.intro), ...s.claims.map((c) => renderClaim(c, d.sources)),
      ...(i === d.sections.length - 1 ? [nav('Previous', '上一份', old.slug, old.question)] : []), '</section>'].join('\n')), ''].join('\n');
  return { html: head + main + prev.slice(end), old };
}
const nav = (en, zh, slug, q) => para([`${en} dossier: <a href="/${slug}" data-cta="${slug}-dossier">${q[0]}</a>`, `${zh}檔案：<a href="/${slug}" data-cta="${slug}-dossier">${q[1]}</a>`]);

/** Every file that names the dossiers, changed together. Takes and returns { path: text }. */
export function register(files, d, old) {
  const f = { ...files }, n = JSON.parse(f['dawn-chrome.json']).pages.length - 1, was = words(n), now = words(n + 1), next = words(n + 2);
  const put = (p, a, b) => { f[p] = swap(f[p], a, b, p); };
  const url = `${HOST}/${d.slug}`, h = 'index.html', day = [`Published ${d.date.en}.`, `${d.date.zh}已發表。`];
  put(`${old.slug}.html`, '</section>\n</main>', `${nav('Next', '下一份', d.slug, d.question)}\n</section>\n</main>`);
  put(h, `<span data-en>${cap(was.en)} dossiers published</span><span data-zh>${was.zh}份檔案已發表</span>`, spans([`${cap(now.en)} dossiers published`, `${now.zh}份檔案已發表`]));
  const card = f[h].indexOf(`data-cta="${old.slug}-dossier"`), stop = f[h].indexOf('</section>', card);
  if (card < 0) throw new Error(`${h}: no card for ${old.slug}`);
  f[h] = `${f[h].slice(0, stop)}\n<p><a href="/${d.slug}" data-cta="${d.slug}-dossier">${spans(d.question)}</a></p>\n${para([`Dossier ${n + 1}. ${d.card[0]}`, `檔案${now.zh}。${d.card[1]}`])}${f[h].slice(stop)}`;
  const todo = (w) => `<li>${spans([`Next: the rest of the bestiary, one dossier at a time. The ${w.ord} subject is not chosen yet.`, `下一步：圖鑑其餘部分，逐份發表。第${w.zh}份的題目尚未選定。`])}</li>`;
  put(h, todo(now), `<li>${spans([`The ${now.ord} dossier, ${d.roadmap[0]}. ${day[0]}`, `第${now.zh}份檔案，${d.roadmap[1]}。${day[1]}`])}</li>\n${todo(next)}`);
  put(h, `${cap(was.en)} dossiers published on`, `${cap(now.en)} dossiers published on`);
  put(h, `${was.zh}份檔案已於`, `${now.zh}份檔案已於`);
  f[h] = f[h].replace(/ and (<a href="\/[a-z]+">[^<]* dossier v1<\/a>)\. Grilling/, (_, a) => `, ${a} and <a href="/${d.slug}">${d.name[0]} dossier v1</a>. Grilling`)
    .replace(/與(<a href="\/[a-z]+">[^<]*檔案 v1<\/a>)。Grilling/, (_, a) => `、${a}與<a href="/${d.slug}">${d.name[1]}檔案 v1</a>。Grilling`);
  if (f[h].split(`href="/${d.slug}"`).length !== 4) throw new Error(`${h}: STATUS does not name ${d.slug} in both languages`);
  put('README.en.md', `${cap(was.en)} dossiers`, `${cap(now.en)} dossiers`);
  put('README.en.md', `${HOST}/${old.slug}\n`, `${HOST}/${old.slug}\n- ${d.name[0]} dossier v1: ${url}\n`);
  put('README.en.md', `the ${now.ord} dossier`, `the ${next.ord} dossier`);
  put('README.md', `${was.zh}份檔案已於`, `${now.zh}份檔案已於`);
  put('README.md', `${HOST}/${old.slug}\n`, `${HOST}/${old.slug}\n- ${d.name[1]}檔案 v1：${url}\n`);
  put('README.md', `第${now.zh}份檔案`, `第${next.zh}份檔案`);
  put('dawn-chrome.json', `"${old.slug}.html"`, `"${old.slug}.html",\n    "${d.slug}.html"`);
  put('sitemap.xml', '</urlset>', `  <url>\n    <loc>${url}</loc>\n    <lastmod>${d.date.iso}</lastmod>\n  </url>\n</urlset>`);
  put('tests/browser/site.test.mjs', `'/${old.slug}']`, `'/${old.slug}', '/${d.slug}']`);
  put('tests/browser/site.test.mjs', ` '${old.slug}']`, ` '${old.slug}', '${d.slug}']`);
  return f;
}

/** The follow-up ticket from the finished one: step, subject number, model and what is left to improve. */
export function nextTicket(text, d, sha) {
  const step = +between(text, 'OpenSecret step ', ':'), was = words(step - 1), now = words(step);
  let t = text.slice(0, text.indexOf('\n', text.indexOf('- Repo drift todos')) + 1);
  const put = (a, b) => { t = swap(t, a, b, 'ticket'); };
  put(`step ${step}: choose and publish the ${was.ord} dossier`, `step ${step + 1}: choose and publish the ${now.ord} dossier`);
  t = t.replace(/^\*\*Origin:\*\*.*$/m, () => `**Origin:** follow-up filed by the step-${step} session, ${d.date.iso}, after ${d.name[0]} dossier v1 shipped: hectorchanht/opensecret@${sha}, live at ${HOST}/${d.slug}.`);
  put(`(roadmap item ${step})`, `(roadmap item ${step + 1})`);
  put(`Choose the ${was.ord} subject`, `Choose the ${now.ord} subject`);
  put('Model: ', `Model: \`${d.slug}.html\` for ${d.ticket.model}; `);
  t = t.replace(/Link it from `[a-z]+\.html`\./, `Link it from \`${d.slug}.html\`.`);
  put('## Worth improving in earlier dossiers\n', `## Worth improving in earlier dossiers\n- ${d.name[0]}: ${d.ticket.improve}\n`);
  return t;
}

export const REGISTERED = ['index.html', 'README.md', 'README.en.md', 'dawn-chrome.json', 'sitemap.xml', 'tests/browser/site.test.mjs'];
export const load = (paths, read = (p) => fs.readFileSync(new URL(p, ROOT), 'utf8')) => Object.fromEntries(paths.map((p) => [p, read(p)]));

async function main([cmd, a, ...rest]) {
  if (cmd === 'links') {
    const urls = [...new Set([...load([`${a}.html`])[`${a}.html`].matchAll(/<p class="src">.*?<\/p>/g)].flatMap(([s]) => [...s.matchAll(/href="([^"]+)"/g)].map((m) => m[1])))];
    const bad = [];
    const work = async () => { for (let u; (u = urls.shift());) { const s = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(30000) }).then((r) => r.status, (e) => e.name); if (s !== 200) bad.push(`${s} ${u}`); } };
    const total = urls.length;
    await Promise.all(Array.from({ length: 8 }, work));
    console.log(`${total - bad.length} of ${total} source links answered 200${bad.map((b) => `\n${b}`).join('')}`);
    return bad.length ? 1 : 0;
  }
  if (!['page', 'card', 'ticket'].includes(cmd) || !a) { console.error('usage: new-dossier.mjs page|card <content.mjs> · links <slug> · ticket <content.mjs> <old> <new> <sha>'); return 2; }
  const d = (await import(pathToFileURL(fs.realpathSync(a)))).default;
  if (cmd === 'page') {
    const last = JSON.parse(load(['dawn-chrome.json'])['dawn-chrome.json']).pages.at(-1);
    if (last === `${d.slug}.html`) throw new Error(`${d.slug} is already registered; edit the page itself`);
    const files = load([...REGISTERED, last]), { html, old } = renderPage(files[last], d), out = register(files, d, old); // all in memory first: a failed swap writes nothing
    for (const [p, text] of Object.entries({ ...out, [`${d.slug}.html`]: html })) fs.writeFileSync(new URL(p, ROOT), text);
    console.log(`wrote ${d.slug}.html and ${Object.keys(out).length} lists. By hand: the date range in STATUS and the READMEs if the day changed, and the tests of the new claims.`);
  } else if (cmd === 'card') {
    const { chromium } = createRequire(new URL('tests/browser/', ROOT))('playwright-core');
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
    await p.setContent(`<style>body{margin:0;background:#0d0d12;font-family:Verdana}i{position:absolute;top:0;left:0;width:1200px;height:15px;background:#b388ff}h1{position:absolute;left:82px;top:158px;width:1080px;margin:0;font:bold 88px/107px Verdana;color:#f6f1e6}p{position:absolute;left:70px;margin:0;white-space:nowrap}</style><i></i><h1>${d.question[0]}</h1><p style="top:502px;font-size:36.5px;color:#b388ff">Stories, claims and checked facts, kept apart and labelled.</p><p style="top:568px;font:bold 21px Verdana;color:#a89878">OPENSECRET · DAWN STUDIO</p>`);
    const tall = await p.locator('h1').evaluate((e) => e.offsetHeight);
    if (tall <= 321) await p.screenshot({ path: new URL(`og-${d.slug}.png`, ROOT).pathname });
    await b.close();
    if (tall > 321) throw new Error('the question needs more than three lines on the card: shorten it');
  } else {
    const [from, to, sha] = rest;
    if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('give the full commit sha');
    fs.writeFileSync(to, nextTicket(fs.readFileSync(from, 'utf8'), d, sha), { flag: 'wx' });
  }
  return 0;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2));
