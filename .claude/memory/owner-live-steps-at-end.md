---
name: owner-live-steps-at-end
description: Owner defers every GitHub/Coolify live step (and plan Tasks 15-17) until all other plan tasks are done; then asks for one ordered list
metadata:
  node_type: memory
  type: project
  originSessionId: 4bc2280b-5a1a-4893-89d4-bca21e976bb6
  modified: 2026-12-09T08:26:53.248Z
---

On 2026-12-09 the owner chose to do every live step on GitHub and Coolify only after all other tasks in docs/PLAN.md are done, while hosting. Then they will ask Claude for one ordered list of everything to do.

**Why:** they want to finish the code work first and do the hosting setup in one pass.

**How to apply:** don't stop a task to ask for a live step or wait on one; note it in the plan's Done entry and keep going. Skip deferred Tasks 15, 16 (CodeQL upload fails on a private repo) and 17. When the owner asks, collect the pending owner steps from the plan's Done entries in order: Task 13's five steps (DNS first, since the domain answers 402), Task 9's drill, Task 12's secret, the backup drill's settings, then 15, 16, 17. Related: [[hosting-coolify-primary]], [[plan-always]].
