---
title: Correct the "dawn-gate CI" comment
created: 2026-12-29
severity: low
source: .planning/audits/drift-2026-12-29.md (D8)
---

`scripts/dawn-chrome.mjs:5` says "dawn-gate CI", but the workflow here is `dawn-chrome`. The script looks shared across the fleet, so correct it at its source if there is one.

**Done when:** The comment names a workflow that exists.
