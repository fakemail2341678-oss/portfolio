---
name: tests-only-on-request
description: "Task end: only the cheap checks the change needs; full suites and pnpm gates only when the owner asks (they run them, often at night)"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 033c9a06-61c5-4675-88de-2364509f1718
  modified: 2026-12-05T11:59:59.652Z
---

At task end, run only what is needed to prove the task's own change works:
- `pnpm typecheck`, `pnpm check <touched paths>` and `pnpm standard`.
- Vitest on the touched test files only, plus guard tests the change directly affects (access matrix rows, `functions-guards`, `route-seo`, the messages tests when keys changed).
- `pnpm i18n:check` only when the message files changed.
- A browser, e2e or Storybook run only when nothing else can verify the change, narrowed to its own page or story, once.

Run no full suites (`pnpm test`, `test:storybook`, `test:e2e`, builds, `pnpm gates`, `pnpm gates --full`) unless the owner asks. They say when to run everything, usually when the machine is free (for example at night).

**Why:** the full gates take over the machine (about 2.6 GB RAM free on 2026-12-04). History: on 2026-10-31 e2e moved to "changed specs per task, full at phase end". On 2026-11-23 the owner said "do only necessary tests at task end … do whole at phase end". On 2026-12-04 they said "dont run tests until i say i will periodically tell you to run all tests". The 2026-12-04 rule is the newest and wins.

**How to apply:** after edits, run the minimum check, then report which gates are still unrun. This overrides CLAUDE.md MUST 12 ("run every gate before calling work done") until the owner asks. Say the work is unverified by the full gates rather than calling it done. When they ask for the gates, run everything per [[gates-run-everything]]; see [[free-memory-yourself]] and [[e2e-workers-memory]]. Related: [[plan-always]], [[hosting-coolify-primary]].
