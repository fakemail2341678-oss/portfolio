---
name: gates-run-everything
description: "'Run the gates' = all 44 gates (G1-G44 in docs/PLAN.md, later testing.md), no stop on failure, fix all, rerun, commit, push main, watch GitHub CI green"
metadata:
  node_type: memory
  type: feedback
  originSessionId: fcf869cb-4443-40b5-bd57-fc6ddf9e3bd3
  modified: 2026-12-05T16:44:42.052Z
---

When the owner says "run the gates" (or "all tests"), run all 44 gates. The list is G1–G44 in `docs/PLAN.md` ("The 44 gates"); once Task 15 of that plan ships, it lives in `docs/guides/testing.md`, and `pnpm gates --full` runs them all.

The procedure, in this order:
1. Run every gate. Never stop on a failure; finish the whole run first.
2. Fix every failure at its cause. Never weaken a test or rule to pass (CLAUDE.md NEVER 9).
3. Rerun the failed gates (and any the fixes could affect) until all are green.
4. Commit on `main`, then **push**. The request to run the gates is the owner's permission to push that work.
5. Watch the GitHub CI run (`gh run watch` / `gh run view`) until every job finishes. If a job fails, read its log, fix, commit, push again, and watch again until CI is green.
6. Report every gate by id with passed, failed-then-fixed, or not run (and why), plus the CI run's result.

Until the plan's runner exists, run each gate's command by hand; a gate not built yet is reported as "not built", never silently dropped. Before a run, check `package.json` scripts and `.github/workflows/*.yml` for anything newer than the list.

**Why:** on 2026-12-05 the owner said: "run absolutely all tests available dont miss even one like even lighthouse load unit integration api etc", then approved 13 new suites and said "44 gates should run when i say run gates … run all gates without stopping on error fix all issues then check them and push code and check if gh ci runs without error or not".

**How to apply:** this widens what "run the gates" means. At task end, [[tests-only-on-request]] still holds (cheap checks only). Before the run, follow [[machine-throttle-check]], [[free-memory-yourself]] and [[e2e-workers-memory]]; template rows per [[template-matrix-rows]]. This is the one exception to "no push unless asked" in [[commit-on-main-when-done]]. Related: [[advanced-testing-standard]], [[robust-ci-tests]].
