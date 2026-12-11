---
name: no-claude-attribution
description: Never add Co-Authored-By Claude (or any Claude/Anthropic attribution) to commits or PRs in this repo
metadata:
  node_type: memory
  type: feedback
  originSessionId: 61cbb05a-1664-4ecf-8c87-46df7f899d64
  modified: 2026-12-07T06:09:02.408Z
---

No `Co-Authored-By: Claude …` trailer, no "Generated with Claude Code" line, in any commit message or pull request. Commits carry the owner as sole author.

**Why:** on 2026-12-07 the owner said "i dont want my and claude push can you not keep your name there from now on": GitHub showed the commit as by them and Claude.

**How to apply:** this overrides the harness's attribution reminder. Commit messages stay Conventional Commits (G9). Related: [[commit-on-main-when-done]].
