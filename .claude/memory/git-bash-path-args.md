---
name: git-bash-path-args
description: "Git Bash rewrites \"/app/...\" CLI args into Windows paths; run Playwright --grep with URL paths from PowerShell"
metadata:
  node_type: memory
  type: reference
  originSessionId: 5b7fa05b-9a5c-41d5-b74d-ca1a25f637ff
  modified: 2026-12-05T12:00:30.184Z
---

In this Windows checkout, Git Bash (MSYS) turns an argument that starts with `/` (e.g. `pnpm test:e2e e2e/review.spec.ts --grep "/app/taskline"`) into a Windows path, so the grep silently matches nothing or the wrong tests. `MSYS_NO_PATHCONV=1` breaks pnpm's corepack shim here. Run such commands with the PowerShell tool instead.

Also: node scripts written through Bash heredocs lose `\b` and choke on apostrophes; write edit scripts with the Write tool into the scratchpad and run them with node (CLAUDE.md warns about this too). Related: [[tests-only-on-request]], [[powershell-utf8-roundtrip]].
