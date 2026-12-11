---
paths:
  - "tests/**/*.{ts,tsx}"
  - "e2e/**/*.ts"
  - "src/**/*.stories.tsx"
---

# Tests

Guide: `docs/guides/testing.md`. Running them: the `gates` skill.

- A test file lives in `tests/unit` (pure logic), `tests/server` (PGlite), `tests/components` (jsdom) or `tests/api` (over HTTP against the harness, G33), and is named `<subject>[-<topic>].test.ts`, where the subject is the feature, module or file it tests.
- Before moving or rewriting code that has no test, write the test.
- Server tests use `tests/utils/test-db.ts` (`reset()`, `snapshot()`, `restore()`); a test that signs in calls `harness.resetRateLimits()` first.
- A new server function MUST get its row in `tests/server/functions-guards.test.ts`, and a product's function its row in the product's access test. A module generated with `--in <product>` has its own matrix, `tests/server/<product>-<module>.test.ts` (decision 0314).
- A new page MUST be listed in `e2e/support/pages.ts`; a public one also in `INDEXABLE` (`tests/utils/indexable-pages.ts`), which the route SEO and sitemap tests read.
- Stories sit beside their component as `*.stories.tsx` and pass axe in en/light and ne/dark.
- The standard's own tests are in `tests/unit/standard/`. Any deviation fails: fix the code. A rule changes only by a decision in `docs/decisions/`.
- NEVER skip a gate, weaken an assertion or delete a test to get green. NEVER run a full suite when `pnpm gates` narrows it, except in a Part's last task.
- Every export of `tests/utils` and `scripts` MUST say what it is for in a comment above it: `/dev/docs/reference` shows it (`documented-export`, decision 0316).
