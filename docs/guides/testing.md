# Testing

Vitest for logic, server code and components; Storybook for every component in a real browser; Playwright for flows and the browser review of every page, against a production build. A task is done when `typecheck`, `check`, `knip`, `test`, `test:storybook`, `test:e2e`, `build` and `build-storybook` are green with no warnings. `pnpm gates` runs them all in order and prints what each covered and how long it took (below). CI runs all of them on every pull request and push to `main`, and the longer gates every night ("The 44 gates", below); story tests and e2e tests there use the runner's installed Chrome.

## The suites

| Command | What runs | Environment |
| --- | --- | --- |
| `pnpm test` | `tests/**/*.test.{ts,tsx}` in three Vitest projects: `unit` (`tests/unit`, `i18n`, `email`), `components` and `server` | Node, jsdom for `components`; a file starting with `// @vitest-environment jsdom` gets a DOM wherever it is |
| `pnpm test:storybook` | Every story, twice: en/light, then ne/dark, each pass in a Vitest process of its own (`scripts/test-storybook.ts`). Play functions run, and any a11y violation fails the story. | Headless Chrome (the installed one) |
| `pnpm test:e2e` | `e2e/`: flows and the browser review (Playwright), against a production server the harness builds and starts | Installed Chrome; in-memory PGlite (CI: Postgres) |
| `pnpm test:coverage` | The three projects of `pnpm test` with v8 coverage, failing under a floor (below), then a per-area table (`scripts/coverage-report.ts`). CI's test job and `pnpm gates --full` run this | `coverage/index.html` |
| `pnpm test:mutation` | Stryker against money, the list contract, access, auth, RBAC and guest sessions ("Mutation, load and visual tests" below). Weekly in CI (`mutation.yml`); G24 of `pnpm gates --full` | `reports/mutation/mutation.html` |
| `pnpm test:load` | `scripts/load-test.ts`: the hottest public endpoints, each against its p95 budget | A running production server (the e2e harness's) |
| `pnpm test:api` | `tests/api/`: the HTTP contract of every server function and server route (G33, decision 0400) | The e2e harness's server (`pnpm gates --only=G33` starts it; `E2E_SKIP_BUILD=1` takes an older build) |
| `pnpm test:lighthouse` | `scripts/gates/lighthouse.ts` (G32, decision 0403): Lighthouse CI on the landings, a few detail pages (a row of the e2e database or a recorded title), sign-in and a published form, in both languages (each at the address it is served at after its redirects, `/ne/` for `/ne`), as a phone and a desktop, through an HTTP/2 brotli proxy. Accessibility and SEO 100, best practices ≥ 95, performance over each page's floor (`PAGES` in the script); a noindex page is scored without `is-crawlable`. The phone's CPU slowdown is calibrated to the machine: 4× scaled by its `benchmarkIndex` against the laptop's 3,000 the floors were set on (0413); in CI every phone floor is 5 points lower, for the private repository's 2-vCPU runner (0416). `LHCI_RUNS=<n>` (the best run counts; 3 in CI), `LHCI_PAGES=/,/apps` | The e2e harness's server (`pnpm gates --only=G32` starts it); installed Chrome; `openssl` (Git's on Windows). Reports in `.data/gates/lighthouse/reports` |
| `pnpm test:k6` | `scripts/gates/k6.ts` (G35, decision 0404): k6 against the harness, one process per run: public reads (10 visitors, 1 minute), guests' writes in Notes, Taskline and Kharcha (create then delete, 6 a second), a spike (0 to 50 visitors), a soak (5 visitors and 2 writes a second, 10 minutes) with the server's memory sampled. No failed request or refused write; each kind's p95 under `BUDGETS`, the soak's memory growth under `SOAK_GROWTH_MB`. `--runs=reads,spike`, `--soak=30m` | The e2e harness's server (`pnpm gates --only=G35` starts it); k6 (`pnpm tools:install`). Plans, summaries and memory samples in `.data/gates/k6` |
| `pnpm test:zap` | `scripts/gates/zap.ts` (G36, decision 0405): OWASP ZAP's baseline scan (2 minutes of spidering, then the passive rules) against the harness, from ZAP's Docker image pinned by digest. Every alert must be in `scripts/gates/zap-accepted.ts` with its reason; any other fails, informational ones included. `ZAP_MINUTES=3` spiders longer | Docker and the harness's server (`pnpm gates --only=G36` starts both). The report in `.data/gates/zap` |
| `pnpm test:semgrep` | `scripts/gates/semgrep.ts` (G37, decision 0406): Semgrep's TypeScript, React, Node, OWASP top ten and secrets packs over the files git tracks, from Semgrep's Docker image pinned by digest. Paths that never ship are in `.semgrepignore`, rules left out in the script's `EXCLUDED` with the reason; a finding fails unless the line above it says `// nosemgrep: <rule-id> -- <reason>` | Docker (`pnpm gates --only=G37` starts it). The report in `.data/gates/semgrep` |
| `pnpm test:fuzz` | `tests/server/functions-fuzz.test.ts` (G39, decision 0401): every server function's handler, run with inputs made from its Zod schema plus hostile values, must answer a result or a refusal (never INTERNAL, TIMEOUT, a bare error or a polluted prototype). Not in `pnpm test`. The seed is fixed on CI, random locally and printed in the title: replay with `FUZZ_SEED=<seed>`; `FUZZ_RUNS` sets the inputs per function | PGlite, the network down |
| `pnpm test:postgres` | `tests/server/` once more on real Postgres 17 (G34, decision 0402): Testcontainers starts it in Docker, every migration runs from zero on a template, each test database is a copy. Not in `pnpm test` | Docker running (`pnpm gates --only=G34` starts Docker Desktop and stops it after) |
| `pnpm test:visual` | `e2e/visual/`: the first screen of a few pages against stored images | The e2e harness; Windows images, or with `--linux` Linux ones from Playwright's Docker image |
| `pnpm test:browsers` | `e2e/flows/` once more in Firefox and WebKit (G40, decision 0407): the `flows-firefox` and `flows-webkit` projects, which exist only when `BROWSERS` is set. On Linux (CI) Playwright's own browsers; elsewhere Playwright's Docker image (`run-server`, the version pinned by digest) with `exposeNetwork: <loopback>`, since WebKit on Windows crashes and its Tab skips links. The passkey flow and Chaal's Lichess round trip stay out of WebKit (`skipLichessWayBackInWebKit`); the browser review stays Chrome's | The e2e harness; Docker off Linux |
| `pnpm test:network` | `e2e/network/` (G41, decision 0408): writes answered 5xx on every try (Not saved, Discard, Retry) and a create whose answer is lost (one row); a slow 3G first paint (the server's HTML before any script, then hydration); TMDB, Lichess, Cloudinary and Gemini down, timing out or cut off through the harness's faults (`harness.fault(service, mode)`, `e2e/harness/faults.ts`), each page's error state and its recovery. The `network` project exists only when `NETWORK` is set, and runs on one worker: a fault is the whole harness's | The e2e harness |

| Folder | For |
| --- | --- |
| `tests/unit/` | Pure logic: schemas, list and search helpers, SEO and route-wide head rules, CSP, env, errors, intl; the messages (`i18n-message-parity`, `i18n-message-usage`, `i18n-locale-routing`) and every email template in both languages (`email-templates`) |
| `tests/server/` | Code with a database or server: repositories and services on PGlite (and on real Postgres in `pnpm test:postgres`, G34), middleware, guards, permissions, attachments, sitemap; `functions-fuzz.test.ts` runs only in `pnpm test:fuzz` (G39) |
| `tests/components/` | jsdom tests of fields, filters, breadcrumbs, masking, preferences UI, permissions UI, the attachments editor |
| `tests/api/` | Over HTTP against the harness's build (G33): every server function (method, CSRF, refusals, bad input) and every server route (secret, method, auth, origin, body, rate limit); every answer's security headers and request id, no stack or SQL. A new route needs its row in `routes-http.test.ts` |
| `e2e/` | Playwright: `review.spec.ts` (every page), `flows/` (auth, account, Test CRUD, edit conflicts, permissions, user management and the audit log, no-JS lists, health), `harness/` (the server it runs against), `support/` (fixtures, page list, checks) |

## The 44 gates

`pnpm gates --full` runs every one (0399). In CI (0413) each gate is a job, or a step of one, named with its id:

| Workflow | When | Gates |
| --- | --- | --- |
| `ci.yml` | Every push to `main` and every pull request | "PR": G1–G7 and G9 (one job; each check runs on past a failed one), G8, G10–G15, G44 (`pnpm test:coverage`), G16–G17, G18–G20 (five shards, a real Postgres), G21–G22 and G7, G26 (seven template rows), and one job each for G32, G33, G39, G41, G42, G43. The e2e shards and those gate jobs wait for `build-e2e`, which builds the harness's `.output` once and caches it under its build hash (`node e2e/harness/build.ts`, 0420) |
| `bundle-comment.yml` | After each CI run of a pull request (`workflow_run`) | None: posts the bundle-size table on the pull request, kept as one comment (`gh pr comment --edit-last`). CI's `build` job uploads the head's sizes (`check-bundle.ts --json`) and its `bundle-base` job builds the base and measures it with the head's script; the workflow runs main's `scripts/bundle-diff.ts` over them and never the pull request's code (0483) |
| `security.yml` | The same, and Mondays | G27, G28 (pull requests), G29, G30, G37 and G38 |
| `nightly.yml` | Every night (19:37 UTC) and on demand | "nightly": one job each for G25, G34, G35 (a 30-minute soak: `K6_SOAK`), G36; G40 in eight shards |
| `mutation.yml` | Sundays and on demand | G24 |
| `docker.yml` | A push to `main` once CI has passed on it (decision 0418), once the repository is set up to deploy | G42 again, on the image it pushes, then a Trivy scan that fails on a fixable HIGH or CRITICAL vulnerability (0421) |
| `marquee-probe.yml` | Daily | G31's live probe <!-- @marquee --> |
| `api-contracts.yml` | Mondays (03:20 UTC) and on demand | None: `pnpm api:contracts` re-records the TMDB and Lichess fixtures and runs the tests that read them on the new recordings; fails when an answer no longer parses (0428). Needs the Actions secret `TMDB_READ_TOKEN`; `LICHESS_APP_TOKEN` is optional |
| `backup-drill.yml` | The 3rd of each month and on demand, once the bucket is set up | None: restores the newest production backup into a scratch Postgres and checks it (deployment.md, "Backups", 0426) |

The jobs of new gates run `pnpm gates --full --only=<id>`, the command used locally, so the runner starts the harness, fetches the pinned tools and judges the gate the same way in both places. The older jobs (G1–G22, G26–G30) run the suites' own commands; the e2e job and G40's shards call Playwright directly to pass `--shard`. G23 stays on Windows.

| Gate | Suite | Command / tool | CI |
| --- | --- | --- | --- |
| G1 | Typecheck | `pnpm typecheck` | PR |
| G2 | Lint and format (Biome) | `pnpm check` | PR |
| G3 | Unused code and dependencies | `pnpm knip` | PR |
| G4 | The standard | `pnpm standard` | PR |
| G5 | Migration lint | `pnpm db:lint` | PR |
| G6 | Migrations match the schema | `pnpm db:check` + generate diff | PR |
| G7 | i18n completeness | `pnpm i18n:check` | PR |
| G8 | Decisions index up to date | test in `pnpm test` | PR |
| G9 | Commit message check | `scripts/check-commit-msg.ts` | PR (the pushed range) |
| G10 | Unit tests | Vitest unit | PR |
| G11 | Component tests | Vitest components | PR |
| G12 | Server and integration tests (PGlite) | Vitest server | PR |
| G13 | Property tests | fast-check, in `pnpm test` | PR |
| G14 | Guard tests (guards, SEO, access matrices) | in `pnpm test` | PR |
| G15 | Coverage floors | `pnpm test:coverage` | PR |
| G16 | Storybook story tests and a11y | `pnpm test:storybook` | PR |
| G17 | Storybook build | `pnpm build-storybook` | PR |
| G18 | E2E flows (Chrome) | Playwright `flows` | PR |
| G19 | Browser review (axe, CSP, layout shift, 390px, idle) | Playwright `review` | PR |
| G20 | Keyboard-only and no-JS flows | in e2e | PR |
| G21 | Production build | `pnpm build` | PR |
| G22 | Bundle budget | `scripts/check-bundle.ts` | PR |
| G23 | Visual snapshots (Windows images) | `pnpm test:visual` | local only |
| G24 | Mutation (money, lists, access, auth) | `pnpm test:mutation` | weekly |
| G25 | Load smoke (p95 budgets) | `pnpm test:load` | nightly |
| G26 | Template rows (strip-demo, new:feature) | CI matrix; locally per row | PR |
| G27 | Dependency audit | `pnpm audit` | PR |
| G28 | New-dependency review | GitHub action | PR only (not local) |
| G29 | Secret scan | gitleaks | PR |
| G30 | Code analysis | CodeQL (`security-extended`; the private repo uploads nothing, any finding fails the job and its SARIF is the run's artifact, 0417) | PR only (not local) |
| G31 | Marquee source probe | local: `scripts/gates/probe-local.ts` against the harness; live: `pnpm marquee:probe` | scheduled (live) |
| G32 | Lighthouse (performance, a11y, SEO, best practices) | `@lhci/cli` | PR |
| G33 | API and HTTP contract | Vitest `api` project | PR |
| G34 | Real Postgres 17 (server tests, migrations from zero) | `pnpm test:postgres` (Testcontainers) | nightly |
| G35 | Load, soak, spike | `pnpm test:k6` (k6) | nightly |
| G36 | Running-app security scan | `pnpm test:zap` (OWASP ZAP baseline) | nightly |
| G37 | Code security scan | `pnpm test:semgrep` (Semgrep) | PR |
| G38 | Dependency vulnerabilities | osv-scanner over `pnpm-lock.yaml` | PR |
| G39 | Fuzzing every server function | `pnpm test:fuzz` (fast-check from Zod schemas) | PR |
| G40 | Firefox and WebKit flows | `pnpm test:browsers` | nightly |
| G41 | Network faults (offline, slow, outside services down) | `pnpm test:network` | PR |
| G42 | Docker image smoke | `docker run` + `/api/health` | PR (and docker.yml, before a push to the registry) |
| G43 | Linux visual snapshots | `pnpm test:visual --linux` | PR |
| G44 | Screen reader announcements | `*-screen-reader.test.tsx`, in `pnpm test` (Guidepup's virtual screen reader) | PR |

## pnpm gates

One command for the 44 gates above (`scripts/gates.ts`; 0296, 0399). The registry (`scripts/gates/registry.ts`) gives each gate its id (G1–G44), a name, its stage, what it needs and how it runs. The runner never stops at a failure: every chosen gate runs, then a table lists each as **passed**, **FAILED**, **not run** (with the reason: a need missing, the wrong platform, tests failed before the floors), **nothing to run** (a narrowed gate nothing changed for), **not built** (with the plan task that builds it) or **CI only** (G28, G30). Under the table, each of G18–G20 lists its e2e tests that passed only on the retry (Playwright's `flaky`), and the gate's row counts them. `.data/gates/last.json` keeps the table and that list. The exit code is 1 when any gate failed or didn't run.

| Command | Does |
| --- | --- |
| `pnpm gates` | The quick gates (G1–G14, G16–G22), narrowed to the files changed since the last commit (with a clean tree: the last commit's files) |
| `pnpm gates --full` | All 44, each whole: what "run the gates" means |
| `pnpm gates --failed` | The gates the last run reported FAILED or not run, whole if that run was `--full` |
| `pnpm gates --list` | Prints each gate's scope, needs and commands, and runs nothing |
| `--only=G12,G33` / `--skip=e2e` | Some gates, by id or name (`G12` or `server`); `test` names G8 and G10–G14, `e2e` G18–G20 |
| `--base=<commit>` | "Changed" means changed since that commit |
| `--e2e="<grep>"` | The e2e gates' `--grep`, in place of the one worked out from the changes |
| `pnpm gates:clean` | Stops what a killed run left behind: Playwright and Vitest runners and workers, the e2e harness and its server, a Storybook build, Stryker, k6, Playwright's Chromes (those with its throwaway profile only, never your browser) |
| `pnpm tools:install` | Fetches the pinned binaries (k6, gitleaks, osv-scanner) into `.data/tools/`, each checked against its SHA-256 in `scripts/lib/tools.ts`; the runner calls it when a gate needs a missing one |

**The order shares work:** the static checks, one Vitest run, the stories, the builds, everything against the built server (the harness), the long suites (mutation, template rows, the probe), then the Docker gates.

- **Groups.** G8, G10–G15 and G44 are one Vitest run (with coverage when G15 is chosen), G18–G20 one Playwright run. Each writes a JSON report beside its usual output (`.data/gates/vitest.json`, `playwright-<n>.json`; Playwright's through `E2E_JSON_REPORT`), and each gate's result is read from its own files: G10–G12 by project, G8 the decisions index, G13 the files that use fast-check, G14 the guard tests plus the access matrices, route SEO and function guards, G44 the `*-screen-reader` files, G15 the floors (not judged when a test failed), G19 the review project, G20 the keyboard and no-JS flows, G18 the other flows.
- **Needs.** The harness is started when the first gate against the built server is reached (reused when an up-to-date one answers) and stopped at the end if the run started it; in CI the gates Playwright runs (`playwright: true` in the registry: G18–G20, G23, G40, G41, G43) let Playwright start their own, as its `webServer` reuses none there (0413). Docker Desktop is started (`docker desktop start`) for the first Docker gate and stopped at the end if the run started it, to give its memory back. A gate whose need can't be met is reported not run, with why.
- **G6** runs `scripts/gates/schema-matches.ts`: `drizzle-kit generate` must find no schema change (when it writes a migration, the file is listed to review, name and commit), then `pnpm db:check`. **G9** checks the commits not pushed yet (`check-commit-msg.ts --unpushed`; `--range=a..b` in CI: the pushed range, the newest commit when the clone lacks the push's base, a root commit alone; 0414). **G21** builds with `VITE_DEV_ROUTES=false`, the build a deploy ships, so G22 measures that one even when `.env` turns the `/dev` pages on (their route options weigh about 0.7 kB in the entry; 0413). **G26** runs `scripts/template-rows.ts`: CI's template job one row at a time in a fresh worktree at `C:\tr` (Linux: the temp folder), about 3–4 minutes a row (`--rows=all,kharcha` for some). **G23** runs on Windows only (its images are Windows'). **G43** takes the same pictures in Chromium in Playwright's Docker image (`scripts/lib/playwright-server.ts`, the image G40 pins) on any machine, named `-visual-linux`, so a laptop and CI compare one set (0410). **G31** runs `scripts/gates/probe-local.ts` against the harness: Marquee's daily cron fills the catalogue snapshot, then `probe-sources.ts --dry-run --strict` plays each enabled source (the app's own placeholder player: no outside host) for the most popular movie, series and anime, and fails when one doesn't play. It runs after the served gates, as the cron changes the harness's state. The live probe stays the daily workflow (`marquee-probe.yml`).

**What "narrowed" means** (the changed-files rule, 0280). Without `--full`, no gate is skipped unless nothing it tests changed:

| Gate | Narrowed to | Runs whole when |
| --- | --- | --- |
| G1 typecheck | What changed, by the incremental cache | |
| G2 check | The changed files | More than 150 files changed |
| G3 knip, G4 standard, G5 db-lint, G7 i18n, G9 commits, G21 build, G22 bundle | Never narrowed: they have no per-file form | |
| G6 schema | Skipped unless `drizzle/`, the schema or `drizzle.config.ts` changed | |
| G8, G10–G14, G44 (Vitest) | `vitest related`: the test files that import a changed file, plus the guard tests, which read the source as files (they use `node:fs` or `import.meta.glob`) so no import leads to them | The Vitest config, `tests/setup`, `tests/utils`, `drizzle/`, `package.json` or the lockfile changed |
| G16 storybook, G17 build-storybook | `STORIES_ONLY` set to the changed files' folders (`src/features/<name>`, `src/components/<name>`) that hold stories; skipped when there is none | `.storybook/`, `src/styles`, `src/lib`, `src/hooks`, `src/components/ui`, `messages/`, `package.json` or the lockfile changed |
| G18–G20 (e2e) | The pages and flows whose title matches a changed layer, route or flow file (`src/features/kharcha/…` gives `kharcha`); skipped when no changed file is part of a page | Never by itself. When shared code changed (`src/components`, `src/lib`, `src/styles`, the core of `src/server`, `messages/`, `e2e/support`, the configs), every page is also reviewed once, in English, light, at 1280, in place of its twelve variants |
| The rest (G15, G23–G43) | Not in a narrowed run: `--full`, `--only` or `--failed` | |

- **Read the scope column.** A narrowed green run says what it covered; it does not say the whole suite is green. `--full` and CI do.
- **Worker counts need no flag.** `scripts/lib/workers.ts` gives each suite what the free memory allows when it starts: a worker's cost was measured (a server-test worker 520 MB, a story pass 2.7 GB plus 900 MB a page, an e2e worker with its Chrome 1,150 MB on top of 1 GB for the server and the runner), 1 GB stays free, and no suite takes more workers than stopped helping (`unit` 4, `components` and `server` 6, stories 3, e2e 4). `GATE_WORKERS=<n>` forces a count. A gate warns when the processors are busy or memory is short before it starts.
- **A narrowed e2e run** greps the changed layers' and routes' words (a layout's own index is its `/` page); a word no test matches is no failure (`--pass-with-no-tests`), and past 150 changed files the tests and Biome run whole, as Windows' command line would overflow (0358).
- **A stale e2e server is restarted.** The harness reports the hash of the build it serves at `/e2e/run`; when the source's hash is another, the runner stops that server and starts a fresh one.
- **The build gate empties `.output`,** so the e2e gate after it builds again (its build has the `/dev` pages, the production one doesn't). The harness's build cache saves the build when `pnpm test:e2e` runs again with the app's source unchanged.

### How long the gates take

Every suite whole, on the owner's machine (12 threads, 11.7 GB), measured at Task 98's baseline (0295), after Task 99's fast gates (2026-11-15, 0296), and at the end of Part 9 (2026-12-02, Task 127a, 0365). "Least free" is the machine's free memory at its lowest in the last run.

| Gate | Task 98 | Task 99 | Task 127a | Least free | What ran last |
| --- | ---: | ---: | ---: | ---: | --- |
| `pnpm typecheck`, no cache | 1 min 45 s | 1 min 13 s | 25 s | 1,658 MB | The messages compiled and `tsc` 7 |
| `pnpm typecheck`, nothing changed | 58 s | 2 s | 3 s | 4,445 MB | |
| `pnpm check` | 15 s | 8 s | 3 s | 4,804 MB | |
| `pnpm knip` | 7 s | 5 s | 6 s | | |
| `pnpm i18n:check` | 6 s | 6 s | 6 s | | 7,458 messages |
| `pnpm test` | 3 min 26 s | 1 min 44 s | 2 min 13 s | 1,599 MB | 313 files, 3,627 tests (207 and 2,534 in Task 98) |
| `pnpm test:coverage` | 5 min 28 s | | 2 min 50 s | 1,155 MB | the same, with its floors |
| `pnpm test:storybook`, both passes | 1 min 48 s, 39 MB free | 2 min 49 s at one page, 1 min 49 s at two | 3 min 10 s | 1,272 MB | 2 × 81 files, 2 × 423 tests (2 × 394 stories in Task 98) |
| `pnpm build` | 1 min 34 s | 1 min 46 s | 2 min 19 s | 796 MB | brotli copies of every asset since 0353 |
| the bundle budget | 2 s | 2 s | 3 s | | 234 routes |
| `pnpm build-storybook` | 1 min 16 s | 1 min 18 s | 39 s | 3,374 MB | |
| the e2e server (build, database, start) | 1 min 8 s | 1 min 19 s; 8 s when the build is cached | | | |
| `pnpm test:e2e`, two workers | 73 min 26 s (ten shards) | 61 min 31 s (ten shards) | 64 min 35 s (one run) | 1,558 MB | 4,379 tests (3,816 review checks, 563 flows); 2 flaky, fixed (0365) |

Everything but e2e: 9 min 4 s at Task 127a (9 min 13 s at Task 99, 11 min 17 s at Task 98). The full set: 74 minutes (72 at Task 99, 86 at Task 98), for 4,379 e2e tests where there were 3,832.

**Where the remaining time goes:**

- **typecheck:** `tsc` 7 checks 5,886 files in 14 s with two checker threads (3.5 GB; four threads took 4.5 GB for 2 s less). The rest of a cold run is Paraglide compiling 7,227 messages, which now happens only when a message changed.
- **test:** 101 s inside Vitest: half running tests, 30% importing, 9% building jsdom. The `server` project is 60 s of it at six workers, each file opening its own PGlite from the shared data directory. `kharcha-access`, 173 s of the old run, takes 7 s.
- **test:storybook is bound by memory, not time.** A pass takes 84 s on one page, 50 s on two and 48 s on three, and holds 3.6, 4.5 and 5.4 GB: a page keeps what its story files loaded until Chrome collects it. With 5.3 GB free, the two-page run left 0.5 GB, so the rule gives one page there and two from 5.5 GB up. Before, four pages ran with 39 MB left, and runs were killed for it.
- **test:e2e is its count.** At Task 99, 3,624 review checks at 1.83 s each (2.2 s before) on two workers are 55 of the 61 minutes; the flows are 6. A check is two page loads back to back (0.26 s to warm the fonts, 0.4 s measured), Playwright's 0.5 s wait for the network to go idle, axe (0.4 s; 0.8 s before), and 0.17 s for a new context with its sign-in. None of these can go without weakening a check. Half an hour would need a check under 0.9 s, or four workers (6.6 GB free). At Task 127a, 3,816 checks at 1.71 s are 109 minutes of test time and the 563 flows 16.

## Patterns

- **Database:** `createTestDb()` (`tests/utils/test-db.ts`) is an in-process Postgres (PGlite) with the committed migrations and one admin user. Repositories take a `db` and services the call's services (`{ db, actor, imageStore }`), so tests call them directly with their own (`{ db, actor: { id, isAdmin, permissions }, imageStore: null }`).
  - It loads a migrated data directory that the server and fuzz projects' global setup (`tests/setup/pglite.ts`) builds once per run and caches in `node_modules/.cache/vitest-pglite/`, rebuilt when `drizzle/` or PGlite's version changes (0372). Don't create a PGlite and migrate in a test file: that costs initdb plus the migrations again (0159). A test that must (a migration's own test) takes `createEmptyDb()` and runs `migrate(folder)` itself; `newPglite()` (`scripts/lib/pglite.ts`) loads `pg_trgm` for it (0377).
  - **Real Postgres (G34, `pnpm test:postgres`, 0402):** the same files run once more on Postgres 17 in Docker. `tests/setup/postgres.ts` starts it (Testcontainers) and runs every migration from zero on a template; each `createTestDb()` copies the template into a database of its own, `createEmptyDb()` makes an empty one, and `close()` drops it. Code needs no change: `testDb.client` (`TestClient`: `query`, `exec`) is PGlite's client or a pool's, `testDb.dbWith(logger)` another Drizzle client over the same database. Write tests that hold on both: raw SQL casts what the two drivers parse differently, a `bigint` to `::int` (node-postgres returns it as a string, PGlite as a number) and a date to `::text`, as the migration tests do; an expected order of text holds under both collations (Postgres sorts by language rules, en_US.utf8; PGlite by byte, C). `countQueries` leaves out `begin`, `commit` and savepoints, which node-postgres logs and PGlite doesn't.
  - `reset()` empties every table, then adds the admin back. Fixtures a file needs in every test (another user, a role) go in the second argument, `createTestDb("admin-1", (db) => db.insert(…))`, which runs again after each reset. It deletes as a replica (no foreign-key checks, no triggers) and restarts the sequences: `truncate … cascade` over the 123 tables took 80 to 100 ms a test, this takes 4 to 5 (0296).
  - **Fixtures that take many service calls:** build them once, call `snapshot()`, and call `restore()` between tests in place of rebuilding: the same rows come back with the same ids. Kharcha's access matrix builds its world through some thirty service calls and needs it fresh about 400 times; rebuilding it each time was 42% of `pnpm test` (173 s, now 7 s). Restore anything a test keeps outside the database too (that file puts the fake Cloudinary's assets back).
  - **Counting queries:** `expectQueries(testDb, budget, work)` fails when `work` sent more than `budget` queries through `db`, and `countQueries(work)` returns them. Every list's budget is in `tests/server/db-budgets.test.ts`; `tests/server/migrations-upgrade.test.ts` runs the newest migration on seeded data ([database.md](database.md), 0302).
- **How a call ends:** `code(promise)` gives a refusal's code or "ok", `reason(promise)` its localized reason (`tests/utils/outcome.ts`, 0312); anything but an `AppError` fails the test. The access matrices and the refusal tests use them; seventeen files had their own copy.
- **A core piece the products use** is tested on a table of its own, made in the test file (`tests/server/notify-deliver.test.ts`, `db-daily.test.ts`, `db-crud.test.ts`): the test passes with every product stripped, and keeps the piece used for knip there (0312).
- **A test of the core passes in a stripped project** (CI's template job, 0315): it uses core routes and permissions, marks a case about a layer with that layer's markers (`// marquee:start` … `// marquee:end`, or a line ending `// @marquee`), and counts what it checks against the source, not against a number the full tree has (`functions-contract.test.ts` compares the functions it called with the `createServerFn(` it finds). `tests/unit/strip-markers.test.ts` catches the rest on the full tree: an import left unused once any layer goes, a layer's message named in shared code outside its markers, a test named after a layer missing from that layer's paths in `scripts/lib/strip-layers.ts`.
- **DOM setup:** `tests/setup/dom.ts` loads Testing Library only in jsdom files, so server tests don't pay for it.
- **The three projects** (`vitest.config.ts`, 0296): `unit` and `components` run on worker threads, `server` (and `fuzz`) in child processes, since Node 24's V8 aborts a process when a thread that ran PGlite's WebAssembly ends beside another (0413). `unit` shares one module graph per worker (`isolate: false`): its tests keep nothing between files, and importing was over half their time. `components` and `server` stay isolated per file: run in a shuffled order without isolation, a file of each failed. So a `tests/unit` file must not rely on a fresh module (a `vi.mock` there needs `vi.resetModules()`), and a test that needs isolation belongs in the other two folders.
- **Workers:** each project takes what the machine's free memory allows when the run starts (`scripts/lib/workers.ts`, measured per worker), so no command needs `--maxWorkers`. `GATE_WORKERS=<n>` overrides it.
- **Messages are loaded by Node, not through Vite** (`server.deps.external` for `src/paraglide`): nearly every test file imports them, and 10 MB of compiled messages took 0.8 s a file through Vite's module runner. Don't `vi.mock` a Paraglide module; use `overwriteGetLocale`.
- **Server functions** run only inside Start. Test the functions they call, and the wiring with static checks: `tests/server/functions-guards.test.ts` asserts each function's `requirePermission` (or `requireAnyPermission` pair) and that every file in `src/functions` is declared, and `env-boundary.test.ts` asserts no client code imports `src/server`. `functions-contract.test.ts` then calls every function's real middleware chain inside Start's request storage, without its handler (0300): anonymous, a guest, no permission and bad input each get their code in the envelope. A new function is in it by being in `src/functions`.
- **Server routes:** `routes.test.ts` calls every route; `defineApiRoute`'s and `defineCron`'s own tests take a `deps` or `db` option for PGlite. A test that calls a Start route's handler runs it in `inStartEvent` (`tests/utils/start-event.ts`), which gives Start's `getRequest()` its request.
- **Routes:**
  - `createRouter({ routeTree, context: {} as RouterContext })` resolves real route ids (see `route-seo.test.ts`, `dev-examples.test.ts`);
  - `createMemoryHistory` plus a test route tree renders components that need a router (`breadcrumbs.test.tsx`, `route-masking.test.tsx`).
- **Cloudinary:** `tests/utils/fake-cloudinary.ts` runs the real client over a fake `fetch` that behaves like Cloudinary's API.
- **Locale:** `overwriteGetLocale(() => "ne")` and reset it in `afterEach`.
- **Env:** `tests/setup/env.ts` sets a valid baseline; override with `vi.stubEnv` (including `DEV`).
- **Radix menus** open on pointer events: use `userEvent`, not `element.click()`.
- **Timeouts:** unit tests have 15 s (jsdom interaction tests are slow on a busy machine). Import heavy modules at the top of a test file, not inside a test: module loading doesn't count against the timeout there.
- **Screen reader tests** (G44, decision 0411): a `<subject>-screen-reader.test.tsx` in `tests/components` starts Guidepup's virtual screen reader over the jsdom page with `listen()` (`tests/utils/screen-reader.ts`) and asserts what a reader hears, in both locales (`describe.each(LOCALES)` with `inLocale`, every expected string built from `m.key()`): `said()` gives the phrases since it last asked (focus changes and live regions), `readAll()` the whole page as "next" reads it (an open modal is the whole page), `announced()` keeps the live regions' phrases, `spoken()` folds the no-break space in money as the reader does. The suites cover the confirm dialog, the command palette, a user menu, Taskline's board, Kharcha's split step and Chaal's board. Assert the phrases that matter with `toContain`/`arrayContaining`: two focus events can arrive in either order, and a live region repeats while React settles. The first run found a search box with no name, a silent "nothing matches", unnamed radio groups in three menus, badges read twice, a status region that read its button too, and "You's amount".
- **Property tests** (`fast-check`, 0351): a `*-properties.test.ts` file states what holds for every input and lets the library look for the smallest one that breaks it: the list contract's params, URL round trip, page maths and cursors (`list-properties`), order keys under any sequence of inserts and moves (`fractional-index-properties`), and the products' access rules that need no database (`taskline-access-properties`, `kharcha-access-properties`). Write one where a rule has a domain to explore (parsing, ordering, a matrix of grants); keep examples for behaviour that has a few cases. The first run found that `?tags=1.50` came back as `1.5`.
- **Guards as tests:**
  - every route's head rules (`route-seo.test.ts`);
  - every `<form>`'s method (`forms-method.test.ts`);
  - the example registry against the routes;
  - unused messages.

## Coverage floors

`vitest.config.ts`'s `coverage.thresholds` holds a floor per kind of code and per layer (lines, branches, functions; Part 9 Task 123, 0351). `pnpm test:coverage` fails under any of them, in CI and in `pnpm gates --full`; a narrowed run measures none.

- **What a floor is:** what was measured when it was set, less at least half a point, rounded down. When an area gains tests, raise its floor by hand in the same commit; never lower one to get green.
- **The globs:** the core's `src/server` and `src/features` leave out the layers' folders (`!(taskline|…)`); each layer's server and features have their own lines, marked for `strip-demo`. There is no floor on the whole: removing a layer changes the mix.
- **"Covered fully"** means every server service, every access rule, every shared helper in `src/lib` and `src/hooks` and every write's failure kinds have tests. What unit coverage deliberately leaves to other suites or to nothing: pages, routes and components (Storybook and e2e run them), browser-only code (`src/lib/observability`, `src/client.tsx`, `src/router.tsx`), Better Auth's configuration (`src/server/auth/auth.ts`, its flows in e2e), the server routes' and crons' one-line wrappers (`routes.test.ts`, e2e), the `/dev` examples, and the tables' relation callbacks in `src/server/db/schema`.
- **The numbers by area:** `pnpm test:coverage` prints them (`scripts/coverage-report.ts`).

## Mutation, load and visual tests

Part 9 Task 123a (0352) tried three more kinds of test and kept what found something.

- **Mutation testing** (`pnpm test:mutation`, Stryker 10 with its Vitest runner; `stryker.config.mjs`). Stryker makes one small change at a time to the code that decides money (`src/lib/i18n/currency.ts`, Kharcha's money core), lists (`src/lib/list`, `src/server/db/list.ts`) access (Kharcha's and Taskline's `access.ts`, the products' gates, Chaal's `chaalUserOf`, Marquee's profile resolver) and, since decision 0412, auth, RBAC and guest sessions (`src/middleware/auth.ts`, `src/lib/session.ts`, the permission catalog and route guard, `src/server/rbac/service.ts`, `permissionsForUser`, `src/server/auth/policy.ts`, `src/lib/guests.ts`, `src/server/guests`). It runs the tests named in `vitest.mutation.config.ts` against each change. A change no test notices "survives", and shows a behaviour no test pins down.
  - **Narrow a run:** `pnpm test:mutation --mutate "src/lib/list/*.ts"`. A run that touches a server test takes minutes, because each mutant reruns the tests that cover it on PGlite.
  - **Reading the report:** some survivors are *equivalent*: no input can tell the change from the original. Examples are a cache that only saves work, `<` against `<=` where the value is never equal, or a message that only a log reads. Leave those. For any other survivor, write the test that kills it, in the subject's `-edges` file (`kharcha-money-edges`, `list-edges`, `kharcha-access-edges`, `taskline-access-edges`).
  - **Static mutants stay on** (`ignoreStatic: false`). A schema built when a module loads is still checked by the tests that use it. With them off, the list params' tests were reported as missing.
  - **Where it runs:** weekly in CI (`.github/workflows/mutation.yml`, Sunday night and on demand; when the run fails, the HTML and JSON report are its `mutation-report` artifact, kept 5 days, 0419) and as G24 of `pnpm gates --full` (0399). A full run (2,095 mutants) takes over two hours. CI splits it into three jobs (`node scripts/mutation-shard.ts <n>/3`, every third entry of the config's `mutate` list, each held to the 85%; 0503); on a laptop run a shard or `--mutate`. A score under 85% fails it (`thresholds.break`). Run it after changing one of those files, or before a release.
- **The load test** (`pnpm test:load`, `scripts/load-test.ts`). Each of the busiest public endpoints is fetched 200 times, 10 at once, after one warm-up. The run fails when an endpoint's 95th percentile is over its budget, or when an answer isn't 200. It runs against a production server that is already up: the harness's (`node e2e/harness/server.ts`), or `--url=` for another one. Never point it at production without the owner's word. The budgets are for the harness on a laptop: in-memory PGlite and recorded answers, so a page's time is its render. Ten callers at once queue on one CPU, so a page's p95 is about ten of its renders; Marquee's home (711 kB of HTML, every rail on the server) is the slowest (Task 124).
- **k6** (`pnpm test:k6`, G35, decision 0404) is the heavier sibling: the load test asks each endpoint alone, k6 mixes visitors and writers. `scripts/gates/k6.ts` refuses anything but the harness, starts the guests the writes need (in each product's section, through `guest_scope`), writes a plan to `.data/gates/k6`, and runs `scripts/gates/k6-script.ts` once per run. The script names no product: the writes are steps in the plan (`$new` a UUIDv7, `$today`, `$<n>.<key>` from step n's answer), and each product's steps sit in the runner behind its layer markers. Every write deletes what it made (Notes' and Taskline's quotas would fill up); Kharcha counts trashed expenses in its quota, so its guests change every 250 writes. During the soak the runner samples the app server's memory (its pid from the harness's `/e2e/run`) every 5 seconds and compares the median of the last minute with the second's. A failed request, a write the server refused (an AppError in the answer), a p95 over its budget or memory growth over the limit fails the run.
- **ZAP** (`pnpm test:zap`, G36, decision 0405) scans the running app as an outsider would: ZAP's baseline spiders the harness's build from its Docker image (it reaches the host as `host.docker.internal`), then runs its passive rules on every answer: headers, CSP, cookies, error pages, leaked data. It never takes another address. `scripts/gates/zap-accepted.ts` lists each alert the app accepts, with the reason and, where it is one product's, the paths it may appear on; anything else fails the gate. Fix the app first; add an entry only with a reason a reviewer can check. An accepted alert the scan no longer finds is printed, so the list can shrink.
- **Semgrep** (`pnpm test:semgrep`, G37, decision 0406) reads the code for dangerous patterns: injection, open redirects, weak crypto, hard-coded secrets, unsafe React. The files git tracks go into its container as a tar (a bind mount of the checkout takes over ten minutes on Windows). Fix a finding; when it is a false positive, put `// nosemgrep: <rule-id> -- <reason>` on the line above it (the script fails a suppression without a reason). A rule that times out on a file fails the gate, since it checked nothing there.
- **Docker image** (`pnpm test:docker`, G42, decision 0409) builds the `Dockerfile` and runs the image the way Coolify does: beside a `postgres:17` container on a network of their own, with only the variables a deploy sets. It checks that the image runs as `node` with its HEALTHCHECK, that the container migrates an empty database to the newest migration and `/api/health` answers 200, that `/login` and `/ne/login` render with a nonce CSP their scripts carry (not the portfolio: the image holds no seeds, and the portfolio needs its profile), that the page's scripts answer 200 and go out brotli-compressed, that Docker reports the container healthy and `node cron.mjs guests` succeeds, and that a restart migrates nothing and serves again. On a failure it prints the container's log. Everything it started is removed, the image too. `DOCKER_SMOKE_IMAGE=<tag>` checks an image built elsewhere: `docker.yml` builds and loads the image, runs the script, and pushes only an image that passed. The build needs about 8 GB in Docker; with less, `DOCKER_BUILD_HEAP_MB=4096`.
- **osv-scanner** (G38, decision 0406) checks every package in `pnpm-lock.yaml` against the OSV database (the advisories `pnpm audit` reads and more). Fix a finding with an override in `pnpm-workspace.yaml` when the fixed version keeps the API the dependent calls; otherwise accept its advisory id in `scripts/gates/osv-scanner.toml` with the reason. An id is accepted, not a package version, so a new advisory on the same package still fails.
- **Visual snapshots** (`pnpm test:visual`, `e2e/visual/visual.spec.ts`, the `visual` project, which exists only when `VISUAL` is set). The first screen of the portfolio's home (en/light, ne/dark), log-in, and the kit's list and form is compared pixel for pixel with a stored PNG. Times are masked. `--update-snapshots` stores new images after an intended change, and `--repeat-each=3` shows whether they are stable. Chrome draws text differently on each platform, so the images are per platform: `-visual-win32` from the installed Chrome (G23, Windows), `-visual-linux` from Chromium in Playwright's Docker image with `--linux` (G43, any machine with Docker, and CI) (0352, 0410). The browser's clock is fixed at noon in Kathmandu (the hero's sky follows it), and a masked column whose width changes with the date gets one fixed text (`pinned`). After an intended change, take both: `pnpm test:visual --update-snapshots` and `pnpm test:visual --linux --update-snapshots`.
- **Keyboard-only flows:** each product has one in its `e2e/flows/<product>.spec.ts`: Taskline, Kharcha (Task 97), Marquee and Chaal (Task 85). Every control is reached with Tab, an arrow or the key map, never clicked or focused directly. `e2e/support/keyboard.ts` has `pressTo`, `activate` and `goTo`.

## Storybook

- **Where:** stories sit next to their components (`*.stories.tsx`).
- **Providers:** `.storybook/app-providers.tsx` wraps each story in the app's router (memory history), Query, DB and preferences store. Set the session, preferences and URL with `parameters.app`.
- **No server:** server functions and the auth client are mocked (`.storybook/mocks/`).
- **Fields:** wrap them in `FieldStory` (`src/components/forms/story-harness.tsx`) and add a `play` function for anything interactive.
- **What not to import:** components must not import Start runtime helpers (`createIsomorphicFn`); Storybook has no Start plugin.
- **Two passes, one project** (0296): the Nepali, dark pass is a second browser instance of the same Vitest project (`storybook-dark-ne`), so both passes share one Vite config and one dependency cache. Its setup file sets `globalThis.__STORY_VARIANT__`, and the preview's decorator reads it when a story renders (`.storybook/variant.ts`). A story that must know its pass calls `storyVariant()`.
- **Narrowing to what changed** (0280): `STORIES_ONLY` limits `.storybook/main.ts`'s `stories` to some folders or story files, comma-separated, relative to the repository root (PowerShell: `$env:STORIES_ONLY="src/features/kharcha,src/components/forms"; pnpm build-storybook`). The story tests read the same list, so it narrows `test:storybook` too; a path (`pnpm test:storybook src/features/kharcha`) does the same there, for both passes. `pnpm gates` sets it from the changed files. Unset, every story. A narrowed build doesn't prove the whole Storybook builds: a Part's last task and CI build it all.
- **No docgen** (0280, 0379): `typescript: { reactDocgen: false }` and `features: { docgenServer: false }` (Storybook 11's docgen server). It only inferred the Controls panel's props and took nearly all of every build (over 10 minutes); the full build takes 1 min 16 s (0295; about 20 s when 0280 was written). A story that wants controls declares them in `args` or `argTypes`.

## E2E and the browser review (`pnpm test:e2e`)

One command, locally and in CI. Playwright runs `node e2e/harness/server.ts` (its `webServer`), which:
1. **builds** the app (`vite build`) with fixed public settings, Sentry/PostHog off and `VITE_DEV_ROUTES=true` (so the `/dev` pages exist and are reviewed; a production deploy refuses the flag, 0162), whatever `.env` says. It builds only when the source changed: `.output/.e2e-build-hash` holds a hash of what the build reads (`e2e/harness/build-hash.ts`: `src`, `public`, `messages`, the Vite config, the lockfile, the public settings), and any other build empties `.output` and the hash with it (0296). In CI the `build-e2e` job builds first (`node e2e/harness/build.ts`; `--hash` prints the hash, its cache key) and every job that serves the app restores that `.output`, so this step only checks the hash (0420);
2. **starts a database:** in-memory PGlite served over TCP (`e2e/harness/pglite-server.ts`), or the Postgres in `E2E_DATABASE_URL` (CI; its name must contain `e2e` or `test`, because it's emptied first);
3. **migrates and seeds** it: an admin and the `db:seed demo` data, every user with the password in `e2e/harness/config.ts`;
4. **starts the harness** on port 3101: a fake Resend API that keeps every email, plus test controls (read emails, reset rate limits, look up seeded rows);
5. **starts the production server** on port 3100 with `EMAIL_PROVIDER=resend` and `RESEND_BASE_URL` pointing at the harness, so emails go through the real provider code. No other env reaches it.

| Command | Use |
| --- | --- |
| `pnpm test:e2e` | Everything (65 minutes with 2 workers on the owner's machine, 0365; CI splits it into 5 shards) |
| `pnpm test:e2e e2e/flows` / `--project=review -g "/admin"` | A folder, or tests whose title matches |
| `node e2e/harness/server.ts` in another terminal | Keeps a server up: `pnpm test:e2e` reuses it locally (restart it after changing app code; `pnpm gates` does that itself, from the build hash the harness reports at `/e2e/run`) |
| `E2E_SKIP_BUILD=1` | Reuse whatever `.output` holds, without the hash check |
| `pnpm test:e2e --ui` | UI mode: pick, watch and debug tests (see below) |
| `pnpm exec playwright show-report` | The HTML report; CI uploads it when a shard fails (traces are recorded on the retry) |

Ports: the app on `E2E_PORT` (3100), the harness on `E2E_HARNESS_PORT` (3101); PGlite takes any free port (`E2E_PGLITE_PORT` to fix it). The harness stops before building when 3100 or 3101 is taken.

### UI mode (`pnpm test:e2e --ui`)

- **Start-up takes about a minute:** UI mode starts the harness, which builds first. The test list shows "Loading…" until the server is up. UI mode restarts the server when the window reconnects (a reload), so it builds again; `E2E_SKIP_BUILD=1 pnpm test:e2e --ui` reuses the last e2e build when the app code hasn't changed.
- **Projects:** only `flows` is ticked at first (UI mode selects the first project). Tick `review` under "Projects" for the browser review.
- **"Playwright browsers are missing"** can be ignored: the suite runs in the installed Chrome (`channel: "chrome"`), not Playwright's bundled browsers, so there's nothing to install.
- **Closing it** stops the harness and the server. If the UI process is killed instead, the harness notices within a few seconds and exits, so no stale server is left on port 3100.

### The browser review (`e2e/review.spec.ts`)

- **Pages:** `REVIEWED_PAGES` in `e2e/support/pages.ts`, each with who visits it (`as`), how a `$param` gets a value (from `/sitemap.xml`, a seeded row's id or slug, or a fixed `path`), and an expected status (the 403 and 404 pages). `tests/unit/pages-review.test.ts` compares the list with `src/routeTree.gen.ts`, so **a new route fails `pnpm test` until it's reviewed** or listed in `NOT_REVIEWED` with a reason. The `/dev` pages are reviewed like the others: the harness's build keeps them.
- **Matrix:** en/ne × light/dark × 390/768/1280, one test each.
- **Checks** (`e2e/support/review.ts`):
  - the HTTP status;
  - horizontal overflow, naming the elements that stick out;
  - CLS ≤ 0.01 from a `layout-shift` `PerformanceObserver`, naming what moved;
  - axe: WCAG 2.2 AA plus best practices, run in the page (`setLegacyMode`): axe's default mode opens a blank page for every run to join the frames' results, which took as long as the rules themselves (0296);
  - the first tab stop is a skip link whose target is the page's `<main>` (0137);
  - **the first load asks for nothing** (0306): no server function is called between the navigation and idle, naming each call (`watchServerFunctions` finds a hashed id's name in the build; it counts only the measured document's calls, not the warm-up's, 0358). A page that must ask is listed with why in `FIRST_LOAD_ASKS` (`e2e/support/pages.ts`, by the page's name in the tests);
  - **the server render's queries** (Task 124): the `db` line of the page's `Server-Timing` header (the harness starts the server with `SERVER_TIMING=true`: production leaves it out, 0355), at most `MAX_PAGE_QUERIES` (`e2e/support/review.ts`), or the page's own budget in `QUERY_BUDGETS` (`pages.ts`) with what it reads. A loader that reads row by row fails here; `tests/server/db-budgets.test.ts` holds each list's own count.
- **Always on** (the `guard` fixture in `e2e/support/fixtures.ts`, for flows too): any console error or warning (hydration mismatches included), uncaught error, or CSP violation (`securitypolicyviolation`) fails the test. A test that expects one calls `guard.allow(pattern)`, e.g. `RESOURCE_STATUS(403)` for the browser's own line on a refused page.
- **Retries:** each test gets one retry (locally too). A test that passes only on the retry is listed as flaky in the summary, the report and under `pnpm gates`' table, with a trace; treat a page that keeps showing up there as a real problem.
- **Warm-up load:** each page is loaded once before the measured load, so the fonts are cached. Cold, on a busy CPU, Chrome can paint the fallback faces before the preloaded fonts arrive, and CLS would depend on machine load (decision 0121). The two loads must be back to back in one page: the font has to be in that page's memory cache. A context shared by a worker's checks, with the warm-up only for a URL it hadn't loaded, was tried (0296) and failed 8 of 604 checks on CLS, all in Nepali.
- **A stuck run ends:** `globalTimeout` is two hours, and the ten slowest tests over 20 s are listed after every run (`reportSlowTests`).

### Flows (`e2e/flows/`)

- **Auth:** sign up → verify → log in; refused log-in while unverified; log-in code; password reset. Links and codes come from the captured emails (`harness.nextEmail(to, template)`).
- **Account:** turn on two-factor (the code comes from `support/totp.ts`, a tiny authenticator), then log in with an app code and with a backup code, and an emailed sign-in code is refused; download the data export; delete the account through the emailed link, after which logging in fails. The harness turns off the breached-password check (no outside calls); `tests/server/auth-hardening.test.ts` covers it against a real Better Auth instance with a stubbed range API.
- **Test CRUD:** create, edit, publish (its `/dev/test-crud` page appears) and delete (it 404s), as admin.
- **Conflicts:** two tabs edit the same item; the second save is refused with the "changed by someone else" notice, its response carries an `x-request-id` that matches the error, and reloading then saving keeps both changes.
- **Permissions:** a 403 page for a missing permission; actions a role lacks aren't offered; granting and revoking in the matrix takes effect on the next request.
- **User management and the audit log:** an invitation from the email to the first sign-in; sign out everywhere (the user's session stops working); view as a user with the banner and back. Each is found in `/admin/audit` by its request id. An editor gets a 403 on the audit page, and the admin's captured call replayed with the editor's session answers FORBIDDEN.
- **No JavaScript:** search and pagination on the public and admin lists; and **every reviewed page's server HTML** ("server HTML", 0306): its status, its `<h1>`, and no skeleton or pending screen in `<main>` (a chart's drawing, `data-drawing`, is not one: its numbers are in the HTML as a table). A page whose placeholder the browser fills is listed with why in `SERVER_HTML_PLACEHOLDERS`. `tests/unit/pages-review.test.ts` refuses a name in either list that is no reviewed page. The pages resolve their URLs as the review does (`e2e/support/resolve-path.ts`).
- **Health:** `GET`/`HEAD /api/health` answer 200 JSON, never cached; every response has its own `x-request-id`.
- **Route changes** (`performance.spec.ts`, Task 124): from the click on a link to the next page's `<h1>`, in the same document, each within its budget (`ROUTE_CHANGES`, about three times what was measured). A new hot path adds its row.
- **Frontend:** the skip link moves focus to `<main>` (past the admin sidebar too); under reduced motion an animation and a transition, inline ones included, finish at once; pages name `/api/csp-report` in their CSP and `Reporting-Endpoints`, and the endpoint takes both report formats.

### Writing a test

- Import `test`/`expect` from `e2e/support/fixtures.ts`, not `@playwright/test`, so the guard runs.
- Sign in with `test.use(signedIn("admin"))`. The first test that needs a user signs in through the API and saves the state under `e2e/.auth/`, keyed by the harness run (each run has a new database); `signInState(user)` gives the file for a context you create yourself. Flows that change a user create one (`createVerifiedUser`), so seeded users stay as they are.
- The fixtures' pages wait for hydration on every `goto` and `reload` of the app's rendered HTML (decision 0413): `hydrated(page)` waits for `<html data-hydrated>` (`HydrationMark` in the root) and then until React has mounted every input, textarea, select and button, since the route's Suspense boundaries hydrate after the root and `networkidle` can come before both on CI's runners. A load that passes `waitUntil: "commit"` or `"domcontentloaded"`, a static page and a test without JavaScript are left alone. After a load they don't see (a click that loads a new document), call `await hydrated(page)` before filling a field or pressing a key the page handles (decision 0392).
- A dialog, menu, popover or sheet is in the document before it is shown (its fade-in, a popover's positioning frame). In a play function check it with `await waitFor(() => expect(…).toBeVisible())`, never `expect(…).toBeVisible()` right after the click; in e2e, Playwright's `expect` retries by itself. Don't make Storybook's browser ask for reduced motion to avoid this: the app then behaves differently (decision 0392).
- A test must hold in a project stripped of layers (CI's template rows): derive counts and lists from the tree, never a fixed number.
- Auth endpoints are rate limited per IP and every test is 127.0.0.1: call `harness.resetRateLimits()` before tests that sign in.
- Use roles and labels from `messages/en.json`; give an exact name when one label contains another ("Edit" vs "Quick edit").
- A new page needs nothing beyond its `REVIEWED_PAGES` entry.

## The standard's tests (`tests/unit/standard`)

The standard ([conventions.md](conventions.md), "The standard"; decision 0297) is checked by tests that read the source as files, so `pnpm gates` runs them on every change.

| File | Checks |
| --- | --- |
| `standard.test.ts` | Each of the 34 rules (`scripts/standard/rules/`) on the whole tree. Any deviation fails (decision 0363) |
| `rules.test.ts` | The rules themselves, on a tree in memory (`fixture.ts`): one of each deviation, and a feature in the standard's shape that nothing may flag |
| `generator.test.ts` | What `pnpm new:feature`'s templates make has no deviation; `biome.json`'s import boundaries forbid only what the standard forbids |
| `generator-test-crud.test.ts` | The templates rendered as `test-crud` are Test CRUD's code: every line in Test CRUD's file, in order, or in `generator-test-crud.json` with its reason (`tests/utils/line-match.ts`, decision 0319) |

- **`pnpm standard`** is the same check without Vitest, in two seconds: `pnpm standard <file>` for one file, `--list <rule>` for a rule's deviations with their lines, `--summary` for the counts.
- **A test fails:** the code deviates. Fix the code. Each line names the file, the line and what to do.
- **A new rule** is a function from a tree to deviations in `scripts/standard/rules/`, with its deviation and its clean case in `fixture.ts`.

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **Service workers are blocked in e2e (0470).** Taskline, Kharcha, Chaal and /apps register a worker once idle, and `page.route` can't see what a worker answers, so `playwright.config.ts` sets `serviceWorkers: "block"`. A spec about the workers opts in with `test.use({ serviceWorkers: "allow" })`, as `e2e/flows/pwa.spec.ts` does (0473): it goes offline with `context.setOffline` (which cuts the worker's own fetches too in Chromium), waits for `navigator.serviceWorker.controller` before that, and reloads once online first, since the first visit comes before the worker. Chrome's install check (`Page.getInstallabilityErrors`) needs a profile on disk (`chromium.launchPersistentContext`): in the suite's off-the-record contexts it always answers `in-incognito`.
- **Firefox and WebKit flows (G40, 0407).** A flow presses the app's `Mod` with `pressMod(page, key)` (Desktop Safari's user agent says Mac: Meta), and Tab with `pressTo` (headless Firefox wraps from the page's end to where the focus was, so it goes on with Shift+Tab). Wait for the page, not only its URL, before the next `goto`: Firefox aborts it otherwise. The guard drops what a page logs while it is being left, in those two browsers only; a browser's own notes are `BROWSER_NOTES` in `e2e/support/fixtures.ts`, each with its reason. A flow that writes on the shared database picks its own words: Firefox's and WebKit's runs share it.
- **Network faults (G41, 0408).** Fail an outside service with `harness.fault("tmdb" | "lichess" | "cloudinary" | "gemini", "down" | "slow" | "reset")` and end it with `harness.clearFaults()` in `afterEach`; fail the app's own server functions with `page.route("**/_serverFn/**", …)`. A fault is every page's, so such a test belongs in `e2e/network/` only, never in `flows/`. TMDB's and Lichess's answers are cached: purge through the admin's button before failing the service, or the page never asks. Gemini is the harness's stand-in in every suite (`GEMINI_ANSWER`).
- **The virtual screen reader (G44, 0411):** it misses what a real one says when `aria-activedescendant` changes (cmdk's list, Chaal's grid): read the focused element's phrase with `readAll()` instead. It reads a native `<select>`'s value, not the chosen option's text. Its live-region code read names of nodes React had already removed and threw outside the test: `patches/@guidepup__virtual-screen-reader@0.33.0.patch` skips a target no longer in the document. `listen()` after the first render, and the `afterEach` in the helper stops it.
- **Radix menus in tests:** they open on pointer events. Use real clicks (Testing Library `userEvent`, puppeteer `page.click`), not `element.click()`.
- **A developer's .env changed test results:** Vitest loads `.env`, and a PostHog key there failed the "without a key" tests locally (CI has no `.env`). `tests/setup/env.ts` sets the required values and removes the optional services' keys (PostHog, Sentry); a test that needs one uses `vi.stubEnv`. Since 0364 every outside service's key is off there (Resend, Google, Turnstile, Cloudinary, the breached-password check, the cron secret, the admin's seed): with Resend's, a Kharcha test sent real email through the developer's account. A new optional service adds its keys to `OFF`.
- **Server functions run only inside the Start runtime.** Keep them as thin wrappers and test the plain functions in `src/server/**` they call.
- **Browser scripts against dev:** a devtools SSE stream stays open (wait for `load`, not network idle), clicks must wait for hydration, and layout-shift numbers aren't meaningful (no font preloads in dev). Measure CLS on a production build.
- **Component tests that load a route whose queries call server functions** (the portfolio's `_site` layout) `vi.mock` that functions module: function files import server code statically, which only Start's compiler strips from browser code (`tests/components/layout/section-headers.test.tsx`).
- **Tried for speed and rejected** (0296), so nobody tries them again without a new reason:
  - **No isolation for `server` and `components`:** in a shuffled order a file of each failed (`taskline-admin`'s invitations, `task-panel`). Only `unit` shares its modules.
  - **Chrome's headless shell** for stories and e2e: four stories failed in it, and the same review checks took 28.1 s where Chrome took 25.3 s. It saved 320 MB a worker.
  - **One browser context per e2e worker,** warming up only a URL it had not loaded: 8 of 604 review checks failed on CLS, all in Nepali, and it was no faster.
  - **Both story passes in one Vitest process:** 8.2 to 8.9 GB, with 15 MB of the machine's memory left.
  - **Collecting garbage after every story file** (`--js-flags=--expose-gc`): a pass on three pages fell from 5.4 to 4.1 GB and took 72 s in place of 48 s; two pages without it are faster in the same memory.
- **A play function that checks an overlay right after opening it** can run a frame early on a loaded machine: the element is in the document before it is shown. Wrap the visibility check in `waitFor` (`primitives.stories.tsx`'s context menu, Marquee's poster preview).
- **`--grep "/admin"` in Git Bash matches nothing:** it rewrites an argument that starts with `/` into a Windows path. Write `--grep "[/]admin"`, or use PowerShell.
- **A test that quotes a strip marker is stripped too:** `pnpm strip-demo` acts on a layer's HTML-comment marker inside a string as on any other. Build the marker at run time (`tests/unit/learn.test.ts`, 0363).
- **A shared file left with a layer that still used it:** `src/server/db/quota.ts` was shared by the apps, Taskline and Kharcha, then the portfolio and Marquee's admin came to import it, and a project that kept only the portfolio failed to build. `strip-markers.test.ts` now checks that every layer importing a shared file is on its list (0363).

- **A failure only CI has** (0364): CI's e2e runs on a real Postgres and Linux Chrome, the harness locally on PGlite and Windows' Chrome. Reproduce both from Windows. Postgres: `docker run -d --name e2e-pg -e POSTGRES_USER=e2e -e POSTGRES_PASSWORD=e2e -e POSTGRES_DB=e2e -p 5433:5432 postgres:17`, then `E2E_DATABASE_URL=postgresql://e2e:e2e@localhost:5433/e2e` before `pnpm exec playwright test` (the harness empties that database first). Linux Chrome: Playwright's image as a browser server (`MSYS_NO_PATHCONV=1 docker run -d --name pw -p 3555:3555 --init --ipc=host mcr.microsoft.com/playwright:v<version>-noble /bin/sh -c "npx -y playwright@<version> install chrome && npx -y playwright@<version> run-server --port 3555 --host 0.0.0.0"`, the version `@playwright/test`'s), then `PW_TEST_CONNECT_WS_ENDPOINT=ws://localhost:3555/ PW_TEST_CONNECT_EXPOSE_NETWORK='<loopback>'`: the tests run here, the browser there, and it reaches the harness on this machine's localhost.
- **A disabled Save is not a saved one:** a button disabled while its write is sent looks the same as one disabled after it. A flow that leaves the page next waits for the write's answer (`page.waitForResponse` on the `/_serverFn/` POST), or a real Postgres is still committing when the next page renders (Marquee's curation, 0364).
- **A flow picks its own row, not the first:** the review seeds rows too (`e2e-review-picks`), and a CI shard runs the files in another order than a local run. Filter the table's rows by the text the flow wrote.
- **The review's overflow names what widens the page** (0364): elements inside a box that clips or scrolls sideways come after the rest, so a table in its own scroll box no longer hides the element that made the page scroll.