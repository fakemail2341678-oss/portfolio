# Tests and the gates

The test suites, the commands that run them, and what each one covers.

| Suite | Command | What it covers |
| --- | --- | --- |
| Unit, components, server | `pnpm test` | Vitest: plain code, jsdom components, services on PGlite |
| Stories | `pnpm test:storybook` | Every story in Chrome, en/light and ne/dark, axe |
| Browser review | `pnpm test:e2e` | Every page on a production build, 2 languages × 2 themes × 3 widths: axe, overflow, console, CSP, layout shift; and the flows |
| The standard | `pnpm standard` | Folders, names and the one way for each thing: any deviation fails |

`pnpm gates` runs them all (with `typecheck`, `check`, `knip`, the builds, `i18n:check` and the bundle budget), narrowed to what changed, and prints what each covered. Work is done when they are green with no warnings. Read `docs/guides/testing.md`; what follows is that guide's sections as written there, then every test file.

## Which test goes where

A test file lives in `tests/unit` (pure logic), `tests/server` (PGlite) or `tests/components` (jsdom), named `<subject>[-<topic>].test.ts` after the feature, module or file it tests (the standard's `test-place` and `test-name`). A flow through the browser is a Playwright spec in `e2e/flows/`; a new page needs only its line in `e2e/support/pages.ts` for the browser review.

| What you changed | The test it needs |
| --- | --- |
| A schema, a helper in `src/lib`, URL or list logic | `tests/unit/<subject>.test.ts`; a `*-properties.test.ts` (fast-check) when the rule has a domain to explore |
| A repository or a service | `tests/server/<feature>-service.test.ts` on `createTestDb()`; refusals checked with `code(promise)` and `reason(promise)` |
| A server function | Its row in `tests/server/functions-guards.test.ts`; a product's function also its row in `tests/server/<product>-access.test.ts` |
| A list's SQL | Its query budget in `tests/server/db-budgets.test.ts` |
| A component with behaviour (a field, a hook, a write) | `tests/components/<area>/<subject>.test.tsx` (jsdom, `userEvent`), and its story beside it |
| A component's look | A `*.stories.tsx` beside it: runs in Chrome twice, en/light and ne/dark, with axe |
| A page | Its entry in `e2e/support/pages.ts` (the browser review); a public page also in `INDEXABLE` (`tests/utils/indexable-pages.ts`) |
| A whole user journey | A flow in `e2e/flows/`, importing `test` from `e2e/support/fixtures.ts` |
| A migration | `pnpm db:lint`; `tests/server/migrations-upgrade.test.ts` runs the newest on seeded data |

## The suites

<!-- doc: docs/guides/testing.md#the-suites -->

## How to write them: the patterns

<!-- doc: docs/guides/testing.md#patterns -->

## Writing an end-to-end test

<!-- doc: docs/guides/testing.md#writing-a-test -->

## Storybook

<!-- doc: docs/guides/testing.md#storybook -->

## The browser review

<!-- doc: docs/guides/testing.md#the-browser-review-e2e-review-spec-ts -->

## The standard's tests

<!-- doc: docs/guides/testing.md#the-standard-s-tests-tests-unit-standard -->

## Coverage floors

<!-- doc: docs/guides/testing.md#coverage-floors -->

## Mutation, load and visual tests

<!-- doc: docs/guides/testing.md#mutation-load-and-visual-tests -->

## What `pnpm gates` runs

<!-- doc: docs/guides/testing.md#pnpm-gates -->

## Testing pitfalls already solved

<!-- doc: docs/guides/testing.md#pitfalls-already-solved -->
