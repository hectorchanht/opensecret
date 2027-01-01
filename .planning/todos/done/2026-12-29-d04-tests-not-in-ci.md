---
title: Run tests/ in CI
created: 2026-12-29
severity: medium
source: .planning/audits/drift-2026-12-29.md (D4)
---

No workflow runs the 37 tests. Add one on push and pull request: `node --test "tests/*.test.mjs"` (needs Node 22.15+ for `registerHooks`; the chrome workflow uses Node 20) and `python3 -B -m unittest discover -s tests`. Neither needs the network.

**Done when:** Both suites run on every push, and a deliberate break turns the workflow red.

**Closed 2027-01-01** with Dragon dossier v1.
