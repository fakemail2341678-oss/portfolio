---
name: memory-in-codebase
description: "Every new or changed memory must land in the repo's .claude/memory and be committed; check the link, copy if it is missing"
metadata:
  type: feedback
---

Every memory I add or change goes in the codebase too: `.claude/memory/` (file plus its line in `MEMORY.md`), committed on `main` as `chore(memory): …`, with the task's commit or on its own.

**Why:** the owner said "when you add new memory add in codebase too" (2026-12-12). They work from several Claude accounts and laptops, and only the committed folder travels ([[account-sync]]).

**How to apply:** before writing, check `pnpm memory:link --check`. Linked: write through the account's memory folder, and the file lands in `.claude/memory` by itself. Not linked: write the file in `.claude/memory/` directly as well, and tell the owner to run `pnpm memory:link`. Then `git status` shows the memory, and it is committed ([[commit-on-main-when-done]]); no push unless asked.
