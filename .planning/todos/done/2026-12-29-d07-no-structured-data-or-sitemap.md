---
title: Add structured data and a sitemap
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (D7)
---

Add a JSON-LD block to `index.html` and a `sitemap.xml` holding the homepage. Run `dawn-publish.mjs sync .` so the sitemap joins the allowlist; otherwise it answers 404.

**Done when:** `/sitemap.xml` answers 200 live and the JSON-LD parses.

**Closed 2027-01-01** with Dragon dossier v1.
