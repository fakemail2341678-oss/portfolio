# Every script

Every script of `package.json`, what it is for and every parameter it takes. "Passes on" means the arguments go to the tool the script wraps (Vitest, Playwright, Biome, Storybook, Vite).

## Set up and run

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm setup:local` | Fresh clone to runnable: checks Node, writes `.env` from `.env.example` with a fresh `BETTER_AUTH_SECRET` (never overwrites a value; in a Codespace it points the localhost site URLs at the forwarded port), compiles the messages, makes the local database in `.data/pglite` with an admin and the demo data. Safe to rerun | None |
| `pnpm memory:link` | Points Claude Code's memory for this checkout (`<CLAUDE_CONFIG_DIR or ~/.claude>/projects/<path slug>/memory`) at the repository's `.claude/memory/`, so the owner's memories come with every clone. A memory folder already there is merged in (the repository's file wins) and kept as `memory.bak-<time>`. Once per machine and config folder; safe to rerun | `--check` say whether it is linked, change nothing |
| `pnpm diagnose` | Checks Node, pnpm, `.env`, the database (latency, migrations) and the ports, and prints the fix for what fails | None |
| `pnpm dev` | Compiles the messages per locale if they are missing, then the Vite dev server with SSR at `http://localhost:3000` on `DATABASE_URL` | None (port fixed at 3000) |
| `pnpm dev:local` | The dev server on PGlite in `.data/pglite`, kept between runs; applies new migrations on each start, seeds an admin, the demo data and the portfolio on the first | Env `LOCAL_DB_PORT` (default 54320) |
| `pnpm dev:pg` | The same on Postgres 17 (`postgres:17`, production's major) in the Docker container `portfolio-dev-pg`, data kept in the volume `portfolio-dev-pg`, fsync on, at most 512 MB; seeds alike when the admin is missing; starts Docker Desktop if needed and stops the container (and Docker Desktop, if it started it) on exit. `docker volume rm portfolio-dev-pg` starts over | Env `DEV_PG_PORT` (default 54321) |
| `pnpm dev:offline` | The dev server on an in-memory PGlite (migrated and seeded) with every outside service off: console email, no Sentry, PostHog, Cloudinary, Turnstile or Google | `--port <n>` (default 3000; Vite refuses a second dev server of the same checkout), env `OFFLINE_DB_PORT` (default: any free port) |
| `pnpm build` | Production build: client, SSR and the Nitro server in `.output/`. Validates only the `VITE_` variables | None |
| `pnpm start` | Runs the production build with Node, loading `.env` if present. Validates the whole environment first | Env `PORT` (default 3000) |
| `pnpm preview` | Vite's preview of the last build | Vite preview flags (`--port`, `--host`) |

## The gates and checks

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm gates` | The 44 gates (G1–G44, `scripts/gates/registry.ts`): without `--full` the quick ones, narrowed to what changed. Never stops at a failure; reports each gate passed, FAILED, not run (why), nothing to run, not built or CI only, and keeps it in `.data/gates/last.json`. Starts the e2e harness and Docker Desktop when a gate needs them | `--full` all 44, each whole; `--failed` the gates the last run failed or didn't run; `--list` print the plan, run nothing; `--only=<ids or names>` and `--skip=<ids or names>` (comma-separated: `G12`, `server`; `test` and `e2e` name their groups); `--base=<commit>` "changed" since that commit (default: uncommitted, or the last commit on a clean tree); `--e2e="<grep>"` the e2e gates' `--grep` |
| `pnpm gates:clean` | Stops what a killed run left behind: test runners, servers, automated Chromes | None |
| `pnpm ci:status` | The last run of each GitHub Actions workflow (result, age, event, branch, commit); for a failed one each failed job, the step it failed at, the run's address and the command for its log. Needs the GitHub CLI signed in (`gh auth login`); exits 1 when a last run failed | `--branch=<name>` the last run on that branch (default: any branch) |
| `pnpm clean` | Deletes the build and test leftovers (`.output`, `.vercel/output`, `.nitro`, `.tanstack`, `node_modules/.vite`, `storybook-static`, `coverage`, Playwright's and Stryker's output, `.data/gates`, `.data/contracts` and the like), asking per folder with its size. In `.data`, folders no script writes and the loose logs are offered too; `.data/pglite`, `.data/tools`, `.env`, `node_modules` and `src/paraglide` never | `--list` print them, delete nothing; `--yes` delete every one without asking |
| `pnpm tools:install` | Fetches the pinned binaries some gates run (k6, gitleaks, osv-scanner) into `.data/tools/`, each checked against its SHA-256 (`scripts/lib/tools.ts`) | `<tool>…` only those; `--force` fetch again |
| `pnpm typecheck` | Compiles the messages if they changed, then TypeScript 7's `tsc`, strict, no emit, incremental | None |
| `pnpm check` | Biome lint and format check; a warning fails | Passes on to `biome check` (files, `--changed`) |
| `pnpm check:fix` | Applies Biome's fixes and formatting | Passes on to `biome check --write` (files) |
| `pnpm standard` | The standard's rules (folders, names, the one way for each thing) on the whole tree; any deviation fails | `<file>…` only those files; `--summary` deviations per rule; `--list <rule>` every deviation of one rule with its line |
| `pnpm knip` | Unused files, exports, types and dependencies (`knip.json`) | Passes on to `knip` (`--fix`, `--include <type>`) |
| `node scripts/check-bundle.ts` | After a build: every page's JavaScript and fonts against the bundle budget (the `bundle` gate) | `--report` print only, never fail; `--routes=<text>` also list every route whose id contains it; `--json=<file>` also write the sizes as JSON; `--root=<dir>` measure another checkout's build (CI's base, decision 0483) |
| `node scripts/bundle-diff.ts <base.json> <head.json>` | The pull request's bundle-size comment (Markdown) from two `check-bundle.ts --json` files; `bundle-comment.yml` posts it | `--base-sha=<sha>`, `--head-sha=<sha>` named in the comment |
| `pnpm docs:index` | Rewrites the index in `docs/decisions/README.md` from the files' headings (a test fails when it is behind) | None |

## Tests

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

## Database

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

## Messages

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm i18n:compile` | Compiles `messages/` into `src/paraglide`, one module per locale, only when an input changed (`dev` and `typecheck` run it) | `--force` compile always |
| `pnpm i18n:check` | Missing or empty translations, variables, plural forms and markup | None |
| `pnpm i18n:translate` | Machine-translates Nepali for messages that have none (review the diff) | None |

## Generators

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm new:feature <name>` | A feature (kebab-case name) in the CRUD standard: table, migration, permissions, functions, routes, messages, tests, stories. Needs a committed tree | `--title "<plural title>"`; `--title-ne "<Nepali title>"`; `--public` a slug, a published switch and public pages; `--localized` the title and summary in both languages; `--in <product>` a module of `taskline`, `marquee`, `chaal` or `kharcha` (it ignores `--public` and `--localized`); `--no-build` skip the route tree's build |
| `pnpm learn:check` | Checks your checkout against an exercise of Sikai, the course at `/dev/learn` (Build Bookmarks): every step in order, stopping at the first that isn't done; a step's commands (the standard, tests, the type check) run once its files pass | `<exercise>` (none: lists the exercises and their steps); `<step>` checks steps 1 to it |
| `pnpm strip-demo` | Removes the removable layers for a neutral landing page, writes the migration that drops their tables and builds; deletes itself once nothing is left | `--keep-portfolio`, `--keep-apps`, `--keep-taskline`, `--keep-marquee`, `--keep-chaal`, `--keep-kharcha` keep that layer; `--no-build` skip the build | <!-- @strip-demo -->

## Products' fixtures and files

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm tmdb:record` | Re-records Marquee's TMDB fixtures in `tests/fixtures/tmdb/` from the real API | Env `TMDB_READ_TOKEN` (required), `TMDB_API_BASE`; `--kids` only the kids' profile rails, beside the files already there | <!-- @marquee -->
| `pnpm marquee:probe` | Marquee's daily source probe: plays each source in Chrome and posts what it saw to the app | Env `MARQUEE_PROBE_URL`, `MARQUEE_PROBE_SECRET` (both required); `--dry-run` print, post nothing; `--seconds=<n>` per title (default 45); `--headed` watch it | <!-- @marquee -->
| `pnpm lichess:record` | Re-records Chaal's Lichess fixtures in `tests/fixtures/lichess/`, one request a second | `puzzles`, `players`, `watch` or `community` records only that group; env `LICHESS_APP_TOKEN` (a token with no scopes) adds the opening explorer, `LICHESS_API_BASE`, `LICHESS_EXPLORER_BASE`, `LICHESS_TABLEBASE_BASE` | <!-- @chaal -->
| `pnpm api:contracts` | The weekly contract check (`api-contracts.yml`, 0428): re-records the TMDB and Lichess fixtures into `.data/contracts`, lists each answer's shape changes, and runs the tests that read them on the new recordings; fails only when an answer no longer parses | Env `TMDB_READ_TOKEN` (without it TMDB is skipped locally, fails on CI), `LICHESS_APP_TOKEN` (optional); writes `.data/contracts/report.md` |
| `pnpm engine:copy` | Copies Stockfish's lite build into `public/app/chaal/engine/` and `public/ne/app/chaal/engine/` (Vite runs it before dev and build) | None | <!-- @chaal -->
| `pnpm chaal:sounds` | Synthesizes Chaal's sounds into `public/chaal/sounds/` (same bytes on every run) | None | <!-- @chaal -->
| `pnpm portfolio:screens` | The case studies' screenshots from the harness's build, en/ne × light/dark, into `public/portfolio/screens/` | `<id>…` only those screens (`taskline-board`) | <!-- @portfolio -->
| `pnpm portfolio:og` | The pages' social cards into `public/portfolio/og/` | `<page>…` only those pages | <!-- @portfolio -->

## Storybook and hooks

| Command | What it does | Parameters |
| --- | --- | --- |
| `pnpm storybook` | Storybook's dev server at `http://localhost:6006` | Passes on to `storybook dev` |
| `pnpm build-storybook` | Static Storybook in `storybook-static/` | Passes on to `storybook build` |
| `prepare` | Runs on `pnpm install`: installs the git hooks (`lefthook.yml`); skipped in CI or without `.git` | None |
