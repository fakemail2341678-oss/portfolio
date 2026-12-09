# Plan: the codebase audit of 2026-12-09

The previous plan (G9 on a root commit, Tasks 1–5, all done) is in git (`git show 6193c10:docs/PLAN.md`). It left one item open, now Part B: tell Claude when the repository goes public, so that the upload comes back and 0416 can be undone.

This plan comes from the audit of 2026-12-09 (Part K from the SEO research of the same day). The full report is `reports/Codebase improvement audit.md` and the notes are in `research_notes/Codebase improvement audit/`; both stay local and git-ignored (Task 1). The audit found the feature code mature. The risks are in the pipeline and operations, and the entry bundle has 0.1 kB of headroom (299.9 of 300 kB gzip). The order below follows that: pipeline first, then the going-public checklist, then the entry and CSS trims, then permissions, `/learn`, the PWA, features and tools. Part J (Chaal's own voice) depends on nothing else and can run whenever the owner wants.

Each task runs the usual way: verify the session effort, check that `main` is clean, do only that task, run the cheap checks, move the docs (the guide and a decision for any non-obvious choice), write the "Done" summary here, and commit on `main`. Tasks marked **owner** need the owner to act on a live service or on GitHub. For those, Claude prepares the scripts and the step-by-step instructions and checks the result afterwards.

## The owner's choices (2026-12-09)

**Going public**
- **Old history:** `refs/pull/1-11/head` points into the history from before 2026-12-07, which has 133 files not on `main`. Scan it with gitleaks over a mirror that includes `refs/pull/*`. If the scan is clean, accept the history as it is: no Support ticket and no new repository.
- **G30 after the revert, option (b):** CodeQL uploads to the Security tab again, and the job still fails on any finding. A false positive is excluded with `query-filters` in a CodeQL config file, not by dismissing the alert in the UI.
- **The ghcr image stays private.** The VPS pulls it with a `read:packages` token.
- **The contact email stays as it is** in `scripts/lib/portfolio-data/profile.ts`. Commits keep the current author email (changed at Task 1: no noreply address).
- **The research files are git-ignored:** `research_notes/` and `reports/`.

**CI and operations**
- **Deploys wait for green CI** through `workflow_run` on the CI workflow, with `conclusion == 'success'`, on `main`.
- **No PR path filtering.** Every run keeps running every suite.
- **Live-server steps:** Claude prepares them and the owner carries them out. That covers admin 2FA on Coolify, an outside uptime monitor, the backup-restore drill and the `COOLIFY_WEBHOOK` URL.

**Features**
- **`/learn` is a public course at `/learn`.** `/dev/examples` stays dev-only. This needs a decision that supersedes 0316's dev-only build and 0386's one-page shape.
- **Permissions:**
  - `portfolio:write` splits into `portfolio:create`, `portfolio:update` and `portfolio:delete`.
  - `media`, `messages` and `roles` split too.
  - Also in scope: an own-records scope, seeded default roles, a Kharcha "only the payer or the owner edits or deletes" setting, and a Taskline contributor level.
- **Offline writes:** an IndexedDB outbox inside the existing write engine (`useCrudMutation`), for Kharcha creates only. Not `@tanstack/offline-transactions`.
- **UX:** view-source links, Bikram Sambat dates, text size and reduce-motion preferences, Taskline quick add, a Chaal mistakes trainer, export for Notes and Habits, and a README showcase.
- **DX:** `pnpm dev:pg`, a PR bundle-size comment, `pnpm ci:status` and `pnpm clean`, and a devcontainer.
- **`zod/mini` for search schemas only if the measurement shows it is worth it** (Task 19), and with a decision under MUST 7.

**Not planned (owner's choices)**
- Kharcha payment QR.
- PR path filtering.
- A monorepo.
- Majors before they are stable: nitro 3, drizzle 1.0 (its `drizzle-kit up` rewrites shipped migrations), TanStack DB 1.0, Babel 8 and Sentry 12.
- Replacing `uuid`, since `newId()` needs UUIDv7 in the browser.
- Splitting `messages/*.json` per product, since the inlang save path would duplicate every key.
- Khalti or eSewa checkout.
- Splitting `taskline:configure` and `marquee:configure` until a real role needs it.

## Status

**The owner's live steps wait until every other task is done (owner, 2026-12-09).** Then the owner asks, and Claude lists every step on GitHub and Coolify in order: Task 13's five steps, Task 9's first drill, Task 12's secret, the backup drill's settings (bucket and prefix as secrets), then Tasks 15, 16 and 17, then Part K's live steps. Part K's live steps, in order:
1. View source on the live `/` and `/ne/` and check that every canonical, hreflang and `og:image` URL uses the final `https://` origin (`VITE_SITE_URL` in the Coolify build). Check that the proxy redirects HTTP to HTTPS and www to the bare domain with 301s.
2. Verify the domain in Google Search Console as a DNS property. Import it into Bing Webmaster Tools. Submit `/sitemap.xml` in both.
3. Enter the real GitHub and LinkedIn URLs in the admin. Check the live `sameAs` values.
4. Give GitHub, LinkedIn and dev.to the same name, bio and location, each linking to the site. Point each showcase repository's website field at its `/work/<slug>` page.
5. Review the Nepali text of the indexed pages.
6. Compare `/sitemap.xml` on two days to see whether Marquee's `lastmod` dates move.
7. Count AI and search bots in the server logs, by user agent, to check that no host or firewall blocks them.
8. Journal posts on problems this repository solved, cross-posted with `canonical_url`. These are the owner's to write. Task 16 waits too: it turns CodeQL's upload back on, which fails on a private repository. Until then the domain answers 402 (Task 13).

### Part A: pipeline and operations

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | `.gitignore`: add `/research_notes/` and `/reports/` (`reports/mutation` is already ignored). **Owner:** give the GitHub noreply address, then set `git config user.email` for this repo | low | none | done |
| 2 | `docker.yml` runs on `workflow_run` of CI with `conclusion == 'success'` on `main`, keeping manual dispatch; `deployment.md`; a decision | medium | context7 | done |
| 3 | `nightly.yml` and `mutation.yml` upload only `if: failure()`, kept 5 days; check that a failed scheduled run notifies the owner, and add a notice step if it doesn't; a decision | low | none | done |
| 4 | CI builds e2e once: a `build-e2e` job saves the `.output` cache, and the 5 e2e shards and the gate-matrix jobs restore it with `needs:` (`actions/cache/restore`); `e2e/harness/build-hash.ts` stays as the safety net; a decision | high | context7 | done |
| 5 | Image supply chain: a Trivy scan (pinned by SHA) on `portfolio-smoke:ci` before the push; `sbom: true` and `provenance: mode=max` on the push build; base images pinned by digest in the `Dockerfile`; the Docker ecosystem in `dependabot.yml`; a decision | medium | context7 | done |
| 6 | `defineCron` (`src/server/http/cron.ts`) wraps each job in `Sentry.withMonitor(slug, fn, { schedule, checkinMargin, maxRuntime })`; observability.md; tests | medium | context7 | done |
| 7 | `pnpm-workspace.yaml`: `minimumReleaseAge: 1440` and `trustPolicy: no-downgrade` (after confirming that pnpm 10.33 supports both); security.md; a decision | low | context7 | done |
| 8 | Fix or justify the 8 CodeQL findings (see Done) | medium | none | done |
| 8b | The other 20 CodeQL findings of the same run (listed below; found at Task 8): reshape the code where it can be, then a filter for what can't, as the owner chooses; the CodeQL config file moves here from Task 16 if a filter is needed | medium | context7 | done |
| 9 | Backup restore: a monthly workflow that downloads the newest dump, `pg_restore`s it into `postgres:17`, runs `db:migrate` as a no-op and compares row counts. **Owner:** runs the first drill from the guide; `deployment.md` is then corrected; a decision | high | context7 | done (owner's drill pending) |
| 10 | Graceful shutdown: test `docker stop` during a slow request on the built image; add a Nitro `close` hook if requests don't drain; deployment.md | medium | context7 | done |
| 11 | Flake tracking: the gates summary lists the e2e tests that passed only on retry (`status: "flaky"`); testing.md | medium | none | done |
| 12 | A weekly contract check of the Lichess and TMDB fixtures: re-record into a temporary folder, parse with the Zod schemas, diff against the committed fixtures; a workflow like `marquee-probe.yml`; chaal.md and marquee.md | medium | none | done (owner's secret pending) |
| 13 | **Owner** live steps, from prepared instructions: `AUTH_REQUIRE_ADMIN_2FA=true` on Coolify, an outside uptime monitor on `GET /api/health`, the full `COOLIFY_WEBHOOK` URL, and the Marquee probe's HTTP 402. Claude adds a rollback and Vercel-failover runbook to `deployment.md` and checks each step afterwards | medium | none | done (owner's steps pending) |

### Part B: going public (after Tasks 8 and 8b)

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 14 | Checks before the flip: gitleaks over a mirror with `refs/pull/*` (install gitleaks through `pnpm tools:install` or by hand); a list of the artifacts and log lines that would become public (`marquee-probe.yml:47` prints `MARQUEE_PROBE_URL`); the made-up `e2e-` secrets in `e2e/harness/server.ts:121,137,141` added to the `.gitleaks.toml` allowlist. Report to the owner | medium | none | done |
| 15 | **Owner:** delete the unwanted artifacts, make the repository public, turn on private vulnerability reporting and Dependabot alerts and security updates, confirm the dependency graph is on, and keep Actions fork-PR approval and read permissions. Leave CodeQL default setup off | low | none | deferred to the end |
| 16 | The revert (C1–C13 of the report): in `security.yml`, `security-events: write`, `actions: read` kept with a neutral comment, no `upload: never`, the "Fail on findings" step kept (option b), and the SARIF artifact step removed; the CodeQL config with `query-filters` kept (made at Task 8b); `lighthouse.ts` without `CI_MOBILE_MARGIN`; the G30 text in `registry.ts`; `testing.md` lines 16 and 80; `security.md` with the new settings; a decision (the next free number); `pnpm docs:index` | medium | context7 | deferred to the end |
| 17 | **Owner:** a ruleset on `main` (no force push or deletion, CI and Security required, the owner as a bypass actor). Claude watches the first CI, Security and Nightly runs: G32 at full floors, the CodeQL upload, dependency review, the nightly uploads. If G32 fails, the fix is Part C, not the margin | low | none | deferred to the end |

### Part C: performance and dependencies

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 18 | A source-mapped production build: the size of every module in the entry chunk, recorded here; it decides the order of Task 19's cuts | medium | none | done |
| 19 | Entry trims: the root `ErrorPage` and `NotFoundPage` behind inline `lazy()` wrappers; Radix menu content mounted on first open; `web-vitals` and `scrub.ts` loaded with analytics after consent; the TanStack DB chunk deferred to the first write on the Chaal and Marquee landings; `zod/mini` for search schemas only if Task 18 shows Zod is still large, with a decision; the budget in `check-bundle.ts` noted | high | context7 | done |
| 20 | CSS per product: `himal.css`, `marquee.css`, `chaal.css` and `kharcha.css` move from `app.css` into each section layout's `head()`, keeping the strip-demo markers; design-system.md; a decision | high | none | done |
| 21 | Fonts: preload only the face that paints the LCP text (`/ne` preloads 4 today); instance Anek's Latin face at `wdth` 125 with `fonttools` and drop `@fontsource-variable/anek-devanagari` if the OFL allows; narrow Noto Sans Devanagari's weight range; one `fontPreload()` in `src/lib/fonts.ts` for the four product `fonts.ts` files; i18n.md | medium | none | done |
| 22 | Marquee's landing (local Lighthouse 0.79): preload the hero poster from `head()` and cap the rows below the fold | medium | none | done |
| 23 | Query batching for the Kharcha friend and group thread pages (55–64 queries), then their budgets in `e2e/support/pages.ts` lowered | high | none | done |
| 24 | Query batching for the Taskline project and task pages (30–42 queries), then their budgets lowered | high | none | done |
| 25 | Patch updates once there is headroom (Sentry 11.24, posthog-js, Fontsource, better-auth, TanStack, Storybook, inlang); the bundle budget checked | low | none | done |

### Part D: code quality

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 26 | Split `src/server/chaal/lichess/schemas.ts` (2,046 lines) along its banners into `schemas/*.ts` | medium | none | done |
| 27 | Split `src/server/taskline/sandbox.ts` (965 lines) into seeding and claiming; the claim and merge code gets its own access tests | medium | none | done |
| 28 | Split `split-dialog.tsx`, `online-play-panel.tsx` and `task-panel.tsx` by sub-component; pure helpers move to `lib/` with unit tests | medium | none | todo |
| 29 | Standard rules: a file-size limit with an allowlist that only shrinks, and "a product's feature never imports another product's feature"; conventions.md; a decision | medium | none | todo |
| 30 | The user's own security events (password, 2FA, passkey, email, linking and unlinking an account) in the audit log; a privacy decision is asked at task start | medium | none | todo |
| 31 | Coverage floors in `vitest.config.ts` raised to actual coverage minus a margin | low | none | todo |

### Part E: permissions

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 32 | `portfolio:write` becomes `portfolio:create`, `portfolio:update` and `portfolio:delete` across 24 functions; a data migration grants the new names to every role that holds the old one; `PERMISSION_CATALOG`, labels, both message files, `GUARDED_FUNCTIONS`, `<Can>` and route guards; rbac.md; a decision | high | none | todo |
| 33 | The same split for `media:write` (upload, update, delete), `messages:manage` (archive, delete) and `roles:manage` (create, update, delete, grant; the 0096 rules stay), each with its data migration | high | none | todo |
| 34 | Seeded Editor, Viewer and Moderator roles by migration; an `authz.denied` `log()` line on refusal; the `projects:update` example in `record-link.tsx:21` fixed | medium | none | todo |
| 35 | The own-records scope: `<resource>:update-own` and `delete-own`, a middleware that accepts any of several permissions, the `createdBy` check in services, and a per-row `canEdit` from the server for lists; first on Test CRUD (the template), then generated by `pnpm new:feature`; a decision | xhigh | none | todo |
| 36 | Kharcha: a group setting "only the payer or the owner edits or deletes" (a `sourceCan` rule), a migration, the access tests; kharcha.md | high | none | todo |
| 37 | Taskline: a contributor level between comment and edit; a migration, the access tests; taskline.md | high | none | todo |

### Part F: the public `/learn` course

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 38 | The engine: a decision superseding 0316 and 0386. A public `/learn` route with the data built in every production build; Shiki at build time sending tokens, rendered as React spans; line notes in `docs/learn/notes/*.md` keyed by region and anchor; drift tests (an anchor matching zero or several lines, a line without a note in a `lines: all` region); search rate-limited; English indexed, Nepali `noindex` until translated; `/dev/examples` stays dev-only | xhigh | context7, frontend-design | todo |
| 39 | Content phase 1: Start here, a request end to end, Test CRUD line by line (12–15 core files fully annotated) | high | none | todo |
| 40 | The exercises: quizzes, including "click the line" anchored to notes; progress in `localStorage` after hydration; the guided "Build Bookmarks" exercise from `pnpm new:feature`, checked step by step by `pnpm learn:check`, with the expected diffs generated from the templates | xhigh | frontend-design | todo |
| 41 | Content phase 2: every server-function pattern, data and state, the UI kit (one lesson per `src/components` folder), shared libs and hooks, one lesson per test suite with how to write one | high | none | todo |
| 42 | Content phase 3: the packages and the features of each used here (generated from the import index), the cross-cutting guides, the products as case studies (with layer markers for strip-demo), the standard; a glossary and a request-lifecycle SVG diagram | high | none | todo |

### Part G: the PWA

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 43 | A decision first, then the manifests: an `id` for the root manifest; a manifest for `/apps`; how a language switch behaves (the en and ne manifests share an `id` with different scopes; the owner chooses at task start); theme colours matched to the pages; `screenshots`, `shortcuts` and `launch_handler` | medium | context7 | todo |
| 44 | The caching worker: a Vite plugin writes each deploy's hashed asset list and build id; a hand-written worker served by Nitro at `/app/<p>/sw.js` and `/ne/app/<p>/sw.js` for Kharcha, Taskline, Chaal and `/apps` (none for the portfolio or Marquee); the shell precached; network-first pages; an offline page per locale; registration after idle; `worker-src` in the CSP; existing push handling kept | xhigh | context7 | todo |
| 45 | A "New version — Reload" toast in place of the unconditional `skipWaiting`; an install button on `beforeinstallprompt` | medium | frontend-design | todo |
| 46 | Chaal's engine, pieces and sounds precached for offline local play; an allow-list of cached GET reads in session-keyed caches, cleared on sign-out | high | none | todo |
| 47 | PWA tests (manifest and worker unit tests, e2e offline reloads in en and ne, an installability check through CDP) and the docs | high | none | todo |
| 48 | Kharcha offline creates: an IndexedDB outbox inside `useCrudMutation`, with Web Locks to pick one tab to send; creates only (UUIDv7 and `insertOnce` make a replay harmless); a decision | xhigh | context7 | todo |

### Part H: UX

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 49 | README showcase: product screenshots (`pnpm portfolio:screens`), one short GIF, the live URL, CI, Security and license badges; `CONTRIBUTING.md` (Windows path length, `pnpm diagnose` first); issue and PR templates; a social preview from `pnpm portfolio:og`; `package.json` renamed from `start-template` | medium | none | todo |
| 50 | View-source links on each portfolio project: its folder, guide and decision on the public repository (the URL from `git remote`); a field in the portfolio content; portfolio.md | medium | none | todo |
| 51 | Text size and reduce-motion preferences for every signed-in user, as `<html>` data attributes beside `data-density` | medium | frontend-design | todo |
| 52 | Bikram Sambat for `ne`: a formatter beside `src/lib/i18n/intl.ts` and a BS grid in `localized-calendar.tsx`; the Kharcha reader's own conversion moved onto it; the library chosen at task start (`nepali-date-pro-max` or `@remotemerge/nepali-date-converter`); i18n.md; a decision | high | context7 | todo |
| 53 | Taskline quick add: "Fix login @asha #bug due fri p1" through a rule-based parser, with an optional Gemini fallback behind `startAiCall` | high | none | todo |
| 54 | Chaal mistakes trainer: practice positions built from the blunders game replay already marks | high | none | todo |
| 55 | Export for Notes (Markdown) and Habits (CSV) | medium | none | todo |

### Part I: developer tools

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 56 | `pnpm dev:pg`: `scripts/lib/docker-db.ts` runs `postgres:17` on `127.0.0.1:54321` with a named volume, fsync on and `--memory=512m`; reuses `prepareDatabase` and the seed; stops the container on exit. PGlite stays the default. Updates to `diagnose`, `setup:local`, database.md, `/dev/learn` and `.env.example`; a decision amending 0155 | medium | none | todo |
| 57 | A PR bundle-size comment: `check-bundle.ts` writes JSON per page; CI runs it on base and head and posts the table with `gh pr comment --edit-last`; no fork code under `pull_request_target` | medium | context7 | todo |
| 58 | `pnpm ci:status` (the last run of each workflow and its failing step) and `pnpm clean` (deletes build and test leftovers, asking per folder); learn.md's script list | low | none | todo |
| 59 | A devcontainer for Codespaces and VS Code: Node 24, pnpm, and Docker-in-Docker for `dev:pg` | medium | context7 | todo |

### Part J: Chaal speaks as Chaal (owner's request, 2026-12-09)

Chaal shows "Lichess" in 218 message strings: about 59 in the admin (`chaal_admin_*`, the lab, the dashboard, the audit log, the admin keywords) and the rest across home, play, puzzles, players, watch, community, analysis, about, settings and errors. It also links to lichess.org in about 15 places. The owner wants it to read as Chaal everywhere, not as a Lichess adapter.

**The owner's choices (2026-12-09):**
- **Change it in all places,** the admin included.
- **UI and copy only.** Code, file, environment-variable and folder names stay as they are (`src/server/chaal/lichess/`, `lichess-links.ts`, `LICHESS_APP_TOKEN`), and so does the CLAUDE.md pitfall.

**Flagged by Claude, for the owner to settle at Task 60:** a few mentions may have to stay for honesty, or under Lichess's terms:
- **Connecting an account sends the user to lichess.org to sign in.** A "Connect" button that doesn't say which account would confuse them.
- **Online games, puzzles and follows are real actions on that account.**
- **The account and the data shared with it** have to be disclosed somewhere (the About page and privacy).
- **The "not affiliated" line** protects against a passing-off complaint.

Task 60 checks the terms and proposes the smallest set; the owner approves it before Task 61.

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 60 | Read the Lichess API terms and the OAuth flow, and list every string that must keep the name, with the reason for each; **owner** approves that keep-list. Choose the neutral words once (for example "Play online", "your chess account", "Live now", "Player name", "Open original game"), in English and Nepali | low | none | todo |
| 61 | Rewrite the visitor copy outside the keep-list: home, play (`chaal_online_*`, `chaal_quick_*`, `chaal_challenge_*`, `chaal_game_*`, `chaal_live_*`), puzzles, players and replay, watch, TV and broadcasts, tournaments, teams and studies, analysis, engine, explorer and import, errors, palette, menu, connection, settings and sign-in. Both message files; `pnpm i18n:translate` and then a review of the Nepali | high | none | todo |
| 62 | Links and visuals: the lichess.org links (`game/lib/lichess-links.ts`, `PlayerStrip`, the players page, the puzzle board, the TV channel, studies and "Save to study", the frame, settings) get neutral labels or go, as Task 60 decides; check for any Lichess logo, icon or colour; update the stories | medium | none | todo |
| 63 | The admin copy: `chaal_admin_*`, the lab, the dashboard's attention item, the admin keywords, and the audit action and target labels | medium | none | todo |
| 64 | The About page and SEO: `chaal_description`, `chaal_home_title` and `chaal_home_intro`, metas, OG text and JSON-LD rewritten; the About page keeps only the approved disclosure. A unit test fails when a new message mentions Lichess outside the keep-list. chaal.md gets a "Chaal speaks as Chaal" rule; a decision | medium | none | todo |

### Part K: SEO (owner's request, 2026-12-09)

This part comes from the SEO research of 2026-12-09. The full report is `reports/Portfolio SEO improvements.md` and the notes are in `research_notes/Portfolio SEO improvements/`; both are git-ignored. The technical base is already sound and tested: `seo()` with self-canonicals and reciprocal hreflang in both locales, `noindex` in the server HTML, the sitemap with hreflang, real 404s, 301s for moved Marquee addresses, and the bundle, layout-shift and Lighthouse gates. Leave those alone.

What is left is mostly about identity: who the site belongs to, the honesty of the Nepali pages, and steps on live services. More schema types, an `llms.txt` file or named AI-crawler groups in `robots.txt` would add little. Google's AI Overviews and AI Mode use the normal index and ignore `llms.txt`.

The live-only checks and the owner's SEO steps join the owner's live-steps list at the end (see Status), because the domain answers 402 until Task 13. This covers:
- Search Console and Bing Webmaster Tools;
- `VITE_SITE_URL` in the Coolify build;
- the real profile URLs;
- consistent bios across profiles;
- a review of the Nepali text;
- the owner's own journal writing.

Claude never writes the owner's content (see "Portfolio: keep Himal").

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 65 | Checks on a local production build (`pnpm build`, then start the build), reported here. Status and redirect of `/ne` vs `/ne/`, `/work/` and `/ne/work/`, with and without `Sec-Fetch-Dest: document`. A real 404 from `notFound()` on `/work/<missing>` and `/journal/<missing>`. Exactly one `<meta name="robots">` per page. The JSON-LD of `/`, `/about`, a `/work/<slug>`, a `/journal/<slug>` and a Marquee title pasted into Google's Rich Results Test (code mode), including whether the TMDB-sourced `AggregateRating` warns. Which portfolio rows lack Nepali text in the dev database. These checks decide whether Tasks 69, 70 and 71 are needed and how large they are | medium | none | todo |
| 66 | Structured data in `src/features/portfolio/lib/structured-data.ts`: `sameAs` keeps only https URLs and drops `example.com` and placeholder handles; every `author` and `creator` gets `name` and `url` beside the `@id` (BlogPosting, CreativeWork, CollectionPage, Blog: lines 78, 88, 115, 141); `BlogPosting` gets `image` and `dateModified`, and the journal head gets `article:modified_time`; `Person` gets `knowsLanguage` and an `address` locality and country, plus `alternateName` only if the owner gives the Devanagari name at task start (never guessed). Tests in `tests/unit/route-seo.test.ts`: the required fields (author name, article image), no placeholder URL in any JSON-LD; portfolio.md and seo.md | medium | none | todo |
| 67 | A sitemap parity test in `tests/server/sitemap.test.ts`: the sitemap's paths equal the `INDEXABLE` routes plus the published rows, so a new public page can't miss the sitemap | low | none | todo |
| 68 | Docs and decisions: `seo.md:83` (the sitemap also lists apps, Taskline, Kharcha, Chaal and Marquee) and `seo.md:69` (breadcrumbs: corrected, or made true by Task 72); a decision recording the AI-crawler stance (search, user and training agents all allowed under the one `*` group, no named groups, `llms.txt` not used) and pointing out that 0367 superseded 0349's "Kept: 307" line (0349 itself is not edited); `pnpm docs:index` | low | none | todo |
| 69 | Nepali pages that serve English (rows without Nepali main content, sized by Task 65): drop the `ne` hreflang pair on both URLs, leave the `ne` URL out of the sitemap, and either `noindex` it or point its canonical at English. Only one of the two: the owner chooses at task start. Touches `src/lib/seo.ts`, `src/routes/_site/work/$slug.tsx`, `src/routes/_site/journal/$slug.tsx`, `src/server/seo/sitemap.ts` and `src/server/portfolio/public.ts`; tests; portfolio.md and seo.md; a decision | high | none | todo |
| 70 | Locale and trailing-slash normalization: one 301/308 to the canonical form, only if Task 65 finds 307s, 404s or duplicate 200s (`project.inlang/paraglide.config.ts`, `src/server.ts`, `src/router.tsx`, `src/server/http/leading-slashes.ts`); `tests/unit/i18n-locale-routing.test.ts` and an e2e spec; i18n.md; a decision | medium | context7 | todo |
| 71 | Marquee: the title `lastmod` in `src/server/marquee/catalog/sitemap.ts:43` uses a time that moves only when the rendered fields change, or is left out (today it is the daily `refreshedAt`); Movie and TVSeries `inLanguage` is the film's original language, not `getLocale()` (`src/features/marquee/title/load.ts:68-107`); `AggregateRating` is kept or dropped as Task 65's Rich Results Test decides; marquee.md | medium | none | todo |
| 72 | Head details: `BreadcrumbList` on `/work/$slug`, `/journal/$slug` and Marquee titles through `src/lib/breadcrumbs.ts`; a descriptive `og:image:alt` (not the bare page title) and `og:image:type` in `src/lib/seo.ts`; `twitter:site` and `twitter:creator` only if the owner has an X handle; a `Content-Language` header per locale; tests; seo.md | medium | none | todo |
| 73 | A journal Atom feed: a route beside `src/routes/sitemap[.]xml.ts`, linked from the journal's head and named in `robots.txt` as a sitemap; `knip.json` if needed; tests; seo.md | medium | context7 | todo |
| 74 | IndexNow (Bing and Yandex; Google does not use it): a key route and a ping after commit when a project or post is published, through `createOutbound` and `deliverAfter`-style post-commit delivery; the key in `.env.example`, set on Coolify by the owner; tests; seo.md and deployment.md; a decision | medium | context7 | todo |
| 75 | The Lighthouse gate (`scripts/gates/lighthouse.ts:56-64`) also covers `/about`, a `/journal/$slug` and a Marquee title, with floors from a measured run; testing.md | low | none | todo |

## Done

**Task 1 (2026-12-09).** `.gitignore` ignores `/research_notes/` and `/reports/`, and the 9 research files committed in `eebce3c` were removed from the index (they stay on disk). The owner chose to keep them in history rather than rewrite `main`, so Task 14's list of what becomes public includes them. The owner also chose to keep the current commit email instead of a GitHub noreply address; `git config user.email` is unchanged.

**Task 2 (2026-12-09).** `docker.yml` runs on CI's `workflow_run` (`completed`, `main`) and builds only when the run succeeded, was a `push`, and came from this repository's `main`; it checks out and tags `workflow_run.head_sha`, since a `workflow_run` event's `GITHUB_SHA` is the default branch's tip. Manual dispatch is kept. Decision 0418 (taken here, so Task 16's decision takes the next free number); deployment.md and testing.md updated. Checked against the GitHub Actions docs (context7) and by parsing the YAML; the first real run happens on the next push to `main`.

**Task 3 (2026-12-09).** `nightly.yml` (the gate reports and the Firefox and WebKit Playwright reports) and `mutation.yml` upload their reports only `if: failure()`, kept 5 days. No notice step: the failed scheduled Nightly run of 2026-12-09 already reached the owner's GitHub notifications (`ci_activity`). Decision 0419; testing.md updated. Checked by parsing the YAML.

**Task 4 (2026-12-09).** A `build-e2e` job builds the harness's `.output` once (`node e2e/harness/build.ts`, new) and saves it under `e2e-build-<os>-<build hash>`; it computes the hash before installing and checks the cache with `lookup-only`, so an unchanged build installs nothing. The five e2e shards and the gate matrix `needs:` it and restore that key (G42 skips the restore: its image builds from the `Dockerfile`). `nightly.yml` uses the same key. The build moved from `server.ts` into `ensureBuild` in `build-hash.ts`, whose hash check stays as the safety net. Decision 0420; testing.md updated. Checked: the workflows parse with the expected `needs:`, typecheck, standard and knip pass, and `node e2e/harness/build.ts` built, stamped the hash `--hash` prints, and reused the build on a second run. The first real run is the next push.

**Task 5 (2026-12-09).** `docker.yml` scans the smoke-tested `portfolio-smoke:ci` with `aquasecurity/trivy-action` v0.36.0, pinned to commit `ed142fd` (its tags were force-pushed to a credential stealer on 2026-03-19, CVE-2026-33634), and fails on HIGH or CRITICAL with a released fix; the push build adds `sbom: true` and `provenance: mode=max`. The `Dockerfile` pins `node:24-bookworm-slim` and `node:24-alpine` by their index digests, written out instead of `ARG NODE_VERSION` so Dependabot can read them, and `dependabot.yml` gains the `docker` ecosystem (weekly, 7-day cooldown, Node majors ignored, one group). Decision 0421; deployment.md and testing.md updated. Checked against the build-push-action, Trivy and Dependabot docs (context7) and the action's `action.yaml` at the pinned commit, and by parsing the YAML. Not run locally (Docker was off and the build needs 8 GB): the first real scan is the next green push to `main`, and a fixable finding there will stop that deploy until a base digest or dependency moves.

**Task 6 (2026-12-09).** `defineCron` takes a required `schedule` (crontab, UTC) and runs each job inside `Sentry.withMonitor("cron-<name>", …)` with that schedule, `timezone: "Etc/UTC"`, `checkinMargin: 60` (Vercel Hobby fires anywhere in the hour) and `maxRuntime` = the lease (15). A failed step checks in as an error and the run still answers 500; a run skipped for the lease doesn't check in. The six cron routes name their schedules; `tests/server/cron.test.ts` gains six tests, one of them checking every route's schedule against `vercel.json`. Decision 0422; observability.md, routing-data.md, conventions.md and deployment.md updated. Checked against the Sentry, Vercel and Sentry pricing docs (context7) and `withMonitor`'s source in `@sentry/core` 11.23; the cron tests (13), typecheck, standard and knip pass. **Owner:** every Sentry plan includes one cron monitor; the other five need a pay-as-you-go budget ($0.78 a monitor a month). Nothing is sent without a DSN.

**Task 7 (2026-12-09).** `pnpm-workspace.yaml` sets `minimumReleaseAge: 1440` and `trustPolicy: no-downgrade` (pnpm 10.16 and 10.21; the repository pins 10.33.2, checked against the pnpm docs with context7). A full re-resolution (`pnpm install --lockfile-only --resolution-only`) failed once, on `solid-js@1.9.20` (via `@tanstack/react-query-devtools`): its 1.x line is still published by hand by the maintainer who published 1.9.19, and only 2.x uses trusted publishing, so `trustPolicyExclude` lists that exact version with its reason. The re-resolution then passed with the lockfile unchanged, and `pnpm install --frozen-lockfile` passes. Decision 0423; security.md updated.

**Task 8 (2026-12-09).** The eight listed CodeQL findings are fixed in the code, none filtered (decision 0424). Real: the Marquee redirect e2e test built a regular expression from a path without escaping it (now `endsWith`), and `setup:local` and `buildHash` checked a file with `existsSync` before using it (now `copyFileSync` with `COPYFILE_EXCL`, and one `statSync` with `throwIfNoEntry: false`). Reshaped false positives: Kharcha's query field names must start with a letter in `wordNeedsQuotes` and `FIELD_PREFIX` (same behaviour); the rich-text "Nepali missing" check calls `richTextPlainText`, the validator's own rule (so `&nbsp;` alone now counts as missing, as the validator already says); Chaal's import takes "address given" from the anchored match's group; the env test uses `toContain`. security.md updated. **Deviation:** the run had 28 findings, not 8; the other 20 are Task 8b, and Part B waits for it. Checked: typecheck, Biome, the standard, and the three affected unit files (107 tests). Not checked locally: CodeQL itself (no CLI here); the next Security run on a push confirms the eight are gone.

**Task 8b (2026-12-09).** Six of the 20 findings reshaped, fourteen filtered (decision 0425). Cloudinary upload signatures are SHA-256 (its docs: SHA-1 and SHA-256 are both accepted by default, checked with context7); the test vectors are Cloudinary's documented examples hashed with SHA-256. The e2e harness prints a failed route's error to its own output and answers 500 with the route only. `scripts/new-feature.ts` escapes each name it puts in a regular expression (`literal`). The owner chose `query-filters`: `.github/codeql/codeql-config.yml` excludes `js/file-access-to-http` and `js/http-to-file-access`, and `security.yml`'s CodeQL init reads it (`config-file`); nothing in `src/` uses `node:fs` (the only `readFile`s there read a browser `File` the user picked). security.md updated; Task 16's row now keeps the config. Checked: typecheck, Biome, the standard, the attachments server tests (15) and the generator tests (39), and both YAML files parse. Not checked locally: CodeQL itself; the next Security run on a push confirms zero findings.

**Task 9 (2026-12-09).** `.github/workflows/backup-drill.yml` (the 3rd of each month at 05:20 UTC, and on demand; skipped until `BACKUP_S3_BUCKET` is set) downloads the newest `.dmp` under `BACKUP_S3_PREFIX` with the runner's AWS CLI, restores it with `pg_restore --single-transaction --exit-on-error` inside a `postgres:17` service, runs `pnpm db:migrate` over it and over an empty database, and fails on a dump older than 36 hours, any restore error, any table or column that differs from the fresh database, or an empty `"user"`. Its summary lists the dump, the migrations and every table's row count. **Deviation:** it doesn't compare row counts with production (Coolify's database isn't reachable from GitHub, and the owner's choices keep production credentials out of Actions); that comparison is the owner's first drill, by hand. Decision 0426; deployment.md ("Backups": setup, the first drill, `DATABASE_URL_UNPOOLED` for a hand restore) and testing.md updated. Checked: the YAML parses; the four steps after the download ran locally against two `postgres:17` containers (a migrated copy with one user, dumped with `pg_dump -Fc`): restore, 0 migrations applied, schemas equal, counts listed; a dropped column and an empty `"user"` each failed the job. Not checked locally: the download step (no bucket here). Side effect: two local `db:migrate` runs went to the dev Neon database through `.env`'s `DATABASE_URL_UNPOOLED`; it already had all 71 migrations, so nothing changed. **Owner:** create the read-only bucket token, set the four variables and two secrets (deployment.md), run the workflow once and compare its counts with production; then Claude corrects the guide.

**Task 10 (2026-12-09).** Tested on the e2e build in `node:24-alpine` (the Dockerfile's runtime digest, `sh -c "exec node …"` as PID 1) with Postgres 17: a sign-in whose body trickled in over 3 s was in flight when `docker stop` ran. srvx (under Nitro 3) already traps SIGTERM and finished the request, but the keep-alive connection stayed open after its answer, so the drain ran its full 5 s and then cut it, and the pool's idle connections kept the process alive until 13 s: under Docker's default 10 s it was killed (exit 137). Fix: `src/server/plugins/shutdown.ts` marks answers `Connection: close` once a signal arrived, and Nitro's `close` hook runs `shutdown()` (`src/server/http/shutdown.ts`): it waits up to 3 s for `waitUntil` work (the eight call sites now import it from there; it still calls Vercel's), then ends the pool and flushes Sentry. Its state is on `globalThis`, as the build has two copies of `db/client`. After: the request answered 401, its connection closed at once, and the container exited 0 after 3.6 s. Decision 0427; deployment.md ("Stopping and redeploying"). Checked: typecheck, Biome, the standard, `tests/server/shutdown.test.ts` (4) and the Docker run above. Not checked: Coolify's own stop timeout (Docker's default assumed).

**Task 11 (2026-12-09).** `e2eResults` (`scripts/gates/groups.ts`) reads Playwright's `flaky` status beside `unexpected`: each of G18–G20 counts its flaky tests in its row ("350 tests, 2 flaky") and returns their names, which `scripts/gates.ts` lists under the table (`[gates] G19: 2 tests passed only on the retry (flaky):`) and writes to `.data/gates/last.json` as `flaky`. A flaky test still passes its gate. No decision (nothing non-obvious). testing.md updated. Checked: typecheck, Biome, the standard, knip, and `e2eResults` over a hand-written report with a flaky flow and a flaky review check. Not checked: a real e2e run with a flaky test.

**Task 12 (2026-12-09).** `pnpm api:contracts` (`scripts/check-api-contracts.ts`) and `.github/workflows/api-contracts.yml` (Mondays 03:20 UTC and on demand). Both recorders take `FIXTURES_OUT` and record there, never over `tests/fixtures`; the Lichess recorder keeps a fixture when a stream ends empty. The script reports each re-recorded file's shape changes, then runs Marquee's and Chaal's unit and server tests on the committed fixtures and again on the recordings. It fails only when an answer no longer parses: the client's own message appears more often than in the first run, or a failed test's message holds a `ZodError`. The first live run showed why: 10 Lichess tests read daily values (the puzzle's side, a tournament's round) and fail on new data with every answer parsed, and one test breaks an answer on purpose. Those tests are listed as values that changed. Shared by Marquee and Chaal in `SHARED` (new `packageScripts`, which `strip-demo` deletes once both layers go). Decision 0428; chaal.md, marquee.md, testing.md, learn.md, README. Checked: three live runs (the last exits 0: both contracts hold, 7 tests listed), a hand-broken daily-puzzle fixture (the warning above the baseline and a `ZodError`), the committed fixtures unchanged after each run, typecheck, Biome, the standard, knip, and the learn, decisions-index and strip-markers tests. **Owner:** add the Actions secret `TMDB_READ_TOKEN` (optionally `LICHESS_APP_TOKEN`), then run the workflow once by hand. Not checked: the workflow on GitHub.

**Task 13 (2026-12-09).** The live checks found the cause of both failures. `https://amritkuikel.com.np/` answers `402` with `X-Vercel-Error: DEPLOYMENT_DISABLED`: the domain still points at the Vercel project (216.198.79.1), which is paused, so the site is down and the Marquee probe's GET gets the same 402. And Coolify's deploy endpoint now takes only a POST (a GET answers 405, Coolify's docs via context7), while `docker.yml` sent a GET: it now sends `--request POST`. deployment.md: the webhook's whole URL and a hand test, a rollback runbook (Coolify's Rollback list or a pinned commit tag, back to `latest` after the fix; the schema never goes back; Vercel's Instant Rollback), a failover runbook to Vercel (prepared once; DNS moved; `CRON_SECRET` on Vercel only while it serves, since Vercel Cron calls the deployment, not the domain), an outside uptime monitor, and admin two-factor. Decision 0429. Checked: the YAML parses, the standard, the decisions-index test. **Owner, in order:** (1) bring the domain back: point its DNS at the VPS if Coolify runs the app, or find why the Vercel project is paused (its usage or billing page); (2) set `COOLIFY_WEBHOOK` to the whole Deploy Webhook URL and try it by hand (deployment.md, step 5); (3) remove `CRON_SECRET` from the Vercel project while Coolify serves; (4) an outside uptime monitor on `/api/health`; (5) `AUTH_REQUIRE_ADMIN_2FA=true` once every admin has two-factor. Then Claude checks each: `/api/health` 200 from outside without the `Vercel` server header, a green Docker run through the deploy step, the Marquee probe, the monitor's test alert and the admin redirect. Not checked: the webhook against the owner's Coolify (its URL is a secret, and `main` is not pushed).

**Task 14 (2026-12-09).** The checks before the flip, as a report for Task 15.

- **Secrets in history: none.** Gitleaks 8.30.1 (`pnpm tools:install gitleaks`) with the repository's config over a `git clone --mirror` of GitHub, which holds `refs/pull/1`–`12` and the Dependabot branch: 71 commits, no leaks. The local history (`--all`, the 14 commits not yet pushed included): 47 commits, no leaks. A scan of the working folder finds 1,530 hits, every one in a git-ignored file (`.env`, the Paraglide cache, `.output`, `.vercel/output`, `storybook-static`, `.data`, `.impeccable/questions`): none is tracked. Under the owner's choice, the old history stays as it is.
- **What becomes readable in history:** 133 files that are no longer on `main` (99 in `docs/history`, 20 in `scripts/audit`, 5 Part 9 codemods, and the old `docs/roadmap.md`, `docs/decisions.md`, `.cta.json`, a `plan-task` skill and an impeccable critique), the audit report and 8 research notes in `eebce3c` (Task 1: kept), and the owner's commit email on 61 commits (kept by choice). The audit report describes open gaps (admin two-factor not yet enforced, the domain on a paused Vercel project), so Task 13's owner steps should come before the flip.
- **Artifacts: 141, about 12.5 GB.** 90 `playwright-report-*` (12.3 GB), 5 `playwright-report-browsers-*`, 5 `G32-report` (115 MB), 28 G25/G34/G35/G36 reports, 4 CodeQL SARIF files (the findings of Task 8 and 8b, with their file and line), and 9 Docker build records (their build arguments are the `VITE_*` values the browser bundle already ships). The e2e reports hold only the harness's made-up data. All of them become downloadable by any signed-in GitHub user. **Owner (Task 15):** delete all of them before the flip: `gh api "repos/<owner>/<repo>/actions/artifacts?per_page=100" --paginate --jq '.artifacts[].id' | xargs -I{} gh api -X DELETE "repos/<owner>/<repo>/actions/artifacts/{}"`.
- **Logs (171 runs: CI, Security, Docker, Nightly, Dependabot, the Marquee probe), which become public with the repository.** Secrets are masked; repository variables are not.
  - `marquee-probe.yml:47`: `MARQUEE_PROBE_URL` is the public site's address, so it reveals nothing. `probe-sources.ts` prints each source's name and whether it played. That list of configured sources becomes public once the probe gets past the 402. All 7 past runs stopped before that line.
  - `backup-drill.yml` (not yet on GitHub): its step summary prints the bucket, the prefix, the dump's key, size and age, and the row count of every table, and its errors print `s3://$BUCKET/$PREFIX`. **Owner's choice (2026-12-09): fixed.** `BACKUP_S3_BUCKET` and `BACKUP_S3_PREFIX` are now secrets, so they are masked, and the summary shows only the dump's size and age and the total rows and tables (decision 0431). **Owner:** create both as secrets, not variables, when setting up the drill.
  - `docker.yml` prints the `VITE_*` build arguments, which are already public in the bundle. `COOLIFY_WEBHOOK` and `COOLIFY_TOKEN` are secrets, so they are masked. The gitleaks step runs with `--redact`.
- **`.gitleaks.toml`:** the e2e server's made-up keys are allowed by value (`e2e-…-not-for-production`, `lip_e2e_…`), not by path, so a real key pasted into `e2e/harness/server.ts` still fails. None of today's values trips a default rule. Checked on a sample file: `lip_e2e_` plus 30 random characters fails without the entry and passes with it, and a random key beside it still fails. Decision 0430; security.md.

Checked: the three scans above, the allowlist sample, and the decisions-index test. Not checked: GitHub's own secret scanning (it starts at the flip and doesn't read `.gitleaks.toml`).

**Task 18 (2026-12-09).** A build with `vite build --sourcemap`, each byte of the five entry files traced to its source module through the maps (a one-off script, not kept: `@jridgewell/trace-mapping` over `.output/public/assets/*.js.map`). The gzip column is each module's share of its file's gzip size, so it is an estimate; only a cut measures the saving exactly. **The entry is over budget on `main`:** a normal build measures 300.2 kB against 300 (`check-bundle.ts` fails), so Task 19 starts from there.

| Files | Raw | Gzip |
| --- | --- | --- |
| `entry` (one chunk, decision 0299) | 783.6 kB | 233.8 kB |
| `react-vendor` | 213.5 kB | 66.0 kB |
| `rolldown-runtime`, `clsx`, `index` | 1.2 kB | 0.7 kB |

| What | Gzip (est.) | Notes |
| --- | --- | --- |
| React DOM, React, scheduler | 66.0 | `react-vendor`; not cuttable |
| TanStack Router, Start, history, seroval | 35.0 | 90 modules; `load-client.js` 5.7, `router.js` 4.8, seroval 7.5 |
| Route definitions (`src/routes`, 262 files) and `routeTree.gen.ts` | 31.5 | 23.1 + 8.4; every route's options are in the entry (0151) |
| **Vite's preload lists** (`__vite__mapDeps`) | **28.3, measured** | 1,225 chunk names on line 1 (15.1 kB) and the index arrays of 437 lazy imports (13.2 kB): measured by removing them and gzipping again. Not on Task 19's list; the largest cut available |
| Zod (20 modules) | 27.7 | `core/schemas` 7.6, `classic/schemas` 4.2; `to-json-schema` and `json-schema-processors` 5.1, which `src` never calls (Zod's classic API attaches it to every schema); locales 0.8 |
| Radix menu stack (dropdown, menu, popper, Floating UI, focus scope, dismissable layer, remove-scroll and helpers) | about 25 | `react-menu` 2.9, `react-collection` 2.4, Floating UI 6.3, `ui/dropdown-menu.tsx` 1.5; Slot and Primitive stay for Button |
| TanStack Query | 10.1 | |
| `src/lib` (40 modules) | 9.4 | `i18n/intl.ts` 1.0, `validation.ts` 0.9, `stores/preferences.ts` 0.9 |
| `src/features` (52 modules) | 9.4 | Taskline 2.2, Marquee 1.7, Chaal 1.6: search schemas and helpers the routes import |
| TanStack Hotkeys | 9.0 | `hotkey-manager.js` 3.3 |
| tailwind-merge | 8.9 | one module |
| Paraglide | 7.0 | runtime 3.3; 331 message functions 3.7 |
| `src/components` (17 modules) | 6.0 | |
| The error, not-found and pending pages | 1.8 | `status-page.tsx` 0.9, `error-page.tsx` 0.4, `pending-page.tsx` 0.3 |
| Observability (`observability.tsx`, `scrub.ts`, `analytics.ts`, `sentry-client.ts`) | 2.1 | `web-vitals` is already a lazy chunk, not in the entry |
| Lucide (19 icons) | 1.3 | |
| Export list and helpers without a mapping | about 2.5 | the entry's `export{…}` line (6 kB raw) and the preload helper |

**The order for Task 19, by size:** (1) the preload lists, 28.3 kB: find whether Vite or TanStack Start can keep a lazy import's dependency list out of the entry (`build.modulePreload` already resolves them through `vite/entry-preloads.ts`, decision 0291); (2) the Radix menu stack, about 25 kB, mounted on first open; (3) Zod's JSON Schema code, 5.1 kB, and then `zod/mini` for search schemas only if a cut shows the rest of Zod's 27.7 goes with it; (4) the error and not-found pages, 1.8 kB; (5) `scrub.ts` and the analytics glue, about 1 kB. TanStack DB is not in the entry (the `NOT_IN_ENTRY` check holds), so its deferral on the Chaal and Marquee landings is a route cut, measured in the route table. No decision (nothing chosen yet). Checked: the sourcemapped and the normal build, `check-bundle.ts` on each.

**Task 19 (2026-12-09).** The entry is 271.3 kB (300.2 at Task 18), and the 215 pages together average 3.9 kB lighter. Each cut was measured on every page's total (the entry plus the route's closure), not only on the entry, and kept only if pages got lighter (decision 0432).

- **Kept:** the theme toggle and the five user menus render their trigger through `DeferredMenu` (`components/navigation/deferred-menu.tsx`), and each menu is its own module (`theme-menu.tsx`, `*-user-dropdown-menu.tsx`), mounted open on the first press. The Radix menu and overlay stack is one Rolldown group (`radix-overlays`). The PostHog scrubber loads with posthog-js. The portfolio's pages are 27 kB lighter, Taskline's landing 27, Marquee's 3.9, Chaal's 2.3; the admin's pages are within 1 kB of before, the contact page and a published form 2 kB heavier (their form fields import the menu).
- **Budgets:** the entry 280 kB (from 300); a route 370 (from 360), because the stack moved from the root into the routes that use it (Test CRUD's list: 300.2 + 337.9 then, 271.3 + 367.3 now). `NOT_IN_ENTRY` now lists the Radix menus.
- **Measured and not kept:** moving `ThemeToggle` out of the entry alone (200 pages 8 kB heavier); the root's error and not-found pages behind `lazy()` (the pages importing `errorMessage` paid 5.3 kB for the entry's 1.8); two Radix groups instead of one (worse); Rolldown's `experimentalInlineCommonChunks` (entry +20.7 kB).
- **Not done:** Vite's preload lists (28.5 kB) stay: they spare each navigation up to six round trips (dropping the message chunks alone: 6.5 kB for one more trip). Zod's JSON Schema code can't be stubbed (Zod 4.6's schemas use it for their own getters), and `zod/mini` was not tried, so MUST 7 is unchanged. TanStack DB is on neither the Chaal nor the Marquee landing, so there was nothing to defer.

Docs: design-system.md ("User menus"), conventions.md (the navigation folder), decision 0432. Checked: the production build and `check-bundle.ts` (passes), typecheck, Biome, the standard, knip, the menu and layout component tests (15), the learn, decisions-index and strip-markers tests, and the affected stories in both passes (20 each), and the e2e flows that open the menus (auth, Kharcha, Marquee, Chaal: 155 passed). Not run: the full gates.

**Task 20 (2026-12-09).** `app.css` is 230.7 kB, 37.2 kB gzip (260.9 and 43.0 before); a product page adds its own sheet, 3.9 to 14.3 kB (1.2 to 3.3 gzip). Each product file is split: `<name>.tailwind.css` (theme keys, utilities, Chaal's `land:` variant) stays imported by `app.css`; `<name>.css` (tokens, faces, rules) is linked by the section layout's `head()`, and the loader awaits `loadStylesheet` (`src/lib/stylesheet.ts`) so a client-side visit doesn't paint without it (decision 0433). The entry is 271.6 kB (271.3): the four `?url` strings and the helper.

Docs: design-system.md ("Tokens"), portfolio.md, marquee.md, chaal.md, kharcha.md, decision 0433. Checked: the production build and `check-bundle.ts` (passes); the old stylesheet's declarations against the new five files (only the static theme variables and Himal's unlowered `color-mix()` differ); on the e2e server, each section's sheet linked on first load and applied before `data-section` changes on a client-side visit; typecheck, Biome, the standard, knip, the token tests and the helper's test. Not checked: the e2e suites, Storybook's test run, Lighthouse on CI (Task 17 watches it).

**Task 21 (2026-12-09).** Nepali pages preload one font, Noto Sans Devanagari (`/ne` preloaded 4 files, 277 kB; now 85 kB): the saved Lighthouse reports show every Nepali page's LCP is Devanagari body text, or Marquee's poster. English pages keep their two Latin preloads. `fontPreloads(locale, latin)` and `fontPreload()` in `src/lib/fonts.ts`; each product's `lib/fonts.ts` names only its Latin files. fontTools instances (via `uvx`), committed in `src/styles/fonts/` with their OFL licences: Anek Latin at 700 and 125% wide (114.3 to 18.9 kB, Latin Extended 5.7 to 1.6) and Noto Sans Devanagari at weights 400–800 (121.2 to 87.2 kB). `@fontsource-variable/anek-devanagari` and `@fontsource-variable/noto-sans-devanagari` removed; `check-bundle.ts` resolves `@/` font paths. Decision 0434; i18n.md, marquee.md, chaal.md, kharcha.md, portfolio.md. Checked: typecheck, Biome, the standard, knip, the three token tests and learn.test.ts, a build (the preload hrefs match the stylesheets' hashed files) and the bundle check (entry 271.4 kB). Not checked: e2e, Lighthouse, a look at Marquee's display type in a browser.

**Task 22 (2026-12-09).** The hero was already preloaded from where it renders (`preloadHero`, 0245): React puts it first in `<head>`, where a route `head()` link would land after every modulepreload, so that half was kept as is. The rails are "capped" without leaving the server's HTML (0332): every child of the home's and hubs' rail column (`.pd-rails` in `marquee-page.tsx`) is `content-visibility: auto` in `marquee.css`, with `contain-intrinsic-block-size: auto` at the measured poster-rail heights (329 px on a phone, about 353 from sm, 377 from lg). Chrome lays out and paints a rail only as it nears the screen, so its lazy posters aren't fetched before the billboard paints. Measured on the e2e build (G32, `LHCI_PAGES=/app/marquee`, 3 runs): images requested before the LCP 100 to 13 on the phone (25 on desktop), requests 218 to 131, phone LCP 3.0 to 2.5 s (2.47–2.53 s in five of six runs; the sixth ran at benchmarkIndex 1676). Phone scores 0.84–0.93 before (already up from the audit's 0.79 after Tasks 19–21) and 0.88–0.95 after, with one 0.80 on the slow sample; the after runs also got the harder calibration (4.3× CPU against 3.5×), which raised TBT. Desktop 0.95–0.99 to 0.98–0.99. On a 390 px playwright load: 13 images (31 after scrolling to the end), 3,363 nodes, of which only the first rails are laid out. The phone floor in `lighthouse.ts` goes from 65 to 75 (the lowest run less five). Decision 0435; marquee.md. Checked: G32 on Marquee before and after, `e2e/flows/marquee.spec.ts` (73 passed), the browser review of `/app/marquee` and the three hubs (48 passed), Biome, the standard. Not checked: the full gates, other pages' Lighthouse.

**Task 23 (2026-12-09).** Counted on the demo seeds through the services: the group thread sent 29 queries, the friend thread 34, the people list beside both 15. The causes were repeats. `kh_person` was read up to five times (activity lines, cards, members, the conversation), the group and the friend were resolved twice (the thread scope again), the caller's person twice on the people list, the pair's ledger twice (the header and the Remind button), and every balance was two queries, one each way. Fixes: one `PeopleBook` per read (`people.ts`; `loadPeople` is a book used once); one signed-sum query per balance (`pairBalances`, `groupNetOf`, `netsByGroup`), and `groupNets` and `groupPairs` from one read of the debts; thread states as one `union all`; `groupScope`/`friendScope` from the access already resolved; `partsWithMines` (payers and shares with the caller's category and method, 3 queries instead of 5, Spend's page too); `remindState` takes the friend's balances and checks the debt first; `groupsOf` and `friendViewOf` for a caller already resolved. Services: group thread 29 to 18, friend 34 to 21, people 15 to 10. On the e2e build (review at 1280, en, both themes): a group's thread 55–64 to 39–48 (totals tab 48, settings 43), a friend's 60 to 42. Budgets 80 to 60 and 52. Decision 0436; kharcha.md. Checked: typecheck, the Kharcha server tests and the list budgets and explain tests (16 files, 261 passed), the review of the five thread pages at 1280 en (counts above). Not checked: the full gates, the review at other widths and in Nepali (same loaders).

**Task 24 (2026-12-09).** Counted on the demo seeds through the services (as a member of the team): `listTasks` sent 16 queries, `getTask` 12, the shell's `getNav` 9; the workspace and project resolutions were already shared once per render (`readMemo`, Task 124), so the cost was inside each read. Fixes: a task read for a page carries its label ids (`json_agg`) and its open blocker (`OPEN_BLOCKER`) in its own query (`selectSummaryRows`: `listTasks`, `taskByNumber`, `subtaskRows`, `summaryOfRow`), and `getTask` hands that summary to `taskDetail`; `projectSprints` is one read sorted in code (3 queries to 1); the project's open count comes from the task rows; `listWorkspaces` is one query with the caller's member row (`workspacesOf`, 3 to 1); `taskTotals` takes the latest entries with window sums (2 to 1). Services: `listTasks` 16 to 11, `getTask` 12 to 9, `getNav` 9 to 7. On the e2e build (review at 1280, en, light, as the admin; before measured on the stashed tree): the project pages 28–40 to 21–33 (board 29 to 22, list 33 to 26, time 36 to 29, reports 40 to 33), the task page 38 to 28. Budgets 55 to 42 and 50 to 35. Decision 0437; taskline.md. Checked: typecheck, Biome, the standard, the Taskline server tests and the db budget and explain tests (25 files, 297 passed), the review of the 31 project and task pages at 1280 en (counts above). Not checked: the full gates, the review at other widths, dark and Nepali (same loaders).

**Task 25 (2026-12-09).** Every patch and every minor above 0.x of the packages in use: better-auth 1.7.30, Fontsource 5.3.1, Storybook 11.0.3, TanStack Query 5.108.7, Router 1.171.0, Start 1.170.1, AI 1.12 (Gemini 1.4.1, React 1.4.0), Tiptap 3.35.2, posthog-js 1.457.14, posthog-node 6.8.2, radix-ui 1.8.4, Sentry 11.24.0, Paraglide 3.5.0, Vite 8.4.2, knip 6.53.0, lefthook 2.3.2, lucide 1.89.0, resend 6.42.0, PGlite 0.6.2 and the rest of `pnpm outdated`; `minimumReleaseAge` held a few to the version before (posthog-node 6.8.3, resend 6.43.0, knip 6.54.0, PGlite 0.6.3). Left: TypeScript 7, `@types/node` 26, Babel 8 and `@tanstack/react-hotkeys` 0.35 (a 0.x minor). The first build failed the budget: `cmdk` kept the old Radix Dialog stack beside `radix-ui`'s new one (Test CRUD list 367.4 to 377.1 kB, over 370); `pnpm update "@radix-ui/*" --depth Infinity` made it one copy (368.5 kB). Entry 271.4 to 272.7 kB (budget 280), the +1.3 kB in the entry chunk itself. knip 6.53 found `sprintRepo.listSprints` unused since Task 24: removed. Decision 0438; architecture.md. The Vitest run also found three failures already on `main` (checked on the old lockfile), fixed in their own commit: `dev-examples` lacked a reason for `src/lib/stylesheet` (Task 20), the theme menu test read its items before the lazy menu loaded (Task 19), and `client-ip` read a local `.env`'s `TRUSTED_IP_HEADER` in its first test. Checked: typecheck, Biome, knip, the standard, i18n:check, `pnpm test` (339 files, 3,804 passed), a build and the bundle check. Not checked: Storybook tests, e2e, Lighthouse, the other gates.

**Task 26 (2026-12-09).** `src/server/chaal/lichess/schemas.ts` became `schemas/`, one file per banner: `account.ts` (OAuth, the account and the lab's daily-puzzle answer, 37 lines), `events.ts` (151), `analysis.ts` (177), `players.ts` (573), `play.ts` (199), `puzzles.ts` (167), `watch.ts` (271) and `community.ts` (445). The helpers more than one area read went to `fields.ts` (`color`, `named`, `nameOf`, `clip`, `clipped`, and `webAddress`, which chaal.md tells a new endpoint to reuse); `eventChallenge` (read by `play.ts`) and `glicko` (read by `players.ts`) are exported from their own areas. No `index.ts`: the 12 server files and 9 tests that imported the old file now import from the area file that holds each name. Code moved unchanged otherwise. chaal.md and the five feature schema comments point at the new files. No decision (nothing non-obvious). Checked: typecheck, Biome, the standard, knip, the 9 test files that import the schemas (180 passed). Not checked: the full gates.

**Task 27 (2026-12-09).** `src/server/taskline/sandbox.ts` became `sandbox/seed.ts` (the sample data, `seedSandbox`, 787 lines) and `sandbox/claim.ts` (`claimSandbox`, the member remap, the workspace-label merge and `freeProjectKey`, 184 lines). The `GUEST_DATA` entry moved to `src/server/taskline/guest-data.ts`, beside Kharcha's and Chaal's. Code moved unchanged otherwise; `workspace/service.ts`, `guests/data.ts` and 10 test files import the new paths. New `tests/server/taskline-claim.test.ts` (5 tests): the account gains the sandbox and the guest loses every way in (`NOT_FOUND`, no member row left), with and without an account sandbox; another guest's sandbox and the team workspace are untouched; no guest sandbox or a second claim does nothing; workspace labels merge by name in any case, with the guest's task labels and an automation that names the label pointed at the account's (this merge path had no test). taskline.md updated. No decision (nothing non-obvious). Checked: typecheck, Biome, the standard, knip, the Taskline and guest server tests (21 files, 266 passed). Not checked: the full gates.

## Task 8b: the other 20 CodeQL findings

Found at Task 8: the last Security run (48239799694, at `eebce3c`) had 28 findings, not 8; the audit listed only eight. The other 20:
- `src/server/attachments/cloudinary.ts:60`: js/weak-cryptographic-algorithm (the upload signature is SHA-1). Cloudinary can sign with SHA-256 (`signature_algorithm`); check its docs and the account setting with context7 first.
- `e2e/harness/inbox.ts:33`: js/stack-trace-exposure (the harness answers with an error's stack).
- `scripts/new-feature.ts:152,263,271,451`: js/regex-injection (a regular expression built from the feature name given on the command line).
- js/file-access-to-http (6): `e2e/flows/admin-users.spec.ts:152`, `scripts/record-lichess-fixtures.ts:58,195,210,323`, `tests/utils/api-contract.ts:12`.
- js/http-to-file-access (8): `scripts/record-lichess-fixtures.ts:62,119,198,215,328`, `scripts/record-tmdb-fixtures.ts:224`, `scripts/tools-install.ts:69,72`.

The first three groups can be reshaped in the code (0424). The last two are what fixture recorders, the tools installer and API tests are for. **Owner:** choose between `query-filters` for those two queries (after checking that nothing in `src/` reads a file to send it or writes fetched data) and `paths-ignore` for `scripts/` (which drops every query there).

## Task 16: the revert, in order

1. Tasks 14 and 15 are done, and the repository is public. If the revert lands first, the CodeQL upload fails again ("Code scanning is not enabled for this repository") and the full phone floors fail on 2-vCPU runners.
2. Make the file changes listed in the table, and add a decision at the bottom of the newest decisions file. Decisions 0416 and 0417 are left as they are.
3. Run `pnpm docs:index`, commit and push.
4. Confirm that Code scanning shows the uploaded analysis (Task 17).
