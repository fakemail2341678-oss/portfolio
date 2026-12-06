# Plan: the 44 gates (2026-12-05)

The owner asked for testing that leaves no corner unsafe. The repo has 31 suites and checks (G1–G31 below). The owner approved all 13 proposed suites (G32–G44). When the owner says "run the gates", all 44 run. The previous plan (sign-in destinations, Tasks 1–6, all done) is in git: `git show d19abe5:docs/PLAN.md`.

## The owner's choices (2026-12-05)

- All 13 new suites approved; with the 31 existing ones that makes 44 gates.
- "Run the gates" means all 44 run, with no stop on a failure. Then every failure is fixed, the failed gates are rerun until green, the work is committed and pushed to `main`, and GitHub CI is watched until every job passes (fixing and pushing again if one fails).
- Defaults Claude chose (the owner can overrule): the small load test (G25) stays next to k6 (G35) as a quick smoke check; tools that are not npm packages (k6, gitleaks, osv-scanner) are pinned binaries fetched by checksum into `.data/tools/`, the way CI already fetches gitleaks; Semgrep and ZAP run from their Docker images; `pnpm gates` starts Docker Desktop for the Docker gates and stops it afterwards to give the memory back.

## The 44 gates

Local: every gate runs on "run the gates" (`pnpm gates --full`). CI: "PR" runs on every push and pull request, "nightly" on a schedule plus on demand.

| Gate | Suite | Command / tool | CI |
| --- | --- | --- | --- |
| G1 | Typecheck | `pnpm typecheck` | PR |
| G2 | Lint and format (Biome) | `pnpm check` | PR |
| G3 | Unused code and dependencies | `pnpm knip` | PR |
| G4 | The standard | `pnpm standard` | PR (new) |
| G5 | Migration lint | `pnpm db:lint` | PR (new) |
| G6 | Migrations match the schema | `pnpm db:check` + generate diff | PR |
| G7 | i18n completeness | `pnpm i18n:check` | PR |
| G8 | Decisions index up to date | test in `pnpm test` | PR |
| G9 | Commit message check | `scripts/check-commit-msg.ts` | PR (new, over the pushed range) |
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
| G25 | Load smoke (p95 budgets) | `pnpm test:load` | nightly (new) |
| G26 | Template rows (strip-demo, new:feature) | CI matrix; locally per row | PR |
| G27 | Dependency audit | `pnpm audit` | PR |
| G28 | New-dependency review | GitHub action | PR only (not local) |
| G29 | Secret scan | gitleaks | PR |
| G30 | Code analysis | CodeQL | PR only (not local) |
| G31 | Marquee source probe | local: against the harness; live: `pnpm marquee:probe` | scheduled (live) |
| G32 | Lighthouse (performance, a11y, SEO, best practices) | `@lhci/cli` | PR |
| G33 | API and HTTP contract | Vitest `api` project | PR |
| G34 | Real Postgres 17 (server tests, migrations from zero) | Testcontainers | nightly |
| G35 | Load, soak, spike | k6 | nightly |
| G36 | Running-app security scan | OWASP ZAP baseline | nightly |
| G37 | Code security scan | Semgrep | PR |
| G38 | Dependency vulnerabilities | osv-scanner | PR |
| G39 | Fuzzing every server function | fast-check from Zod schemas | PR |
| G40 | Firefox and WebKit flows | `pnpm test:browsers` | nightly |
| G41 | Network faults (offline, slow, outside services down) | Playwright | PR |
| G42 | Docker image smoke | `docker run` + `/api/health` | PR (docker.yml, before push to the registry) |
| G43 | Linux visual snapshots | Playwright container | PR |
| G44 | Screen reader announcements | `@guidepup/virtual-screen-reader` | PR |

The 13 approved items make 13 new gates: P6 (Semgrep and osv-scanner) splits into G37 and G38, and P13 (weekly mutation, widened to auth and RBAC) widens G24 rather than adding a gate. 31 + 13 = 44.

## Status

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | `pnpm gates --full` runs every gate in the table (registry G1–G44, keep going, pass/fail/not-run report with reasons, Docker on demand, `pnpm tools:install` for pinned binaries); gates not built yet report "not built" | high | none | done |
| 2 | G33 API and HTTP contract suite | high | context7 | done |
| 3 | G39 Fuzzing server functions from their Zod schemas | high | context7 | done |
| 4 | G34 Real Postgres via Testcontainers | xhigh | context7 | done |
| 5 | G32 Lighthouse CI with budgets | medium | context7 | done |
| 6 | G35 k6 load, soak, spike | high | context7 | done |
| 7 | G36 ZAP baseline | medium | none | done |
| 8 | G37 Semgrep and G38 osv-scanner | medium | none | done |
| 9 | G40 Firefox and WebKit | high | none | done |
| 10 | G41 Network faults | high | none | done |
| 11 | G42 Docker image smoke | medium | none | done |
| 12 | G43 Linux visual snapshots | medium | none | done |
| 13 | G44 Screen reader | medium | context7 | done |
| 14 | G24 widened to auth and RBAC, weekly mutation workflow | high | none | done |
| 15 | CI wiring (PR vs nightly vs weekly), testing.md, decision; then the first full run of all 44: fix, rerun, push, watch CI green | xhigh | none | done |

## Task 1: the gates runner (done)

- **Done:** `scripts/gates/registry.ts` lists G1–G44 (id, name, stage, needs, how); `scripts/gates.ts` runs them in stages (static, Vitest, stories, builds, served, long, Docker), never stops, and reports each gate passed, FAILED, not run (why), nothing to run, not built (with its task) or CI only, in `.data/gates/last.json`. `--failed` reruns what failed or didn't run (whole after `--full`); `--only`/`--skip` take ids, names, or `test`/`e2e`. G8 and G10–G15 share one Vitest run, G18–G20 one Playwright run (`E2E_JSON_REPORT` in `playwright.config.ts`); each gate's result is read from the JSON report. The harness and Docker Desktop start on the first gate that needs them and stop at the end if the run started them. `pnpm tools:install` fetches k6 2.4.0, gitleaks 8.30.1 and osv-scanner 2.7.1 by SHA-256 for Windows and Linux (`scripts/lib/tools.ts`). New helpers: `scripts/gates/schema-matches.ts` (G6), `check-commit-msg.ts --unpushed|--range=` (G9), `scripts/template-rows.ts` (G26, one row at a time in `C:\tr`). testing.md has the 44-gate table and the new runner; learn.md, the gates skill and decision 0399 follow.
- **Before/after:** 10 named gates that stopped at the first failure → 44 gates by id: 21 quick (narrowed), 8 more with `--full`, 13 "not built" until Tasks 2–13, 2 CI only (G28, G30).
- **Checked:** typecheck, check, knip, standard; the learn, decisions, strip-marker, commit-message and standard tests; through the runner G4, G8, G9, G13, G29 (gitleaks fetched and run: no leaks), G25, and G20 whole (harness started, 324 tests attributed, harness stopped); all three tools installed and run.
- **Not run yet:** a whole `--full` (Task 15), G26's rows, and the Docker start (no Docker gate is built yet). `--keep-going` is gone: keeping going is the only way.
- **G31 follow-up (owner asked):** G31 runs locally against the harness (`scripts/gates/probe-local.ts`: the daily cron fills the snapshot, then `--dry-run --strict` plays the 4 seeded placeholder sources × 3 titles: 12 of 12 played). That run found a bug: the probe closed its own page (the context's "page" event fires for `newPage()` too), so every live run would have failed. `CRON_SECRET` in the harness is shared now (it was Kharcha's only).
- **For the owner:** the live probe never ran: `marquee-probe.yml` skips itself without the Actions variable `MARQUEE_PROBE_URL` and secret `MARQUEE_PROBE_SECRET` (and the app needs the same secret in its env).

## Task 2: API and HTTP contract (G33)

- A Vitest `api` project against the built harness server: every `defineApiRoute` and `defineCron` route, and every server function over HTTP.
- Each: signed-out and wrong-role refusals, CSRF (missing or wrong origin), a bad body (400 shape), rate limits, the security headers, and the error shape (no stack, no SQL).
- A test fails when a new route or function has no row (the list is derived from the tree, per the robust-CI rules).
- **How (found 2026-12-05 against the harness):** a server function is `/_serverFn/<sha256(file--name_createServerFn_handler)>`; the built resolver (`.output/server/*server-fn-resolver*.mjs`) maps names to ids, so the suite reads it rather than hashing. A call carries `x-tsr-serverFn: true` and a seroval body (`{data}`; GET in `?payload=`). A refusal answers HTTP 200 with the serialized AppError (`$TSR/t/app-error`: code, status, message, requestId), so the suite decodes it; the CSRF check answers a plain 403 to a call with no `Sec-Fetch-Site`/`Origin`, a cross-site one or another origin; the wrong method a 405 with `Allow`.
- **Steps:**
  1. `tests/utils/server-functions.ts`: the source parser `functions-contract.test.ts` has (files, declared functions, guard classes), shared by both suites.
  2. `tests/api/` (a fourth test folder, so the standard's `test-place` rule and `.claude/rules/tests.md` change, by decision 0400), with `tests/setup/api.ts` as global setup: refuses to start without the harness, resets rate limits, signs in admin, member (no role) and a guest, reads the built manifest, and hands both to the tests.
  3. `tests/api/functions-http.test.ts`: every declared function is in the build; each answers the wrong method 405, the three CSRF cases 403, signed out / guest / no role in the envelope as `functions-contract` expects, bad input as admin VALIDATION with field errors; every answer has the security headers and its `x-request-id`, no stack, no SQL.
  4. `tests/api/routes-http.test.ts`: a row per server route (vite.config's Nitro routes and `src/routes/api/**`, compared with the tree both ways, layer rows marked); its options are read from its file: the secret (none → 401, wrong → 401), methods (405 + `Allow`), auth (401), same origin (403), body limit (400), bad JSON (400), rate limit (429 + `Retry-After`, then reset), problem JSON with the request id, security headers, no stack or SQL.
  5. Vitest project `api` (not in `pnpm test`), `pnpm test:api`, G33 in the registry runs it; testing.md, learn.md, decision 0400.
- **Checks at the end:** typecheck, check, knip, standard, `functions-contract` and the standard's tests, G33 through the runner against the harness.
- **Done:** `pnpm test:api` (G33 in the registry) passes through `pnpm gates --only=G33`: 152 tests, every declared function and all 34 server routes, in about 5 s against a rebuilt harness. Typecheck, check, knip, standard, and the api-route, functions-contract, functions-guards, learn, decisions and standard tests pass.
- **Found and fixed:** six Start API routes answered an unlisted method with 200 and an HTML page (Start rendered the URL); `defineApiRoute(…).handlers` now registers `ANY`, so they answer 405 with `Allow` (decision 0400, a unit test in `api-route.test.ts`).
- **Not run yet:** CI (G33 is "PR" in the table; Task 15 wires it), the template rows with the new suite (its route rows carry layer markers; the functions are read from the tree), the full gates.

## Task 3: fuzzing (G39) (done)

- **Done:** `pnpm test:fuzz` (Vitest project `fuzz`, G39 in the registry) runs `tests/server/functions-fuzz.test.ts` on PGlite: all 597 server functions, as an admin, with the network down, 12 inputs each from the function's Zod schema (`tests/utils/zod-arbitrary.ts`: shaped, one hostile field, hostile alone). A result, router flow or a non-INTERNAL AppError passes; INTERNAL, TIMEOUT, a 10 s hang or a polluted prototype fails. Handlers really run: `createServerFn` is mocked to keep the handler as its server body, `zodInput` to keep its schema. Seed 39 on CI, random locally, `FUZZ_SEED`/`FUZZ_RUNS` to replay or go deeper. Decision 0401; testing.md and learn.md follow.
- **Before/after:** G39 "not built" → passes through `pnpm gates --only=G39` in about 50 s (7 164 calls: ~27% answered with a result, the rest refused, none INTERNAL but the `/dev/examples` crash demo). Two random hunts at 30 inputs (17 910 calls each) green after the fixes.
- **Found and fixed (5 bugs, 6 functions):** HIBP unreachable made setting a password INTERNAL (now `outboundCall` + UpstreamError: UPSTREAM_UNAVAILABLE); a NUL character in text (22021) or jsonb (22P05) made three writes INTERNAL (now BAD_REQUEST, mapped in `src/server/http/errors.ts`); `addMonths` dropped a year's leading zeros, so Kharcha insights for `0265-03` threw (four-digit years now). Unit and server tests added for each (`date-only.test.ts` new, `errors.test.ts`, `auth-password.test.ts`).
- **Not run yet:** CI (G39 is "PR"; Task 15 wires it), the template rows (the suite reads the tree; `MEANT_TO_CRASH` names one core file), coverage floors with the new password helper (tested), the full gates.

## Task 4: real Postgres (G34) (done)

- **Done:** `pnpm test:postgres` (Vitest project `postgres`, G34 in the registry, needs Docker) runs all 125 files of `tests/server/` but the fuzzer on `postgres:17` (the image of CI's e2e service). `tests/setup/postgres.ts` starts it with Testcontainers (`@testcontainers/postgresql` 12.2.2), runs every migration from zero on a template; `createTestDb()` copies the template into a database per call (a pool of five, dropped on `close()`), `createEmptyDb()` gives the four migration tests an empty one on either backend. `TestClient` (`tests/utils/test-postgres.ts`) is the raw client on both; `dbWith(logger)` replaces building a PGlite Drizzle client in a test. Decision 0402; testing.md, learn.md (script and package), marquee.md follow.
- **Before/after:** G34 "not built" → passes through `pnpm gates --only=G34` in 2 min 15 s (1 811 tests); both backends one after the other: 250 files, 3 622 tests, 281 s.
- **Found and fixed:** a bug in Marquee: *Remove* and *Rewatch* were stamped with the app's clock, progress with the database's `now()`, and compared; a few milliseconds of skew (the container here, Neon in production) let a Rewatch miss the progress just before it, and an import clamped to the app's clock lose to an older row. All stamps are `now()`, the import is bounded by `least(…, now())`; a new test fails on the old code on PGlite too. Driver differences in tests: `bigint` reads in the Kharcha migration test now cast (`::int`); `countQueries` leaves out `begin`/`commit`/savepoints, which node-postgres logs and PGlite doesn't (Taskline's seed counted 35 against 33). Two tests already failing on `main` on PGlite: `route-guards` expected `/account` after sign-in (0396 made it `/apps`), `routes.test.ts` didn't expect `defineApiRoute`'s `ANY` (0400).
- **Checked:** typecheck, check, knip, standard; the server project on PGlite and on Postgres (all green), G34 and G39 through the runner, the decisions, learn and strip-marker tests.
- **Not run yet:** CI (G34 is "nightly"; Task 15 wires it, on the runner's Docker), the template rows, coverage floors, the full gates.

## Task 5: Lighthouse (G32) (done)

- **Done:** `pnpm test:lighthouse` (`scripts/gates/lighthouse.ts`, G32 in the registry) runs `@lhci/cli` 0.16.1 (Lighthouse 13.6) through an HTTP/2 brotli proxy (`scripts/gates/lighthouse-proxy.ts`) on 9 pages × en/ne × phone/desktop (36 URLs): accessibility and SEO 100, best practices ≥ 95, a performance floor per page and device; noindex pages without `is-crawlable`. Decision 0403; testing.md and learn.md (script, package) follow.
- **Before/after:** G32 "not built" → passes through `pnpm gates --only=G32`: 3 runs a page in 22 min 26 s, every page 100 in accessibility, best practices and SEO; performance 95–100 on every page but Marquee's landing (phone 71–77, desktop 96–97). One run a page (the default) is about 7 minutes.
- **Not run yet:** CI (G32 is "PR"; Task 15 wires it and checks the floors on a runner), the template rows, the full gates.


- `@lhci/cli` against the production build: the portfolio's home, a project, `/apps`, each product's home, log-in, a published form, in en and ne, mobile and desktop.
- Budgets: accessibility 100, SEO 100, best practices ≥ 95, performance set just under what is measured (recorded in the decision).

## Task 6: k6 (G35) (done)

- Scenarios: public read mix, a signed-in guest's writes (Notes, Kharcha expense, Taskline task), a spike (0 to 50 users), a soak (local 10 min, nightly 30 min) that watches the server's memory.
- Thresholds: p95 per scenario, error rate 0, memory growth under a limit. Against the harness, never production.
- **How (found 2026-12-06):** k6 2.4 runs `.ts` itself (esbuild strips types) and has `crypto.randomUUID` (v4 only: the writes need v7 ids, so the script makes them). A guest starts at `POST /api/auth/sign-in/anonymous`; the `guest_scope` cookie (`kharcha`, `taskline`) picks the product's samples, none gets Notes'. Guest sign-ins are 30 an hour per address: the harness's `/e2e/reset-rate-limits` clears them. Quotas: Notes 500 a guest, a Taskline sandbox 1 000 tasks, Kharcha 300 expenses a guest counting trashed ones; so Notes and Taskline writes create then delete (purge), and Kharcha rotates guests every 250 creates. A function's id is `sha256("src/functions/<file>--<name>_createServerFn_handler")`; calls are the API suite's (`tests/utils/server-fn-wire.ts`).
- **Steps:**
  1. The harness reports the app server's pid in `GET /e2e/run`, so the runner can sample its memory.
  2. `scripts/gates/k6.ts` (`pnpm test:k6`, G35): refuses without a fresh harness (only the harness's URL: never production), resets rate limits, signs in the guests each product's writes need and reads their ids (workspace and project, a Kharcha group), writes the plan for k6 to `.data/k6/`, runs k6 once per scenario (reads, writes, spike, soak), samples the app's memory during the soak, and prints a table; exit 1 on a failed threshold or memory growth over the limit. `--scenario=`, `--soak=10m` (CI nightly: 30m).
  3. `scripts/gates/k6-script.ts` (the k6 side, generic): public reads tagged page or heavy (Marquee), writes as steps from the plan (`$new` id, `$today`, `$prev.<key>`), `handleSummary` to JSON. Product writes live in the runner behind layer markers, so a stripped template runs the reads and no writes.
  4. Thresholds: p95 per scenario and kind, `http_req_failed` 0, `checks` 1 (a call answered with an AppError fails its check); budgets about three times what is measured, recorded in the decision.
  5. G35 in the registry runs it; `@types/k6` for the type check; testing.md, learn.md (script, package), decision 0404.
- **Checks at the end:** typecheck, check, knip, standard; G35 through the runner against the harness (soak 10 min).
- **Done:** `pnpm test:k6` (`scripts/gates/k6.ts` + `scripts/gates/k6-script.ts`, G35 in the registry) runs reads, writes (Notes, Taskline, Kharcha as guests), spike and a 10-minute soak against the harness, with the app server's memory sampled (its pid in `/e2e/run`). `@types/k6` added (learn.md's packages); knip ignores the `k6` module and `tasklist`. Decision 0404 (budgets and measurements); testing.md and learn.md follow.
- **Before/after:** G35 "not built" → passes through `pnpm gates --only=G35` in 12 min 43 s: 17 086 requests, none failed, no write refused; p95 157/161 ms reads (page/heavy), 40 ms writes, 62/78 ms spike, 47/71/42 ms soak; memory 433 → 433 MB.
- **Found:** `/ne` answers 307 to `/ne/` (meant; the run asks for `/ne/`). No app bug under load.
- **Not run yet:** CI (G35 is "nightly" with `--soak=30m`; Task 15 wires it, where the memory check reads Linux's resident set), the template rows (the products' writes are behind layer markers; stripped, the run reads only), the full gates.

## Task 7: ZAP (G36) (done)

- `zap-baseline.py` from the ZAP Docker image against the harness; a rules file that records each accepted warning with its reason. A new warning fails.
- **Done:** `pnpm test:zap` (`scripts/gates/zap.ts`, G36 in the registry) runs ZAP 2.17.1's baseline (image pinned by digest) against the harness as `host.docker.internal`; every alert must be accepted in `scripts/gates/zap-accepted.ts` (alertRef, reason, paths for a product's), informational ones included. Decision 0405; testing.md and learn.md follow.
- **Before/after:** G36 "not built" → passes through `pnpm gates --only=G36` in 3 min 41 s: 12 alerts, all accepted (13 entries).
- **Found and fixed:** `GET /_serverFn/` (no function id) answered 500 (TanStack Start throws before any middleware, so Sentry saw a crash); `src/server.ts` answers it 404 (`refuseEmptyServerFnId`, with a test). Checked by hand: a sign-in's `redirect` doesn't reflect `javascript:` or `//evil.example`.
- **Checks at the end:** typecheck, check, knip, standard; the new test and the decisions index; G36 through the runner.
- **Not run yet:** CI (G36 is "nightly"; Task 15 wires it), the template rows (product entries sit behind layer markers), the full gates.

## Task 8: Semgrep and osv-scanner (G37, G38) (done)

- Semgrep (TypeScript, React, Node, OWASP top ten, secrets) from its Docker image, with a `.semgrepignore`, each suppression with its reason.
- osv-scanner over `pnpm-lock.yaml`, with accepted findings in its config and their reasons.
- **Done:** `pnpm test:semgrep` (`scripts/gates/semgrep.ts`, G37) runs Semgrep 1.187.0 (image pinned by digest) on the tracked files, streamed in as a tar; `.semgrepignore`, four njsscan rules excluded with reasons, eight `nosemgrep` lines with reasons. G38 runs the pinned osv-scanner 2.7.1 with `scripts/gates/osv-scanner.toml`. Decision 0406; testing.md and learn.md follow.
- **Before/after:** both "not built" → pass through `pnpm gates --only=G37,G38` (1 min 58 s and 3 s). osv-scanner found 7 medium advisories in glob and minimatch: two overrides fixed 6, one is accepted (glob 7 under @lhci/cli). Semgrep found 39 findings and 34 errors (rule timeouts): Dependabot had no cooldown (fixed: 7 days); the rest were false positives or paths that never ship.
- **Checks at the end:** typecheck, check, knip, standard, the decisions test; G37 and G38 through the runner.
- **Not run yet:** CI (both are "PR"; Task 15 wires them), the full gates.

## Task 9: Firefox and WebKit (G40) (done)

- Playwright `flows-firefox` and `flows-webkit` projects. Fix what breaks in the app, not the tests.
- **Done:** `pnpm test:browsers` (`scripts/test-browsers.ts`, G40) adds the two projects (`BROWSERS`) and runs the flows in Playwright's own Firefox and WebKit on Linux, in its Docker image (`run-server`, pinned by digest) elsewhere. Decision 0407; testing.md and learn.md follow.
- **Before/after:** G40 "not built" → about 1,130 flow runs over both browsers in 24 foreground shards, green after the fixes below (each failing shard run again); left out of WebKit: the passkey flow and Chaal's Lichess round trips (a Playwright WebKit driver assertion that ends the whole run).
- **Found and fixed in the app:** WebKit lost every stylesheet and script on localhost (the CSP's upgrade-insecure-requests); `<FeedList>` jumped to the top when the reader scrolled before hydration; Shift+Tab was a trap in the kit's tabs, radio and toggle groups in Firefox (`leaveRovingGroup`); signing out cancelled the next page's read (`forgetUnusedReads`, React's CancelledError); Escape didn't close Marquee's trailer (focus in the YouTube frame); Chaal's study address typed before hydration was erased.
- **Checks at the end:** typecheck, check, knip, standard; the new and changed unit tests (roving focus, session, CSP), the decisions and learn tests; the changed flows in Chrome (`flows`).
- **Not run yet:** CI (G40 is "nightly"; Task 15 wires it, on Linux without Docker), one unsharded `pnpm gates --only=G40`, the full gates.

## Task 10: network faults (G41) (done)

- E2E with routes aborted or slowed: offline during a write (optimistic rollback), slow 3G on first paint, TMDB, Lichess, Gemini and Cloudinary failing or timing out through failing fakes in the harness. Each page shows its error state and recovers.
- **Done:** `pnpm test:network` (`scripts/test-network.ts`, G41) runs `e2e/network/` (writes, slow 3G, services) in the `network` project (only with `NETWORK`), one worker. The harness got a fault switch (`/e2e/faults`, `e2e/harness/faults.ts`: down, slow, reset per service; fixture `harness.fault`/`clearFaults`) and a fake Gemini (`e2e/harness/gemini.ts`); the server under test now has `GEMINI_API_KEY`/`GEMINI_API_BASE`, so the AI features are on in every e2e suite. Decision 0408; testing.md and learn.md follow.
- **Before/after:** G41 "not built" → 11 tests, green in 2 min 7 s through `pnpm gates --only=G41`, no retries.
- **Found:** no app bug. The faults showed each page's error state and recovery as designed (Marquee through the route's status page, Chaal through its own, Taskline and Kharcha in place). Offline time during a write was already covered by `flows/optimistic.spec.ts`; G41 adds the 5xx, Discard, Retry and lost-answer cases.
- **Checks at the end:** typecheck, Biome, knip, standard; G41 whole; G33 (the ask route now reaches Gemini) green; the browser review on `/about` and Taskline's task pages (where the AI controls now show) green.
- **Not run yet:** CI (G41 is "PR"; Task 15 wires it), the other e2e suites with Gemini on (flows, visual, G40), the full gates.

## Task 11: Docker smoke (G42) (done)

- Build the `Dockerfile`, start it with Postgres, check migrations run, `/api/health` answers, a page renders with its CSP header. In docker.yml before the image is pushed.
- **Done:** `pnpm test:docker` (`scripts/gates/docker.ts`, G42, Node modules only) builds the image (or takes `DOCKER_SMOKE_IMAGE`), runs it beside `postgres:17` and checks: user `node` and the HEALTHCHECK, migrations from zero (71, counted against the journal), `/api/health` GET and HEAD, `/login` and `/ne/login` with a nonce CSP, the page's scripts 200 and brotli, Docker's healthcheck `healthy`, `node cron.mjs guests`, a restart that migrates nothing. docker.yml builds with `load: true`, runs it, then pushes. Decision 0409; testing.md, learn.md, deployment.md follow.
- **Before/after:** G42 "not built" → green through `pnpm gates --only=G42` in 1 min 48 s (4 min 17 s with a cold build cache); image 100 MB.
- **Found:** an unseeded database makes every portfolio page answer 500 (the `_site` loader's profile read throws `notFound`); deployment.md now says to run `pnpm db:seed portfolio` once. The app was not changed.
- **Not run yet:** docker.yml on GitHub (next push to `main` with `VITE_SITE_URL` set), the full gates.

## Task 12: Linux visual snapshots (G43) (done)

- Run `test:visual` in the Playwright Docker image locally to make `-linux` images, so CI compares them. G23 keeps the Windows images.
- **Done:** `pnpm test:visual --linux` (G43) runs the `visual-linux` project (only with `VISUAL_LINUX`) in Chromium in Playwright's Docker image behind `run-server`, on any machine; images `-visual-linux` by `snapshotPathTemplate`. G40's container code moved to `scripts/lib/playwright-server.ts`, shared. The spec fixes the browser's clock (noon in Kathmandu) and pins the masked date column's text. Decision 0410; testing.md and learn.md follow.
- **Before/after:** G43 "not built" → green through `pnpm gates --only=G43` in 14 s; both sets stable over `--repeat-each=3`.
- **Found:** G23 failed on all five images: stale since 2026-11-30 (the passkey button, the portfolio's newer text) and time-dependent (the hero's sky follows the browser's hour; the masked date's width moved the list's columns). Both fixed in the spec and the Windows images taken again. Playwright's Chromium warns about `browsing-topics` in the Permissions-Policy header: a browser note in the console guard.
- **Checked:** G23 and G43 whole (each `--repeat-each=3`), G43 through the runner, one G40 file in both browsers through the shared helper; typecheck, Biome, knip, standard.
- **Not run yet:** CI (G43 is "PR"; Task 15 wires it, with Docker on the Linux runner), the full gates.

## Task 13: screen reader (G44) (done)

- `@guidepup/virtual-screen-reader` in component tests: dialogs, menus, the command palette, Taskline's board, Kharcha's split form, Chaal's board. Asserts what is announced, in both locales.
- **Done:** six `*-screen-reader.test.tsx` files in `tests/components` (confirm dialog, command palette, user menu, Taskline's board, Kharcha's split step, Chaal's board), each in English and Nepali, through `tests/utils/screen-reader.ts` (`listen`, `said`, `readAll`, `announced`, `spoken`, `inLocale`). G44 is a subset of the shared Vitest run (`scripts/gates/groups.ts`, like G13), so `pnpm test` and CI's test job run it. The package (0.33.0) is patched in `patches/`: its live-region handler threw on nodes React had removed. Decision 0411; testing.md and learn.md follow.
- **Before/after:** G44 "not built" → 12 tests in 6 files, green through `pnpm gates --only=G44` in 6 s; stable over three runs.
- **Found and fixed:** the palette's search box had no name (cmdk's `label` now the dialog's title) and "Nothing matches" was silent (a status region); the theme radio groups in the user menus and the theme toggle, and the table's density group, were unnamed (`aria-labelledby`); Taskline's type and priority icons were read twice (now images named once); Kharcha's split status read its "Give it to …" button with every change (only the sentence is the `<output>`); the signed-in person's labels read "You's amount", "You is in", "You owes all of it" (eight `_you` messages, `personLabel`). Also from Task 9: `/dev/examples` had no reason for `roving-focus`, `sortable-groups` and `use-sortable-groups` (`tests/unit/dev-examples.test.ts` failed on main); reasons added.
- **Checked:** typecheck, Biome, knip, standard, i18n; G44 through the runner; the Vitest files related to every changed file, `learn` and `dev-examples`.
- **Not run yet:** the stories (G16) and e2e (G18–G20) over the changed markup (palette, menus, badges, split status), the full gates.

## Task 14: mutation (G24) (done)

- Widen Stryker to `requirePermission`, the RBAC map, the product access resolvers and guest sessions; kill the survivors. A weekly workflow runs it and uploads the report.
- **Done:** `stryker.config.mjs` mutates the auth middleware, the session helpers, the guest scope, the permission catalog and route guard, the RBAC service, `permissionsForUser`, the auth policy, `src/server/guests`, the apps', Taskline's and Kharcha's gates, Chaal's `chaalUserOf` and Marquee's profile resolver; `vitest.mutation.config.ts` runs their tests; `ignorePatterns` keeps `.data` and the builds out of the sandbox; `thresholds.break` is 85. `.github/workflows/mutation.yml` runs it Sunday night and on demand and uploads `mutation-report`. Decision 0412; testing.md, learn.md, CLAUDE.md and the registry's title follow.
- **Before/after:** the new files 63.3% (134 survived, 130 untested) → 89.3% on the whole rerun, about 92% on the lines rerun after the last tests. New tests: the products' gates (auth-middleware), `assertRoutePermission` (route-guards), `tests/unit/rbac-permissions.test.ts`, `tests/unit/guests.test.ts`, `tests/server/guests-claim.test.ts`, and edges in rbac, audit, guests, guests-auth-hooks, session and marquee-profiles. What survives is equivalent (decision 0412 lists it).
- **Found:** no app bug; the gaps were tests (decision 0412 names each). Also on main: `tests/unit/strip-markers.test.ts` failed since Task 10 (`e2e/network/services.spec.ts` left `expect` and `GEMINI_ANSWER` unused once its layers go); the file is a SHARED entry now and `SHARED` lives in `scripts/lib/strip-markers.ts`.
- **Checked:** typecheck, Biome, knip, standard; every changed test file, the strip-markers, learn and decisions-index tests; Stryker over the new files (twice) and over the lines the last tests aimed at.
- **Not run yet:** a whole `pnpm test:mutation` (all files together, about an hour: the money and list parts were last measured in decision 0352), the weekly workflow on GitHub (Task 15 pushes), the full gates.

## Task 15: CI, docs, the first full run

- `ci.yml` for PR gates, a new `nightly.yml` and a weekly mutation job; `testing.md` lists the 44 gates; a decision records the choices above.
- Then run all 44, fix every failure, rerun until green, commit, push, and watch CI until every job passes.
- **Done (CI):** `ci.yml` adds G4, G5 and G9 to the static job and a `gates` matrix (G32, G33, G39, G41, G42, G43, each `pnpm gates --full --only=<id>`); `security.yml` adds G37 and G38; new `nightly.yml` runs G25, G34, G35 (`K6_SOAK=30m`) and G36 one job each, and G40 in eight shards; job names carry their ids. The registry's `playwright: true` lets Playwright start the harness in CI. Decision 0413; testing.md has the workflow table.
- **The first full run (2026-12-06):** all 44 locally: 42 run here, G28 and G30 CI only. Passed first time: G1–G14, G16, G17, G19, G20, G23, G25, G27, G29, G31–G35, G37–G39, G41, G43, G44. Failed, fixed, green on rerun: G15 (a hook with no test), G21/G22 (the local build carried `/dev`), G18 (Chrome's speculation-rules note), G26 (every row: four strip-demo leftovers from Tasks 6, 9, 10, 14, plus the strip-markers test in stripped rows), G36 (ZAP 10109 on `/about`), G40 (Firefox's import words), G42 (the Dockerfile missed `patches/`: every image build failed). Also fixed on main's last CI run: the audit job's setup-node cache. Decision 0413 lists each.
- **How it ran:** e2e in ten foreground shards (4,383 tests; a background run on one worker was stopped by Claude Code's low-memory reaper at 3,132), G40 in twelve, rows two at a time; tsserver (1.9 GB) stopped before each suite.
- **G24:** 93.12% over 1,977 mutants (128 survived, 125 timed out), 71 minutes, over the break of 85.
