---
title: Make the footer privacy line true
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (D1)
---

The footer says "No trackers" / 「零追蹤器」 while the page sends events to PostHog. Either change the line in `dawn-chrome.json:14` to describe anonymous analytics and link to the privacy page, or remove the analytics. Then run `node scripts/dawn-chrome.mjs sync`; do not edit the footer in `index.html` by hand.

**Done when:** The footer matches what the page sends, in both languages, and the chrome check says OK.

**Closed 2027-01-01** with Dragon dossier v1.
