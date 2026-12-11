---
name: cleanup-name-each-removal
description: "In a cleanup, list every useful tool or script a broad option would delete and ask about it by name; the audit scripts were removed this way and their restore is still unanswered"
metadata:
  node_type: memory
  type: feedback
  modified: 2026-12-05T11:52:17.031Z
  originSessionId: ecbf3073-7979-4965-8f58-8b822fbfbcbd
---

On 2026-12-04 the owner picked "Slim + drop history", and that option's text named `scripts/audit/`, so it was deleted. Afterwards they asked "why did you removed audit script was it useless". It wasn't: five of its scripts have no replacement (`lighthouse`, `deprecated`, `times`, `measure`, `copies`). Restoring them (output to `.data/audit/`, `openssl` back in `knip.json`, the testing.md section back) was proposed, but the owner never answered. As of 2026-12-05, `scripts/audit/` is still gone; it was deleted in commit `4d17a4f` and can be read from git history before it.

**Why:** the owner approves categories quickly and expects useful tooling to survive a cleanup unless they name it themselves.

**How to apply:** before a cleanup deletes scripts, tools or docs, list each one that still does something with no replacement, and ask about each one separately from the category. If cleanup or auditing comes up again, raise the unanswered audit-scripts restore. Related: [[owner-kept-choices]].
