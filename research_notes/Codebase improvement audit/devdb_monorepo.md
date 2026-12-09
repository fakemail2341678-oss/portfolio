# Dev database (PGlite vs Docker Postgres) and monorepo question

Repo evidence is cited by path (read-only reading of C:/portfolio-ak on 2026-12-09). Web sources are cited by URL.

## A. PGlite vs Dockerized Postgres for `pnpm dev:local`

### Takeaway
Keep PGlite as the default `dev:local` (zero-install, already the test and e2e engine, fast on Windows), and add an opt-in `pnpm dev:pg` on a `postgres:17` container that reuses the existing local-db bootstrap. The parity gaps are real and repo-documented (PGlite 0.6 is Postgres 19 vs production 17, a different driver, C collation, a single connection, no autovacuum). But the repo already closes them in G34 (tests on Postgres 17) and in CI's e2e, which runs on `postgres:17`. So Docker earns a place as an option, not as the default. Effort is about 0.5–1 day.

### Cited Findings

**How `dev:local` works today**
- `scripts/dev-local.ts` starts the database with `startLocalDatabase()`, then spawns `vite dev --port 3000` with `DATABASE_URL` set to the local URL and `DATABASE_URL_UNPOOLED` cleared, "so drizzle-kit and the app agree on the local database". Ctrl+C stops Vite, then closes the DB so it flushes. — [scripts/dev-local.ts](C:/portfolio-ak/scripts/dev-local.ts)
- `scripts/lib/local-db.ts` keeps PGlite in `.data/pglite` and serves it over TCP on `127.0.0.1:LOCAL_DB_PORT` (default 54320) as `postgresql://postgres:postgres@127.0.0.1:<port>/postgres`. It calls `prepareDatabase(url, { reset: false, seed: fresh })` from the e2e harness, seeds Taskline's demo team the first time, and writes a `.data/pglite.seeded` marker. — [scripts/lib/local-db.ts](C:/portfolio-ak/scripts/lib/local-db.ts)
- The TCP server is **the repo's own** `e2e/harness/pglite-server.ts`, not `@electric-sql/pglite-socket`. It serialises "turns": a simple query, or an extended-protocol run up to Sync, and a connection inside a transaction keeps its turn. It was written because pglite-socket "queues single messages instead, so two pooled connections can interleave their Parse/Bind/Execute and run each other's statements" (decision 0121). — [e2e/harness/pglite-server.ts](C:/portfolio-ak/e2e/harness/pglite-server.ts)
- Extensions: `newPglite()` always passes `pg_trgm` (`@electric-sql/pglite/contrib/pg_trgm`). Migration `0069_core_trigram_search.sql` runs `CREATE EXTENSION IF NOT EXISTS pg_trgm` and builds GIN `gin_trgm_ops` indexes. `src/server/db/list.ts` uses trigram word similarity for typo-tolerant search. A plain `new PGlite()` "fails at migration 0069, or later at a search". No citext or uuid-ossp usage was found in the grep. — [scripts/lib/pglite.ts](C:/portfolio-ak/scripts/lib/pglite.ts), [drizzle/0069_core_trigram_search.sql](C:/portfolio-ak/drizzle/0069_core_trigram_search.sql), [docs/guides/database.md](C:/portfolio-ak/docs/guides/database.md)
- Dependency: `@electric-sql/pglite` `^0.6.1` (devDependency). `@testcontainers/postgresql` `12.2.2` is already a devDependency. — [package.json](C:/portfolio-ak/package.json)

**Why PGlite was chosen (decision 0155) and measured speed**
- Measured on the owner's Windows laptop in Kathmandu: Neon answers in about 300 ms per query. On `dev:local`, Vite is ready in 3–5 s, a new page renders in 0.3–0.4 s and a repeat in about 50 ms. — [docs/decisions/01-core.md §0155](C:/portfolio-ak/docs/decisions/01-core.md)
- The Docker option was explicitly rejected in 0155: "a Docker Postgres for `dev:local` (another tool to install; PGlite is already a dependency)". — [docs/decisions/01-core.md §0155](C:/portfolio-ak/docs/decisions/01-core.md)
- `pnpm setup:local` creates the local database on a fresh clone (0156). `pnpm dev:offline` uses in-memory PGlite with every outside service off (0149). — [docs/decisions/01-core.md §0149, §0156](C:/portfolio-ak/docs/decisions/01-core.md)

**PGlite parity gaps the repo has already hit (decisions and guides)**
- **Version skew:** "PGlite 0.6 is Postgres 19; Coolify's database (PostgreSQL 17) and CI's e2e (`postgres:17`) are older, so a query that only 19 accepts passes the server tests and fails in CI's e2e." Decision 0372 records that "PGlite 0.6 is Postgres 19.0" (0.5.17 was 18.7). — [docs/guides/database.md](C:/portfolio-ak/docs/guides/database.md), [docs/decisions/10-after-the-plan.md §0372](C:/portfolio-ak/docs/decisions/10-after-the-plan.md)
- **Major upgrades break the data directory:** "A PGlite on a new Postgres major can't open an older data directory… 'PGlite failed to initialize properly'". `local-db.ts` has a dedicated error message that asks the user to move `.data/pglite` aside, which means re-seeding and losing local data on each PGlite major. — [docs/guides/database.md](C:/portfolio-ak/docs/guides/database.md), [scripts/lib/local-db.ts](C:/portfolio-ak/scripts/lib/local-db.ts)
- **Driver, collation and connection differences (G34's reason):** "the tests ran only on PGlite, which differs in its driver (type parsing, logging), its collation (C, where the image's default is en_US.utf8) and its single connection (a pool of five lets concurrent queries run)". The first Postgres 17 run found three problems:
  - `bigint` read as numbers on PGlite but as strings on node-postgres.
  - Query-count budget drift from `begin`/`commit` logging.
  - A real app bug: Marquee mixed the app clock with the DB `now()`, which a single in-process DB hides.
  — [docs/decisions/10-after-the-plan.md §0402](C:/portfolio-ak/docs/decisions/10-after-the-plan.md)
- **Single connection:** "inside a transaction, read through `tx`, never `testDb.client`, or the call waits." `Promise.all` over a `tx`: "PGlite says nothing, so only the e2e run on CI's Postgres showed it" (0364). — [docs/guides/database.md](C:/portfolio-ak/docs/guides/database.md)
- **No autovacuum:** "PGlite has no autovacuum, so on 10,000 seeded expenses the duplicates query planned for 42 rows and took 20 s on Home; after `ANALYZE` it takes 8 ms (0292)." — [docs/guides/kharcha.md](C:/portfolio-ak/docs/guides/kharcha.md)
- **Socket-server fragility:** "a unique violation inside a transaction crashed the e2e harness's PGlite socket server ('Received unexpected commandComplete message from backend')". — [docs/decisions/06-marquee.md](C:/portfolio-ak/docs/decisions/06-marquee.md)
- **Speed under load:** `db:explain` notes "PGlite is Postgres in WebAssembly, slower than Neon; at 20,000 rows the slowest… takes about 70 ms". — [docs/guides/database.md](C:/portfolio-ak/docs/guides/database.md)

**Upstream PGlite / pglite-socket**
- pglite-socket: "PGlite is a single-connection database". The server multiplexes clients over that one connection (`--max-connections`) and warns that this differs from normal Postgres, so "not all use cases are guaranteed to work". SSL is not supported. It is framed as a dev drop-in, not for production. — [pglite.dev/docs/pglite-socket](https://pglite.dev/docs/pglite-socket)
- The PGlite changelog could not be fetched. A Dependabot PR's commit list shows "PGlite on Postgres 18.3 (#984)" in the 0.4.5→0.5.1 range, which agrees with the repo's 0.5.x = 18.x note. — [github.com/YKDZ/cat/pull/1057](https://github.com/YKDZ/cat/pull/1057)

**Docker infrastructure already in the repo (reusable)**
- G34 (`pnpm test:postgres`) starts `postgres:17` with Testcontainers. It migrates from zero into a `migrated` template DB and copies it per test file (`create database … template migrated`). Durability is off in the container (`fsync`, `synchronous_commit`, `full_page_writes`) and `max_connections` is 300. Its registry entry is `stage: "docker"`, `needs: ["docker"]`. — [docs/decisions/10-after-the-plan.md §0402](C:/portfolio-ak/docs/decisions/10-after-the-plan.md), [scripts/gates/registry.ts](C:/portfolio-ak/scripts/gates/registry.ts)
- G42 (`scripts/gates/docker.ts`) starts the app image beside a `postgres:17` container on a private network, using only Node built-ins and `spawnSync("docker", …)`. It removes everything at the end. — [scripts/gates/docker.ts](C:/portfolio-ak/scripts/gates/docker.ts)
- CI's e2e job uses a `postgres:17` service (`E2E_DATABASE_URL=postgresql://e2e:e2e@localhost:5432/e2e`). — [.github/workflows/ci.yml](C:/portfolio-ak/.github/workflows/ci.yml)
- No `docker-compose*.yml` / `compose*.yml` exists at the repo root. No Mailpit is configured: dev:offline uses a console email provider (0149). — repo root listing; [docs/decisions/01-core.md §0149](C:/portfolio-ak/docs/decisions/01-core.md)
- Gates G40 and G43 already run browsers in Playwright's Docker image off Linux (0407, 0410). The owner therefore already needs Docker Desktop for the full gate set. — [scripts/gates/registry.ts](C:/portfolio-ak/scripts/gates/registry.ts)

**Docker on Windows: memory**
- The WSL2 VM that Docker Desktop's WSL backend runs in defaults to "50% of total memory on Windows". Swap defaults to "25% of memory size". It can be capped in `%UserProfile%\.wslconfig` (`[wsl2] memory=4GB`). `autoMemoryReclaim` defaults to `dropCache`, and `vmIdleTimeout` defaults to 60000 ms. — [learn.microsoft.com/windows/wsl/wsl-config](https://learn.microsoft.com/en-us/windows/wsl/wsl-config)

### Inferences
- **Recommendation: keep PGlite as the default `dev:local`.** Add `pnpm dev:pg` (or `dev:local --pg`) for Postgres 17 parity. Do not switch the default.
  - A new contributor after the repo goes public gets a working DB with `pnpm setup:local && pnpm dev:local` and no Docker. That matters on low-RAM Windows machines, where the WSL2 VM alone can claim up to half of RAM.
  - The 0155 objection ("another tool to install") still holds for contributors. For the owner it is weaker, because G34, G40, G42 and G43 already require Docker.
- **Who benefits from `dev:pg`:** anyone debugging something PGlite hides. Examples are Postgres-19-only syntax, bigint-as-string, concurrent pool behaviour, en_US collation ordering, autovacuum/plan realism, and failed statements inside a transaction (the socket crash). It also gives a persistent DB that survives PGlite major upgrades without a re-seed.
- **Implementation outline (small; estimate 0.5–1 day including docs and decision):**
  1. Add `scripts/lib/docker-db.ts`, modelled on `docker.ts` (Node built-ins only). It runs `docker run -d --name portfolio-dev-pg -p 127.0.0.1:54321:5432 -v portfolio-dev-pg:/var/lib/postgresql/data -e POSTGRES_PASSWORD=postgres postgres:17` if the container is not running, then waits for `pg_isready`.
     - Use a named volume for persistence.
     - Keep fsync on: dev data is kept, unlike G34.
     - Optionally pass `-c max_connections=…` and `--memory=512m` to bound RAM.
  2. Reuse `prepareDatabase(url, { reset: false, seed: fresh })` and the Taskline seed exactly as `startLocalDatabase()` does. Detect "fresh" with a marker table or row instead of the `.data/pglite.seeded` file.
  3. Add the `dev:pg` script, mirroring `dev-local.ts`: spawn Vite and set `DATABASE_URL`. On exit, stop the container (`docker stop`, not `rm`). This matches the owner's "close what you started" habit.
  4. Extend `pnpm diagnose` to report Docker and the container, and `setup:local` to mention the option. Update `docs/guides/database.md` and `deployment.md`, the `/dev/learn` script list (owner rule: every script listed there), and the `.env.example` comment. Add a decision entry that amends 0155, then run `pnpm docs:index`.
  5. Optional: a `compose.yaml` with `postgres:17` (+ Mailpit) for people who prefer `docker compose up`. A plain `docker run` script avoids a second source of truth and keeps "Only Node's own modules", like G42.
- **Risks:**
  - Docker Desktop memory and startup on the owner's limited-RAM laptop. Mitigate with a `.wslconfig` cap and `--memory` on the container. The script must start and stop Docker itself (owner preference).
  - The two dev DBs drift (different seeds or data). Mitigate by sharing `prepareDatabase`.
  - Port clashes with G34/G42 containers. Use distinct ports and names.
  - Windows path conversion in Git Bash for `-v` args. Use named volumes, not host paths.
- **Lower-cost partial fix with no Docker:** none for the version skew. PGlite tracks the newest Postgres (0.6 = 19), so dev:local cannot be pinned to 17 without an old PGlite. G34 nightly plus CI e2e on 17 remain the guardrail.

### Gaps
- No measured idle RAM for a `postgres:17` container or for the Docker Desktop/WSL2 baseline on this laptop. Measure with `docker stats` and Task Manager before committing to `dev:pg` as an everyday tool.
- No measured cold-start time for Docker Desktop plus the container on this machine (decision 0402 gives only the total G34 run: 135 s for 125 files).
- The PGlite changelog and release page were not fetched, so the "0.6 = Postgres 19" mapping rests on the repo's own decision 0372.
- It was not verified whether `@electric-sql/pglite-socket` has since fixed the interleaving issue that led to the custom server (0121).

## B. Should the repo become a monorepo?

### Takeaway
No. The repo is one deployable TanStack Start app with one file-route tree. Its tooling assumes a single `src/` tree: `pnpm standard`, strip-demo layer markers, knip globs, 7+ Vitest projects, the bundle budget, Dockerfile/Vercel. TanStack Router's route tree does not cross package boundaries cleanly. The main monorepo benefit, affected-only CI and caching, already exists through `pnpm gates` narrowing (0280) and CI caches. Boundaries are better enforced with the existing Biome `noRestrictedImports` and standard rules. Revisit only if a product becomes its own deployable or a package is published.

### Cited Findings
- **Current workspace use:** `pnpm-workspace.yaml` has no `packages:` key. It holds only `allowBuilds` (esbuild, lightningcss) and security `overrides` (decision 0355, osv-scanner 0406). The repo is a single package. — [pnpm-workspace.yaml](C:/portfolio-ak/pnpm-workspace.yaml)
- **Single tree assumptions:**
  - `tsconfig.json` maps `@/*` to `./src/*`.
  - `knip.json`'s `project` and `entry` globs are repo-root paths (`src/**`, `tests/**`, `scripts/**`, `e2e/**`, `.storybook/**`, `vite/**`), plus string-path entries such as Nitro plugins and routes.
  - `vitest.config.ts` defines projects `unit`, `components`, `server`, `postgres`, `fuzz`, `api`, `stories` (two Storybook variants).
  - About 2,143 `.ts/.tsx` files under `src/`.
  — [tsconfig.json](C:/portfolio-ak/tsconfig.json), [knip.json](C:/portfolio-ak/knip.json), [vitest.config.ts](C:/portfolio-ak/vitest.config.ts)
- **Routes:** every product lives as pathless layouts in one `src/routes` tree: `_admin`, `_apps`, `_auth`, `_authed`, `_chaal`, `_kharcha`, `_marquee`, `_public`, `_site`, `_taskline`, plus `api`, `dev`, `f`, `l`. — [src/routes](C:/portfolio-ak/src/routes)
- **strip-demo:** works on `LAYERS` with `// @<layer>` and `<layer>:start/end` markers in shared files (`scripts/lib/strip-markers.ts`). It is a text-level removal inside one tree, and its migrations are layered by name (`0061_taskline_…`). — [scripts/strip-demo.ts](C:/portfolio-ak/scripts/strip-demo.ts), [docs/decisions/09-one-standard.md](C:/portfolio-ak/docs/decisions/09-one-standard.md)
- **Boundaries already enforced without packages:** Biome `noRestrictedImports` refuses `@/server/**` and `@/lib/start/**` in components, feature components and hooks (decision 0158). CLAUDE.md's NEVER rule 2 forbids shared code importing features. `pnpm standard` has rule modules `code.ts`, `functions.ts`, `names.ts`, `structure.ts`. — [docs/decisions/01-core.md §0158](C:/portfolio-ak/docs/decisions/01-core.md), [scripts/standard/rules](C:/portfolio-ak/scripts/standard/rules)
- **Affected-only runs already exist:** `scripts/gates/scope.ts`: "`pnpm gates` without `--full` runs each gate over what the changed files can affect" (decision 0280). Past a maximum file count, a gate runs whole. CI keeps six caches (compiled messages, tsc incremental, the PGlite data directory, Vitest modules, Storybook deps, the e2e build). — [scripts/gates/scope.ts](C:/portfolio-ak/scripts/gates/scope.ts), [docs/decisions/09-one-standard.md](C:/portfolio-ak/docs/decisions/09-one-standard.md)
- **Turborepo `--affected`:** "Filter to only packages that are affected by changes on the current branch", by default `--filter=...[main...HEAD]`. Granularity is per package ("if any file in a package changed, all of its tasks are selected") unless `futureFlags.affectedUsingTaskInputs` is set. A shallow checkout marks everything changed. `--single-package` runs Turbo on a non-monorepo, "treating the repository as one package". — [turborepo.dev/docs/reference/run](https://turborepo.dev/docs/reference/run)
- **TanStack Start/Router in monorepos:**
  - Starters exist that put a Start app under `apps/web` with shared `packages/ui`: Nx's TanStack Start template, create-t3-turbo, Makerkit kits (pnpm + Turborepo + catalogs). — [nx.dev/docs/templates/tanstack-start](https://nx.dev/docs/templates/tanstack-start), [create-t3-turbo README](https://raw.githubusercontent.com/t3-oss/create-t3-turbo/main/README.md), [makerkit.dev](https://makerkit.dev/docs/tanstack-drizzle/installation/setup-dependencies)
  - None of these starters splits one app's routes across packages. A 2026 write-up reports that the generated `routeTree.gen.ts` cannot be shared across packages. It cites issues #1203 (sharing route trees) and #4984 (virtual file routes cannot resolve package aliases in a monorepo, reported still open). Its working pattern is "share everything except the route tree": each app keeps its own `src/routes`, and core binds via `getRouteApi()`. — [dev.to: Share everything except the route tree](https://dev.to/cengizdonmez/share-everything-except-the-route-tree-a-multi-customer-monorepo-with-tanstack-router-2o5d), [TanStack/router#1203](https://github.com/TanStack/router/issues/1203)
  - Start's docs say server functions cannot be called from API routes, so shared logic belongs in plain utility modules. This is already how `src/server/**` is used. — [tanstack.com server functions](https://tanstack.com/router/v1/docs/framework/react/start/server-functions)
- **Deployment is one artifact:** one `Dockerfile` (smoke-tested by G42) and one `vercel.json`, with Coolify as the main host. — [CLAUDE.md](C:/portfolio-ak/CLAUDE.md), [scripts/gates/docker.ts](C:/portfolio-ak/scripts/gates/docker.ts)

### Inferences
- **A realistic split would look like this:**
  - `apps/web`: all routes, because the route tree stays in one app.
  - `packages/ui`: `src/components` kit, shadcn, design tokens.
  - `packages/db`: Drizzle schema, migrations, list SQL, PGlite helper.
  - `packages/lib`: zod alias, i18n, list contracts.
  - Possibly `packages/<product>`: features plus server code per product.
  The route files and server functions (`createServerFn` must stay literal per functions file) would remain in `apps/web`, so per-product packages would still be imported back into one app.
- **Costs (estimate: several weeks of careful work, high churn):**
  - Every `@/…` import must be rewritten to package names or per-package aliases (about 2,100 files).
  - Paraglide messages (`messages/en.json`, `ne.json`) and the compiled `src/paraglide` need a shared home.
  - `pnpm standard`'s structure, naming and functions rules and the `new:feature` templates must be rewritten for multiple roots.
  - `strip-demo` would delete packages instead of marker blocks: arguably cleaner, but a full rewrite, and shared-file markers remain in `apps/web`.
  - knip needs workspace config.
  - The Vitest projects must be redistributed or run from root.
  - The Storybook stories glob must change.
  - The bundle budget and Lighthouse need no change (still one app).
  - The Dockerfile must build a workspace (`pnpm deploy`/`turbo prune`).
  - `.claude/rules` and skills, CLAUDE.md, the guides, `/dev/learn`, and the decisions-index tests all need updating.
  - Every one of the 44 gates must be re-proved green.
  - A rule changes only by a decision (NEVER 9), so many decisions are needed.
- **Benefits would be modest:**
  - Turbo/Nx caching mostly duplicates the existing narrowed gates and CI caches.
  - Per-package `--affected` is coarser than the current per-file narrowing, unless task-input filtering is enabled.
  - Boundary isolation is already enforced by Biome and the standard.
  - For new contributors once public, one app plus a strict standard is easier to learn than a workspace graph. The template story (`strip-demo`, `new:feature`) is built around one tree.
- **When a monorepo would become right:**
  - A product (for example Marquee or Kharcha) needs its own deploy, domain or scaling.
  - The kit is published as a package for other projects.
  - A second app (mobile, or a separate admin) shares the DB schema.
  Then split along "share everything except the route tree": `apps/*` own routes, `packages/*` own UI, DB and services.
- **Lighter alternatives, if build/CI speed is the real pain:**
  1. Keep `pnpm gates` narrowing (0280) and extend its rules where a gate still runs whole.
  2. Optionally wrap expensive deterministic tasks with `turbo --single-package` for local/remote caching keyed on inputs. This is low value given the existing caches and must not hide gate failures.
  3. Add or extend `pnpm standard` boundary rules, for example "a product's feature never imports another product's feature", instead of package walls. This is about 0.5–1 day plus a decision.

### Gaps
- No official TanStack Start documentation page on monorepos was found. The guidance above comes from community starters, a 2026 blog post and issue references, and the current status of #4984 / PR #7196 was not verified directly.
- No measurement exists of how much CI or local time Turborepo caching would save over the current narrowed gates and CI caches. A fair comparison would need a timed trial.
- The effort estimates (0.5–1 day for `dev:pg`, several weeks for a split) are judgement based on repo size and tooling surface, not measured.
