---
title: Give visitors a working analytics opt-out
created: 2026-12-29
severity: high
source: .planning/audits/drift-2026-12-29.md (D3)
---

The comment at `index.html:95` promises an opt-out in the footer or settings, but no control exists. The switch on dawnstudio.app/privacy cannot reach this subdomain, because localStorage is per origin. Add a control that calls `DA.setOptOut`. Other Dawn subdomains may have the same gap, so check for a shared answer first. Not needed if d01 removes the analytics.

**Done when:** Opting out on this site stops all events and survives a reload, with a test.
