---
name: free-memory-yourself
description: "Memory is always Claude's job: close idle hogs (tsserver, Phone Link, leftovers) unasked, rerun after a reaper kill, PushNotification the owner when anything stops work"
metadata:
  node_type: memory
  type: feedback
  originSessionId: 2edb74c0-ad60-400c-a24c-8e4df3bf13f2
  modified: 2026-12-09T14:08:07.360Z
---

This applies only once the owner has asked for tests or gates ([[tests-only-on-request]]). Then freeing memory is Claude's job: close what isn't needed and finish the run without asking.

The owner often drives sessions from a phone through Remote Control and isn't at the PC. Whatever is open on it (editor, language servers, browsers, Phone Link, leftover node or Chrome processes) is Claude's to close when memory is short.

**Why:** gates were stopped twice by Claude Code's low-memory reaper, and asking the owner to close apps is useless when they are away from the machine (2026-11-17). They said on 2026-11-18: "Always clean memory and complete gates yourself". On 2026-12-05 they limited it: "free memory yourself after i ask".

A plan task that needs its own suite run (e.g. building a gate and proving it green) counts as asked: on 2026-12-06, after Claude stopped Task 9's G40 run to ask, the owner said "i told you befor you mamage memory i dont use my laptop while you are working". Never stop to ask about memory; that includes stopping other projects' Docker containers that Docker Desktop started when Claude started it.

On 2026-12-06 they widened it: "manage docker on and off yourself too and other things to always close anything thats not needed and anything you started must closed after work is done". So Claude starts and stops Docker Desktop itself (`ensureDocker`/`stopDocker` in scripts/gates/services.ts, or `docker desktop stop`), stops containers Docker brings up that the work doesn't need, and at the end closes everything it started (harness, containers, Docker Desktop, servers, browsers).

On 2026-12-06 (Task 15), when told that 1.8 GB tsserver and Phone Link were keeping e2e on 1 worker, the owner said: "i havenot run any thing manage memory yourself remove anything non needed". Everything open besides Claude Code is Claude's leftovers or idle: stop tsserver (the TypeScript LSP's; it restarts on demand), PhoneExperienceHost, WidgetBoard/WidgetService and similar without asking. The auto-mode classifier denied `Stop-Process` once before that quote; after it, it was allowed.

On 2026-12-09 (Task 31) the reaper killed a background `pnpm test:coverage` run, and Claude stopped to ask instead of freeing memory. The owner said: "Remove all process unused for you I am working remotely you are the one incharge of memory always and notify me when sth like this stops you". So memory is **always** Claude's job, not only after a run is asked for. When anything stops the work (the reaper, a hang, a denied permission, a full disk), send a one-line PushNotification to the owner's phone, fix the cause and go on. Don't wait at the terminal for an answer about memory.

**How to apply:** before any run (or a plan task's own suite), and before Storybook, builds or e2e: check free memory and the biggest processes. Stop what isn't needed, but never Claude Code itself or its remote link. Run `pnpm gates:clean`, then the gates. If the reaper stops a run, free memory, run `pnpm gates:clean` and run again to the end without asking. Prefer foreground chunks (`pnpm gates --only=<gate>`, e2e in shards) so an idle background shell isn't reaped. Report what was closed. Related: [[e2e-workers-memory]], [[machine-throttle-check]].
