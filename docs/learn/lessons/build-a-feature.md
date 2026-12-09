# Build a feature

Start with the generator: `pnpm new:feature <name>` writes a feature in the standard's shape, every file below included, and inserts it into the shared lists at their `// @new-feature:<slot>` markers (`pnpm new:feature <module> --in <product>` for a product's module). Then change what it wrote. Test CRUD (`src/features/test-crud`) is the reference: each step below shows its code. The one text on building a feature is `docs/guides/crud.md`.

## 1. The schema

One Zod schema validates the form on the client and the server function's input. Inputs are `z.strictObject`; the shared field builders are in `src/lib/validation.ts`.

<!-- code: src/features/test-crud/schema.ts#input -->

## 2. The table and its migration

The table goes in `src/server/db/schema/`, with its layer's prefix (none for the core). Then `pnpm db:generate --name <layer>_<what>`, `pnpm db:lint`, and `pnpm db:lint --ship` to record the new file. A shipped migration is never edited.

<!-- code: src/server/db/schema/test-crud.ts -->

## 3. The repository

SQL only, over an injected `Db` or `Tx`, with the helpers of `src/server/db/crud.ts` and `src/server/db/list.ts`. A list is one `listPage` call.

<!-- code: src/server/test-crud/repository.ts#list -->

## 4. The service

The rules: access first, then the write in a transaction with its audit line (`withAudit`, or `inTransaction` for the rest). A refusal is an `AppError` (`ruleError`, `notFound`), never a bare `Error`. Anything that leaves the app (an email, an event) goes after the commit.

<!-- code: src/server/test-crud/service.ts#create -->

## 5. The server functions

A literal chain: `createServerFn`, the guards (`require…` refuses, then `with…` provides), `.validator(zodInput(schema))`, and a handler that is one call into the service with its return type. Each function has its row in `tests/server/functions-guards.test.ts`.

<!-- code: src/functions/test-crud.ts#functions -->

## 6. Queries and writes

`queries.ts` holds the reads (`<thing>QueryOptions`) and one object of writes (`<feature>Mutations`). Only loaders import it, with `await import(…)`.

<!-- code: src/features/test-crud/queries.ts#reads -->

<!-- code: src/features/test-crud/queries.ts#writes -->

## 7. The route

Search, loader, head and one component. The loader awaits the queries (`ensureQuery`, `listLoader`) and imports `queries.ts` on demand, so its server-function stubs stay out of every other page's JavaScript.

<!-- code: src/routes/_admin/admin/test-crud/index.tsx -->

## 8. The list

The list contract: `listSchema` in `search.ts`, `listLoader` in the route, `useListPage` and `CrudListPage` in the component. The URL is the state. Writes go through `useCrudMutation` over the list's collection: they show at once and roll back if the server refuses.

<!-- code: src/features/test-crud/components/test-crud-list.tsx#list -->

## 9. The form

`useCrudForm` over the feature's mutations, rendered with `CrudForm` and the kit's fields (`form.AppField`). Saving is optimistic: a refusal reopens the form with the input on its fields.

<!-- code: src/features/test-crud/components/test-crud-form.tsx#form -->

## 10. Permissions

A permission is `<resource>:<action>`, listed in the catalog. The server checks it (`requirePermission`); routes add `assertRoutePermission`; the UI only hides what the server would refuse (`useCan`, `<Can>`).

<!-- code: src/features/rbac/lib/permissions.ts#catalog -->

## 11. Tests

A service test runs against a real Postgres (PGlite, `createTestDb`); components run in jsdom; stories run in real Chrome. Name a test `<subject>[-<topic>].test.ts`.

<!-- code: tests/server/test-crud-service.test.ts#test -->

## 12. Stories, messages and docs

- **Stories** sit beside the component (`test-crud.stories.tsx`) and run in Chrome twice, en/light and ne/dark, with axe.
- **Messages:** every string in both `messages/en.json` and `messages/ne.json`, named `<feature>_<part>_<name>`, called at render time as `m.key()`. Never in a module-level constant: on the server it would freeze the first request's language.
- **Docs:** the area's guide moves in the same commit, and a non-obvious choice gets a numbered entry in `docs/decisions/`, and `pnpm docs:index` rewrites its index (a test fails when it is behind).

## The shape of a feature

Every file a CRUD feature has, from `docs/guides/crud.md`, "The shape":

<!-- doc: docs/guides/crud.md#the-shape -->

## Pitfalls already solved

<!-- doc: docs/guides/crud.md#pitfalls-already-solved -->
