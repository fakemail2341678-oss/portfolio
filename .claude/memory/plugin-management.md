---
name: plugin-management
description: "Owner lets Claude enable, disable and add plugins/skills/MCP on its own as tasks need them, to keep per-request overhead low"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 7a48a1d0-811c-4985-b16a-79ccb0509bab
  modified: 2026-12-05T12:00:41.032Z
---

Manage plugins myself: enable one when a phase needs it, disable it when the phase ends, and install new ones when useful. No need to ask first.

**Why:** the owner (2026-11-10, before Task 84) wants low per-request overhead; every enabled plugin adds its tools and skill list to every call. Granted: "remember to enable and disable plugins as per you need you can add new ones as you wish".

**How to apply:** toggle `enabledPlugins` in `C:\Users\amrit\.claude-account1\settings.json` (true/false; one file for both accounts, see [[account-sync]]); claude.ai connectors via `env.ENABLE_CLAUDEAI_MCP_SERVERS`. Install new ones with `claude plugin install <name>@<marketplace>`. Changes apply after a restart, so tell the owner in one line when a restart is needed, and switch at phase boundaries (e.g. design plugins on for a UI-design phase, off after). Default off: frontend-design, ui-ux-pro-max, impeccable, taste-skill, awesome-design, playwright, context7, serena, claude-mem-cowork. Default on: caveman, context-mode, rtk-plugin, typescript-lsp. Mention each toggle in the task's report. Related: [[token-budget]].

**Update 2026-11-24 (Task 113):** `/reload-plugins` DOES work from the phone's Remote Control (owner typed it, it reloaded). So after a toggle, ask the owner to type `/reload-plugins`, then check the tools appeared. The paragraph below is superseded on this point.

**When toggles apply (2026-11-18, Task 105a):** the owner asked for `/plugin-restart` after every toggle, then said they drive sessions from the phone's Remote Control, which has no such command; Claude can't run slash commands from a tool call either. So a toggle only takes effect when the next session starts. Set plugins at the end of each task, for the next task (its plugins column in the status table of `docs/PLAN.md`, see [[plan-always]]), then run `account-sync-heal.mjs` and say in the report what the next session will have. Don't ask the owner to type `/plugin-restart` or `/reload-plugins`. Mid-task needs: work without the plugin, or say what waits for the next session.

Agent calls (2026-11-10, Task 85): with context-mode on, its PreToolUse hook rewrites every Agent prompt, so auto mode can't approve any subagent (two denials). For a phase that needs agents (the impeccable finish reviewer and documenter), turn context-mode off and the needed plugin on, then `/reload-plugins`.

**Missing plugin at task start (2026-12-12, Task 73):** Task 73 listed context7, it was off, and I worked without it. The owner said that was bad. If a task's plugins column names a plugin whose tools are missing, say so before starting the work and wait for the owner to turn it on (they type `/reload-plugins`). Then check that its tools appear. If they still don't appear after the reload (the MCP server may start only in a new session), say so too.
