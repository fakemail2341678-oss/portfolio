---
name: token-budget
description: Owner finds a PLAN task eating most of a session limit too much; work lean and suggest /compact and cheaper models for mechanical phases
metadata:
  node_type: memory
  type: feedback
  originSessionId: e68a3bd8-7431-40b7-b188-22be5e134db1
  modified: 2026-12-05T12:00:36.873Z
---

Keep token use low on PLAN tasks: read only the sections needed (never a whole guide or PLAN), edit with the Edit tool (not node heredoc scripts, which Git Bash mangles and then need retries), don't poll logs while waiting, and fix e2e failures with one targeted rerun, not repeated rebuild loops.

**Why:** on 2026-11-10 Task 82 used 93% of the owner's session limit on Opus; the owner: "that's too much for 1 task". The causes were one long Opus session (~250 calls over a growing context), large writes, per-request plugin/MCP overhead, and waste (a 26k-token full guide read, heredoc retries, three e2e cycles).

On 2026-11-10 (before Task 84) the owner asked to disable unused plugins (design skills, playwright, context7, serena, claude-mem; kept caveman, context-mode, rtk, typescript-lsp; claude.ai MCP off via env `ENABLE_CLAUDEAI_MCP_SERVERS=false` in settings.json) and to use a lower model for phases that don't need Opus: delegate tests, docs/decisions and mechanical edits to `model: "sonnet"` subagents with precise prompts (files, what to write); keep schema, services and UI design on the main model.

**How to apply:** at a task's milestones (code done, before e2e) suggest `/compact`; suggest Sonnet or a cheaper subagent for test, e2e and docs phases; keep tool output out of context (context-mode). Related: [[plan-always]], [[tests-only-on-request]], [[e2e-workers-memory]].
