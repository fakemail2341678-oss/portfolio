# Learn

The path through this repository, in order: what a developer, or an AI session, needs to work here. With `pnpm dev` it is the page `/dev/learn`, and every block of code on it is taken from the real files by `learn:start <name>` and `learn:end <name>` markers, so it shows the code that runs. The guides' sections it shows are read from the guides, and its tables of packages, of the standard's rules and of every test file from the repository, so they say what the code says (decision 0386). `/dev/learn/reference` lists every export of the shared folders, built from the source with its doc comment, its first use and its live example (decision 0316). Each step names the guide that says more.

## Run it

1. `pnpm install`, then `pnpm setup:local`: it writes `.env` with a fresh secret, compiles the messages and makes a local database.
2. `pnpm dev:local` serves the app at `http://localhost:3000` on a local PGlite database kept in `.data/pglite` (`pnpm dev` uses `DATABASE_URL` from `.env`, `pnpm dev:offline` an in-memory database with every outside service off).
3. `pnpm diagnose` checks Node, `.env`, the database and the ports, and prints the fix for what fails.
4. Open `/dev` for the demo, `/dev/examples` for one working page per module, `/admin` for the admin (`pnpm db:seed all` writes the demo accounts).
5. On any page, the TanStack devtools' "This page" panel (the button at the bottom right) names the route's file, its feature, what its loader reads, what it checks and its guide, for the page and each layout around it.

The `/dev` pages exist only under `pnpm dev` (and in the e2e harness's build): a production build answers 404 there.

## Every script

Every script of `package.json`, what it is for and every parameter it takes. "Passes on" means the arguments go to the tool the script wraps (Vitest, Playwright, Biome, Storybook, Vite).

### Set up and run

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm setup:local` | Fresh clone to runnable: checks Node, writes `.env` from `.env.example` with a fresh `BETTER_AUTH_SECRET` (never overwrites a value), compiles the messages, makes the local database in `.data/pglite` with an admin and the demo data. Safe to rerun | None |
| `pnpm diagnose` | Checks Node, pnpm, `.env`, the database (latency, migrations) and the ports, and prints the fix for what fails | None |
| `pnpm dev` | Compiles the messages per locale if they are missing, then the Vite dev server with SSR at `http://localhost:3000` on `DATABASE_URL` | None (port fixed at 3000) |
| `pnpm dev:local` | The dev server on PGlite in `.data/pglite`, kept between runs; applies new migrations on each start, seeds an admin, the demo data and the portfolio on the first | Env `LOCAL_DB_PORT` (default 54320) |
| `pnpm dev:offline` | The dev server on an in-memory PGlite (migrated and seeded) with every outside service off: console email, no Sentry, PostHog, Cloudinary, Turnstile or Google | `--port <n>` (default 3000; Vite refuses a second dev server of the same checkout), env `OFFLINE_DB_PORT` (default: any free port) |
| `pnpm build` | Production build: client, SSR and the Nitro server in `.output/`. Validates only the `VITE_` variables | None |
| `pnpm start` | Runs the production build with Node, loading `.env` if present. Validates the whole environment first | Env `PORT` (default 3000) |
| `pnpm preview` | Vite's preview of the last build | Vite preview flags (`--port`, `--host`) |

### The gates and checks

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm gates` | The 44 gates (G1–G44, `scripts/gates/registry.ts`): without `--full` the quick ones, narrowed to what changed. Never stops at a failure; reports each gate passed, FAILED, not run (why), nothing to run, not built or CI only, and keeps it in `.data/gates/last.json`. Starts the e2e harness and Docker Desktop when a gate needs them | `--full` all 44, each whole; `--failed` the gates the last run failed or didn't run; `--list` print the plan, run nothing; `--only=<ids or names>` and `--skip=<ids or names>` (comma-separated: `G12`, `server`; `test` and `e2e` name their groups); `--base=<commit>` "changed" since that commit (default: uncommitted, or the last commit on a clean tree); `--e2e="<grep>"` the e2e gates' `--grep` |
| `pnpm gates:clean` | Stops what a killed run left behind: test runners, servers, automated Chromes | None |
| `pnpm tools:install` | Fetches the pinned binaries some gates run (k6, gitleaks, osv-scanner) into `.data/tools/`, each checked against its SHA-256 (`scripts/lib/tools.ts`) | `<tool>…` only those; `--force` fetch again |
| `pnpm typecheck` | Compiles the messages if they changed, then TypeScript 7's `tsc`, strict, no emit, incremental | None |
| `pnpm check` | Biome lint and format check; a warning fails | Passes on to `biome check` (files, `--changed`) |
| `pnpm check:fix` | Applies Biome's fixes and formatting | Passes on to `biome check --write` (files) |
| `pnpm standard` | The standard's rules (folders, names, the one way for each thing) on the whole tree; any deviation fails | `<file>…` only those files; `--summary` deviations per rule; `--list <rule>` every deviation of one rule with its line |
| `pnpm knip` | Unused files, exports, types and dependencies (`knip.json`) | Passes on to `knip` (`--fix`, `--include <type>`) |
| `node scripts/check-bundle.ts` | After a build: every page's JavaScript and fonts against the bundle budget (the `bundle` gate) | `--report` print only, never fail; `--routes=<text>` also list every route whose id contains it |
| `pnpm docs:index` | Rewrites the index in `docs/decisions/README.md` from the files' headings (a test fails when it is behind) | None |

### Tests

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm test` | Vitest projects `unit`, `components` and `server`, once (the `*-screen-reader` component files are G44) | Passes on to `vitest run` (a path or name filter, `-t "<test name>"`) |
| `pnpm test:watch` | The same three projects in watch mode | Passes on to `vitest` |
| `pnpm test:coverage` | The same run with v8 coverage in `coverage/` (HTML included), then a table per area; fails under a floor of `vitest.config.ts` | None |
| `pnpm test:storybook` | Every story in Chrome, twice (English and light, then Nepali and dark), play functions and axe | Passes on to `vitest run` for both passes (`src/features/kharcha` narrows to those stories) |
| `pnpm test:e2e` | Builds and starts a production server on port 3100 (in-memory PGlite, emails captured), then the flows and the browser review of every page | Passes on to `playwright test` (`--grep "<text>"`, `--project review`, a spec file) |
| `pnpm test:e2e:ui` | The same in Playwright's UI mode | Passes on to `playwright test --ui` |
| `pnpm test:visual` | Visual snapshots of the kit and the portfolio against the harness's build: Windows images with the installed Chrome (G23), or with `--linux` Linux images from Chromium in Playwright's Docker image (G43; Docker must run) | `--linux`; the rest passes on to Playwright (`--update-snapshots` after an intended change, `--repeat-each=3` to check they are stable) |
| `pnpm test:browsers` | The e2e flows in Firefox and WebKit against the harness's build (G40): Playwright's own browsers on Linux, its Docker image elsewhere (Docker must run) | Passes on to Playwright (`--project=flows-webkit`, a spec file, `--grep`) |
| `pnpm test:network` | The network faults against the harness's build (G41): failed and lost writes, slow 3G, outside services down or slow, on one worker | Passes on to Playwright (a spec file, `--grep`) |
| `pnpm test:mutation` | Stryker on the money code, the list contract, access, auth, RBAC and guests (weekly in CI; G24 of `pnpm gates --full`) | `--mutate <glob>` narrows the run |
| `pnpm test:api` | The HTTP contract of every server function and route against the harness's build (G33) | Vitest options (a file, `-t`); `E2E_SKIP_BUILD=1` takes an older build |
| `pnpm test:lighthouse` | Lighthouse 13 as a phone and a desktop, in English and Nepali, on the landings, sign-in and a published form, through an HTTP/2 brotli proxy: accessibility and SEO 100, best practices 95, performance above each page's floor (G32) | `LHCI_RUNS=<n>` runs per page (the best counts), `LHCI_PAGES=/,/apps` some pages; needs the harness (`pnpm gates --only=G32` starts it). Reports in `.data/gates/lighthouse/reports` |
| `pnpm test:k6` | k6 against the harness, never production: public reads (10 visitors, 1 minute), guests' writes in the products (create then delete, 6 a second), a spike (0 to 50 visitors), a soak (10 minutes) that watches the server's memory. No failed request or refused write, each kind's p95 under its budget (G35) | `--runs=reads,spike` some runs, `--soak=30m` a longer soak; needs the harness (`pnpm gates --only=G35` starts it) and k6 (`pnpm tools:install`). Plans and summaries in `.data/gates/k6` |
| `pnpm test:docker` | Builds the Docker image and smoke-tests it beside Postgres: migrations from zero, `/api/health`, pages with their CSP, brotli, the healthcheck, cron, a restart (G42) | `DOCKER_SMOKE_IMAGE=<tag>` checks a built image; `DOCKER_SMOKE_PORT`, `DOCKER_BUILD_HEAP_MB`. Needs Docker (`pnpm gates --only=G42` starts it) |
| `pnpm test:zap` | OWASP ZAP's baseline scan of the harness: every alert must be accepted, with its reason, in `scripts/gates/zap-accepted.ts` (G36) | `ZAP_MINUTES=3` spiders longer; needs Docker and the harness (`pnpm gates --only=G36` starts both). The report in `.data/gates/zap` |
| `pnpm test:semgrep` | Semgrep's code scan (TypeScript, React, Node, OWASP top ten, secrets) of the files git tracks: a finding is fixed, or suppressed with `// nosemgrep: <rule-id> -- <reason>` (G37) | Needs Docker (`pnpm gates --only=G37` starts it). `.semgrepignore` lists what never ships. The report in `.data/gates/semgrep` |
| `pnpm test:fuzz` | Every server function run with inputs from its Zod schema and hostile values, on PGlite (G39) | `FUZZ_SEED=<seed>` replays a run, `FUZZ_RUNS=<n>` inputs per function; `-t <file>` one functions file |
| `pnpm test:postgres` | The server tests on real Postgres 17 in Docker, every migration run from zero first (G34) | Vitest options (a file, `-t`); needs Docker running (`pnpm gates --only=G34` starts it) |
| `pnpm test:load` | The hottest public endpoints against their p95 budgets. Start a server first (`node e2e/harness/server.ts`, or the one `pnpm test:e2e` left) | `--url=<origin>` (default the harness, port 3100; never production without its owner's word); `--requests=<n>` per endpoint (default 200); `--concurrency=<n>` (default 10) |

### Database

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm db:generate` | A SQL migration in `drizzle/` from the schema's changes | `--name <layer>_<what>` (required by the standard) |
| `pnpm db:migrate` | Applies pending migrations (`DATABASE_URL_UNPOOLED` if set) | None |
| `pnpm db:check` | Checks the migrations in `drizzle/` for consistency | None |
| `pnpm db:lint` | Lints new migrations' SQL and fails if a shipped one changed | `--ship` records the new migrations' hashes in `drizzle/shipped.json` (in the commit that adds them) |
| `pnpm db:studio` | Opens Drizzle Studio | None |
| `pnpm db:seed <name…>` | The one entry for every seed. Names: `admin`, `demo`, `portfolio`, `taskline`, `marquee`, `chaal`, `kharcha`, or `all` (every one but `admin`). Safe to rerun | `--password <p>` 12 characters or more (default `DEMO_PASSWORD`; `ADMIN_PASSWORD` for `admin`); `--email <e>` and `--name <n>` for `admin` (default `ADMIN_EMAIL`, `ADMIN_NAME`); `--reset` remove what the seed wrote first; `--volume` also about `--size <rows>` rows (default 20,000) in each big list; `--production` needed when `NODE_ENV` or `VERCEL_ENV` is production, allows only `admin`; `--help` (`-h`) |
| `pnpm db:explain` | Every list's and search's SQL with EXPLAIN ANALYZE on a volume-seeded PGlite; fails over a time budget or on a page that reads a big table whole | `--size <rows>` per list (default 20,000) |
| `pnpm auth:schema` | Regenerates `src/server/db/schema/auth.ts` after a change to Better Auth's plugins | None |

### Messages

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm i18n:compile` | Compiles `messages/` into `src/paraglide`, one module per locale, only when an input changed (`dev` and `typecheck` run it) | `--force` compile always |
| `pnpm i18n:check` | Missing or empty translations, variables, plural forms and markup | None |
| `pnpm i18n:translate` | Machine-translates Nepali for messages that have none (review the diff) | None |

### Generators

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm new:feature <name>` | A feature (kebab-case name) in the CRUD standard: table, migration, permissions, functions, routes, messages, tests, stories. Needs a committed tree | `--title "<plural title>"`; `--title-ne "<Nepali title>"`; `--public` a slug, a published switch and public pages; `--localized` the title and summary in both languages; `--in <product>` a module of `taskline`, `marquee`, `chaal` or `kharcha` (it ignores `--public` and `--localized`); `--no-build` skip the route tree's build |
| `pnpm strip-demo` | Removes the removable layers for a neutral landing page, writes the migration that drops their tables and builds; deletes itself once nothing is left | `--keep-portfolio`, `--keep-apps`, `--keep-taskline`, `--keep-marquee`, `--keep-chaal`, `--keep-kharcha` keep that layer; `--no-build` skip the build | <!-- @strip-demo -->

### Products' fixtures and files

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm tmdb:record` | Re-records Marquee's TMDB fixtures in `tests/fixtures/tmdb/` from the real API | Env `TMDB_READ_TOKEN` (required), `TMDB_API_BASE`; `--kids` only the kids' profile rails, beside the files already there | <!-- @marquee -->
| `pnpm marquee:probe` | Marquee's daily source probe: plays each source in Chrome and posts what it saw to the app | Env `MARQUEE_PROBE_URL`, `MARQUEE_PROBE_SECRET` (both required); `--dry-run` print, post nothing; `--seconds=<n>` per title (default 45); `--headed` watch it | <!-- @marquee -->
| `pnpm lichess:record` | Re-records Chaal's Lichess fixtures in `tests/fixtures/lichess/`, one request a second | `puzzles`, `players`, `watch` or `community` records only that group; env `LICHESS_APP_TOKEN` (a token with no scopes) adds the opening explorer, `LICHESS_API_BASE`, `LICHESS_EXPLORER_BASE`, `LICHESS_TABLEBASE_BASE` | <!-- @chaal -->
| `pnpm api:contracts` | The weekly contract check (`api-contracts.yml`, 0428): re-records the TMDB and Lichess fixtures into `.data/contracts`, lists each answer's shape changes, and runs the tests that read them on the new recordings; fails only when an answer no longer parses | Env `TMDB_READ_TOKEN` (without it TMDB is skipped locally, fails on CI), `LICHESS_APP_TOKEN` (optional); writes `.data/contracts/report.md` |
| `pnpm engine:copy` | Copies Stockfish's lite build into `public/chaal/engine/` (Vite runs it before dev and build) | None | <!-- @chaal -->
| `pnpm chaal:sounds` | Synthesizes Chaal's sounds into `public/chaal/sounds/` (same bytes on every run) | None | <!-- @chaal -->
| `pnpm portfolio:screens` | The case studies' screenshots from the harness's build, en/ne × light/dark, into `public/portfolio/screens/` | `<id>…` only those screens (`taskline-board`) | <!-- @portfolio -->
| `pnpm portfolio:og` | The pages' social cards into `public/portfolio/og/` | `<page>…` only those pages | <!-- @portfolio -->

### Storybook and hooks

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm storybook` | Storybook's dev server at `http://localhost:6006` | Passes on to `storybook dev` |
| `pnpm build-storybook` | Static Storybook in `storybook-static/` | Passes on to `storybook build` |
| `prepare` | Runs on `pnpm install`: installs the git hooks (`lefthook.yml`); skipped in CI or without `.git` | None |

## Rules that keep the project whole

These are `CLAUDE.md`'s MUST and NEVER lines, shown here as they are written there. Every change, by a person or an AI session, follows them. The standard's rules (below) are checked by `pnpm standard`; these are checked by the gates and by review.

### MUST

<!-- doc: CLAUDE.md#must -->

### NEVER

<!-- doc: CLAUDE.md#never -->

### Pitfalls most tasks can hit

<!-- doc: CLAUDE.md#pitfalls-most-tasks-can-hit -->

## File structure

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

Every folder in full, from `docs/guides/conventions.md`, "Where code lives":

<!-- doc: docs/guides/conventions.md#where-code-lives -->

## The standard: names and conventions

One folder shape, one naming scheme and one way to do each thing. `pnpm standard` checks all of it in two seconds, and any deviation fails. This is `docs/guides/conventions.md`, "The standard", as written there.

<!-- doc: docs/guides/conventions.md#the-standard -->

### Every rule `pnpm standard` checks

Read from `scripts/standard/rules/`, each with the sentence it checks. `tests/unit/standard/standard.test.ts` runs them all; `pnpm standard --list <rule>` prints one rule's deviations with their lines.

<!-- table: standard -->

### Rules of the code

<!-- doc: docs/guides/conventions.md#rules -->

### Import boundaries

<!-- doc: docs/guides/conventions.md#import-boundaries -->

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
- **Docs:** the area's guide moves in the same commit, and a non-obvious choice gets a numbered entry in `docs/decisions/`, and `pnpm docs:index` rewrites its index (a test fails when it is behind).

### The shape of a feature

Every file a CRUD feature has, from `docs/guides/crud.md`, "The shape":

<!-- doc: docs/guides/crud.md#the-shape -->

### Pitfalls already solved

<!-- doc: docs/guides/crud.md#pitfalls-already-solved -->

## The kit: components

Pages are built from the kit in `src/components`; a feature supplies data, columns, fields and actions. The **Reference** tab (`/dev/learn/reference`) lists every export of `src/components`, `src/hooks`, `src/lib` and the other shared folders with its signature, its comment, its first use and its live example. `/dev/examples/components` and `/dev/examples/fields` show them on real pages. This is `docs/guides/design-system.md`, as written there.

### Page anatomy

<!-- doc: docs/guides/design-system.md#page-anatomy -->

### Components

<!-- doc: docs/guides/design-system.md#components -->

## Tables and filters

`DataTable` takes the rows, the columns (`columns.tsx`) and a `tableId` for the user's saved preferences (page size, hidden columns, density). `<FilterBar>` is a GET form, so filters work without JavaScript; `defineFilters` declares the chips once. Feeds (newest first, "More", no total) use the cursor contract: `feedSchema`, `useFeed`, `<FeedList>`. Read `docs/guides/tables-filters.md` and `docs/guides/search-filters-masking.md`; `/dev/examples/data-table`, `/dev/examples/filters` and `/dev/examples/feed` show them.

## Forms

`useAppForm` with the kit's fields (`src/components/forms/fields`: text, number, currency, date, choice, file, image, rich text, list, blocks, localized), validated by the feature's Zod schema. A server's field errors land on their fields. Try every field at `/dev/forms`; read `docs/guides/forms.md`.

## Writes

One write hook: `useCrudMutation` over the feature's collection, or `useCrudForm` for a form. Writes are optimistic where it is safe (state.md, "Which writes are optimistic"): a create sends an id made on the client (`newId()`) and its repository inserts once, so sending it twice makes one row; a refusal rolls back and says why; an unknown failure keeps the change, marks it saving and retries; a delete offers Undo. Credentials, purges and what leaves the app wait for the server. Read `docs/guides/state.md`, "Writes"; `/dev/examples/optimistic` shows it.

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

`pnpm gates` runs them all (with `typecheck`, `check`, `knip`, the builds, `i18n:check` and the bundle budget), narrowed to what changed, and prints what each covered. Work is done when they are green with no warnings. Read `docs/guides/testing.md`; what follows is that guide's sections as written there, then every test file.

### Which test goes where

A test file lives in `tests/unit` (pure logic), `tests/server` (PGlite) or `tests/components` (jsdom), named `<subject>[-<topic>].test.ts` after the feature, module or file it tests (the standard's `test-place` and `test-name`). A flow through the browser is a Playwright spec in `e2e/flows/`; a new page needs only its line in `e2e/support/pages.ts` for the browser review.

| What you changed | The test it needs |
| --- | --- |
| A schema, a helper in `src/lib`, URL or list logic | `tests/unit/<subject>.test.ts`; a `*-properties.test.ts` (fast-check) when the rule has a domain to explore |
| A repository or a service | `tests/server/<feature>-service.test.ts` on `createTestDb()`; refusals checked with `code(promise)` and `reason(promise)` |
| A server function | Its row in `tests/server/functions-guards.test.ts`; a product's function also its row in `tests/server/<product>-access.test.ts` |
| A list's SQL | Its query budget in `tests/server/db-budgets.test.ts` |
| A component with behaviour (a field, a hook, a write) | `tests/components/<area>/<subject>.test.tsx` (jsdom, `userEvent`), and its story beside it |
| A component's look | A `*.stories.tsx` beside it: runs in Chrome twice, en/light and ne/dark, with axe |
| A page | Its entry in `e2e/support/pages.ts` (the browser review); a public page also in `tests/unit/route-seo.test.ts` |
| A whole user journey | A flow in `e2e/flows/`, importing `test` from `e2e/support/fixtures.ts` |
| A migration | `pnpm db:lint`; `tests/server/migrations-upgrade.test.ts` runs the newest on seeded data |

### The suites

<!-- doc: docs/guides/testing.md#the-suites -->

### How to write them: the patterns

<!-- doc: docs/guides/testing.md#patterns -->

### Writing an end-to-end test

<!-- doc: docs/guides/testing.md#writing-a-test -->

### Storybook

<!-- doc: docs/guides/testing.md#storybook -->

### The browser review

<!-- doc: docs/guides/testing.md#the-browser-review-e2e-review-spec-ts -->

### The standard's tests

<!-- doc: docs/guides/testing.md#the-standard-s-tests-tests-unit-standard -->

### Coverage floors

<!-- doc: docs/guides/testing.md#coverage-floors -->

### Mutation, load and visual tests

<!-- doc: docs/guides/testing.md#mutation-load-and-visual-tests -->

### What `pnpm gates` runs

<!-- doc: docs/guides/testing.md#pnpm-gates -->

### Testing pitfalls already solved

<!-- doc: docs/guides/testing.md#pitfalls-already-solved -->

## Every test file

Every test file of the repository, by suite, with what it tests: the comment at its top, or its first `describe`. Built from the files, so a new test shows here once it is written; give it a comment that says what it pins down.

<!-- table: tests -->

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

### Every package

Every package of `package.json`, read from it: its version range, whether it is a dependency or a dev dependency, and what it is for here. A new package needs its line in `scripts/learn/packages.ts` (`PACKAGE_USES`), or the Learn page's test fails.

<!-- table: packages -->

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
- Follow the recipe for a repeated job in `.claude/skills/`: `new-feature`, `server-function`, `migration`, `gates`.
- Fix what the editor hook reports (Biome, then `pnpm standard` for the file) before going on.
- Never skip a gate, or weaken a test or a rule of the standard to pass one.
- Docs move with the code, and records keep their words: old decisions are not rewritten.
