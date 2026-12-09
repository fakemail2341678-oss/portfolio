# Code quality, architecture, security, reliability, testing and CI improvements (C:/portfolio-ak)

Method: read-only reading of the repo (file sections, greps) on 2026-12-09, plus current official docs. Repo evidence is cited as `path:line` links (relative to C:/portfolio-ak). Each section's Inferences list holds the proposed improvements with effort (S/M/L) and priority (P1 highest). Things the repo already does are listed as such, so the report doesn't re-propose them.

## Architecture and code quality: large files, duplication, standard rules, messages

### Takeaway
The five largest files each mix several concerns. Each splits cleanly along seams already in the file: section banners, seed vs claim code, sub-components. `pnpm standard` (32 rules) and Biome have **no file-size or complexity rule**. Biome's `complexity` group is on its defaults, with only `useMathMinMax` turned off. An unused-message-key check **already exists**. Splitting messages per product is technically supported by the inlang message-format plugin (`pathPattern` array). It has a save-path caveat that collides with `pnpm i18n:translate`.

### Cited Findings
- `src/server/chaal/lichess/schemas.ts` (2046 lines, 53 exports) is already sectioned by banners: OAuth/account (line 86), event stream (108), small public answers (256), analysis (263), players and games (432), online play (1000), puzzles (1189), watch (1345), community (1614). Each banner names its Task and decision. It imports types from 4+ feature schema modules. — [src/server/chaal/lichess/schemas.ts:86-1614](src/server/chaal/lichess/schemas.ts)
- `src/server/taskline/sandbox.ts` (965 lines) holds two jobs:
  - **Seeding** a guest's demo workspace: `seedSandbox` at 241, then `seedSprints`, `seedTime`, `seedMilestones`, `seedDependencies`, `seedConversation`, `seedFields`, `seedAutomations` (432–810).
  - **Claiming/merging** a guest's data into a real account: `replaceInAutomations` 810, `remapMember` 817, `claimSandbox` 864, `mergeWorkspaceLabels` 924.
  - It also has a `TASKLINE_GUEST_DATA` registry export (958). — [src/server/taskline/sandbox.ts:241-958](src/server/taskline/sandbox.ts)
- `split-dialog.tsx` (824 lines, 1 export) holds:
  - pure text helpers: `paidWords` 329, `methodHelp` 345;
  - sub-components: `MethodBody` 366, `Itemized` 495 (~160 lines), `PeopleRows` 652, `NumberInput` 693, `Assigned` 751, `KeyHints` 794;
  - slot regex constants: 789–791. — [src/features/kharcha/expenses/components/split-dialog.tsx:329-794](src/features/kharcha/expenses/components/split-dialog.tsx)
- `online-play-panel.tsx` (815 lines) mixes:
  - setup flows: `ConnectToPlay` 100, `PaceChoice` 139, `RatedChoice` 196, `OnlineSetup` 215, `AiSetup` 282, `FriendSetup` 386, `LinkSetup` 481;
  - live lists: `LiveNow` 581, `ChallengeList` 708, `MyGames` 771;
  - exported pure helpers: `reasonText` 373, `timeLeftText` 744;
  - a hook: `useNow` 732. — [src/features/chaal/play/components/online-play-panel.tsx:61-771](src/features/chaal/play/components/online-play-panel.tsx)
- `task-panel.tsx` (812 lines) has `TaskPanel` 87, `TaskForm` 232, `TaskFields` 290 (~280 lines), `EstimateField` 569, `Subtasks` 622 and `Checklist` 716. — [src/features/taskline/task/components/task-panel.tsx:87-716](src/features/taskline/task/components/task-panel.tsx)
- The standard has 32 rules in `scripts/standard/rules/{code,functions,names,structure}.ts`:
  - code.ts: write-path, write-class, read-path, route-import, route-thin, key-handler, timer, page-width, bare-error, transaction, server-route, import-boundary, documented-export;
  - functions.ts: function-literal, function-verb, function-guards, function-validator, function-handler, list-contract;
  - names.ts: file-name, component-role, hook-file, export-name, table-name, migration-name, message-name;
  - structure.ts: feature-file, feature-component, feature-lib, server-file, test-place, test-name.
  - None limits file length or complexity. — [scripts/standard/rules/code.ts:59-395](scripts/standard/rules/code.ts), [scripts/standard/rules/names.ts:32-182](scripts/standard/rules/names.ts)
- Biome's `complexity` block only turns `useMathMinMax` off. Biome's opt-in `noExcessiveCognitiveComplexity` / `noExcessiveLinesPerFunction` rules are not configured. — [biome.json:59-61](biome.json)
- **Already done, don't propose:**
  - The unused-message-key check: `tests/unit/i18n-message-usage.test.ts:32-33` asserts `unused` equals `[]`.
  - The parity test: `tests/unit/i18n-message-parity.test.ts`.
  - The `pnpm i18n:check` lint rules. — [package.json:30](package.json)
- **Font preload duplication.** Four product files are each 29 lines and almost identical: `src/features/{chaal,kharcha,marquee,portfolio}/lib/fonts.ts`. Each redefines the same `preload()` helper as `src/lib/fonts.ts:20-27` and the same DEV guard. They differ only in two display-font imports. — [src/features/chaal/lib/fonts.ts:14-29](src/features/chaal/lib/fonts.ts), [src/lib/fonts.ts:12-41](src/lib/fonts.ts)
- **Message key counts by prefix (en.json):** taskline 1603, chaal 1405, kharcha 1052, marquee 872, portfolio 358, examples 260, audit 218, forms 186. Measured by splitting keys on the first `_`. — [messages/en.json](messages/en.json)
- **Inlang config:** a single `pathPattern: "./messages/{locale}.json"` with plugin-message-format and the m-function-matcher. — [project.inlang/settings.json](project.inlang/settings.json)
- The inlang message-format plugin docs say: "You can define a single `pathPattern` or provide an array of patterns to split your messages across multiple JSON files". On duplicate keys, "the later file in the array wins" (silent override). — [inlang plugin-message-format](https://inlang.com/m/reootnfj/plugin-inlang-messageFormat)
- The same docs warn: "The SDK's directory save API writes the merged messages for each locale to every path resolved from the array". Saving does not split messages back into their original files. Missing files are silently ignored. — [inlang plugin-message-format](https://inlang.com/m/reootnfj/plugin-inlang-messageFormat)

### Inferences
- **P2 / M: split `schemas.ts` along its banners.** Make `src/server/chaal/lichess/schemas/{account,stream,analysis,players,play,puzzles,watch,community}.ts` with an `index.ts` re-export. Shared primitives (`color`, `named`, `lichessGame`, `lichessUser`) go to `schemas/common.ts`. `client.ts` and its tests keep the same import path. Check this against the `server-file` rule (structure.ts:71) and `documented-export` before choosing the folder shape.
- **P2 / M: split `sandbox.ts`.** Seeding goes to `sandbox-seed.ts`, claiming and merging (810–958) to `sandbox-claim.ts`. They change for different reasons: the demo content vs the guest-to-account data migration. The claim code is security-relevant, since it remaps ownership, so it is easier to review and access-test on its own.
- **P3 / S–M: split the three ~800-line components by sub-component.** Use the folder's existing role names (`component-role` rule):
  - `split-dialog`: `split-itemized.tsx` (Itemized + Assigned + slot constants), `split-people-rows.tsx`, and `paidWords`/`methodHelp` into a `lib/` module where they can be unit-tested.
  - `online-play-panel`: setup forms vs `LiveNow`/`MyGames`. Move `reasonText`/`timeLeftText` to `play/lib/`.
  - `task-panel`: `TaskFields` (~280 lines) and `Subtasks`/`Checklist`.
- **P3 / S: add a size guard as a standard rule, not a Biome rule.** The repo's way is a rule in `scripts/standard/rules` that fails any deviation, and a rule changes only by a decision (NEVER 9). So add a rule such as "file-size" (for example 600 lines for components, 1000 for server) with an allowlist ratchet: the current offenders listed and the list only shrinks. An alternative is Biome's `noExcessiveLinesPerFunction` at a high threshold. Either needs a decision entry.
- **P3 / S: deduplicate the font preloads.** Export `fontPreload(href)` (or `displayFontPreloads({ latin, devanagari })`) from `src/lib/fonts.ts`. The four product files then shrink to their two imports plus one call. This fits "reuse before writing", and shared lib doesn't import a feature, so it is allowed.
- **P3 / M (investigate first): split messages per product.** It is possible with `pathPattern: ["./messages/{locale}.json", "./messages/taskline/{locale}.json", …]`. Two risks:
  1. `pnpm i18n:translate` (`inlang machine translate`) saves through the SDK. Per the docs it would write *all* merged messages into *every* file, which duplicates 7,500 keys into each.
  2. Duplicate keys across files silently override.
  
  It would also need `scripts/i18n-compile.ts`, the parity/usage tests and `pnpm strip-demo` (which removes a layer's keys) updated. The benefit is mostly diff/review ergonomics and strip-demo simplicity, not runtime: Paraglide compiles to per-message functions either way. Recommend only with a guard test for cross-file duplicate keys and a wrapper around translate. Otherwise leave as is.

### Gaps
- I did not measure cyclomatic or cognitive complexity per function. No tool output was produced because the task was read-only.
- I did not verify whether Paraglide's compiler handles a `pathPattern` array identically to a single file in this Paraglide version.
- I did not examine `types.ts`/service duplication across products in depth. Products have separate `src/server/<product>/` service trees. A 3-way comparison was not done.

## Security

### Takeaway
Auth and web security are mature and already cover most ASVS-style items. That includes TOTP 2FA, passkeys, HIBP, Turnstile, DB-backed rate limits, session revocation, hashed tokens, a strict CSP with Trusted Types, gitleaks, CodeQL, Semgrep, osv-scanner, dependency review, SHA-pinned actions and a non-root container. The real gaps are in the supply chain and image:
- no SBOM, no image vulnerability scan, base images not digest-pinned, no signing;
- no pnpm release-age cooldown;
- admin 2FA off by default;
- self-service security events (password/2FA/passkey/email changes) not in the audit log.

### Cited Findings
- **Already done, don't propose:**
  - The runtime stage runs `USER node`, with files `--chown=node:node`. — [Dockerfile:59-71](Dockerfile)
  - The image HEALTHCHECK hits `/api/health`. — [Dockerfile:73-75](Dockerfile)
  - `pnpm install --frozen-lockfile`, both in Docker and in CI. — [Dockerfile:30-31](Dockerfile)
- **Already done (security.md):**
  - Session policy: 7-day expiry, daily refresh, `__Secure-` cookies.
  - Two-factor: TOTP with backup codes, and email codes can't bypass it.
  - Passkeys, with user verification and resident keys.
  - Breached-password check (HIBP), with only 5 hash characters leaving the server.
  - Turnstile captcha and a honeypot on every auth form.
  - Per-endpoint rate limits in Postgres; sign-in 5 a minute.
  - Session tokens never sent to the browser; per-session revoke.
  - Impersonation limits, and admin plugin endpoints off.
  - Unused Better Auth endpoints off, with a test listing every endpoint left open.
  - Tokens hashed at rest.
  - Redirect sanitizing through `sameSitePath`.
  
  — [docs/guides/security.md:66-87](docs/guides/security.md)
- **Already done (scanning):**
  - security.yml runs `pnpm audit`, dependency review, gitleaks over full history, CodeQL `security-extended`, Semgrep (image pinned by digest) and osv-scanner.
  - Actions are pinned to commit SHAs, with `persist-credentials: false`.
  
  — [docs/guides/security.md:127-134](docs/guides/security.md), [.github/workflows/security.yml:73-113](.github/workflows/security.yml)
- `AUTH_REQUIRE_ADMIN_2FA: flag(false)`: admin 2FA enforcement is off unless set. — [src/server/env.ts:66](src/server/env.ts); [docs/guides/security.md:80](docs/guides/security.md)
- **Audit actions in `src/server`:**
  - Recorded: role.*, user.roles/invite/impersonate/sessions-revoke/ban/unban, content and product admin actions.
  - Not recorded: the user's own password change, 2FA enable/disable, passkey add/remove, email change, Google link/unlink. These instead send a `security-notice` email.
  - No grep hit for `recordAudit` in `src/server/auth/`.
  
  — [src/server/rbac/service.ts:205](src/server/rbac/service.ts), [docs/guides/security.md:84](docs/guides/security.md)
- **Base images are tag-pinned, not digest-pinned:** `FROM node:${NODE_VERSION}-bookworm-slim` / `node:${NODE_VERSION}-alpine` with `ARG NODE_VERSION=24`. No `@sha256` appears in the Dockerfile or workflows. — [Dockerfile:12-14](Dockerfile), [Dockerfile:59](Dockerfile)
- **docker.yml has no SBOM, provenance or scan step.**
  - The first build uses `load: true` for the smoke test (G42).
  - The second build pushes `:latest` and `:${{ github.sha }}`.
  - A grep for sbom/provenance/attest/trivy/grype/cosign found nothing.
  
  — [.github/workflows/docker.yml:48](.github/workflows/docker.yml), [.github/workflows/docker.yml:72-76](.github/workflows/docker.yml)
- Docker docs on build-push-action defaults:
  - Provenance is added automatically: `mode=max` for public repos, `mode=min` for private ones.
  - With `load: true`: "No attestations are added".
  - SBOM: "SBOM attestations aren't automatically added to the image". Enable them with `sbom: true` and set `provenance: mode=max`; both need a push to a registry.
  
  — [Docker docs: GitHub Actions attestations](https://docs.docker.com/build/ci/github-actions/attestations/)
- **pnpm supply-chain settings:**
  - `minimumReleaseAge` is "the minimum number of minutes that must pass after a version is published before pnpm will install it". The current docs give a default of 1440.
  - `trustPolicy: no-downgrade` fails install "if a package's trust level has decreased compared to previous releases". Its default is off.
  - `blockExoticSubdeps` defaults to true in the current docs.
  
  — [pnpm dependency-resolution settings](https://pnpm.io/settings/dependency-resolution)
- The repo is on `packageManager: pnpm@10.33.2`. `pnpm-workspace.yaml` sets `allowBuilds` and `overrides` but no `minimumReleaseAge`, `trustPolicy` or `blockExoticSubdeps`. — [package.json:212](package.json), [pnpm-workspace.yaml](pnpm-workspace.yaml)

### Inferences
- **P1 / S: add an image vulnerability scan and SBOM to docker.yml.**
  - Scan the `load: true` image (`portfolio-smoke:ci`) before the push step. Fail on fixable HIGH/CRITICAL, matching `pnpm audit`'s "moderate for shipped" policy. Trivy or Grype both work; pin the action by SHA like the others.
  - On the push build, add `sbom: true` and `provenance: mode=max`.
  - Optionally add `actions/attest-build-provenance` or cosign keyless signing. Then the VPS (or Coolify) can verify what it pulls.
  - This fits the repo's "scans in CI, pinned by digest" pattern, so it could become a gate.
- **P2 / S: pin the base images by digest** (`node:24-alpine@sha256:…`), and let Dependabot's docker ecosystem bump them. Builds become reproducible, and a compromised tag can't change the image silently. Check that `.github/dependabot.yml` has a `docker` entry; not verified here.
- **P2 / S: set `minimumReleaseAge` (for example 1440) and `trustPolicy: no-downgrade`** in pnpm-workspace.yaml. The repo pins pnpm 10.33.2, and the docs' default of 1440 appears to describe the current major. Confirm the effective default for 10.x before relying on it; setting it explicitly removes the doubt.
- **P2 / S: turn on `AUTH_REQUIRE_ADMIN_2FA=true` in production**, at least for the Coolify deploy, and document it in deployment.md's env list. The code already supports it; only the default and the docs change.
- **P3 / M: add self-service security events to the audit log** (`account.password-change`, `account.2fa-enable/disable`, `account.passkey-add/remove`, `account.email-change`, `account.link/unlink`), written from the auth `after` hooks that already send `security-notice`. An admin investigating an account takeover would then have a server-side trail, not only the user's mailbox. Account owner events may need a privacy decision.
- Not recommended: the Docker non-root user (already done) and lockfile freezing (already done).

### Gaps
- I did not read `buildCsp` or the rate-limit implementation line by line. security.md describes them as covered by tests.
- I did not check `.github/dependabot.yml` for a docker ecosystem entry.
- I could not confirm the exact pnpm version that introduced `minimumReleaseAge`/`trustPolicy`, or their defaults on 10.x. The docs page doesn't say.
- I did not compare the repo against OWASP ASVS 5.0 item by item.

## Reliability and operations

### Takeaway
The biggest reliability gaps are operational, not in code:
- docker.yml **deploys on every push to main without waiting for CI**, though the docs say "Deploy only a green commit";
- the backup restore was **never drilled**;
- cron runs are not monitored for *missed* runs;
- the recommended uptime monitor lives on the same VPS it watches;
- graceful shutdown during Coolify rolling updates is not verified.

### Cited Findings
- docker.yml triggers `on: push: branches: [main]` with no `workflow_run` or `needs` on CI. It builds, smoke-tests (G42), pushes and calls the Coolify deploy webhook. — [.github/workflows/docker.yml:12-13](.github/workflows/docker.yml), [.github/workflows/docker.yml:86-91](.github/workflows/docker.yml)
- deployment.md says: "CI runs … on every PR and on `main`. Deploy only a green commit." — [docs/guides/deployment.md:55](docs/guides/deployment.md)
- **Backups:**
  - deployment.md says the steps were "Written before the first restore". It describes a daily `pg_dump` to S3 kept 14 days, Neon branch-restore, and a manual one-time scratch restore.
  - There is no scheduled restore test.
  
  — [docs/guides/deployment.md:104-108](docs/guides/deployment.md)
- **Uptime:** Uptime Kuma as a Coolify service, one monitor on `/api/health` every 60 s. The doc itself notes Kuma on the same VPS "can't report the VPS itself down: run it on another machine, or add a free external monitor". — [docs/guides/deployment.md:110](docs/guides/deployment.md)
- **Crons:**
  - Coolify Scheduled Tasks run `node cron.mjs <job>`, which exits 1 on a non-2xx answer. That failure is visible only in Coolify's task log.
  - `defineCron` logs a failed step and sends `Sentry.captureException` with tags `cron`/`step`.
  - No `withMonitor`/`captureCheckIn` exists in the repo (grep returned nothing), so a run that never happens is not detected.
  
  — [scripts/docker/cron.mjs:1-30](scripts/docker/cron.mjs), [src/server/http/cron.ts:21](src/server/http/cron.ts), [src/server/http/cron.ts:53-55](src/server/http/cron.ts)
- **Sentry Crons:**
  - `Sentry.withMonitor(slug, callback, monitorConfig)` takes `schedule` (crontab), `checkinMargin`, `maxRuntime`, `timezone`, `failureIssueThreshold` and `recoveryThreshold`.
  - When a job "fails to check in (missed)" or "runs beyond its configured maximum runtime (failed)", Sentry creates an error event tagged with the monitor.
  
  — [Sentry Node crons docs](https://docs.sentry.io/platforms/javascript/guides/node/crons/)
- **Coolify rolling updates:**
  - Coolify "starts the replacement container without stopping the current container" and waits for the health check "if a health check is configured in Coolify or in the image".
  - Rolling is disabled by: a published host port, a custom container name, "Consistent name", a custom IP, PR previews, or Docker Compose.
  - The docs say "Rolling updates do not guarantee zero downtime". The app must shut down gracefully and keep releases compatible during the overlap.
  
  — [Coolify rolling updates](https://coolify.io/docs/knowledge-base/rolling-updates)
- The container runs migrations at start (`node .output/migrate.mjs` then `exec node .output/server/index.mjs`). During a rolling update, the new container migrates while the old one still serves. — [Dockerfile:77-78](Dockerfile)
- deployment.md already requires backward-compatible (expand/contract) migrations: "add columns and tables first; drop them in a later release". database.md has a destructive-change checklist. — [docs/guides/deployment.md:56](docs/guides/deployment.md)
- No `SIGTERM`/`close` hook was found in `src/server/plugins` or `src/server.ts`, so shutdown relies on Nitro's defaults.
  - Nitro docs list `NITRO_SHUTDOWN_TIMEOUT` (default 30000 ms) and a `close` hook on SIGTERM/SIGINT for Node presets.
  - A Nitro PR states the `NITRO_SHUTDOWN_*` variables were "documented but not implemented in the production node server runtime".
  
  — [Nitro node runtime docs](https://nitro.build/deploy/node); conflicting: [nitro PR #4017](https://github.kakarurec.workers.dev/nitrojs/nitro/pull/4017/files)
- Rollback is possible because the image is tagged with `${{ github.sha }}` as well as `:latest`. Coolify pulls `:latest`. — [.github/workflows/docker.yml:72-76](.github/workflows/docker.yml); [docs/guides/deployment.md:83](docs/guides/deployment.md)

### Inferences
- **P1 / S: gate the deploy on green CI.** Either trigger docker.yml with `workflow_run: workflows: [CI], types: [completed]` and `if: github.event.workflow_run.conclusion == 'success'`, or move the image job into ci.yml with `needs:` on the PR gates. Today a commit that fails e2e or unit tests still ships if the Docker smoke test passes. Trade-off: CI takes ~49 min, so deploys get slower. That is a further reason to do the CI-duration work below.
- **P1 / M: drill the restore and schedule it.**
  - Do the documented scratch restore once and correct deployment.md, removing "Written before the first restore". Record it as a decision.
  - Then automate it monthly: a GitHub Actions workflow downloads the newest `.dmp` from R2/B2, runs `pg_restore` into a `postgres:17` service container, runs `pnpm db:migrate` (expect no-op) and a few row-count sanity checks.
  - The repo already runs a "Real Postgres 17" gate (G34) nightly, so the harness pattern exists.
- **P1 / S: monitor crons for missed runs.** Wrap each `defineCron` handler (or `cron.mjs`) in `Sentry.withMonitor(job, …, { schedule: { type: "crontab", value: "<the Coolify schedule>" }, checkinMargin, maxRuntime, timezone: "UTC" })`.
  - `defineCron` already imports Sentry lazily, so this is a small change in `src/server/http/cron.ts`.
  - It catches the cases Coolify's log doesn't surface: the scheduler is down, the container is restarting at 01:15, or a job is hung (the 10-minute abort in `cron.mjs`).
- **P2 / S: add an external uptime monitor.** For example a free external HTTP check or a GitHub Actions scheduled probe of `/api/health`, in addition to Kuma. deployment.md already admits the same-VPS blind spot.
- **P2 / S: verify graceful shutdown.**
  - During a Coolify rolling update the old container gets SIGTERM. Node runs as PID 1 through `exec`, and no app-level handler exists.
  - Test it with `docker stop` while a slow request is in flight.
  - If Nitro's production runtime doesn't drain, add a Nitro plugin with a `close` hook that drains in-flight requests and closes the pg pool.
  - Document Coolify settings that keep rolling updates on (no published host port or custom container name) in deployment.md.
- **P2 / S: alert on failed scheduled workflows.** nightly.yml, mutation.yml and security.yml have no failure-notification step. GitHub emails only the workflow's last editor. A `if: failure()` step sending a Telegram/Resend message (the same channel as Kuma) closes the loop. Weigh this against the default email notifications before adding.
- **P3 / M: document a manual Vercel failover runbook.**
  - Vercel is configured as the secondary host, so DNS failover to it during a VPS outage is plausible.
  - It requires the DB to be off-VPS (Neon). If the DB lives on the VPS (Coolify Postgres option), Vercel can't help: that is a single point of failure.
  - Recommend the guide state this dependency explicitly and include the DNS switch steps and env parity check.
- **P3 / S: add a rollback runbook line.** Point Coolify at `ghcr.io/…:<previous sha>`, and note that migrations are forward-only, so rollback is safe only across expand-only migrations.

### Gaps
- I could not verify whether Coolify notifies on Scheduled Task failure. I did not check Coolify's notification docs.
- The Nitro graceful-shutdown behavior for the version in use is unresolved: the docs and a PR conflict.
- I did not check whether `/api/health` checks anything beyond DB reachability (decision 0124).
- The actual VPS/Coolify settings (ports, container name) are live configuration, not visible in the repo.

## Testing and CI

### Takeaway
CI already caches heavily: pnpm store, tsc, paraglide, vitest-pglite, storybook, and the e2e `.output` build keyed by a source hash. A push that changes only tests/docs/scripts builds nothing. Three gaps remain:
- On any `src/` change, **each of the 5 e2e shards and each of 6 gate jobs builds the production bundle itself** in parallel. There is no path filtering (0384 item 4.1, still open).
- The nightly quota failure follows from an `if: always()` upload of `.data/gates/` kept 14 days, against a 500 MB–2 GB artifact pool shared with Packages.
- Flakes are retried (`retries: 1`) but never tracked or failed on. There is no scheduled drift check for the recorded TMDB/Lichess fixtures.

### Cited Findings
- **ci.yml:**
  - Triggers on every `pull_request` and on `push` to main, with no `paths`/`paths-ignore`.
  - Jobs: static, test, storybook, e2e (5 shards), template, gates (G32 Lighthouse, G33, G39 fuzz, G41 network faults, G42 Docker smoke, G43 visual), build.
  
  — [.github/workflows/ci.yml:7-10](.github/workflows/ci.yml), [.github/workflows/ci.yml:144-149](.github/workflows/ci.yml), [.github/workflows/ci.yml:242-253](.github/workflows/ci.yml)
- **The e2e build cache:**
  - Each shard restores `.output` with key `e2e-build-${{ runner.os }}-${{ hashFiles('src/**', 'public/**', 'messages/**', …) }}`. On a miss, "the harness builds again". So on a `src/` change, all 5 shards build at once, and the gates job (line 267–270, same key) builds once per matrix entry.
  - Comment: "A push that changes only tests, docs or scripts builds nothing in any shard."
  
  — [.github/workflows/ci.yml:173-183](.github/workflows/ci.yml), [.github/workflows/ci.yml:267-271](.github/workflows/ci.yml)
- Decision 0384 lists as still open: "4.1 CI's e2e shards and template job by changed paths, full run nightly and on `main`" and "4.3 `.impeccable`'s ignored scratch (about 75 MB)". — [docs/decisions/10-after-the-plan.md:244-246](docs/decisions/10-after-the-plan.md)
- **Uploads:**
  - The nightly gates job uploads `.data/gates/` with `if: always()` and `retention-days: 14`; mutation.yml:42 also uses `if: always()`.
  - The ci.yml e2e and gates uploads and the nightly browsers upload are `if: failure()` with 14 days.
  
  — [.github/workflows/nightly.yml:58-63](.github/workflows/nightly.yml), [.github/workflows/mutation.yml:42](.github/workflows/mutation.yml), [.github/workflows/ci.yml:184-189](.github/workflows/ci.yml), [.github/workflows/nightly.yml:91-96](.github/workflows/nightly.yml)
- **GitHub storage limits:**
  - Included artifact storage: Free 500 MB, Pro 1 GB, Team 2 GB, and "The artifact storage amounts shown are shared with GitHub Packages".
  - "Actions cache storage is a separate allowance of 10 GB per repository … not shared with artifacts or GitHub Packages."
  
  — [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- "Container image storage and bandwidth for the Container registry is currently free", so the ghcr.io image pushes are not the quota cause. — [GitHub Packages billing](https://docs.github.com/en/billing/concepts/product-billing/github-packages)
- Artifact usage is recalculated every 6–12 hours, and deleting artifacts doesn't reduce usage already accrued for the billing cycle. — [GitHub docs: how Actions usage is measured](https://docs.github.com/billing/managing-billing-for-your-products/managing-billing-for-github-actions); [community discussion #169789](https://github.com/orgs/community/discussions/169789)
- **Playwright:**
  - `retries: 1`; `reportSlowTests: { max: 10, threshold: 20_000 }`; reporters github, html and json (the json one for the gates runner).
  - No `failOnFlakyTests`, and no flake history.
  - A grep for "flaky|flake" in `scripts/gates*` and the workflows returned nothing.
  
  — [playwright.config.ts:22-37](playwright.config.ts)
- Playwright's `failOnFlakyTests` config option (CLI `--fail-on-flaky-tests`) exits non-zero when any test is flaky. The API docs say it was added in v1.52; it is off by default. — [Playwright TestConfig](https://playwright.dev/docs/api/class-testconfig)
- **Coverage floors exist per directory:** server ~83–97% lines, lib 90%, middleware 99%. Feature UI floors are low:
  - `src/features/marquee/**` 31% lines, 22% branches, 17% functions;
  - `src/features/kharcha/**` 35% lines, 24% branches;
  - `src/routes/**` 32% lines, 15% branches;
  - `src/components/**` 45% branches.
  
  These are partly covered by e2e and storybook, which don't count toward vitest coverage. — [vitest.config.ts:97-125](vitest.config.ts)
- **Fixture drift:**
  - `pnpm lichess:record` / `pnpm tmdb:record` re-record fixtures manually into `tests/fixtures/{lichess,tmdb}`; no workflow runs them.
  - At runtime, an answer that fails its Zod schema logs `warn "lichess answer changed shape"` and throws `unavailable`. Drift is caught in production, not ahead of time.
  
  — [scripts/record-lichess-fixtures.ts:1-26](scripts/record-lichess-fixtures.ts), [src/server/chaal/lichess/client.ts:293-299](src/server/chaal/lichess/client.ts)
- The Marquee source probe already runs daily as a GitHub workflow (`marquee-probe.yml`), so the pattern of a scheduled external-API workflow exists. — [docs/guides/deployment.md:48](docs/guides/deployment.md)

### Inferences
- **P1 / S: fix the nightly quota.**
  - Change the nightly `gates` upload (and mutation.yml:42) to `if: failure()`, matching ci.yml.
  - Lower `retention-days` to 3–5 for reports.
  - Add `compression-level` / an exclude for large traces.
  - Optionally run a one-off REST cleanup of old artifacts. The quota is recalculated every 6–12 hours, so expect a delay.
  - This is cheap and stops the recurring red nightly.
- **P1 / M: build once, reuse in all shards.**
  - Add a `build-e2e` job that restores or creates the `.output` cache under the same key and saves it.
  - Make the e2e shards and gates jobs `needs: build-e2e`, with `actions/cache/restore` (read-only) on the same key.
  - Use the cache, not artifacts: cache has its own 10 GB allowance, while artifacts hit the 500 MB–2 GB shared pool.
  - Up to 11 parallel production builds become 1. This removes most of the CPU minutes and some wall time on `src/` changes. The harness's build-hash check (`e2e/harness/build-hash.ts`) stays as the safety net.
- **P2 / M: path filtering (0384 item 4.1).**
  - For pull requests, use `dorny/paths-filter` or job-level `if:` on changed files. Docs-only and `messages/`-only changes then skip e2e/template.
  - Keep the full run on push to `main` and nightly, as 0384 already specifies.
  - Required status checks must accept skipped jobs: use a single "ci-ok" aggregator job that `needs` all and checks results.
  - Needs a decision entry, since a gate is skipped conditionally (NEVER 9: rules change only by a decision).
- **P2 / S: track flakes.**
  - Set `failOnFlakyTests: !!process.env.CI` on `main`/nightly only, or keep retries and have the gates runner (which already parses the JSON report, decision 0399) list `status: "flaky"` tests in its summary.
  - Optionally append them to a `flaky.json` cache so recurring flakes surface.
  - This fits "Robust CI tests" and the gates runner design.
- **P2 / S: scheduled fixture contract check.**
  - Run a weekly workflow (like `marquee-probe.yml`) that records Lichess/TMDB answers into a temp directory, without committing.
  - Run each through its Zod schema in `src/server/chaal/lichess/schemas.ts` / Marquee's catalogue schemas.
  - Diff key sets against the committed fixtures. Fail or open an issue on drift.
  - It catches upstream API changes before users hit `"lichess answer changed shape"`. Respect Lichess's one-request-a-second rule, as the recorder already does.
- **P3 / S: raise the feature/route coverage floors with a ratchet.** Set them to current actuals minus a small margin, especially the `branches` floors of 15–24%. A regression in UI logic then fails the gate. Only worth it where logic (not markup) lives; splitting the large components' pure helpers into `lib/` (see Architecture) makes them unit-testable and raises coverage naturally.
- **P3 / S: local clutter.**
  - `.impeccable` (75 MB, 0384 item 4.3), `coverage` (48 MB) and `storybook-static` (28 MB) are gitignored build output.
  - Add them to `pnpm gates:clean`, or a `pnpm clean` script, if not already there. I did not verify `scripts/gates/clean.ts` contents.
  - Ask the owner per item before deleting (memory: cleanup-name-each-removal).

### Gaps
- No per-job timing data. I couldn't attribute the ~49 min run to specific jobs without CI logs (`gh run view` was not run, as the task was read-only and offline-preferred).
- I didn't verify the GitHub plan tier of the repo owner (Free vs Pro), which sets the 500 MB vs 1 GB artifact quota.
- I didn't check whether a "required status checks" branch-protection setup exists. It affects how path-filtered skipped jobs must be aggregated.
- I didn't inspect `scripts/gates/clean.ts` or the shard balance (per-shard durations), so I can't say whether 5 shards are balanced.
