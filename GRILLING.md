# OpenSecret — roadmap step 2: grilling (2027-01-01)

Three questions to settle before OpenSecret grows: the product name, the split with RealUFO, and how sighting reports come in. Facts first (looked up, not asked), then each decision with its state and the recommended answer.

States (`tests/grilling.test.mjs` checks that every decision carries one):
- **AUTO**: a reversible detail. The recommended answer is applied.
- **OPEN**: a product or outward-facing call. It waits for the founder (Hector). The recommended answer is what an agent builds if the founder says yes.
- **SETTLED**: already decided by the page or by a Dawn rule, quoted.

## Facts found (2027-01-01)

### The name

- F1. **OpenSecrets** (opensecrets.org) is a well-known US nonprofit that tracks money in politics. Its name differs from ours by one letter. Trademark directories list OPEN SECRETS, filed in 2000 for publications about political contributions, and a 2023 application containing OPENSECRETS. We read these in search results only. The registry pages refused our request, so the current legal status is not checked.
- F2. **OpenSecret** (opensecret.cloud) is a software platform for private, encrypted apps. It has the exact name, a GitHub organisation (OpenSecretCloud), the Rust crate `opensecret` and the npm scope `@opensecret`.
- F3. Of the plain domains checked, .org, .app, .cloud, .net, .io and .ai all have name servers, so somebody holds them. opensecret.org redirects to a gambling site. opensecret.com showed no name server and did not answer; whether it can be bought is not checked.
- F4. In English an "open secret" is something everybody knows and nobody says. That fits part of the idea and not all of it.
- F5. One search for "Open Secret" with paranormal and folklore words found no product of that name in our own subject.
- F6. A possible fallback, **OpenBestiary**: the npm name is free, and openbestiary.org and .com showed no name server. A page called "Open Bestiary" exists on OpenGameArt, for free monster art. The name covers creatures but not phenomena or customs.

### RealUFO

- F7. RealUFO (realufo.org) is a searchable archive of government UAP records, with cold cases, a map and anonymous boards. One board is described as "Sightings, encounters, general discussion".
- F8. A search of its worker, web and crawler code (main at `20c6e46`) for dragons, cryptids and sky animals found no such content, apart from a few creature titles on its book shelf, such as a Mothman book. The sky-animal hypothesis has one home today: `dragon.html#h-sky-animal`.
- F9. StrangeDocs (strangedocs.com), a sister archive, holds court records, FOIA releases and declassified files beyond UAP.

### RealUFO's anonymous posting, read in its code at `20c6e46`

- F10. A post that passes an automatic check is public at once. Its text is stored as typed. Nothing removes names, places or employers.
- F11. Stored with a post: the time to the second, an optional handle, a salted hash of a random browser id and, if the poster asks for reply notices, an email address. Rate limiting also stores a salted hash of the IP address, and we found no code that deletes those rows.
- F12. Images only: JPG, PNG, GIF and WebP, at most four, 8 MB each. No film, no sound.
- F13. EXIF (which holds GPS), XMP and Photoshop data are removed from JPEGs before storage. We ran the function on made-up files: JPEG comments, C2PA credentials, multi-picture data and anything after the end of the image stay in, and GIFs pass through unchanged. Some phones put a short film after the image.

### The rule and the dossier

- F14. Dawn's Nothing Traceable rule: nothing may trace back to a person, a place or a company. What cannot be de-traced is not published. The public historical record, labelled as such, is a different category. Our page is stricter on timing: it promises removal "at intake, before storage".
- F15. The dossier says what would change our minds: two cameras in two places filming the same animal at the same time, a radar track that matches the film, or a sample that two independent laboratories cannot match. The first two need time and place, which the rule removes.
- F16. The dossier's own label "Claimed sighting" already means: "Somebody said it was seen. We report the claim and who recorded it. Nobody has confirmed a dragon."
- F17. GEIPAN, the French space agency's office for such reports, publishes its cases after making them anonymous. It investigates first and holds the witness's identity while it does. Our rule does not allow that order.
- F18. Every page here loads Dawn Analytics, which keeps a random visitor id in the browser.

## Decision tree

### Q1 — Product name

- **Q1a — Keep "OpenSecret" or rename.** **OPEN**. Recommended: keep it as the name of a hall in the Open series, at opensecret.dawnstudio.app, and let each dossier's question do the work of being found ("Why is there no clear photograph of a dragon?"). We should not expect to win a search for the name itself (F1, F2). Renaming is cheapest now, with one dossier out, so a "no" is best said before the next one.
- **Q1b — When the name must be looked at again.** **OPEN**. Recommended: before any of these three: a domain of its own, paid promotion, or a trademark filing. Each needs a proper trademark search first, because F1 is not a legal check. If the name then falls, the fallback to test first is OpenBestiary (F6), with its limit on phenomena weighed.
- **Q1c — How the name is written until then.** **AUTO → with Dawn Studio beside it.** Page titles and link cards already carry "Dawn Studio" or the dawnstudio.app address. We publish no package under the bare name `opensecret` and never write "OpenSecrets". Reversible; nothing on the page changes.

### Q2 — Division of labour with RealUFO

- **Q2a — Who owns sky sightings.** **OPEN**. Recommended: RealUFO owns every report of a light, object or craft in the sky, and every government record about one. OpenSecret owns reports of a being or an animal, wherever it was seen. The test is what the witness says it was: a thing goes to RealUFO, a creature to OpenSecret. If the witness does not know, it goes to RealUFO, which already has the archive to compare with.
- **Q2b — Who owns the sky-animal hypothesis.** **OPEN**. Recommended: OpenSecret, at `dragon.html#h-sky-animal`. It is an idea about a creature, and RealUFO has nothing on it (F8). If RealUFO ever mentions it, it links here and does not write its own version.
- **Q2c — An event both could use.** **AUTO → one owner per fact.** The owner under Q2a writes the facts of the event. The other side links to them and adds only its own question. Reversible.
- **Q2d — StrangeDocs.** **AUTO → documents there, beings here.** A dossier that rests on a declassified file links to its StrangeDocs or RealUFO page where one exists, and does not copy it. Reversible.
- **Q2e — Links between the two sites.** **OPEN** (it changes RealUFO as well). Recommended: once Q2a and Q2b are answered, one link each way: the sky-animal item points to RealUFO for lights and craft, and RealUFO's sightings board points here for creatures.

### Q3 — Sighting-report intake

- **Q3a — Reuse RealUFO's posting or not.** **OPEN**. Recommended: reuse its parts, not its boards. The file-type check, the image stripping and the moderation judge are worth moving into one shared Dawn module, because OpenTriad's oral histories fall under the same rule. The boards themselves do not meet our promise (F10, F11, F13).
- **Q3b — What the first version asks for.** **OPEN**. Recommended: choices only. What it looked like, rough size, setting (sea, mountain, city, storm), the decade, and whether a camera was at hand. Plus one optional link to something already published by a newspaper, journal or archive. No free text, no files, no contact field, no personal social posts. Names and places leak through free text and files, so the safest way to strip them is not to ask for them. The cost is real: no stories and no pictures at first.
- **Q3c — Evidence that can be checked, against stripping.** **SETTLED** by F14 and F16: stripping wins, and a report is not evidence. A report enters as "Claimed sighting" and no number of reports moves it to "Verified". What can change our minds must be checkable by anyone, so it has to come from the public record: published film, published radar data, a laboratory's published result. Those keep their time and place, because they were public before they reached us. A report can point to such a source. It cannot be one. The dossier now says this in `dragon.html#change-our-mind`.
- **Q3d — A witness who holds an original file.** **OPEN**. Recommended: tell them to keep the original unchanged, and do not take it. If they want it examined, they can publish it themselves or take it to a laboratory or newsroom, and then it is a public source under Q3c. A later version could give them a sealed receipt: their browser mixes the file with a random secret, and we store only the resulting code. The code shows nothing about the file, and with the secret they can later prove it has not changed since that day. It proves age, not truth.
- **Q3e — Limits the intake must meet when it is built.** **AUTO → written down now.** No analytics on the report page (F18). No browser id, IP address or hash of either in our database; limit abuse with Cloudflare's own rate limiter. Store the month, not the second. Show counts only when a group is large enough that no one person stands out. Reversible until something is built.
- **Q3f — Opening the intake.** **SETTLED** by the page: "Reports are not open yet." This step builds nothing. `tests/grilling.test.mjs` fails if a page gains a form while the page still says so.

## What this settles for step 3

Step 3 is the second dossier, angels. It needs none of the OPEN answers, and it reuses the labels and tests of the dragon dossier. OpenBible's stance rules apply, because angels are part of people's faith. The links in Q2e wait for Q2a and Q2b. The intake waits for Q3a, Q3b and Q3d.

## Platform Sync check

1. Shared layer: PASS. Header, footer, theme, language and analytics are the shared ones. Q3a recommends one shared intake module, not a private copy.
2. One owner per fact: PASS for content today (F8). Q2a and Q2b keep it so once answered.
3. Bridges named: PARTIAL. RealUFO (Q2e), StrangeDocs (Q2d) and OpenBible's stance rules are named; no link to RealUFO exists yet.
4. Rebuildable from code: PASS. This record, the README and the tests are in the repo.

## Sources

- OpenSecrets: [Wikipedia](https://en.wikipedia.org/wiki/OpenSecrets), [trademark listing](https://trademark.justia.com/761/74/open-76174390.html) (seen in search results, page not opened)
- OpenSecret platform: [opensecret.cloud](https://opensecret.cloud/), [GitHub](https://github.com/OpenSecretCloud/opensecret)
- Open Bestiary: [OpenGameArt](https://opengameart.org/user/72432) (seen in search results)
- RealUFO: [code](https://github.com/hectorchanht/realufo), [boards](https://realufo.org/boards), [privacy](https://realufo.org/privacy)
- GEIPAN: [FAQ](https://www.geipan.fr/en/faq-page) (seen in search results)
