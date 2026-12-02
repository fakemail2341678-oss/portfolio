# Learn

The path through this repository, in order: what a developer, or an AI session, needs to work here. With `pnpm dev` it is the page `/dev/learn`, and every block of code on it is taken from the real files by `learn:start <name>` and `learn:end <name>` markers, so it shows the code that runs. `/dev/learn/reference` lists every export of the shared folders, built from the source with its doc comment, its first use and its live example (decision 0316). Each step names the guide that says more.

## Run it

1. `pnpm install`, then `pnpm setup:local`: it writes `.env` with a fresh secret, compiles the messages and makes a local database.
2. `pnpm dev:local` serves the app at `http://localhost:3000` on a local PGlite database kept in `.data/pglite` (`pnpm dev` uses `DATABASE_URL` from `.env`, `pnpm dev:offline` an in-memory database with every outside service off).
3. `pnpm diagnose` checks Node, `.env`, the database and the ports, and prints the fix for what fails.
4. Open `/dev` for the demo, `/dev/examples` for one working page per module, `/admin` for the admin (`pnpm db:seed all` writes the demo accounts).
5. On any page, the TanStack devtools' "This page" panel (the button at the bottom right) names the route's file, its feature, what its loader reads, what it checks and its guide, for the page and each layout around it.

The `/dev` pages exist only under `pnpm dev` (and in the e2e harness's build): a production build answers 404 there.

## The map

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

Names: files are kebab-case, a component file is `<thing>-<role>.tsx` (the roles are `COMPONENT_ROLES`), a hook lives in `use-<thing>.ts`. Exports are `<feature>Keys`, `<thing>QueryOptions`, `<feature>Mutations`, `<feature>Rows` and `<thing>Schema` with its type `<Thing>`. Server functions start with a verb of the standard (`list`, `get`, `search`, `create`, `update`, `delete`, `set<Field>`, …). The full statement is in `docs/guides/conventions.md`, "The standard", and `pnpm standard` checks it in two seconds.

## A request, end to end

1. **Server entry** (`src/server.ts`): Sentry starts, Paraglide resolves the locale from the URL, and an `AppError`'s status becomes the HTTP status.
2. **Request middleware** (`src/start.ts`): security headers with a per-request CSP nonce, CSRF for server functions.
3. **Router:** `/ne/…` maps onto the same routes; the root loads the session into the Query cache; layout guards run (`_authed`, `_admin`).
4. **Loader:** `ensureQuery(queryClient, options)` (or `listLoader` for a list). The query function calls a server function.
5. **Server function:** the guards (`requirePermission`, then `withServices`), the Zod validator, then one call into a service, which calls its repository.
6. **Response:** the page streams as HTML with the Query cache in it and hydrates without asking again. The first load asks the server for nothing more (the e2e review fails a page that does).

Read `docs/guides/architecture.md` for the layers and `docs/guides/routing-data.md` for loaders and server functions.

## Build a feature

Start with the generator: `pnpm new:feature <name>` writes a feature in the standard's shape, every file below included, and inserts it into the shared lists at their `// @new-feature:<slot>` markers (`pnpm new:feature <module> --in <product>` for a product's module). Then change what it wrote. Test CRUD (`src/features/test-crud`) is the reference: each step below shows its code. The one text on building a feature is `docs/guides/crud.md`.

### 1. The schema

One Zod schema validates the form on the client and the server function's input. Inputs are `z.strictObject`; the shared field builders are in `src/lib/validation.ts`.

<!-- code: src/features/test-crud/schema.ts#input -->

### 2. The table and its migration

The table goes in `src/server/db/schema/`, with its layer's prefix (none for the core). Then `pnpm db:generate --name <layer>_<what>`, `pnpm db:lint`, and `pnpm db:lint --ship` to record the new file. A shipped migration is never edited.

<!-- code: src/server/db/schema/test-crud.ts -->

### 3. The repository

SQL only, over an injected `Db` or `Tx`, with the helpers of `src/server/db/crud.ts` and `src/server/db/list.ts`. A list is one `listPage` call.

<!-- code: src/server/test-crud/repository.ts#list -->

### 4. The service

The rules: access first, then the write in a transaction with its audit line (`withAudit`, or `inTransaction` for the rest). A refusal is an `AppError` (`ruleError`, `notFound`), never a bare `Error`. Anything that leaves the app (an email, an event) goes after the commit.

<!-- code: src/server/test-crud/service.ts#create -->

### 5. The server functions

A literal chain: `createServerFn`, the guards (`require…` refuses, then `with…` provides), `.validator(zodInput(schema))`, and a handler that is one call into the service with its return type. Each function has its row in `tests/server/functions-guards.test.ts`.

<!-- code: src/functions/test-crud.ts#functions -->

### 6. Queries and writes

`queries.ts` holds the reads (`<thing>QueryOptions`) and one object of writes (`<feature>Mutations`). Only loaders import it, with `await import(…)`.

<!-- code: src/features/test-crud/queries.ts#reads -->

<!-- code: src/features/test-crud/queries.ts#writes -->

### 7. The route

Search, loader, head and one component. The loader awaits the queries (`ensureQuery`, `listLoader`) and imports `queries.ts` on demand, so its server-function stubs stay out of every other page's JavaScript.

<!-- code: src/routes/_admin/admin/test-crud/index.tsx -->

### 8. The list

The list contract: `listSchema` in `search.ts`, `listLoader` in the route, `useListPage` and `CrudListPage` in the component. The URL is the state. Writes go through `useCrudMutation` over the list's collection: they show at once and roll back if the server refuses.

<!-- code: src/features/test-crud/components/test-crud-list.tsx#list -->

### 9. The form

`useCrudForm` over the feature's mutations, rendered with `CrudForm` and the kit's fields (`form.AppField`). Saving is optimistic: a refusal reopens the form with the input on its fields.

<!-- code: src/features/test-crud/components/test-crud-form.tsx#form -->

### 10. Permissions

A permission is `<resource>:<action>`, listed in the catalog. The server checks it (`requirePermission`); routes add `assertRoutePermission`; the UI only hides what the server would refuse (`useCan`, `<Can>`).

<!-- code: src/features/rbac/lib/permissions.ts#catalog -->

### 11. Tests

A service test runs against a real Postgres (PGlite, `createTestDb`); components run in jsdom; stories run in real Chrome. Name a test `<subject>[-<topic>].test.ts`.

<!-- code: tests/server/test-crud-service.test.ts#test -->

### 12. Stories, messages and docs

- **Stories** sit beside the component (`test-crud.stories.tsx`) and run in Chrome twice, en/light and ne/dark, with axe.
- **Messages:** every string in both `messages/en.json` and `messages/ne.json`, named `<feature>_<part>_<name>`, called at render time as `m.key()`. Never in a module-level constant: on the server it would freeze the first request's language.
- **Docs:** the area's guide moves in the same commit, and a non-obvious choice gets a numbered entry in `docs/decisions.md`, and `pnpm docs:index` rewrites its index (a test fails when it is behind).

## Tables and filters

`DataTable` takes the rows, the columns (`columns.tsx`) and a `tableId` for the user's saved preferences (page size, hidden columns, density). `<FilterBar>` is a GET form, so filters work without JavaScript; `defineFilters` declares the chips once. Feeds (newest first, "More", no total) use the cursor contract: `feedSchema`, `useFeed`, `<FeedList>`. Read `docs/guides/tables-filters.md` and `docs/guides/search-filters-masking.md`; `/dev/examples/data-table`, `/dev/examples/filters` and `/dev/examples/feed` show them.

## Forms

`useAppForm` with the kit's fields (`src/components/forms/fields`: text, number, currency, date, choice, file, image, rich text, list, blocks, localized), validated by the feature's Zod schema. A server's field errors land on their fields. Try every field at `/dev/forms`; read `docs/guides/forms.md`.

## Writes

One write hook: `useCrudMutation` over the feature's collection, or `useCrudForm` for a form. Writes are optimistic where it is safe (PLAN 15.6): a create sends an id made on the client (`newId()`) and its repository inserts once, so sending it twice makes one row; a refusal rolls back and says why; an unknown failure keeps the change, marks it saving and retries; a delete offers Undo. Credentials, purges and what leaves the app wait for the server. Read `docs/guides/state.md`, "Writes"; `/dev/examples/optimistic` shows it.

## State

| Need | Where it lives |
| --- | --- |
| Server data on a page | TanStack Query: the loader's `ensureQuery`, the component's `useSuspenseQuery` |
| A list's rows you write to | A TanStack DB collection (`collection.ts`) over the Query data |
| A list's filters, sort and page | The URL (search params) |
| A form's values | TanStack Form |
| UI preferences (theme, density, tables) | The preferences store (TanStack Store), kept in cookies so the server renders with them |

`useQuery` is only for data asked for after an interaction (`enabled`) or live data over a server-rendered first paint (a `// useQuery: <reason>` comment). Read `docs/guides/state.md`.

## Errors

A refusal is an `AppError` with a code (`VALIDATION`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, …) and the HTTP status that goes with it; the UI shows it through the write hook, the form's fields, or the router's `ErrorPage`. A broken invariant is `internalError(message)`. A server route is `defineApiRoute` or `defineCron`, a call to another service `createOutbound`. Log with `log()`: each line carries the request id and the user, and secrets are redacted. Read `docs/guides/routing-data.md` and `docs/guides/observability.md`; `/dev/examples/errors` shows every failure page.

## i18n

English and Nepali, `/ne/…` for Nepali. Strings are Paraglide messages; dates, numbers and money are formatted by `src/lib/i18n` (`formatDate`, `formatNumber`, `formatMoney`), with Devanagari digits in Nepali. Money is integer minor units (`toMinor`). `pnpm i18n:check` finds missing or empty translations. Read `docs/guides/i18n.md`.

## Auth and RBAC

Better Auth signs users in; roles are sets of permissions edited in the admin's matrix. Every protected server function runs `requirePermission("<resource>:<action>")` first, then `withServices`; a route adds `assertRoutePermission` in `beforeLoad`. The products have their own guards (`require<Product>User`, `with<Product>Services`) and services that resolve access before they read or write. Read `docs/guides/rbac.md`.

## Tests and the gates

| Suite | Command | What it covers |
| --- | --- | --- |
| Unit, components, server | `pnpm test` | Vitest: plain code, jsdom components, services on PGlite |
| Stories | `pnpm test:storybook` | Every story in Chrome, en/light and ne/dark, axe |
| Browser review | `pnpm test:e2e` | Every page on a production build, 2 languages × 2 themes × 3 widths: axe, overflow, console, CSP, layout shift; and the flows |
| The standard | `pnpm standard` | Folders, names and the one way for each thing: any deviation fails |

`pnpm gates` runs them all (with `typecheck`, `check`, `knip`, the builds, `i18n:check` and the bundle budget), narrowed to what changed, and prints what each covered. Work is done when they are green with no warnings. Read `docs/guides/testing.md`.

## The packages we use and why

| Package | For |
| --- | --- |
| TanStack Start and Router | Server rendering, file routes, server functions, typed search params |
| TanStack Query | Server data, cached and dehydrated into the page |
| TanStack DB | Optimistic writes over a list's rows |
| TanStack Form | Forms, validated by the same Zod schemas as the server |
| TanStack Store | UI preferences |
| TanStack Pacer | Debounce, throttle, queues: no hand-written timers (`// timer: <reason>` otherwise) |
| TanStack Hotkeys | Every shortcut, registered with a name so the shortcuts dialog lists it |
| Drizzle and Postgres (Neon; PGlite in tests and `dev:local`) | Tables, migrations, queries |
| Better Auth | Sign-in, sessions, two-factor |
| Zod | Every input, on both sides |
| Paraglide | Messages, compiled per message so a page ships only its own |
| Tailwind and shadcn/ui | Styles and the base components under the kit |

The versions and the services are in `docs/guides/architecture.md`; `/dev/stack` lists them.

## The products' layers

Layers sit on the core, each in its own folders. A product has a prefix for its tables, a shell, a kit and an admin, its own guards, and an access test that lists every function (`tests/server/<product>-access.test.ts`). A layer's code in shared files sits between strip markers, so `pnpm strip-demo` can remove it.

- **Taskline** at `/app/taskline`, tables `tl_`: `docs/guides/taskline.md`. <!-- @taskline -->
- **Marquee** at `/app/marquee`, tables `pd_`: `docs/guides/marquee.md`. <!-- @marquee -->
- **Chaal** at `/app/chaal`, tables `ch_`: `docs/guides/chaal.md`. <!-- @chaal -->
- **Kharcha** at `/app/kharcha`, tables `kh_`: `docs/guides/kharcha.md`. <!-- @kharcha -->
- **The portfolio** at `/`: `docs/guides/portfolio.md`. <!-- @portfolio -->
- **The showcase apps** at `/apps`: `docs/guides/apps.md`. <!-- @apps -->

## Checklists

**A new page:** a route with search, loader, head and one feature component; the loader awaits its queries; `seo()` if public (and the sitemap), `privateHead()` otherwise; the page in `e2e/support/pages.ts`; both message files.

**A new server function:** a verb of the standard; `require…` then `with…`; `.validator(zodInput(schema))` with a `z.strictObject`; one call into a service; its row in `tests/server/functions-guards.test.ts` (and the product's access test).

**A new table:** its layer's prefix; a migration from `pnpm db:generate --name <layer>_<what>`; `pnpm db:lint`, then `pnpm db:lint --ship`; a list's query budget in `tests/server/db-budgets.test.ts`.

**A new message:** `<feature>_<part>_<name>` in `messages/en.json` and `messages/ne.json` (`pnpm i18n:translate` drafts the Nepali to review); called as `m.key()` at render time; deleted when its UI goes.

**A new shared export:** a comment above it that says what it is for (the standard's `documented-export` rule); it then appears in the reference.

## Rules for AI sessions

- Read `CLAUDE.md` first, then the rules of the area (`.claude/rules/`), then the guide. `AGENTS.md` says the same for other tools.
- Follow the recipe for a repeated job in `.claude/skills/`: `new-feature`, `server-function`, `migration`, `gates`, `plan-task`.
- Fix what the editor hook reports (Biome, then `pnpm standard` for the file) before going on.
- Never skip a gate, or weaken a test or a rule of the standard to pass one.
- Docs move with the code, and records keep their words: done sections of the plan, old decisions and `docs/history` are not rewritten.
