---
name: e2e-workers-memory
description: Since Task 99 (2026-11-15) worker counts come from free memory in the configs, so no --workers/--maxWorkers flag; still run suites in the foreground, split to fit 10 min, and clean orphans after a stopped run
metadata:
  node_type: memory
  type: feedback
  originSessionId: 5ea5c3b8-0aea-42ee-bd27-1e326ec75f93
  modified: 2026-12-06T13:20:51.120Z
---

Since Part 9 Task 99 (2026-11-15, decision 0296) the suites pick their own worker counts from the machine's free memory (`scripts/lib/workers.ts`, used by `vitest.config.ts` and `playwright.config.ts`). Run `pnpm test`, `pnpm test:storybook` and `pnpm test:e2e` with no `--maxWorkers` / `--workers` flag; `GATE_WORKERS=<n>` forces a count. `pnpm gates` runs every gate in order, narrowed to the changed files.

**Why the caps existed:** on 2026-11-09 (Task 78) Playwright's default (6 workers) opened ~57 Chromes on this 11.7 GB machine and the run was killed for low memory; on 2026-11-10 and 2026-11-12 `pnpm test` and `test:storybook` were killed as background jobs for the same reason. The owner pointed out the orphan Chromes were mine.

**Still applies:**
- After any stopped or killed run, run `pnpm gates:clean` (it stops leftover runners, workers, the e2e harness and server, and Playwright's Chromes) before going on.
- Prefer the foreground. A foreground command over 10 min is moved to the background, and the reaper has stopped idle background jobs before. The full e2e suite is about an hour at two workers: run it in shards (`--shard=n/10`, each under 10 min) or keep working while it runs. Don't restart a reaped run without the owner's word.
- Observed on 2026-11-15 (Task 100, 3.7 GB free): `pnpm gates --only=<gate>` started with `run_in_background`, one gate group per job, finished every time with no reaping (test 10 min 12 s, storybook 6 min 37 s, builds, e2e 59 min 10 s for the narrowed run). The test gate alone went over the 10-minute foreground limit, so on a machine this short of memory start `test`, `storybook` and `e2e` in the background from the start and wait for the notification. (My reading: one job at a time is what kept them alive; two at once was not tried.)
- The TypeScript language server plugin's `tsserver` held 1.7–1.9 GB (Task 99; 2026-12-06), which costs one e2e worker on this machine. Superseded 2026-12-06: stop it yourself before a suite run (see [[free-memory-yourself]]).
- Playwright fixes its worker count when the run starts: free memory first. If a long run started on 1 worker, freeing memory and restarting it can win (Task 15: 4,383 tests, ~97 min left at 1 worker vs ~45 min at 3).

These suites run only when the owner asks ([[tests-only-on-request]]). Related: [[free-memory-yourself]], [[machine-throttle-check]].
