# Fix the pipeline first, then build /learn

**The code is not the weak spot. The pipeline and operations are.** Feature code, the standard, auth and the test suites are mature. Many "obvious" improvements already exist: lazy Sentry and PostHog, a role editor with a permission matrix, CRUD-split permissions from the generator, menu-installable product manifests, recurring expenses, saved views, puzzles and an unused-message-key test. The highest-value work is elsewhere. **Deploys do not wait for CI.** The nightly fails on the artifact quota. Up to 11 production builds run in parallel per `src/` change. The image has no vulnerability scan or SBOM. Crons have no missed-run alarm, and no backup restore has ever been tried. **The entry chunk sits at 299.9 kB against a 300 kB budget**, so any dependency bump can fail the gate. On the five questions: keep PGlite as the `dev:local` default and add an opt-in `pnpm dev:pg` on `postgres:17` (0.5–1 day). Build `/learn` as a public course on the existing Learn engine (about 1–2 weeks of engine and 3–6 weeks of content). Do not make it a monorepo. Split the coarse permission verbs (`portfolio:write` covers 24 functions) with a data migration. Finish the PWA with a hand-written caching worker per product (about 7–9 days for an honest install prompt, 14–19 for the full plan). Going public also undoes two private-repo workarounds (decisions 0416 and 0417), but only in the right order and after a history check. The last section is that checklist, kept apart.

## Seven one-day fixes outrank every feature idea

The notes agree that the biggest risks are operational. `.github/workflows/docker.yml:12-13` builds, smoke-tests, pushes and calls the Coolify webhook on every push to `main`, with no `workflow_run` or `needs` on CI. Yet `docs/guides/deployment.md:55` says "Deploy only a green commit". **Today a commit that fails e2e still ships if the Docker smoke test passes.** The backup steps in `deployment.md:104-108` say they were "Written before the first restore", and none has been run. `defineCron` (`src/server/http/cron.ts`) reports a failing step to Sentry, but nothing notices a run that never happens. Sentry's `withMonitor(slug, callback, { schedule, checkinMargin, maxRuntime })` creates an event when a job misses its check-in or runs past its maximum runtime ([Sentry Node crons](https://docs.sentry.io/platforms/javascript/guides/node/crons/)). `defineCron` already imports Sentry lazily, so the change is small. The image is pushed with no scan and no SBOM. Docker's docs note that `load: true` builds get no attestations, and SBOMs need an explicit `sbom: true` ([Docker attestations](https://docs.docker.com/build/ci/github-actions/attestations/)).

CI waste comes next. The nightly gates job uploads `.data/gates/` with `if: always()` and 14-day retention (`nightly.yml:58-63`; `mutation.yml:42` too). The repository holds 137 artifacts, and GitHub Free shares 500 MB of artifact storage with Packages ([Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). On any `src/` change, each of the 5 e2e shards and each gate-matrix job misses the same `.output` cache key and **builds the production bundle on its own** (`ci.yml:173-183`, `267-271`). The fix is one `build-e2e` job that saves the cache, plus `needs:` and `actions/cache/restore` in the shards. Use the cache rather than artifacts: the cache has its own 10 GB allowance.

| Pri | Item | Where | Effort | Note |
|---|---|---|---|---|
| P1 | Deploy only after green CI (`workflow_run` on CI, `conclusion == 'success'`, or move the image job into `ci.yml` behind `needs:`) | `.github/workflows/docker.yml` | S | Deploys get slower (CI is about 49 min), which makes the build-once item matter more |
| P1 | Nightly and mutation uploads to `if: failure()`, retention 3–5 days | `nightly.yml:58-63`, `mutation.yml:42` | S | Changes behaviour, so it needs a decision |
| P1 | Build e2e once, restore in every shard and gate job | `ci.yml` | M | Turns up to 11 parallel builds into 1; `e2e/harness/build-hash.ts` stays as the safety net |
| P1 | Image scan (Trivy or Grype, SHA-pinned) on `portfolio-smoke:ci` before the push; `sbom: true`, `provenance: mode=max` on the push build | `docker.yml:48`, `72-76` | S | Could become a gate |
| P1 | `Sentry.withMonitor` around each cron job | `src/server/http/cron.ts` | S | Catches a stopped scheduler, a restart at run time, and hung jobs |
| P1 | Run the scratch restore once, fix `deployment.md`, then automate it monthly (download the newest dump, `pg_restore` into `postgres:17`, `db:migrate` no-op, row counts) | `docs/guides/deployment.md`, new workflow | M | G34 already shows the Postgres-container pattern |
| P1 | Fix or justify the **8 CodeQL findings** before going public (list in the checklist) | see the last section | S–M | They become public alerts the moment the repo flips |
| P2 | Pin base images by digest, with Dependabot's docker ecosystem (check that `.github/dependabot.yml` has it) | `Dockerfile:12-14`, `59` | S | Today `node:${NODE_VERSION}-alpine` is pinned by tag only |
| P2 | `minimumReleaseAge: 1440` and `trustPolicy: no-downgrade` | `pnpm-workspace.yaml` | S | [pnpm settings](https://pnpm.io/settings/dependency-resolution); set them explicitly, because the 10.x default is unconfirmed |
| P2 | `AUTH_REQUIRE_ADMIN_2FA=true` on Coolify, and document it | `src/server/env.ts:66`, `deployment.md` | S | The code already supports it |
| P2 | External uptime monitor besides Kuma | `deployment.md:110` | S | The guide itself says Kuma can't report its own VPS down |
| P2 | Verify graceful shutdown (`docker stop` during a slow request); add a Nitro `close` hook if it doesn't drain | `src/server/plugins` | S | Nitro's docs and [PR #4017](https://github.com/nitrojs/nitro/pull/4017/files) disagree on whether `NITRO_SHUTDOWN_*` works |
| P2 | Path filtering for PRs plus a `ci-ok` aggregator job (0384 item 4.1) | `ci.yml` | M | Skips a gate conditionally, so it needs a decision (NEVER 9) |
| P2 | Flake tracking: list `status: "flaky"` tests in the gates summary, or `failOnFlakyTests` on main and nightly | `playwright.config.ts:22-37`, gates runner | S | [Playwright TestConfig](https://playwright.dev/docs/api/class-testconfig) |
| P2 | Weekly Lichess/TMDB contract check: re-record into a temp dir, parse with the Zod schemas, diff against fixtures | new workflow like `marquee-probe.yml` | S | Today drift surfaces in production as `"lichess answer changed shape"` |
| P2 | Batch the query-heavy pages: Kharcha friend and group threads (55–64 queries), Taskline project and task pages (30–42) | `src/server/kharcha/**`, `src/server/taskline/**`, budgets in `e2e/support/pages.ts` | M | At about 300 ms a query to Neon, 60 queries is seconds; lower the budgets afterwards |
| P2 | Split `src/server/chaal/lichess/schemas.ts` (2,046 lines) along its banners into `schemas/*.ts`; split `src/server/taskline/sandbox.ts` (965) into seed and claim modules | as named | M each | The claim/merge code (810–958) remaps ownership: review it and access-test it on its own |
| P2 | Failure notification on scheduled workflows | `nightly.yml`, `mutation.yml`, `security.yml` | S | Only if GitHub's default email is not enough |
| P3 | Split `split-dialog.tsx` (824), `online-play-panel.tsx` (815), `task-panel.tsx` (812) by sub-component; move the pure helpers to `lib/` | feature folders | S–M | Makes the helpers unit-testable, which lifts the 15–24% branch floors |
| P3 | A `file-size` standard rule with an allowlist that only shrinks | `scripts/standard/rules` | S | No size or complexity rule exists today; needs a decision |
| P3 | One `fontPreload()` in `src/lib/fonts.ts`; the four near-identical product `fonts.ts` files shrink to imports | `src/features/{chaal,kharcha,marquee,portfolio}/lib/fonts.ts` | S | |
| P3 | Self-service security events (password, 2FA, passkey, email, link/unlink) in the audit log | auth `after` hooks | M | Today only a `security-notice` email exists; needs a privacy decision |
| P3 | Coverage floors ratcheted to actuals minus a margin | `vitest.config.ts:97-125` | S | |
| P3 | Rollback and Vercel-failover runbook (failover works only while the DB is off the VPS) | `deployment.md` | S | |

Skip these: Docker non-root and `--frozen-lockfile` (already done), an unused-message check (already a test), replacing `uuid` (`newId()` needs v7 in the browser, where only `randomUUID` v4 exists; it costs about 1 kB gzip), and splitting `messages/*.json` per product. The inlang plugin supports a `pathPattern` array, but its save path writes all merged messages into every file, so `pnpm i18n:translate` would duplicate about 7,500 keys into each ([inlang message-format plugin](https://inlang.com/m/reootnfj/plugin-inlang-messageFormat)).

## The 300 kB entry, not Sentry, is the performance ceiling

An earlier assumption needs correcting. **Sentry and PostHog are already out of the entry.** `src/lib/observability/sentry-client.ts` imports the SDK dynamically, and `posthog-js` downloads only after consent. Sentry's CDN Loader Script would also clash with the self-hosted CSP and with router tracing ([Sentry lazy loading](https://docs.sentry.io/platforms/javascript/install/lazy-load-sentry)). The entry is 299.9 kB gzip in 5 files. One `entry-*.js` chunk holds **233.3 kB of it: every route definition (about 260 `getParentRoute`, 78 `validateSearch` schemas, so Zod core) plus root providers.** Lighthouse marks 122 of its 211 KiB as unused on `/`. With 0.1 kB of headroom, even the safe patch bumps (Sentry 11.24.0, posthog-js 1.458.0, Fontsource 5.3.1) can fail the gate.

Make one source-mapped build first (about 1 min 45 s). Nobody has measured per-module sizes, so ranking the cuts is guesswork until then. The likely candidates, in order:

1. Root `ErrorPage` and `NotFoundPage` are passed by reference. Only *inline* components get split out, so wrap them in inline arrows over `lazy()` (S).
2. Radix Popper, FocusScope and DismissableLayer sit in the entry. Find the root-level consumer and mount its menu content on first open (S–M).
3. `web-vitals` and the PostHog scrubbers (`scrub.ts`) can load with analytics after consent (S).
4. Search schemas could move to `zod/mini`, still through `src/lib/zod.ts`. That needs a decision under MUST 7 (M).

Separately, Chaal's and Marquee's landing pages pull a 60 KiB `live-query-options` TanStack DB chunk, 88% of it unused. Deferring it to the first write saves that on phones.

**Phone scores are a main-thread problem, not a network one.** Locally (3.2× CPU slowdown) `/`, `/app/chaal`, `/app/taskline` and `/app/kharcha` score 1.0, with LCP about 1.1 s on a text element. The CI drop to 0.87–0.88 came from 2-vCPU private runners (0416). What the code controls:

- **CSS.** One render-blocking stylesheet (261 kB raw, 44 kB gzip) carries all four product designs and `typography`. Moving `himal.css`, `marquee.css`, `chaal.css` and `kharcha.css` into each section layout's `head()` cuts style/layout time. That time is 431–685 ms on `/` and `/ne/` (M; mind the strip-demo markers).
- **Fonts.** `/ne` preloads 4 fonts (about 277 kB), against web.dev's warning that preloads take resources from everything else ([web.dev fonts](https://web.dev/articles/font-best-practices)). Preload only the face that paints the LCP text (S).
- **Anek.** Marquee keeps the variable Anek package only for a Latin `wdth` face (114 kB). Its CSS uses one fixed `font-stretch: 125%`. Instancing that face with `fonttools varLib.instancer` lets the variable package go ([fontTools instancer](https://fonttools.readthedocs.io/en/latest/varLib/instancer.html)). The saving is an estimated 70–95 kB on every English Marquee page; verify the size after instancing and check the OFL licence file. Noto Sans Devanagari's 118 kB weight axis can be narrowed the same way.
- **Marquee.** It is the one page under 0.9 locally (0.79, simulated LCP 5.3 s on a poster image, 3,213 DOM nodes). Preload the hero poster from `head()` and cap the rows below the fold.

**Dependencies: hold every major.** As of 2026-12-09 none of nitro 3 ([npm](https://registry.npmjs.org/nitro)), drizzle 1.0 (rc.6, [upgrade guide](https://orm.drizzle.team/docs/upgrade-v1)), TanStack DB 1.0 ([npm](https://registry.npmjs.org/@tanstack/react-db)), @dnd-kit/react 1.0 or Sentry 12 is stable. TypeScript 7.1, with the compiler API the standard's scripts wait for, is at RC ([TS 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/)). Babel 8 is stable, but `babel-plugin-react-compiler` 1.0.0 still depends on `@babel/types ^7` ([npm](https://registry.npmjs.org/babel-plugin-react-compiler)), so the wait in 0384 item 2.8 holds. **Drizzle v1 is a trap for this repo:** `drizzle-kit up` moves every migration into a folder layout and drops `meta/_journal.json`. That collides with NEVER 10 (shipped migrations are never edited). Trial it on a branch with its own decision, and check that Better Auth's adapter supports RQB v2 first. In production, putting the DB on the same VPS as the app (Coolify Postgres) or the VPS in Neon's region removes the region problem. `deployment.md` already says so.

## Five owner questions, five answers

### Keep PGlite as the default; add an opt-in `pnpm dev:pg` on Postgres 17

**PGlite stays the right default.** It needs no install, it is already the test engine, and on the owner's laptop it gives a 3–5 s Vite start and 0.3–0.4 s first renders (decision 0155). Neon from Kathmandu answers in about 300 ms a query. The parity gaps are real and the repo has documented them:

- **Version.** PGlite 0.6 is **Postgres 19** against production's 17 (0372).
- **Data directory.** A new PGlite major can't open the old `.data/pglite`.
- **Driver and pool.** The driver parses `bigint` differently; PGlite uses C collation and a single connection. G34's first Postgres 17 run found a real Marquee clock bug that a single in-process DB hides (0402).
- **No autovacuum.** A Kharcha query took 20 s until `ANALYZE` (0292).
- **Socket crash.** A unique violation inside a transaction crashed the socket server.

G34 nightly and CI's e2e on `postgres:17` already guard production. So Docker earns a place as an option, not the default. The cost matters on a low-RAM Windows laptop too: WSL2's VM may take **50% of RAM by default** unless `.wslconfig` caps it ([WSL config](https://learn.microsoft.com/en-us/windows/wsl/wsl-config)). That matters even more for outside contributors once the repo is public.

Implement `scripts/lib/docker-db.ts` on the pattern of `scripts/gates/docker.ts` (Node built-ins only). It runs `postgres:17` on `127.0.0.1:54321` with a named volume (not a host path, because Git Bash converts paths), fsync on, and `--memory=512m`. Reuse `prepareDatabase(url, { reset: false, seed: fresh })` with a marker row instead of the `.pglite.seeded` file. `dev:pg` starts and stops the container itself. Extend `pnpm diagnose` and `setup:local`, the guides, `/dev/learn`'s script list and `.env.example`. Add a decision that amends 0155 (0155 itself stays unedited). Effort: **0.5–1 day**. A `compose.yaml` with Mailpit is optional. It is a second source of truth, and dev email already prints to the console. Measure idle RAM with `docker stats` before calling it everyday tooling.

### Build /learn as a public course on the existing engine

`/dev/learn` is already a generated, drift-proof manual. It is built from `docs/learn.md` with `code:`, `doc:` and `table:` directives and a reference of about 1,051 shared exports. A missing marker or heading fails `tests/unit/learn.test.ts`. **It is a reference, not a course.** It has 11 code regions (all Test CRUD plus the permission catalog), no syntax highlighting, no line notes, no exercises and no progress. Extend the engine. Do not replace it: 0316 rejected MDX and request-time source reading for good reasons.

Line-by-line notes that can't drift:

- **Highlighting.** Run Shiki at build time in `vite/learn-plugin.ts` and ship token arrays rendered as React spans. That means no `innerHTML`, so no Trusted Types sink and zero client highlighter ([Shiki transformers](https://shiki.style/packages/transformers), [regex engines](https://shiki.style/guide/regex-engines)).
- **Notes.** Keep the `learn:start/end` region markers. Put the prose in sidecar files (`docs/learn/notes/<file>.md`) keyed by region plus an anchor substring or regex. This is CodeTour's `pattern` idea ([microsoft/codetour](https://github.com/microsoft/codetour)).
- **Drift tests.** Fail when an anchor matches zero or several lines, or when a non-blank line in a `lines: all` region has no note.
- **No twoslash in phase 1.** It runs the TypeScript service on Node ([@shikijs/twoslash](https://shiki.style/packages/twoslash)), and 0316 already rejected checker-speed costs. Link tokens that name a reference export to its entry instead.

Interactions:

- Code-anchored quizzes, including "click the line" questions whose answer is a note anchor.
- Progress in `localStorage`, read only after hydration.
- epicshop-style exercises done in the learner's own checkout ([epicshop structure](https://github.com/epicweb-dev/epicshop/blob/main/docs/workshop-structure.md)): a guided "Build Bookmarks" with `pnpm new:feature`, checked step by step by a new `pnpm learn:check`. The expected diffs are generated through `scripts/standard/tree.ts`, so they can't drift.
- A generated glossary and a hand-drawn SVG request-lifecycle diagram whose steps open code regions.
- A generated "package features used here" table from the import index.
- **No in-browser sandboxes**: Postgres, Better Auth and the strict CSP make them out of proportion.

Modules: start here, primer, request end to end, Test CRUD line by line, build your own, every server-function pattern, data and state, the kit (one lesson per `src/components` folder), libs, one lesson per test suite, packages, cross-cutting guides, products as case studies, the standard.

**Be honest about "every line".** Fully annotate the 12–15 core Test CRUD files (about 1,500 of its 3,674 lines). Annotate everything else by region. The reference already covers every shared export, and literally annotating about 2,143 `src` files would never stay current.

Make it **public at `/learn`**: the repo goes public and a course is portfolio value.

- Build the data in every production build (today `virtual:learn` is empty outside `DEV_ROUTES`).
- Drop `requireDev` from the read-only functions, and add a rate limit to the public `?q=` search.
- English lessons get `seo()` and the sitemap. Nepali lessons get `noindex` or a canonical to en until notes are translated.
- `/dev/examples` and the devtools panel stay dev-only. Product lessons carry layer markers so `strip-demo` removes them.
- Never widen `LEARN_ROOTS`.

This needs a new decision superseding 0316's dev-only build and 0386's one-page shape. Effort (estimates): engine 1–2 weeks, the exercise and `learn:check` 3–5 days, content 3–6 weeks. Ship in four phases, starting with the engine plus the start, request and Test CRUD modules.

### Do not make it a monorepo

The repo is one deployable app with one file-route tree, and its tooling assumes one `src/`: `pnpm standard`, strip-demo markers, knip globs, 7+ Vitest projects, the bundle budget and the Dockerfile. Community write-ups report that TanStack Router's generated route tree can't be shared across packages. Their working pattern is "share everything except the route tree" ([dev.to](https://dev.to/cengizdonmez/share-everything-except-the-route-tree-a-multi-customer-monorepo-with-tanstack-router-2o5d), [TanStack/router#1203](https://github.com/TanStack/router/issues/1203)). So routes and literal `createServerFn` files would all stay in `apps/web` anyway. The main payoff, affected-only runs, already exists in `pnpm gates` narrowing (0280) and six CI caches. Turborepo's `--affected` is per package, coarser than per file ([Turborepo run](https://turborepo.dev/docs/reference/run)). The cost would be weeks: rewriting the imports of about 2,100 files, the standard, the generator, strip-demo, knip and the docs, then re-proving all 44 gates. Revisit only if a product needs its own deploy, the kit is published, or a second app shares the schema. If boundaries are the worry, add a standard rule "a product's feature never imports another product's feature" (0.5–1 day plus a decision).

### Permissions are already granular where the template reaches; split the old coarse verbs

The ask assumes CRUD permissions are missing. They aren't, for the template path. `test-crud` has read, create, update, publish and delete, and `scripts/new-feature.ts:281-296` gives every generated feature the four verbs. The role editor, matrix and custom roles already exist (`role`, `role_permission`, `user_role`; 0094–0097), and so does the no-escalation rule. **The gaps are the hand-built sections:**

| Resource | Verb today | What it covers | Split to |
|---|---|---|---|
| portfolio | `write` | **24 functions**: create, update, delete and reorder of experience, skills, steps, testimonials, profile, projects, posts | `create`/`update`/`delete`, or per-entity (`portfolio-posts:*`) if a "blog editor" role is wanted |
| media | `write` | upload, describe, delete | `upload`/`update`/`delete` |
| messages | `manage` | archive, unarchive, delete | `archive`/`delete` |
| roles | `manage` | create, rename, delete a role and edit the matrix | `create`/`update`/`delete`/`grant` (0096 rules stay on top) |
| taskline / marquee | `configure` | 22 / 12 functions | per area, only if a real role needs it |

**The trap:** stored grants of a removed string become inert. A rename without a data migration *silently revokes* access from custom roles. Each split ships a new migration that `INSERT … SELECT`s the new strings for every role holding the old one. It also touches `PERMISSION_CATALOG`, `labels.ts`, both message files, the `GUARDED_FUNCTIONS` rows, the `<Can>`/route sites and a decision. Portfolio alone is 0.5–1 day; the full set is 2–3 times that.

Optional extras:

- An `:own` scope (`update-own`, `delete-own`). The service checks `createdBy` after loading the row, as Taskline's comments already do. The costliest part is per-row `canEdit` in lists.
- Seeded Editor, Viewer and Moderator roles by migration.
- A structured `authz.denied` `log()` line at refusal (not an audit row).
- Fix the non-catalog `projects:update` example in `src/components/crud/record-link.tsx:21`.

Don't add `export` or `bulk-delete` permissions without a real role that needs them, per OWASP's least-privilege advice ([OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)). **Don't adopt Better Auth's access control.** Its admin-plugin roles are static code ([admin plugin](https://www.better-auth.com/docs/plugins/admin)), and database roles need the organization plugin ([organization plugin](https://www.better-auth.com/docs/plugins/organization)). That is exactly why 0094 rejected it. Products keep their relationship-based resolvers (0204). Two optional additions there: a Kharcha group setting "only the payer or owner edits or deletes", as a `sourceCan` rule (today any member can edit any group expense), and a Taskline "contributor" level between comment and edit.

### Finishing the PWA means a real caching worker, not more manifests

Another assumption to correct: **the apps are already installable from the browser menu.** The root and four product manifests exist in en and ne (0208), and Chrome dropped the service-worker requirement for menu install in Chrome 108/112 ([Chrome blog](https://developer.chrome.com/blog/update-install-criteria)). On iOS 26, any Home Screen site opens as a web app ([WebKit, Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/)). What's missing is everything else.

**The install prompt and `beforeinstallprompt` still require a `fetch` handler** (same Chrome source). The Taskline and Kharcha workers are push-only and return 404 without VAPID keys. Nothing caches, a reload offline shows the browser's error page, and there is no update flow. Do not ship a no-op fetch handler: Chrome names that as gaming the criteria. Lighthouse no longer has a PWA category, so tests must be unit and e2e ([Lighthouse releases](https://www.github.com/GoogleChrome/lighthouse/releases)).

Manifest gaps:

- The root manifest has no `id`.
- `/apps` has no manifest, so installing from there installs "the portfolio".
- The `/ne` manifest shares an `id` with en but has a different `scope`: an installed app leaves its scope on a language switch. Decide this first.
- Root colours don't match the page's `theme-color`.
- No manifest has `screenshots`, `shortcuts` or `launch_handler`.

Use a hand-written worker served by a Nitro route, the repo's current pattern, plus a small Vite plugin that writes this deploy's hashed asset list and build id into a virtual module. vite-plugin-pwa has reported incompatibilities with Start production builds ([Answer Overflow](https://www.answeroverflow.com/m/1360370134887174316)).

What the worker does:

- Precaches the shell plus a per-locale offline page, and uses network-first for documents.
- Caches only an allow-list of GET `/_serverFn/` reads, in session-keyed caches wiped on sign-out. Never caches POSTs or cross-origin requests.
- Uses versioned caches, and replaces the unconditional `skipWaiting` with a "New version — Reload" toast.
- Is served at both `/app/<p>/sw.js` and `/ne/app/<p>/sw.js`, because a scope is a path prefix.
- Stays off root scope, which Monetag owns (0380).

Scope by product: Kharcha and Taskline first, Chaal for offline local play (engine, pieces and sounds), a new `/apps` worker, no worker on the portfolio or Marquee. **About 7–9 days** buys an honest install prompt: decision, asset list, worker, offline page, registration after idle, update toast. The full P1–P11 plan, with install UI, screenshots and shortcuts, Chaal precache, offline reads and e2e (`setOffline` reload in en and ne, CDP installability), is about 14–19 days.

Reload-safe offline writes are a later 5–8 days and safe for **creates only**. Client UUIDv7 plus `insertOnce` already makes a replay harmless, so Kharcha expense and payment entry is the target. Edits would lose the in-memory version chain on reload. The notes disagree on how: one proposes `@tanstack/offline-transactions` ([guide](https://tanstack.com/db/latest/docs/guides/offline-transactions)); the other notes it would be a second write path beside `useCrudMutation`, which the standard forbids. **Extend the engine with an IndexedDB outbox and copy the library's Web Locks leader election.** If you adopt the library instead, that needs a decision superseding 0304's alternative. The notes also disagree on the library's current version (1.0.53 vs 1.2.1); check before adopting.

## Most feature ideas already ship; the remaining UX and DX gaps are narrow

Already there, so don't propose them:

- **Kharcha:** recurring expenses, budgets with alerts, insights and statements, CSV import/export, saved searches, the Gemini receipt reader, settle-up with simplify debts and a pay note.
- **Taskline:** saved views, CSV, recurring tasks, automations, templates, AI summarize and suggest subtasks.
- **Chaal:** daily puzzle, analysis board, PGN/FEN, replay with blunder marks.
- **Portfolio:** "Ask" with suggestions.
- **Apps:** Notes sharing, Links QR, Forms CSV.
- **Marquee:** watch party.

What remains:

| Pri | Addition | Effort | Note |
|---|---|---|---|
| High | Portfolio "view source" links per product (folder, guide, decision) once public | S | The owner supplies the GitHub URL; `portfolio.md:65` still has a placeholder (never invent) |
| High | README showcase: product screenshots (reuse `pnpm portfolio:screens`), one short GIF, the live URL, CI/Security/license badges; rename `package.json` `"name": "start-template"` | S | The README has 288 lines and no image, badge or live URL |
| High | Kharcha payment QR on settle-up: the user saves their wallet QR payload; the dialog renders it with `uqr` (already a dependency), optionally injecting amount tag 54 and recomputing CRC-16 for NepalQR/EMVCo codes | M | Payload spec from [NCHL](https://doc.connectips.com/docs/NepalPAY-QR/NEPALPAY%20API%20Specification/QR%20Code%20Specification). Display-only, because "no money moves through Kharcha". Personal (P2P) codes aren't covered by the spec: test with real codes before injecting amounts |
| Med | Bikram Sambat dates for `ne`: a formatter beside `src/lib/i18n/intl.ts` and a BS grid in `localized-calendar.tsx`; move the reader's private conversion onto it | M–L | Candidates `nepali-date-pro-max` 3.0.0 ([npm](https://registry.npmjs.org/nepali-date-pro-max/latest)) or `@remotemerge/nepali-date-converter` ([npm](https://registry.npmjs.org/@remotemerge/nepali-date-converter)); check react-day-picker custom-calendar support with context7 |
| Med | Text size and reduce-motion preferences for all signed-in users, as `<html>` data attributes beside `data-density` | S–M | Today the preferences are theme, accent, radius and density, admin only |
| Med | Taskline natural-language quick add ("Fix login @asha #bug due fri p1"), deterministic parser | M | Optional Gemini fallback behind `startAiCall` |
| Med | CONTRIBUTING.md (Windows path length, `pnpm diagnose` first), issue and PR templates, social preview from `pnpm portfolio:og` | S | |
| Med | PR bundle-diff comment: `check-bundle.ts` emits JSON per page on base and head, posted with `gh pr comment --edit-last` | S–M | Never run fork code under `pull_request_target` with write tokens |
| Low | Devcontainer for Codespaces; `pnpm ci:status`; `pnpm clean` (ask the owner per directory: `.impeccable` 75 MB, `coverage` 48 MB, `storybook-static` 28 MB) | S each | |
| Low | Chaal "learn from your mistakes" from the blunders `replay.ts` marks; Notes and Habits export | M / S | |

Not recommended: Khalti or eSewa checkout. Both are merchant gateways that move money ([Khalti](https://docs.khalti.com/khalti-epayment), [eSewa](https://developer.esewa.com.np/pages/Epay-V2)), against Kharcha's design.

---

## Revert when the repo goes public (checklist)

This part stands alone. Only two commits changed code for the private repository: **3003730 (decision 0416)** and **6193c10 (decision 0417)**. The revert is a **new decision 0418** that supersedes both. Leave 0416 and 0417 unedited (NEVER 10). Under the "Plan always" rule, write the plan in `docs/PLAN.md` first. `docs/PLAN.md:45` already asks to be told when the repo goes public.

### A. Before the flip: safety checks

| # | Check | Why / how |
|---|---|---|
| A1 | **Decide on the old PR-ref history.** `refs/pull/1-11/head` (closed Dependabot PRs) point into the pre-2026-12-07 history (root `bce4c8a`, up to 56 commits). That history holds **133 files not on `main`**: 99 under `docs/history/`, 20 under `scripts/audit/`, 5 codemods, `docs/roadmap.md`, `src/instrument.server.ts` and others | A force push can't touch `refs/pull/*`, and old commits stay reachable by hash ([GitHub: removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)). Options: accept them (they are audit records), ask GitHub Support to remove them, or recreate the repo from `main`, which loses PRs, issues, Actions history and settings |
| A2 | **Run gitleaks over a mirror that includes the PR refs** | The CI job scans only `main`. Run: `git clone --mirror <remote> m && cd m && git fetch origin '+refs/pull/*/head:refs/pull/*/head' && gitleaks git --redact --log-opts="--all" .` The audit's regex pass found only made-up values, but it was a weaker substitute because gitleaks wasn't installed. Also note that `e2e/harness/server.ts:121,137,141` holds made-up `e2e-` secrets outside the `.gitleaks.toml` allowlist |
| A3 | **Past run logs and the 137 artifacts become public** | Delete artifacts you don't want public (nightly `.data/gates/` reports). Review logs: `marquee-probe.yml:47` prints `MARQUEE_PROBE_URL` in clear, and `docker.yml` prints `VITE_*` build args. Masked secrets show as `***` |
| A4 | **ghcr package visibility** | A linked package inherits access but not visibility, and **a public package can never go private again** ([package visibility](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility)). Decide deliberately; `deployment.md:84` offers either a `read:packages` token on the VPS or a public package |
| A5 | **Personal data** | Confirm `scripts/lib/portfolio-data/profile.ts:14` (a personal webmail address) is meant to be public. Every commit's author email is that address, and only a history rewrite changes it: turn on "keep my email private" with a noreply address for future commits |
| A6 | **Untracked folders** | `research_notes/` and `reports/` (this file) are untracked and not in `.gitignore`, which ignores only `reports/mutation`. Ignore or remove them before any `git add -A` |
| A7 | **Fix or justify the 8 CodeQL findings** | From the last Security run: `src/features/kharcha/spend/lib/query/print.ts:18` and `suggest.ts:27` (js/bad-tag-filter); `src/components/forms/fields/localized-fields.tsx:151` (js/incomplete-multi-character-sanitization); `e2e/flows/marquee.spec.ts:345` (js/identity-replacement); `e2e/harness/build-hash.ts:53` and `scripts/setup-local.ts:38` (js/file-system-race); `src/features/chaal/analysis/lib/import.ts:24` and `tests/unit/env.test.ts:233` (js/regex/missing-regexp-anchor). Otherwise they appear as open public alerts at once |

### B. The order on the day

Do the steps strictly in this order. Pushing the revert before the flip fails twice: the CodeQL upload fails again with "Code scanning is not enabled for this repository" (0417's error), and the Lighthouse floors fail on 2-vCPU runners.

1. Finish A1–A7.
2. Flip the repository to public.
3. Enable the following settings. **Private vulnerability reporting** is needed because `SECURITY.md:5` links to `../../security/advisories/new`, and that form exists only when it is on; today it is `{"enabled": false}` ([configure PVR](https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository)). Also enable **Dependabot alerts and security updates** (both off today), confirm the **dependency graph** is on (dependency review needs it: [about dependency review](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review)), and optionally non-provider secret patterns. Secret scanning and push protection are already on.
4. Under Actions → General, keep fork-PR approval for first-time contributors (or choose all external contributors) and keep workflow permissions on read ([Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)).
5. Push the revert (section C) with decision 0418 and `pnpm docs:index`.
6. Confirm Code scanning shows the uploaded analysis. **Keep CodeQL default setup off**, because it blocks SARIF uploads from an advanced workflow ([troubleshoot SARIF](https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/troubleshoot-sarif-uploads/default-setup-enabled)).
7. Add a ruleset on `main`: block force pushes and deletion, and require the CI and Security checks. Rulesets are free on public repos ([rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets)). **Add yourself as a bypass actor**, or the rule blocks the owner's own commits on main.
8. Optional: turn off the wiki and turn on auto-delete of head branches. Add CODEOWNERS only if a ruleset requires code-owner review.
9. Watch the first CI, Security and Nightly runs: G32 without the margin, the CodeQL upload, dependency review on Dependabot PR #12, and the nightly artifact uploads. Usage recalculates every 6–12 hours, so the quota error may linger briefly. No doc states outright that artifact storage is free for public repos, so confirm it on the first nightly.

### C. File-by-file revert

| # | File:line (now) | Now | Change to | From |
|---|---|---|---|---|
| C1 | `.github/workflows/security.yml:95-97` | comment "A private personal repo has no code scanning…" + `security-events: read` | `# The findings go to the repository's Security tab.` + `security-events: write` (required for all advanced setups: [codeql-action README](https://github.com/github/codeql-action/blob/main/README.md)) | 6193c10 |
| C2 | `security.yml:98-99` | `# In a private repo the analyze step reads its own workflow run (0416).` + `actions: read` | **Recommended: keep `actions: read` with a neutral comment.** The starter workflow marks it "only required for workflows in private repositories" ([starter codeql.yml](https://raw.githubusercontent.com/actions/starter-workflows/main/code-scanning/codeql.yml)); it is harmless when public and protects a later switch back. An exact revert deletes both lines | 3003730 |
| C3 | `security.yml:116-117` | `upload: never` / `output: codeql-results` | Delete `upload: never`. Keep `output:` only with G30 option (b) | 6193c10 |
| C4 | `security.yml:118-125` | "Fail on findings" step (jq count, `test "$count" -eq 0`) | Depends on the **G30 decision** below | 6193c10 |
| C5 | `security.yml:126-131` | `upload-artifact` of `codeql-results/` on failure | Delete (the SARIF lives in the Security tab) | 6193c10 |
| C6 | `scripts/gates/lighthouse.ts:39-44` | JSDoc + `const CI_MOBILE_MARGIN = process.env.CI ? 5 : 0;` | Delete the block | 3003730 |
| C7 | `scripts/gates/lighthouse.ts:166-169` | `"categories:performance": ["error", { minScore: (page.performance[device] - (device === "mobile" ? CI_MOBILE_MARGIN : 0)) / 100 }]` | `"categories:performance": ["error", { minScore: page.performance[device] / 100 }],` | 3003730 |
| C8 | `scripts/gates/registry.ts:296` (G30) | `how: { ciOnly: "CodeQL in security.yml, failing on any finding (0417)" }` | `how: { ciOnly: "GitHub's code scanning (security.yml)" }`, plus `(0418)` if G30's behaviour changes | 6193c10 |
| C9 | `docs/guides/testing.md:16` (G32 row) | "…set on (0413); in CI every phone floor is 5 points lower, for the private repository's 2-vCPU runner (0416). `LHCI_RUNS`…" | Drop the clause from "; in CI" through "(0416)" | 3003730 |
| C10 | `docs/guides/testing.md:80` (G30 row) | "CodeQL (`security-extended`; the private repo uploads nothing, any finding fails the job and its SARIF is the run's artifact, 0417)" | "CodeQL (`security-extended`, findings in the Security tab, 0418)" | 6193c10 |
| C11 | `docs/decisions/10-after-the-plan.md` (append after line 557) | last entry is 0417 | New `## 0418: The repository public again: CodeQL uploads, phone floors as measured`, with Date, Decision, Why (public runners are 4 vCPU/16 GB vs 2 vCPU/8 GB private, per [runner reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners); code scanning and dependency review are free on public repos) and Alternatives | new |
| C12 | `docs/decisions/README.md` | index ends at 0417 | `pnpm docs:index` (a test fails if the index is behind) | new |
| C13 | `docs/guides/security.md:129-134` | already says "findings in the repository's Security tab" | No CodeQL change. Add private vulnerability reporting, Dependabot alerts and the ruleset (MUST 11) | — |

**The G30 decision the owner must make in 0418.** An exact revert makes G30 stop failing on findings. Pick one:

- **(a) Exact revert.** Upload, no in-job check. The findings become Security-tab alerts, and G30 no longer blocks anything by itself.
- **(b) Upload and keep the check.** Keep `output:` and the "Fail on findings" step, drop `upload: never`. G30 stays a hard gate, but a false positive must be excluded with `query-filters` in a CodeQL config, because a Security-tab dismissal doesn't change the SARIF.
- **(c) Upload, drop the check, and require code-scanning results in the `main` ruleset.** Whether a Free public repo's ruleset can require code-scanning results was not verified.

(b) or (c) keeps "a gate means a failure" true. **(b) is the safest choice that is fully verified.**

**On `CI_MOBILE_MARGIN`.** 0416 recorded phone scores of 0.87–0.88 against 0.90, and 0.94 against 0.95, on 2-vCPU runners. 0413's calibration held on 4-vCPU runners before the switch, so the margin should be unnecessary once public. If G32 still fails in the first runs, do not bring the margin back. The fixes are the CSS split, the font preloads and the entry trims in the performance section, and anything else needs its own new decision.

**Worth doing in the same plan.** Change the nightly uploads to `if: failure()` with shorter retention (needs its own decision), so a future switch back to private doesn't hit the 500 MB quota within days. Two failures are unrelated to visibility: the Docker deploy step (`COOLIFY_WEBHOOK` points to a host that doesn't resolve, `docs/PLAN.md:40`) and the Marquee probe's HTTP 402.

## Conclusion

The audit corrects the premise behind most requests. Granular CRUD permissions, installability, lazy observability, a role editor and most product features already exist. The repo's real debt sits where its 44 gates don't reach: the deploy trigger, restores, cron liveness, the image supply chain and the GitHub settings that only matter once the repo is public. Fixing those is about a week of small tasks, and it should come before `/learn` or the PWA. A public repo invites outside eyes on exactly those seams.

The two large builds share a constraint: the 0.1 kB of entry headroom. The PWA registration helper and the `/learn` islands must both stay lazy, and trimming 10–20 kB from the entry first gives both room. One plan order fits all of this: P1 pipeline fixes and the going-public checklist, then entry and CSS trims, then the permission splits, then `/learn` phase 1, then the PWA install slice. That order reverses the usual instinct to start with features, and it is the order that keeps "every gate green" honest.
