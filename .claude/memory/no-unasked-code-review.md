---
name: no-unasked-code-review
description: Never run /code-review on your own or write a review step into a plan; the owner reviews when they choose
metadata:
  node_type: memory
  type: feedback
  originSessionId: 291788ed-8b3b-43fd-bac3-dbfb459aad61
  modified: 2026-12-05T12:00:45.108Z
---

Don't run `/code-review` when a task is done, and don't add a review step to a task or to `docs/PLAN.md`, not even in a wrap-up. Run one only when the owner asks for it in that message.

**Why:** the owner said on 2026-11-04 and again on 2026-11-05: "remove code-review s from plan i will review when i want dont put in plan and dont do it yourself".

**How to apply:** finish a task with its checks, docs and commit, then stop. Don't list a review among a task's remaining steps. The owner named only `/code-review`; `/security-review` and the impeccable finish-reviewer steps were not part of the instruction. Old `/code-review` records in the decisions are history and stay. Restored on 2026-12-05 from the old `C--template` memory folders (two copies merged). Related: [[plan-always]].
