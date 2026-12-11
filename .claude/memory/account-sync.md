---
name: account-sync
description: "Three Claude accounts share one setup: account2's and account3's folders are junctions to account1; settings.json and history.jsonl hard-linked, healed by a SessionStart hook"
metadata:
  node_type: memory
  type: reference
  originSessionId: fbd5ecf6-5b53-42f4-a584-16db88ec77c5
  modified: 2026-12-11T09:25:57.215Z
---

The owner runs three accounts: `C:\Users\amrit\.claude-account1`, `.claude-account2` and `.claude-account3`. Account 1 is the main one; the other two share everything with it except the account itself. Account 2 joined on 2026-11-12. Account 3 joined on 2026-12-11, after a session there started without any memories and broke two rules ([[tests-only-on-request]], [[no-claude-attribution]]). The owner wants it to "act as 1 and 2, sharing all things".

- **Junctions:** account 2's and account 3's `projects` (memory and transcripts), `plugins`, `skills`, `agents`, `hooks`, `file-history`, `feedback`, `paste-cache` and `context-mode` point to account 1's folders of the same name.
- **Hard links:** `settings.json` and `history.jsonl`, three names each. File symlinks need Developer Mode, which is off.
- **Heal hook:** an edit that replaces a file breaks its hard link, and the Edit tool does that. `C:/Users/amrit/.claude/hooks/account-sync-heal.mjs` runs at SessionStart and joins each other account's files to account 1's again. For settings, the newer copy wins; for history, the lines of both are kept. It writes into account 1's file in place, never a new file renamed over it: a rename gives the file a new identity and silently detaches every other account (found and fixed 2026-12-11). After editing settings.json by hand, run it once: `node C:/Users/amrit/.claude/hooks/account-sync-heal.mjs`.
- **Per account, never shared:** `.credentials.json` and `.claude.json` (the login and per-project state), plus `sessions`, `session-env`, `shell-snapshots`, `jobs`, `state`, `cache`, `telemetry`, `backups`, the daemon files and the caveman files.
- **Backups from before the sync:** `backups\presync-2026-11-12` (accounts 1 and 2) and `backups\presync-2026-12-11` (account 3: its own `projects`, `plugins`, `skills`, `file-history`, `settings.json` and `history.jsonl`). Account 3's transcripts and file history were merged into account 1's first, without overwriting anything.

**Memory lives in the repo (2026-12-11, decision 0485):** the owner wants memories on every laptop, so the files are committed in `C:\portfolio-ak\.claude\memory\` and account 1's `projects\C--portfolio-ak\memory` is a junction to it (made by `pnpm memory:link`; the old folder kept as `memory.bak-2026-12-11T11-25-21-424Z`). On a new laptop or account: clone, then `pnpm memory:link` once. Memory edits show in `git status`: commit them with the task's work.

**How to apply:** edit memory, plugins and settings in account 1's paths; accounts 2 and 3 see the same files. A new account joins the same way: back up its own folders, merge `projects` and `file-history` into account 1's, junction the nine folders, hard-link the two files with account 1's settings winning (a fresh account's settings are newer but nearly empty, and the hook would keep them), then add it to `OTHERS` in the hook.
