---
name: machine-throttle-check
description: "Before timing gates or running e2e, check the laptop is unlocked, cool and idle; a locked or overheated machine ran 3x slower and hung Chrome"
metadata:
  node_type: memory
  type: project
  originSessionId: 638b0765-91a8-4f77-b008-01bc861d8be3
  modified: 2026-12-05T12:00:33.173Z
---

Before measuring gate times or running browser tests (e2e, Storybook), check the owner's laptop is in a state where the numbers mean something: session unlocked, no runaway process, processor not throttled.

Observed on 2026-11-14 (Part 9 Task 98):
- `WidgetService.exe` (Windows Widgets) had used 3 to 5 cores since 11:37 (83,556 CPU-seconds by 18:58). The owner allowed stopping it; Windows restarted it quietly.
- From about 18:30 the session was locked (`LogonUI` running) and the laptop was overheating (the owner's word). The same fixed loop went 1.7 s, 2.7 s, 4.8 s in three back-to-back runs; cold `pnpm typecheck` took 335 s against 100 s earlier; no core ran above 70% of nominal speed.
- In that state headless Chrome fired no `requestAnimationFrame` for 8 s, so the browser review's `page.evaluate` timed out and the Playwright runner hung with no output (shard 7, twice). A stuck runner leaves orphan `chrome.exe` with `playwright_chromiumdev_profile` in the command line.
- The owner restarted the machine to cool it. Every gate time measured that day is suspect and has to be measured again.

Which of the lock and the heat caused the slowdown was not separated; treating them as one cause is my reading.

**Why:** Task 98's baseline is what every later "faster" claim in Part 9 is compared with, and a day of numbers was lost to this.

**How to apply:** run a short fixed CPU loop three times before a timing session: if the times climb, stop and tell the owner instead of measuring. (`scripts/audit/measure.ts`, which recorded `busyBeforePercent`, was deleted in the 2026-12-04 cleanup; see [[cleanup-name-each-removal]].) When an e2e run prints nothing for minutes, check `LogonUI` and CPU speed before suspecting the app. Related: [[e2e-workers-memory]], [[tests-only-on-request]].
