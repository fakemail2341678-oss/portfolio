# Plan: CI green on GitHub (2026-12-05)

CI run 47516789770 (commit 736f44f) failed in 10 jobs. The owner asked to keep pushing and fixing until every job passes, so the tasks run back to back without a stop between them.

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | Template rows: the AI module and the Learn page survive strip-demo | medium | none | done (cd132d7, all 7 rows green) |
| 2 | Timing and layout: portal checks wait in stories, `/dev/learn` at 390px, e2e waits for hydration | medium | none | done |
| 3 | Coverage floors: tests for the new code under the floors | high | none | done (all floors met locally) |
| 4 | Push, read CI, fix what is left until every job passes | high | none | done (35cb599: 17 of 17 jobs green) |

## Task 1: Template rows

What failed:
- `pnpm typecheck` in 5 rows (all layers, `--keep-apps`, `--keep-marquee`, `--keep-chaal`, and `--keep-portfolio` at knip): strip-demo's knip removed `@tanstack/ai` and `@tanstack/ai-gemini`, but `src/server/ai/` stayed, because no layer owns it. With only the portfolio kept, knip calls `runAi` unused.
- `pnpm test` in `--keep-taskline` and `--keep-kharcha`: `tests/unit/learn.test.ts` expects `PACKAGE_USES` to name no package that is gone, and more than 300 test files.

Fix:
- `src/server/ai` goes into strip-demo's `SHARED` (portfolio, taskline, kharcha). `runAi` gets `@public` with its reason.
- strip-demo drops the `PACKAGE_USES` lines of packages knip removed.
- The test-file count is checked against the tree, not a fixed number.

## Task 2: Timing and layout

- Storybook `kharcha-shell.stories.tsx > Create Menu`: the menu fades in. Wait for it with `waitFor`, as `primitives.stories.tsx` already does.
- E2E shard 1: `/dev/learn` at 390px has inline `code` wider than the viewport. Let inline code wrap.

## Task 3: Coverage floors

`pnpm test:coverage` failed on `src/server/*.ts` (lines 93.97 < 94, branches 83.48 < 85), `src/lib/**` (branches 84.76 < 85) and `src/features/portfolio/**` (lines 39.98 < 41, branches 31.95 < 33). Find the new untested code from the per-file summary and test it. Floors stay as they are (NEVER 9).

## Task 4: Done

CI run 47524234480 on `35cb599`: all 17 jobs green. Four pushes:

- `cd132d7`: template rows green (7 of 7).
- `9cb6528`: coverage floors met, e2e learn review fixed; Storybook's reduced-motion attempt broke other stories.
- `57e586f`: reduced motion reverted; 17 portal checks in 11 story files wait with `waitFor`. Storybook green.
- `35cb599`: e2e runs 3 workers on CI's 4 processors (was 4), `hydrated(page)` before key presses, URL-writing selects and the offline click. E2E shard 1 went from 3 failed and 4 flaky to green; shards took 11 to 18 min (were 14 to 19).

Left for the owner: two tests were flaky once and passed on retry (`e2e/flows/test-crud.spec.ts` "create, edit, publish and delete an item", and the review of `/app/marquee/sign-up` light 390 en). Nothing failed.
