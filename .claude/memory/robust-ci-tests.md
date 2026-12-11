---
name: robust-ci-tests
description: "Write tests and code that pass on GitHub CI, not only locally: template matrix, coverage floors, animation timing, 390px layout, no magic counts"
metadata:
  node_type: memory
  type: feedback
  originSessionId: c0fc93fe-5e2f-4b3c-be14-2d68f1fa914b
  modified: 2026-12-05T13:17:37.802Z
---

Write every test, and the code it covers, so it passes on GitHub's CI the first time. CI runs more than the cheap task-end checks ([[tests-only-on-request]]): seven strip-demo template rows, coverage floors, Storybook in two projects, the e2e browser review at 390px over five shards, on runners two to three times slower than the laptop.

Rules, each from a real CI failure on 2026-12-05 (run 47516789770):
- **The template rows strip layers.** A test, list or count must hold with any layer gone. Derive the expected value from the tree, never a magic number (`rows.length > 300` failed at 207 and 217). A list naming layer things (packages, files) must be derived from what exists or carry `// @<layer>` markers.
- **Code several layers share goes in strip-demo's `SHARED`** (`scripts/lib/strip-markers.ts`), removed when all its layers go. `src/server/ai` was missing: strip-demo's knip removed `@tanstack/ai`, and the leftover files broke `pnpm typecheck` in five rows. A core helper only some layers call needs `@public` with its reason, or knip fails a row (`runAi` with only the portfolio kept).
- **Coverage floors sit half a point under what was measured.** New code in a floored area (`src/server/*.ts`, `src/lib/**`, a layer's features) ships with tests for its branches in the same task, or CI's `pnpm test:coverage` fails.
- **Wait, never assume timing.** Menus, dialogs, popovers and sheets are in the DOM before they are visible (fade-in, positioning frame). In stories check them with `await waitFor(() => expect(…).toBeVisible())`; `findBy…` alone is not enough. Never emulate reduced motion in Storybook to dodge this: tried 2026-12-05, it changed app behavior (billboard paused, dark-ne contrast fails) — decision 0392. In e2e, call `hydrated(page)` (`e2e/support/fixtures.ts`) after a `goto` or `reload` and before any key press: `networkidle` comes before hydration on CI. No fixed sleeps, no reliance on order or speed. Fix a flake's whole class at its cause, not one line: the first per-line fix left the same failure in Chaal's dialogs.
- **Leave CPU for the server.** e2e runs `availableParallelism() - 1` workers (3 on CI's 4 vCPU, decision 0392); with 4, random flows lost inputs every run. Flakes that move between specs each run point at contention, not the spec.
- **Every page fits 390px.** New inline code, long paths or tables wrap (`[overflow-wrap:anywhere]`) or sit in an `overflow-x-auto` box; the review fails anything wider.
- **No real network, clock or locale.** Outbound calls are faked, dates fixed, both locales checked.

**Why:** on 2026-12-05 the owner found most CI jobs failing (typecheck, test, knip in the template rows, coverage, Storybook, e2e) after work that passed local checks, and said: "make sure to keep memory note of writing test that wont fail in github they need to be robust".

**How to apply:** check new tests and code against these rules while writing them. At task end, name which of these CI-only checks the change touches and that they are still unrun locally. When CI fails, read the failed jobs' logs (`gh run view <id> --json jobs`, then `gh api repos/{owner}/{repo}/actions/jobs/<job>/logs`) before changing anything. Related: [[template-matrix-rows]], [[plan-always]].
