---
name: fix-found-issues-now
description: "Any bug, lint, test or other error found while working (from any task, earlier ones too) gets fixed in the current work"
metadata:
  node_type: memory
  type: feedback
  originSessionId: aa57f01e-0d4a-48a7-97b7-2de02b044add
  modified: 2026-12-09T14:49:37.608Z
---

When any bug, lint error, failing test or other error turns up during work, fix it as part of the current task, even when an earlier task caused it or it is outside the task's scope. Don't leave it as a note for later.

**Why:** owner's instruction (2026-12-09), after Task 33 found and fixed Task 32's unlisted strip-demo test.

**How to apply:** fix it in the same commit, and name it under "Found:" in the plan's Done summary and in the final report. If the fix is large or needs an owner's choice (a destructive change, a rule change by decision), ask first. Still no full suites unless asked: [[tests-only-on-request]]. Commit as usual: [[commit-on-main-when-done]].
