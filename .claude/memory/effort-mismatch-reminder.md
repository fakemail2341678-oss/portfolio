---
name: effort-mismatch-reminder
description: "Before each plan task, ask the owner to verify the session effort against the plan's listed effort, and wait; never claim to see the session's effort"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 7c0b40b1-bfb8-4c08-b7e2-c992767995d6
  modified: 2026-12-05T11:59:53.388Z
---

Before starting any task of `docs/PLAN.md`, ask the owner in one line to verify their session effort. Name the effort in the plan's status table, for example: "Task 3: plan says xhigh. Please confirm your session effort is xhigh before I start." Wait for their answer before doing the task's work.

If, partway through, the task's real size differs from its label (bigger or smaller), say so in one line.

Never claim the session runs at some effort: the model cannot reliably see the session's effort setting. On 2026-11-08 (Task 73) a false "session is lower than high" warning annoyed the owner.

**Why:** the owner wanted effort reminders (2026-11-07, Task 71), then said "just ask me to verify effort before each task" (2026-11-08). They set the session's effort per task themselves. On 2026-12-05 they brought plans back so that this reminder is used again.

**How to apply:** the first reply to "next task" or "Task N" is the verify question with the plan's effort. Start work only after they confirm. Restored on 2026-12-05 from the old `C--template` memory folder. Related: [[plan-always]].
