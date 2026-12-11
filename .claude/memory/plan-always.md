---
name: plan-always
description: "Before doing any task, write the plan in docs/PLAN.md (tasks with effort, plugins, status), then run it task by task: effort check, work, task-end checks, Done summary, commit on main"
metadata:
  node_type: memory
  type: feedback
  modified: 2026-12-05T11:59:49.018Z
  originSessionId: ecbf3073-7979-4965-8f58-8b822fbfbcbd
---

From 2026-12-05, every request that changes code or files starts with a plan written in `docs/PLAN.md`, before any other work. A question that only needs an answer gets no plan.

The plan holds:
- The tasks, in order. A small request still gets a plan, even if it has one task.
- A status table with each task's **effort** (low, medium, high, xhigh, max), the **plugins** it needs, and its status.
- The owner's choices: ask about real decisions before writing the tasks, and record the answers.

Then run the plan one task at a time:
1. Ask the owner to confirm the session effort against the task's effort, and wait ([[effort-mismatch-reminder]]).
2. Check the ground: `git status` is clean on `main`. If it isn't, say so.
3. Do only that task. If it is too big for one session, split it in the status table before starting. Never drop part of a task silently.
4. At task end, run only the cheap checks needed ([[tests-only-on-request]]).
5. Move the docs with the code: the area's guide, plus a decision for any non-obvious choice.
6. In `docs/PLAN.md`, mark the task done and replace its section with a short "Done" summary: what changed, numbers before and after, deviations, and what is left for the owner.
7. Commit on `main` ([[commit-on-main-when-done]]), then report and wait for the next prompt.

**Why:** the owner worked this way through Parts 1–9 and the roadmap, and liked it. The 2026-12-04 cleanup deleted `docs/PLAN.md` and the `plan-task` skill. On 2026-12-05 the owner said "from now on plan always so effort reminder will be used".

**How to apply:** the old skill is in git at `git show 58a686b:.claude/skills/plan-task/SKILL.md`. CLAUDE.md's "History" line is about the old, finished plan (Parts 1–9); a new `docs/PLAN.md` is a new plan. Read a long plan by searching it, never whole. Related: [[plugin-management]], [[token-budget]].
