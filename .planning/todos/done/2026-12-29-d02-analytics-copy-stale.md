---
title: Re-inline the shared analytics module and check it in CI
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (D2)
---

The copy in `index.html` is 1.1.0; canonical is 1.5.0. Replace it byte-for-byte with `browser/dawn-analytics.js` from hectorchanht/dawn-analytics, which adds the IP and person-profile guardrails and sends `session_end`. Keep the site block that starts at `index.html:296`. v1.3.0 and later also capture client errors by default: keep that or pass `errors: false`. Add a CI step that runs `check-inline.mjs`.

**Done when:** `check-inline.mjs index.html` exits 0 locally and in CI, and the `todo` test in `tests/landing.test.mjs` passes with its `todo` mark removed.

**Closed 2027-01-01** with Dragon dossier v1.
