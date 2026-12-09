# UX feature additions and DX improvements (verified against the repo, December 2026)

Repo evidence is cited as a repo path (read-only inspection on 2026-12-09, commit 6193c10). Web evidence is cited by URL.

## Per product: what exists, and which high-value features are missing?

### Takeaway
Most of the "obvious" feature ideas already exist: Kharcha has recurring expenses, budgets, insights, statements, CSV export/import and saved searches; Taskline has saved views, CSV import/export, recurring tasks, automations and AI summarize/suggest-subtasks; Chaal has a daily puzzle, analysis board, replay with blunder marks and PGN import/export; the portfolio's AI chat already shows suggested questions. The real gaps are narrower: payment-QR settle-up, Bikram Sambat (BS) dates in UI, offline queueing, natural-language task entry, "view source" links on project pages, and user-facing accessibility preferences.

### Cited Findings

**Already present (do NOT propose):**
- Kharcha recurring expenses ("Repeat" every n weeks/months/years, Settings > Recurring with skip/pause/resume, made by the daily cron) — `docs/guides/kharcha.md` "Recurring expenses (0288)".
- Kharcha budgets with 80%/100% alerts, Insights (overview, trends, statement with print/save as PDF) — `docs/guides/kharcha.md` "Budgets (0288)", "Insights (0288)".
- Kharcha CSV export and import, saved searches, bulk actions, chart views on Spend — `docs/guides/kharcha.md` lines 5, 151-154 (decision 0287).
- Kharcha settle-up dialog, simplify debts, other-currency payments, email reminders, a free-text "pay note" on the profile; payment methods are labels only ("eSewa", "Khalti" in `src/features/kharcha/lib/settings.ts:107-108`; `src/features/kharcha/schema.ts:135` says "no money moves through Kharcha") — `docs/guides/kharcha.md` "Balances and settling up (0285)".
- Kharcha Gemini receipt reader (on click, opt-in note) — `docs/guides/kharcha.md` "Expenses, receipts and Spend (0283)".
- Kharcha and Taskline web push with scoped service workers (`/app/kharcha/sw.js`) — `docs/guides/kharcha.md` "Push on a device (0380)"; `src/lib/push/browser.ts`.
- Taskline saved views and CSV export for everyone; CSV import; recurring tasks and automations; templates; reports with CSV; AI Summarize and Suggest subtasks — `docs/guides/taskline.md` lines 47, 57, "Automations and recurring tasks (0221)", "The AI helpers (0378)".
- Chaal puzzle of the day (`src/features/chaal/home/components/daily-puzzle-panel.tsx`), puzzles section (decision 0269), analysis board with engine and eval graph, PGN/FEN import/export, game replay with blunder/inaccuracy marks (`src/features/chaal/game/lib/replay.ts`, `src/features/chaal/analysis/components/node-tools-bar.tsx`) — `docs/guides/chaal.md` "Puzzles", "The analysis board", "Players and games".
- Portfolio "Ask about my work" already streams and already has suggestions ("`components/ask/ask-section.tsx` (the heading, the intro..., suggestions, a `<noscript>` note)") — `docs/guides/portfolio.md` "Ask about my work (0378)".
- Apps: Notes sharing by token, Links QR as SVG/PNG plus stats, Forms results as CSV — `docs/guides/apps.md` "Notes (0190)", "Links (0191)", "Forms (0195)".
- Marquee watch party exists — `docs/guides/marquee.md` "Watch party".
- Per-product web manifests are referenced (`src/routes/__root.tsx`, `src/features/{kharcha,taskline,chaal,marquee}/lib/brand.ts`); no `beforeinstallprompt` handling anywhere in `src/` (grep, 0 hits).
- Admin appearance preferences: theme, accent, radius, density only (`src/components/layout/theme.tsx:20-36`); no text-size, reduced-motion or contrast preference toggle (grep for `reduceMotion|textSize|prefers-contrast` in `src/components`, `src/features`: 0 hits; `prefers-reduced-motion` is honoured in CSS: `src/styles/app.css`, `himal.css`, `chaal.css`).
- Nepali formatting uses Devanagari digits on Gregorian dates only (`src/lib/i18n/intl.ts:117-132`); BS appears only in `src/server/kharcha/reader/service.ts` (grep `bikram|nepali-date`: that file only).
- No `@tanstack/offline-transactions` dependency or usage (package.json dependencies; grep 0 hits). Chaal keeps unsent local-game saves in the browser via `networkMode: "always"` — `docs/guides/chaal.md` line 46.
- Taskline new-task dialog has no natural-language parsing (only `parseTaskRef`) — `src/features/taskline/shell/components/new-task-dialog.tsx:13`.
- Portfolio has no source/repo URL field (grep `sourceUrl|repoUrl|source_url` in portfolio features/server/schema: 0 hits); the GitHub and LinkedIn links are marked placeholders `[… to come]` — `docs/guides/portfolio.md` line 65.

**External facts for the Nepal-specific ideas:**
- NEPALPAY QR is NCHL's interoperable QR built on NRB's NepalQR standard, which follows merchant-presented EMVCo — [NCHL EMVCo & NepalQR](https://doc.connectips.com/docs/NepalPAY-QR/NEPALPAY%20API%20Specification/emvco); [NRB NepalQR framework](https://nrb.org.np/psd/nepalqr-standardization-framework-and-guidelines).
- Payload: tag 00 = "01", tag 01 = "11" static / "12" dynamic, merchant account tags 26-28 for Nepal operators and 29 for NEPALPAY QR (GUID "NCHL" + 8-char acquirer code issued after NPI enrollment + merchant code), 53 = "524" (NPR), 54 amount (omitted to make the app prompt for it), 58 "NP", 59 name ≤25, 60 city ≤15, 62 additional data (bill number, reference label), 63 CRC-16 (poly 1021, init FFFF) — [NCHL QR Code Payload Data Object](https://doc.connectips.com/docs/NepalPAY-QR/NEPALPAY%20API%20Specification/QR%20Code%20Specification).
- That spec page does not cover person-to-person QR and does not state an eligibility rule; merchant identity needs an acquirer code issued after enrollment — same source.
- Network reach is reported at more than 850,000-875,000 merchants (figures vary by source); Fonepay partnered with Alipay for cross-border QR in Aug 2025 — [Kathmandu Post 2024-11-17](https://kathmandupost.com/money/2024/11/17/visitors-from-ten-countries-regions-in-southeast-asia-and-europe-can-scan-and-pay-in-nepal); [Kathmandu Post 2025-08-30](https://kathmandupost.com/money/2025/08/30/fonepay-partners-with-alipay-to-enable-cross-border-qr-payments-in-nepal).
- Khalti ePayment (KPG-2): merchant initiates with a purchase order id, user is redirected, then a lookup by `pidx` verifies — [Khalti docs](https://docs.khalti.com/khalti-epayment). eSewa ePay v2 uses an HMAC-SHA256-signed form post and a status check endpoint — [eSewa Epay V2](https://developer.esewa.com.np/pages/Epay-V2). Both are merchant checkout gateways (require a merchant account), not P2P transfer APIs.
- BS libraries (npm registry, checked 2026-12-09): `nepali-date-pro-max` 3.0.0, MIT, zero runtime deps, TypeScript, ESM+CJS, 1975-2099 BS, Devanagari, calendar grid, fiscal year, date-fns-style helpers, published about 2026-11-27 — [npm registry](https://registry.npmjs.org/nepali-date-pro-max/latest). `@remotemerge/nepali-date-converter` 1.2.7, MIT, published 2026-10-31, unpacked 26.1 kB — [npm registry](https://registry.npmjs.org/@remotemerge/nepali-date-converter). Older `bikram-sambat` (medic) also exists — [GitHub](https://github.com/medic/bikram-sambat).
- `@tanstack/offline-transactions` (latest found 1.2.1): durable outbox for TanStack DB mutations, leader-tab election, FIFO execution, IndexedDB with localStorage fallback, `NonRetriableError`, and the server must accept the same idempotency key on repeats — [TanStack DB offline transactions guide](https://tanstack.com/db/latest/docs/guides/offline-transactions); [README 1.2.1](https://unpkg.com/@tanstack/offline-transactions@1.2.1/README.md).
- Chrome dropped the fetch-handler service-worker requirement for menu install (Chrome 108 mobile, 112 desktop); the manifest needs name/short_name, 192 and 512 icons, start_url, a standalone-type display — [Chrome blog](https://developer.chrome.com/blog/update-install-criteria); [web.dev install criteria](https://web.dev/articles/install-criteria).

### Inferences

Prioritized feature list (effort S ≤ 1 day, M 2-5 days, L > 1 week):

**Kharcha**
1. **Payment QR on settle-up (M, high).** Let each user save their own wallet/bank QR payload (paste the decoded string, or upload a QR image decoded client-side) on Settings > Profile beside the pay note; the settle dialog renders it with `uqr` (already a dependency, used in `src/features/apps/links/components/link-page.tsx`). For a static NepalQR/Fonepay merchant payload, optionally inject tag 54 (amount, from `formatMoney` minor units) and tag 62 reference, recompute CRC-16. Why: the debtor scans and pays in eSewa/Khalti/bank apps in one step; very Nepal-specific showcase. Keep it display-only (no money moves through Kharcha, matching `schema.ts:135`). Validate payload with a `z` schema (EMVCo TLV + CRC). Caveat: amount injection is only safe for codes whose spec allows it; fall back to showing the unmodified code plus the amount in words.
2. **Offline expense queue (M-L).** Wrap Kharcha's `useCrudMutation` collection writes with `@tanstack/offline-transactions`; creates already send `newId()` and use `insertOnce` (CLAUDE.md MUST 5), which satisfies the idempotency requirement. Pairs with the scoped `/app/kharcha/sw.js` to cache the shell. Why: adding an expense at a shop with bad mobile data is the core use case.
3. **Khalti/eSewa checkout:** not recommended: both are merchant gateways that move real money and need a merchant account; out of scope for a portfolio and conflicts with "no money moves through Kharcha".

**Global / i18n**
4. **BS calendar for `ne` (M-L).** Add a BS formatter beside `src/lib/i18n/intl.ts` (format, and a "BS beside AD" display), and a BS month grid in `src/components/forms/fields/localized-calendar.tsx` (react-day-picker 9 supports custom calendars; verify via context7). Candidate: `nepali-date-pro-max` 3.0.0 (MIT, zero deps, calendar grid, fiscal year) or `@remotemerge/nepali-date-converter` (26 kB unpacked). Move the reader's private conversion onto the shared helper. Must keep SSR/hydration stable (fixed table, no `Date.now()` differences).
5. **PWA install + offline shell (M).** Manifests exist; add an `beforeinstallprompt` "Install app" menu item per product and an offline fallback page in the product service workers. Effort is moderate because the CSP and per-product SW scopes already exist.
6. **Accessibility preferences (S-M).** Extend `Preferences` (theme/accent/radius/density) with text size and "reduce motion" override, applied as `<html>` data attributes like `data-density`; available to all signed-in users, not only admin. Why: recruiters notice a11y depth.

**Taskline**
7. **Natural-language quick add (M).** Parse "Fix login @asha #bug due fri p1" into fields client-side (deterministic parser, no AI needed; optionally a Gemini fallback behind the existing `startAiCall` quota). Builds on `new-task-dialog.tsx` and `schema.ts`. Keyboard-first flows: a shared key map and command palette exist (`src/components/navigation/command-palette.tsx`; Kharcha's create key is decision 0311); no `useHotkey` call inside `src/features/taskline` (grep), so j/k list navigation is a candidate (S-M) — verify the shared key map first.

**Portfolio**
8. **"View source" links per project and per product page (S).** Now that the repo is public, link each product case study to its folder on GitHub (`src/features/<name>`, the guide, the decision). Needs a project `sourceUrl` field (migration) or a static map per layer; the GitHub link placeholder in `docs/guides/portfolio.md` line 65 must be filled by the owner (never invent). High recruiter value.
9. **Case-study metrics (S, owner-supplied).** Only facts the owner gives (never invented), e.g. gate counts, test counts, bundle budgets that the repo can compute (`scripts/check-bundle.ts`, `pnpm gates`). Could be generated at build time so they stay true.

**Chaal**
10. Mostly complete. Possible small addition: "learn from your mistakes" mode replaying the blunders already marked by `replay.ts` as puzzles (M). Low priority.

**Apps**
11. Export/import for Notes (Markdown zip) and Habits (CSV) (S each, `src/lib/csv.ts` exists). Low-medium value.

**Marquee**
12. No strong gaps found within constraints (player stays placeholder; no unlicensed hosts or downloads).

### Gaps
- Whether Fonepay/eSewa/Khalti personal (P2P) QR payloads are EMVCo/NepalQR-formatted and whether injecting an amount into a personal static code is accepted by wallet apps: no public spec found; NCHL's page covers merchant codes only. Needs a hands-on test with real codes.
- react-day-picker custom calendar support for BS was not verified in this pass (use context7 before adopting).
- Bundle cost of each BS library after tree-shaking not measured.
- Did not verify whether the root manifest and the product manifests already meet every install criterion (icons are present in `public/`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`).

## What a public repo enables, and what is present now?

### Takeaway
The README is a thorough engineering README (288 lines) but has no screenshots/GIFs, no live demo link, and no CI badges; the repo has `LICENSE` and `SECURITY.md` but no `CONTRIBUTING.md`, issue/PR templates, CODEOWNERS or Discussions setup. `package.json` name is still `start-template`.

### Cited Findings
- Root files present: `README.md` (288 lines), `AGENTS.md` (37), `PRODUCT.md` (68), `DESIGN.md` (287), `LICENSE`, `SECURITY.md`; absent: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md` — repo root listing.
- `.github/` holds only `dependabot.yml` and `workflows/` (`ci.yml`, `docker.yml`, `marquee-probe.yml`, `mutation.yml`, `nightly.yml`, `security.yml`); no `ISSUE_TEMPLATE/`, no `pull_request_template.md`, no `CODEOWNERS` — `.github` listing.
- README headings: Requirements, Getting started, Environment variables, Architecture, Guides, Security, Deployment, Scripts, CI and git hooks, Testing, ... License; grep for `png|gif|badge|img` finds no image or badge — `README.md`.
- README has no public site URL (only `https://example.com` examples) — `README.md:41,50`.
- `package.json` `"name": "start-template"` — `package.json:2`.
- Screenshot tooling already exists: `pnpm portfolio:screens` and `pnpm portfolio:og` (`scripts/portfolio-screens.ts`), plus `public/og-default.png` — package.json scripts, `public/`.
- `.vscode/extensions.json` and `settings.json` exist — `.vscode/`.

### Inferences
1. **README showcase (S):** a hero screenshot per product (reuse `pnpm portfolio:screens` output), a 10-20 s GIF of Kharcha's optimistic split editor or Chaal's board, the live URL, and badges for `ci.yml`, `security.yml`, license. Highest recruiter value per hour.
2. **"Architecture tour" section (S):** link `/dev/learn`'s text (`docs/learn.md`), one request end to end (`docs/guides/architecture.md`), and "read these five files" (Test CRUD trio). Content exists; it only needs a short public-facing entry.
3. **CONTRIBUTING.md + templates (S):** point at CLAUDE.md/AGENTS.md, `pnpm setup:local`, `pnpm standard`, `pnpm gates`; PR template with the gate checklist; bug template asking for locale (en/ne) and route.
4. **Social preview image (S):** set a repository social preview (GitHub repo Settings), reuse `pnpm portfolio:og`.
5. **Rename `package.json` name** away from `start-template` (S).
6. GitHub Discussions: optional; low value for a solo portfolio.

### Gaps
- GitHub social preview and Discussions docs were not fetched in this pass (budget); recommendations rely on general GitHub knowledge.
- Whether a public demo deployment URL exists was not found in the repo.

## DX: what scripts/ offers and what is missing?

### Takeaway
DX tooling is already deep (setup:local, diagnose, dev:local on PGlite, dev:offline, new:feature, standard, gates with change narrowing, gates:clean, tools:install, docs:index, coverage-report, bundle budget check). Missing: a local Postgres/Mailpit compose or devcontainer, a PR bundle-size diff comment, a `ci:status` script, a `pnpm clean`, and outside-contributor onboarding.

### Cited Findings
- `scripts/` contains `setup-local.ts`, `diagnose.ts`, `dev-local.ts`, `dev-offline.ts`, `new-feature.ts`, `standard.ts`, `gates.ts`, `gates/`, `check-bundle.ts`, `coverage-report.ts`, `tools-install.ts`, `docs-index.ts`, `strip-demo.ts`, `template-rows.ts`, `docker/` (`migrate.ts`, `bundle-migrate.ts`, `cron.mjs`: runtime, not dev compose) — `scripts/` listing.
- package.json scripts include `gates`, `gates:clean`, `test:docker`, `test:postgres`, `tools:install`; no `clean`, no `ci:status`, no compose/devcontainer script — `package.json`.
- No `.devcontainer/`, no `docker-compose*`/`compose*` file at the root — root listing.
- CI runs the bundle budget as a pass/fail step `node scripts/check-bundle.ts` (`ci.yml:287-301`); no PR comment step — `.github/workflows/ci.yml`.
- Local clutter dirs exist at the root and are gitignored: `storybook-static`, `coverage`, `reports/mutation`, `playwright-report`, `test-results`, `.impeccable/{review,mocks,build,live}`, `.output` — `.gitignore:14-49`, root listing.
- `preactjs/compressed-size-action` posts and updates one PR comment with compressed size changes, supports `pattern`, `clean-script`, `comment-key`, and `pull_request_target` for forks; upstream activity may have slowed (a fork exists to move to Node 20) — [awesome.ecosyste.ms entry](https://awesome.ecosyste.ms/projects/github.com%2Fpreactjs%2Fcompressed-size-action); [olxbr fork](https://www.github.com/olxbr/compressed-size-action).

### Inferences
1. **PR bundle diff comment (S-M):** prefer extending the in-repo `scripts/check-bundle.ts` to emit JSON per page, run it on base and head, and post a Markdown table with `gh pr comment --edit-last` (no third-party action, matches the repo's own budget logic and per-page view). `compressed-size-action` is the off-the-shelf alternative but measures files, not pages. Use `pull_request_target` carefully on a public repo (security: never run fork code with write tokens).
2. **`compose.yaml` for dev (S):** Postgres 17 + Mailpit (SMTP on 1025, UI on 8025); add a `pnpm dev:compose` or document `DATABASE_URL`. Note email in dev currently prints to the terminal unless `RESEND_API_KEY` is set (`README.md:275`), so Mailpit needs a small SMTP provider or is optional. Value: realistic Postgres for contributors without Neon (owner's dev DB is remote Neon, ~300 ms/query).
3. **Devcontainer (S-M):** Node from `.nvmrc`, pnpm, Postgres service, Playwright browsers; gives one-click Codespaces for outside contributors on a public repo.
4. **`pnpm ci:status` (S):** wrap `gh run list --branch main --limit 6 --json` and `gh run view --log-failed` for the newest failure; print a table per workflow.
5. **`pnpm clean` (S):** delete the gitignored dirs listed above (keep `.data` PGlite unless `--all`), cross-platform via Node `fs.rm`; also stop leftover servers by calling `gates:clean`.
6. **Cross-OS onboarding (S):** CONTRIBUTING section on Windows path length (CLAUDE.md pitfall: ~90 characters), Git Bash path conversion, and `pnpm diagnose` as the first step.

### Gaps
- Did not measure current CI wall time or the gates' narrowing hit rate, so "faster feedback loop" ideas are not quantified.
- Mailpit and Postgres 17 image tags were not checked against current releases in this pass.
