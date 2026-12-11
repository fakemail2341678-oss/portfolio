# CLAUDE.md

Entry point for working on this repository (people and AI sessions alike). Read this first, then the guide for the area you touch. The rules for each area are in `.claude/rules/` (loaded when a session touches those files), the recipes for repeated jobs in `.claude/skills/`. `/dev/docs` (`pnpm dev`; its text is [docs/manual/](docs/manual/course.md)) is the documentation through the code, one lesson per page, with a reference of every shared export; Sikai, the course through it, is at `/dev/learn` ([sikai.md](docs/guides/sikai.md)). Other tools start at [AGENTS.md](AGENTS.md).

**The owner's Claude memory** is committed in `.claude/memory/` (index `MEMORY.md`, decision 0485). On a new machine or Claude account the owner runs `pnpm memory:link` once, which points Claude Code's memory folder for this checkout at it; memory edits then show in `git status` and are committed with the work. A session whose memory isn't linked (`pnpm memory:link --check`) reads `.claude/memory/MEMORY.md` before its first task and follows it.

## What this is

A bilingual (English + Nepali) portfolio with a public site, showcase apps and an admin area. Every page renders on the server, works in both locales, and passes strict CSP, accessibility and layout-shift checks. **Test CRUD** is the reference feature to copy.

- **The portfolio** is the site at `/` ([portfolio.md](docs/guides/portfolio.md), design "Himal"). <!-- @portfolio -->
- **The apps** (Notes, Links, Habits, Forms) are at `/apps`, open to visitors through guest sessions ([apps.md](docs/guides/apps.md)). A published form is at `/f/<slug>`. <!-- @apps -->
- **Taskline** (project management) at `/app/taskline`: `src/{routes/_taskline,features/taskline,server/taskline,functions/taskline}` ([taskline.md](docs/guides/taskline.md)). <!-- @taskline -->
- **Marquee** (streaming, named Parda until 0345: tables keep `pd_`) at `/app/marquee` ([marquee.md](docs/guides/marquee.md), design "Masking"). Its player is a placeholder until the owner connects a provider. <!-- @marquee -->
- **Chaal** (chess on the Lichess API) at `/app/chaal` ([chaal.md](docs/guides/chaal.md), design "Diagram"). <!-- @chaal -->
- **Kharcha** (expenses and bill splitting, tables `kh_*`) at `/app/kharcha` ([kharcha.md](docs/guides/kharcha.md), design "Bahi Khata"). <!-- @kharcha -->
- **`/dev`** (`pnpm dev` only, 404 in production): the demo, `/dev/stack`, Test CRUD's public pages, `/dev/examples` (one working page per shared module), `/dev/docs` and Sikai at `/dev/learn` (its own layout and design, [sikai.md](docs/guides/sikai.md)).
- **Hosting:** Coolify (Docker on a VPS, `Dockerfile`) is the main host, Vercel (`vercel.json`) the secondary one ([deployment.md](docs/guides/deployment.md)).
- **Why things are the way they are:** [docs/decisions/](docs/decisions/README.md), one file per Part, numbered, indexed in its README. Add an entry for every non-obvious choice at the bottom of the newest file, then `pnpm docs:index` (a test fails when the index is behind). Search for the number; don't read the files whole.
- **History:** the finished plan (`docs/PLAN.md`, Parts 1–9) and Part 9's audit records (`docs/history/`, `scripts/audit/`) were removed on 2026-12-04, and code comments no longer cite them. Shipped migrations and old decisions still do (`PLAN Task 112`, `PLAN 14.5`): read the plan with `git show 58a686b:docs/PLAN.md`. The roadmap (`docs/roadmap.md`) was removed on 2026-12-05; what it still listed is in decision 0384.

**Stack:** TanStack Start, Router, Query, DB, Form, Store, Pacer, Hotkeys and AI (Google Gemini, 0378); React 19 (React Compiler), TypeScript 6 strict (TypeScript 7's `tsc` for the type check); Tailwind 4 + shadcn/ui; Zod 4, Paraglide; Better Auth, Drizzle + Postgres (Neon or Coolify's; PGlite in tests); Vitest, Playwright, Storybook, Biome, Knip, pnpm. Versions and services: [architecture.md](docs/guides/architecture.md).

**Code:** `src/routes` (file routes), `src/features/<name>` (one feature, client and server), `src/functions` (server functions), `src/server` (server-only), `src/components`, `src/hooks`, `src/lib` (shared), `messages/` (en, ne), `drizzle/` (migrations), `tests/`, `e2e/`, `scripts/`. The full map and **the standard** (one folder shape, one naming scheme, one way to do each thing): [conventions.md](docs/guides/conventions.md). `pnpm standard` checks it in two seconds; any deviation fails.

## Before you write code

1. **Read the guide for the area** (table below) and its "Pitfalls already solved".
2. **Find the one way.** Test CRUD shows it (`src/features/test-crud`, `src/server/test-crud`, `src/functions/test-crud.ts`). Where the code shows two ways, the standard's is the one.
3. **Reuse before writing.** Pages are built from the kit in `src/components` (`page`, `data-table`, `data-display`, `charts`, `filters`, `navigation`, `dialogs`, `forms`; design-system.md, "Components").
4. **Use the recipe when there is one** (`.claude/skills/`): `new-feature` (`pnpm new:feature`; [crud.md](docs/guides/crud.md)), `server-function`, `migration`, `gates`.
5. **Research first:** the current docs (context7) for every library API you adopt.
6. **When the code is written:** both message files, the guide for the area, a decision for a non-obvious choice, then `pnpm standard` and `pnpm gates`.

## MUST

1. **Server-render everything.** The loader awaits `ensureQuery(queryClient, opts)` (`src/lib/query.ts`), the component calls `useSuspenseQuery(opts)`. The first load asks the server for nothing more (the e2e review fails a page that calls a server function before idle); a poll uses `poll(every)`.
2. **Follow the standard** (conventions.md). A new file, export or function fits it as written.
3. **Keep the URL as the state** of lists through the list contract (`listSchema`, `listLoader`, `useListPage`, `CrudListPage`; SQL in `src/server/db/list.ts`) or, for a feed, the cursor contract (`feedSchema`, `loadFeed`, `useFeed`, `<FeedList>`). A `list…` function takes one of the two inputs or says `// list: <reason>`. Filters go in `<FilterBar>`, which works without JS.
4. **The server is the authority.** A protected server function runs `requirePermission("<resource>:<action>")` first, then `withServices`, validates input with a `z.strictObject` schema, and calls into `src/server/**`. Routes add `assertRoutePermission` in `beforeLoad`; the UI only hides (`useCan`, `<Can>`).
5. **Write through the write hook:** `useCrudMutation` over the feature's collection, a form through `useCrudForm` (state.md, "Writes"). An optimistic write must be safe to repeat: a create sends `newId()` and its repository uses `insertOnce`.
6. **Every user-visible string in both message files** (`messages/en.json`, `messages/ne.json`), called as `m.key()` at render time. Delete keys whose UI is gone.
7. **Import Zod as `"zod"`** (resolves to the jitless `src/lib/zod.ts`: the CSP forbids eval).
8. **Every page indexable or private:** `seo()`/`listSeo()` and the sitemap, or `noindex` through its layout or `privateHead()` (`tests/unit/route-seo.test.ts`).
9. **A migration with every schema change** (`pnpm db:generate --name <layer>_<what>`), `pnpm db:lint` clean, the new file recorded with `pnpm db:lint --ship`. A transaction is `inTransaction(db, work)`.
10. **Server logs through `log()`** (`src/server/log.ts`). A server route is `defineApiRoute` or `defineCron`; a call out goes through `createOutbound` (`src/server/http/`).
11. **Move the docs with the code:** the guide for the area and the decision in the same commit.
12. **Run every gate before calling work done:** `pnpm gates` (typecheck, check, knip, test, test:storybook, test:e2e, build, build-storybook, i18n:check, the bundle budget), green with no warnings ([testing.md](docs/guides/testing.md)).

## NEVER

1. Fetch first-paint data in an effect, or call `useQuery` without `enabled` or a `// useQuery: <reason>` comment.
2. Import server-only code (`src/server/**`, `*.server.ts`) into client code. Shared code (`src/lib`, `src/hooks`, `src/components`) never imports a feature, a function or a route.
3. Use `any`, `@ts-ignore`, or a lint suppression without its reason in the comment.
4. Put `m.key()` in a module-level constant (on the server it freezes the first request's locale).
5. Import a feature's `queries.ts`, `schema.ts` or `collection.ts` statically in a route file: the route imports `search.ts`, its loader `await import(…)`s `queries.ts`.
6. Throw a bare `Error` or call `console.*` in server code: a refusal is an `AppError` (`ruleError`, `notFound`), a broken invariant `internalError(message)`.
7. Add `useMemo`/`useCallback` for speed (the React Compiler memoizes); keep `useMemo` where identity matters (a TanStack DB collection).
8. Use `z.strictObject` for a URL search schema (links carry utm tags), `zod/v4`, or `db:push`.
9. Skip a gate, or weaken a test or a rule of the standard to pass one. A rule changes only by a decision.
10. Edit a migration that has shipped, or rewrite old decisions.

## Guides ([docs/guides/](docs/guides/))

| Guide | Covers |
| --- | --- |
| [architecture.md](docs/guides/architecture.md) | Layers, a request end to end, the stack |
| [crud.md](docs/guides/crud.md) | **The one way to build a feature**, `pnpm new:feature` |
| [conventions.md](docs/guides/conventions.md) | File map, **the standard**, building blocks, breadcrumbs, command palette |
| [design-system.md](docs/guides/design-system.md) | Tokens, presets, shells, the kit, theming, shortcuts |
| [routing-data.md](docs/guides/routing-data.md) | Routes, loaders, streaming, server functions, errors, status pages |
| [search-filters-masking.md](docs/guides/search-filters-masking.md) | URL search params, the list and cursor contracts, filters, masking |
| [tables-filters.md](docs/guides/tables-filters.md) | DataTable, FilterBar, Pagination, bulk and row actions |
| [forms.md](docs/guides/forms.md) | useAppForm, fields, validation, server field errors, rich text |
| [state.md](docs/guides/state.md) | Query vs DB vs Store vs Form vs URL; writes and which are optimistic |
| [rbac.md](docs/guides/rbac.md) | Roles, permissions, guards |
| [attachments.md](docs/guides/attachments.md) | Cloudinary uploads, images |
| [seo.md](docs/guides/seo.md) | seo()/listSeo() vs privateHead(), JSON-LD, sitemap, robots, icons |
| [i18n.md](docs/guides/i18n.md) | Messages, locale URLs, Intl formatting, fonts |
| [testing.md](docs/guides/testing.md) | Vitest projects, PGlite, Storybook, e2e and the browser review, `pnpm gates` |
| [observability.md](docs/guides/observability.md) | Logs, Sentry, PostHog consent, feature flags |
| [security.md](docs/guides/security.md) | Headers, CSP, CSRF, authorization, sanitizing, secrets |
| [database.md](docs/guides/database.md) | The client, repository helpers, `inTransaction`, query budgets, migrations |
| [deployment.md](docs/guides/deployment.md) | Coolify (main) and Vercel, migrations, crons, seeds |
| [recipes.md](docs/guides/recipes.md) | Optional features: jobs, caching, rate limits, CSV, orgs, billing |
| [sikai.md](docs/guides/sikai.md) | Sikai, the course at /dev/learn: layout, design, accounts, writing a lesson |
| [new-project.md](docs/guides/new-project.md) | `pnpm strip-demo`, renaming, first admin |
| [apps.md](docs/guides/apps.md) | The showcase apps, guest sessions <!-- @apps --> |
| [taskline.md](docs/guides/taskline.md) | Taskline <!-- @taskline --> |
| [marquee.md](docs/guides/marquee.md) | Marquee <!-- @marquee --> |
| [chaal.md](docs/guides/chaal.md) | Chaal <!-- @chaal --> |
| [kharcha.md](docs/guides/kharcha.md) | Kharcha <!-- @kharcha --> |
| [portfolio.md](docs/guides/portfolio.md) | The portfolio, its admin and media <!-- @portfolio --> |

## Commands

```bash
pnpm setup:local         # fresh clone -> runnable: .env, secret, messages, local database
pnpm diagnose            # checks Node, .env, database, migrations, ports; prints fixes
pnpm dev                 # http://localhost:3000 on DATABASE_URL; dev:local (PGlite in .data/), dev:pg (Postgres 17 in Docker), dev:offline (in-memory, no outside services)
pnpm gates               # every gate, narrowed to what changed; --full runs every suite whole; gates:clean stops leftovers
pnpm standard [<file>]   # the standard's rules (--list <rule> prints a rule's deviations)
pnpm ci:status | clean   # each workflow's last run and failing step (gh); delete build and test leftovers, asking per folder
pnpm typecheck | check | knip | test | test:coverage | test:storybook | test:e2e | build | i18n:check
pnpm test:mutation | test:load | test:visual   # Stryker (weekly in CI), p95 budgets, visual snapshots (local)
pnpm db:generate --name <layer>_<what> | db:migrate | db:lint [--ship] | db:seed <name|all> | db:explain
pnpm new:feature <name> [--public] [--localized]   # or <module> --in <product>
pnpm learn:check [<exercise> [<step>]]   # your checkout against an exercise of Sikai (/dev/learn)
pnpm docs:index          # rewrites the index in docs/decisions/README.md
pnpm i18n:translate      # machine-translates missing Nepali (review the diff)
node scripts/check-bundle.ts   # after a build: every page's JavaScript and fonts against the budget
pnpm tmdb:record | lichess:record | portfolio:screens | portfolio:og   # fixtures and the portfolio's images
```

## Pitfalls most tasks can hit

- **Windows:** keep the checkout path short (~90 characters). In Git Bash avoid apostrophes and backslashes inside heredocs and `node -e`; write the script file with the editor instead. In edit scripts pass `String.replace` a function (`$` patterns).
- **Server functions:** `requirePermission` first, then `withServices` (`tests/server/functions-guards.test.ts` checks the order). Keep `createServerFn(…)` literal in each functions file.
- **Products resolve access first:** each product's functions run `require<Product>User` → `with<Product>Services` (public ones `with<Product>Public`), its service resolves the workspace, project, group or expense before anything else, and every new function adds a row to `tests/server/<product>-access.test.ts`. Notifications are written in the transaction (`produce`), emails sent after commit (`deliverAfter`). The product's guide has the rest.
- **Marquee reads TMDB only through its catalogue service** (`src/server/marquee/catalog/service.ts`). <!-- @marquee -->
- **Chaal calls Lichess only through its client** (`src/server/chaal/lichess/client.ts`); a token is opened only inside `withToken(…)`. <!-- @chaal -->
- **Kharcha's money is integer minor units** (`toMinor`, `formatMoney`); every expense or payment write calls `writeLedger` and `bumpRevs` in its transaction. <!-- @kharcha -->
- **Routes stay thin** (loader, search, head, one component from `src/features/<name>/components`). Route options are in every page's JavaScript: only inline `component`, `pendingComponent`, `errorComponent`, `notFoundComponent` are split out.
- **Shared lists carry `// @new-feature:<slot>` markers**, and layer code in shared files sits between `<layer>:start`/`<layer>:end` lines or on a line ending `// @<layer>` (`<!-- @<layer> -->` in Markdown) for `pnpm strip-demo`. Keep both.
- **Knip entries:** files reached only by a string path (Nitro routes and plugins, Vite-plugin modules) must be in `knip.json`'s `entry`. Don't delete them on knip's word alone.
- **E2E against a stale build:** `pnpm test:e2e` reuses a server on port 3100; `pnpm gates` restarts a stale one. Tests that sign in call `harness.resetRateLimits()` first.
- **Uptime monitors use `GET /api/health`,** not the `/health` page.
- **An editor hook runs after each edit** (`.claude/settings.json`): Biome formats, then Biome and `pnpm standard` report. Fix what it reports.
