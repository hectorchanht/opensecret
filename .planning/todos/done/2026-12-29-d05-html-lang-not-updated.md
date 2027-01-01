---
title: Update <html lang> when the language changes
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (D5)
---

The button handler at `index.html:94` only swaps body classes. Also set `document.documentElement.lang` to `zh-Hant-HK` or `en`, so screen readers and the analytics `lang` value are right.

**Done when:** A test clicks the button twice and sees `lang` change and change back.

**Closed 2027-01-01** with Dragon dossier v1.
