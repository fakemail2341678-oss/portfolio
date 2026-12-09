# File structure

Where each kind of code lives. A new file goes in the folder its kind names, and `pnpm standard` checks it.

| Folder | What goes there |
| --- | --- |
| `src/routes` | File routes: search, loader, head, and a component from a feature. Thin by rule |
| `src/features/<name>` | One feature: `schema.ts`, `search.ts`, `keys.ts`, `queries.ts`, `collection.ts`, `columns.tsx`, `filters.tsx`, … and `components/`, `hooks/`, `lib/` |
| `src/functions` | Server functions: one file per feature, each function a guard chain and one call into a service |
| `src/server/<name>` | Server-only code: `repository.ts` (SQL only) and `service.ts` (rules, transactions, audit) |
| `src/components`, `src/hooks`, `src/lib` | Shared code: the kit, hooks and helpers. They import no feature, function, route or server code |
| `src/middleware` | The guards (`requirePermission`, `withServices`, …) and the request's middleware |
| `messages/` | Every user-visible string, in `en.json` and `ne.json` |
| `drizzle/` | Migrations, one per schema change, never edited once shipped |
| `tests/`, `e2e/` | Vitest (unit, components, server on PGlite) and Playwright (flows and the browser review) |
| `scripts/` | The repository's tools: `pnpm standard`, `pnpm gates`, the generator, seeds |

## Where code lives

Every folder in full, from `docs/guides/conventions.md`, as written there.

<!-- doc: docs/guides/conventions.md#where-code-lives -->
