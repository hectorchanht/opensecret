---
name: publish-dossier
description: Publish the next OpenSecret dossier (a new subject page with labelled, sourced claims in English and 繁中). Use for any "choose and publish the Nth dossier" ticket.
---

# Publish a dossier

Script: `scripts/new-dossier.mjs`. Tests: `tests/new-dossier.test.mjs`.

1. **Choose** a question that dated sources can answer. Write subject, reason, automation path and giants studied in the ticket, then `scope.js declare` with the files the script writes.
2. **Research** in a temp folder. Read the original line behind an encyclopedia's "first mention". Search for an earlier counter-example before an origin claim, and say on the page where the search was narrow.
3. **Write** the content module, in a temp folder:
   ```js
   export default {
     slug: 'hydra', name: ['Hydra', 'Hydra '], title: [en, zh], question: [en, zh], description: en,
     lede: [en, zh], note: [en, zh],            // note: the real people near this story, links to #real-people
     being: ['a Hydra was there.', ' Hydra 存在。'], // ends "It proves what was written, not that …"
     card: [en, zh], roadmap: ['the Hydra', '多頭蛇 Hydra'],
     date: { iso: '2027-01-02', en: '2 January 2027', zh: '2027 年 1 月 2 日' },
     sources: { key: [url, label] },
     sections: [{ id, h: [en, zh], intro: [en, zh], claims: [{ id, kind, h: [en, zh], p: [[en, zh]], src: ['key'] }] }],
     ticket: { model: 'what this page shows how to do', improve: 'weak sources and searches that failed' },
   }
   ```
   `kind`: lore, claimed, verified, hypothesis, open; all five are needed. A hypothesis has `<b>For:</b>` and `<b>Against:</b>` (`<b>支持：</b>`, `<b>反對：</b>`).
4. `node scripts/new-dossier.mjs page <content.mjs>`, then `npm ci --prefix tests/browser` and `… card <content.mjs>`; look at the card.
5. Add checks of the new claims to `tests/dossier.test.mjs` with its `lookup(file)` helper. Break each checked wording on a copy: every break must be red, and the unchanged copy must be green.
6. `git add` the new files, then `dawn-publish.mjs sync .` (writes `_routes.json` and `sw.js`).
7. `node scripts/new-dossier.mjs links <slug>`. Match every quotation by script against the downloaded text.
8. Unit and browser tests, commit, push the branch, CI green, `scope.js ship`. Compare live MD5 with the repo, open the page, the home page and the previous dossier in a browser.
9. `node scripts/new-dossier.mjs ticket <content.mjs> <finished ticket> <new ticket in pending> <sha>`.
