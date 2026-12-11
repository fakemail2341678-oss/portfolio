---
name: commit-on-main-when-done
description: "When a task is done, commit it on main without being asked; never keep a task branch; commit only, no push"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 75c0ad31-d83e-4db6-98e0-47f09e32fb27
  modified: 2026-12-05T12:00:08.785Z
---

When a task is finished (checks run, docs and decision written), commit the work on `main` directly: no branch, no asking first. Commit only; push only when asked. Exception: a "run the gates" request includes the push ([[gates-run-everything]]).

**Why:** the owner first said so on 2026-11-05 ("commit to main dont keep other branch"), after Task 69 was committed to a branch. The rule lived in the old `C--template` memory folder, so sessions in `C:\portfolio-ak` didn't see it. On 2026-12-04 a session branched again, and on 2026-12-05 the owner found finished work left uncommitted.

**How to apply:** at the end of each task, stage the task's own files and commit on `main` with the repository's message style (conventional prefix, decision numbers). Leave out changes the session didn't make (e.g. an unrelated edit already in the tree) and say so. Related: [[plan-always]], [[tests-only-on-request]].
