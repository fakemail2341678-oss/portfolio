# Roadmap

What comes next, after the plan (its Parts 1–9 are done; the plan is in git: `git show 58a686b:docs/PLAN.md`). Written 2026-12-04 from a review of the repository and of the libraries' state that day. Each item is a task: do it the standard way (CLAUDE.md), write its decision in `docs/decisions/`, move its guide, and tick it here. **Tests:** the owner runs the full gates when the machine is free; a task runs only the cheap checks (`pnpm standard`, `typecheck`, `check`, `knip`) and the test files it changed, and says which gates are still to run.

Effort: S (an hour or two), M (a day), L (several days).

## Decided on 2026-12-04

- **Done** (decisions 0367, 0368): production opens on the portfolio; the plan, Part 9's audit and their citations removed; the decisions split per Part; CLAUDE.md cut to its rules; carets and the exact pins' patches updated; a smaller Docker build context.
- **Hosting is the owner's** (0369): Node 24 everywhere and the Alpine runtime image are in. What is left needs the live server (deploy and check `/` and `/ne`, a backup restore, a test uptime alert, the six scheduled tasks, one image build and run); the steps are in deployment.md, done when the owner asks. The other sections keep their numbers: decision 0369 cites roadmap 1.5 and 1.6.
- **Kept as they are, by the owner's choice:** Marquee with its player, source probe and Monetag ads; the template machinery (`pnpm strip-demo`, strip markers, CI's template job); the browser review's full matrix (en/ne × light/dark × 390/768/1280) and Storybook's two passes; `test:mutation`, `test:visual` and `test:load`.

## 2. Upgrades (one task each; the owner runs the gates)

| # | Package | Now | State on 2026-12-04 | Effort |
| --- | --- | --- | --- | --- |
| 2.1 | **Done** (0370). Pinned minors: `@sentry/tanstackstart-react`, `posthog-js`, `@inlang/cli`, `@dnd-kit/*` | 11.12, 1.450, 3.6, 0.5.3 | 11.23, newer, 3.9, newer | S |
| 2.2 | `nitro` | 3.0.261103-rc | v3 RC since 2026-10-22 with a stable API; take stable when it ships | S |
| 2.3 | **Done** (0371). `posthog-node` | 5.74 | 6.x: `captureException` takes an options object, `CaptureError` replaces `CaptureV1Error`; 5.x gets security fixes for a year | S |
| 2.4 | **Done** (0373), the owner's full gates still to run. `@tanstack/react-db` | 0.5.12 | 1.0 RC is npm's `latest`: writes wait on `transaction.when("settled")` (was `isPersisted.promise`), `markError` is `fail`, write handlers return nothing, grouping and includes are opt-in imports. The write engine (`src/lib/crud/write.ts`) sits on it: do it with the full gates | L |
| 2.5 | `drizzle-orm`, `drizzle-kit` | 0.45 | v1 at rc.5: relational queries v2 (`defineRelations`), undefined filters refused. Wait for stable (0016) | L |
| 2.6 | **Done** (0379), the owner's `test:storybook` and full `build-storybook` still to run. `storybook` | 10.6 | 11.0 stable since 2026-12-01: CSF Factories recommended, CSF 3 still works (the stories stay on it); a docgen server, kept off as 0280 keeps docgen off | M |
| 2.7 | TypeScript 6 → 7 everywhere | tsc on 7, tools on 6 | 7.0 stable since 2026-07-08. Checked 2026-12-04: knip 6 parses with oxc and drizzle-kit loads no TypeScript, and Storybook's docgen is off (0280). What still needs 6 is the repository's own code: `pnpm standard` (`scripts/standard/`), `scripts/learn/reference.ts` and `tests/unit/strip-markers.test.ts` use the compiler API, which 7.0 ships only as `typescript/unstable/*`. Wait for a stable API, then move them and drop `typescript7`. Checked 2026-12-05: 7.1.1-rc exports the API as `typescript/sync`, `typescript/async` and `typescript/ast`, out of `unstable/`; take it when 7.1 is stable | M |
| 2.8 | **Done** (0372) for `@electric-sql/pglite` and `@testing-library/jest-dom`. `@babel/core` stays 7 until `babel-plugin-react-compiler` declares Babel 8 | 0.5, 7, 7 | 0.6 (Postgres 19), 8 (vitest 5 only), 8 | S each |

## 3. Features

| # | Feature | Why | Effort |
| --- | --- | --- | --- |
| 3.1 | **Done** (0374), the owner's full gates still to run. **Passkeys** with `@better-auth/passkey`: sign in with a passkey on every product's sign-in page, manage them on the account page, offer one after sign-up. Supersedes the recipe of 0131. | Phishing-proof sign-in; two-factor is TOTP only today | M |
| 3.2 | **Done** (0375), report-only; the owner's full gates still to run, then `CSP_TRUSTED_TYPES=enforce` after a week of empty reports in production. **Trusted Types** in the CSP (React 19.3 supports them): `require-trusted-types-for 'script'` report-only first, a policy for the sanitized rich text (`SafeHtml`), then enforced. | Closes DOM XSS sinks the nonce CSP doesn't | M |
| 3.3 | **Waits** (0376): TanStack Router renders a navigation through `useSyncExternalStore`, a blocking update React never animates; pick it up when the router renders navigations as Transitions. **`<ViewTransition>`** (stable in React 19.3) for the portfolio's list → case study and the products' list → detail. The portfolio's motion is CSS by 0109/0181: a decision. | Smoother navigation, no library | M |
| 3.4 | **Done** (0378), the owner's full gates and a try with a real key still to run. Built with TanStack AI 1.11 (stable) and **Google Gemini's free tier** (`gemini-3.8-flash`, the owner's choice over Claude); private data leaves only on a click, and without `GEMINI_API_KEY` every AI control is hidden. **AI, with TanStack AI (RC; `createServerFnTool` shares server functions with the model) and Claude:** (a) "Ask about my work" on the portfolio, answered from the portfolio's own content, streamed, rate limited per visitor; (b) Kharcha reads a receipt photo into a draft expense (0283 chose "helpers without AI": a decision); (c) Taskline summarizes a task's history and drafts subtasks. `claude-haiku-5-5` for cost, `claude-sonnet-5-5` where quality matters. | Shows current skills on the portfolio; saves typing in the products | L |
| 3.5 | **Done** (0380), the owner's full gates and a try on real devices with a key pair still to run. Push beside the emails on each product's notification settings, a worker per product at `/app/<product>/sw.js` apart from Monetag's root one, subscriptions per sign-in; installable already through 0208's manifests. **Web push and an installable app** for Taskline and Kharcha: a service worker, VAPID keys, push beside the emails `createDelivery` already sends, an opt-in on the account page. Check it against Monetag's own service-worker handling in Marquee. | Notifications without email | L |
| 3.6 | **Done** (0377), the owner's full gates still to run. **Typo-tolerant search:** `pg_trgm` with GIN indexes for the palettes and the lists' `q` (full-text `tsvector` search stays for prose). A migration and `db:explain` budgets. | "Kathmndu" still finds Kathmandu | M |
| 3.7 | **Waits** (0381): with RSC on, TanStack Start 1.170 puts the Flight client (10.3 kB gzip) in every page's entry, more than any portfolio page's own code (1.4 to 11.2 kB); pick it up when Start loads it only where a page uses it. **React Server Components** for the portfolio's mostly static pages (opt-in in TanStack Start through `@vitejs/plugin-rsc`). An experiment, kept only if `check-bundle` shows less JavaScript and the review stays green. | Less JavaScript on the pages people land on | L |
| 3.8 | **Done** (0382), narrowed; the owner's full gates and a look in Chrome's DevTools still to run. Only the language switch is prerendered (hover in the header, touch in the phone menu): every other portfolio link is the router's, which loads no document and already preloads on intent. Analytics starts only once a prerendered page is shown. **Speculation Rules** (prerender on hover) for the portfolio's internal links, the inline rules carrying the CSP nonce. | Instant navigation in Chromium | S |
| 3.9 | **Live Taskline boards** over Ably (Marquee's watch party already uses it) in place of polling `rev` (0209). | Changes show without waiting for a poll | M |

## 4. Repository health

| # | Task | Effort |
| --- | --- | --- |
| 4.1 | **CI time:** run the e2e shards and the template job only when the files they cover change (`paths` filters, or `pnpm gates`' own narrowing in CI), the full run nightly and on `main`. The matrix itself stays (owner's choice). | M |
| 4.2 | **Guides:** the product guides are long (chaal.md 113 kB, taskline.md 86 kB, kharcha.md 84 kB) because they narrate each task. Cut them to how things work now; the history is in the decisions. | M each |
| 4.3 | **Local scratch:** `.impeccable`'s ignored folders hold about 75 MB of mocks and reviews. | S |
| 4.4 | **Dependabot** is set up weekly with groups (`.github/dependabot.yml`); add `ignore` rules for the majors in section 2 until their task, so its PRs stay mergeable. | S |
