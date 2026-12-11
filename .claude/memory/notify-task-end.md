---
name: notify-task-end
description: "At the end of every PLAN task (after the commit), send a PushNotification to the owner's phone: what finished, the commit, checks"
metadata:
  node_type: memory
  type: feedback
  originSessionId: def98547-8eaa-4dbe-ab30-c0fc2d55c9ee
  modified: 2026-12-09T12:10:30.652Z
---

When a PLAN task is finished and committed, call `PushNotification` with one line under 200 characters, no markdown: the task, the commit hash, and what passed or failed. Example: "Task 25 done: 3787d92, typecheck+tests green, budget 271 kB". Also send one when blocked on a decision the owner must make.

**Why:** on 2026-12-09 the owner asked how to be told on their phone when a task completes, and picked this option over a Stop hook (ntfy/Pushover). They follow sessions through Remote Control.

**How to apply:** send it after the commit step of [[plan-always]], and after [[commit-on-main-when-done]]. One notification per task, not for progress. A "not sent" result (owner at the terminal) is fine; don't retry.

Setup that made it work (2026-12-09): account 2's `.claude.json` lacked the push keys, so the owner ran `/config agentPushNotifEnabled=true inputNeededNotifEnabled=true`. The push shows on the phone only when the Claude app is closed (open on the session, no banner); a test delayed 5 s with the app closed arrived.
