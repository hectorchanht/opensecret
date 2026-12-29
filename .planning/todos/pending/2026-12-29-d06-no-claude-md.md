---
title: Add a short CLAUDE.md
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (D6)
---

State the rules that now live only in file comments: site files go on the `_routes.json` allowlist through `dawn-publish.mjs sync`; header and footer are edited in `dawn-chrome.json`, then synced; `.smoke/check-site.py`, `functions/_middleware.js`, `404.html` and the inlined analytics are changed at their shared source; how to run each check and test. Follow `~/.claude/claude-md-standard.md`.

**Done when:** CLAUDE.md covers these points, every command in it has been run, and `dawn-publish.mjs check .` still says OK.
