# Portfolio

[![CI](https://github.com/fakemail2341678-oss/portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/fakemail2341678-oss/portfolio/actions/workflows/ci.yml)
[![Security](https://github.com/fakemail2341678-oss/portfolio/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/fakemail2341678-oss/portfolio/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A bilingual (English + Nepali), server-rendered portfolio app built on TanStack Start. Live at **[amritkuikel.com.np](https://amritkuikel.com.np)**.

Public pages render fully on the server (and without JavaScript), every string, email, validation message, meta tag and formatted value exists in both languages, and an admin area manages content. **Test CRUD** is the reference feature to copy for new ones.

What it holds, each a removable layer (`pnpm strip-demo`, [docs/guides/new-project.md](docs/guides/new-project.md)): <!-- @strip-demo -->

- **The portfolio** at `/`: work, journal, about and contact, with its admin ([guide](docs/guides/portfolio.md)). <!-- @portfolio -->
- **The showcase apps** under `/apps` (Notes, Links, Habits and Forms), open to visitors through guest sessions ([guide](docs/guides/apps.md)). <!-- @apps -->
- **Taskline** at `/app/taskline`: project management with boards, sprints, time and automations ([guide](docs/guides/taskline.md)). <!-- @taskline -->
- **Marquee** at `/app/marquee`: a movie and series catalogue on TMDB with a library, profiles and watch parties; its player is a placeholder until a provider is connected ([guide](docs/guides/marquee.md)). <!-- @marquee -->
- **Chaal** at `/app/chaal`: chess on the Lichess API, with play, puzzles, analysis, watching and community ([guide](docs/guides/chaal.md)). <!-- @chaal -->
- **Kharcha** at `/app/kharcha`: an expense tracker and bill splitter with groups, budgets, recurring expenses and insights ([guide](docs/guides/kharcha.md)). <!-- @kharcha -->

Every non-obvious choice is recorded in [docs/decisions/](docs/decisions/README.md). Start with [CLAUDE.md](CLAUDE.md) (stack, commands, golden rules, solved pitfalls), then the [guides](#guides). With `pnpm dev`, `/dev/docs` is the course through it all (its text is [docs/manual/](docs/manual/course.md)) with a reference of every shared export built from the source, and `/dev/examples` has one working page per module.

<!-- portfolio:start -->
## Showcase

<img src=".github/readme/habits-tour.gif" width="100%" alt="A guest presses Try it on Habits, checks a habit in for today (the streak goes from 9 to 10), opens its year of check-ins, switches the page to Nepali and turns on the dark theme."> <!-- @apps -->

A guest tries Habits with no sign-up: a check-in shows at once and the server answers with the new streak, the habit's year is drawn on the server, and the same page reads in Nepali and in the dark theme. <!-- @apps -->

<p>
<a href="docs/guides/taskline.md"><img src="public/portfolio/screens/taskline-board/en-light-720.webp" width="49%" alt="Taskline: a project's board, in English and the light theme."></a> <!-- @taskline -->
<a href="docs/guides/kharcha.md"><img src="public/portfolio/screens/kharcha-expense/ne-light-720.webp" width="49%" alt="Kharcha: a trip group's expenses with one open beside them, in Nepali."></a> <!-- @kharcha -->
<a href="docs/guides/chaal.md"><img src="public/portfolio/screens/chaal-analysis/en-dark-720.webp" width="49%" alt="Chaal: the analysis board after 1. e4, in the dark theme."></a> <!-- @chaal -->
<a href="docs/guides/marquee.md"><img src="public/portfolio/screens/marquee-title/ne-dark-720.webp" width="49%" alt="Marquee: a film's page, in Nepali."></a> <!-- @marquee -->
<a href="docs/guides/apps.md"><img src="public/portfolio/screens/forms-builder/en-light-720.webp" width="49%" alt="Forms: the builder of a published form with every kind of question."></a> <!-- @apps -->
<a href="docs/guides/kharcha.md"><img src="public/portfolio/screens/kharcha-spend/en-dark-720.webp" width="49%" alt="Kharcha: everything you spent, with saved searches and filters, in the dark theme."></a> <!-- @kharcha -->
</p>

Each picture opens its product's guide. They are taken from a production build with the demo data by `pnpm portfolio:screens` (the GIF by `pnpm portfolio:screens --gif`); Marquee's posters are drawn stand-ins, since the build under test has no TMDB images.
<!-- portfolio:end -->

## Requirements

- Node.js 24 (`.nvmrc`; CI, Vercel and the Docker image use it too)
- pnpm 10 (`corepack enable` picks up the version pinned in `package.json`)
- On Windows, clone to a short path of about 90 characters or fewer, such as `C:\dev\portfolio`. pnpm's nested `node_modules/.pnpm` paths add about 170 characters. Past about 260 in total, Node misreads ES modules, and tests and builds fail with `ERR_REQUIRE_CYCLE_MODULE`.

## Getting started

The quick way needs no outside service: `pnpm install`, then `pnpm setup:local` (it writes `.env` with a generated secret, compiles the messages and creates a local PGlite database with an admin and demo data) and `pnpm dev:local`. `pnpm diagnose` checks the setup and prints the fix when something doesn't start.

Or open it in a GitHub Codespace, or in VS Code's dev container: `.devcontainer/` brings Node 24, pnpm and Docker, and runs the install and `pnpm setup:local` for you. Then `pnpm dev:local`, or `pnpm dev:pg` for Postgres 17.

With a Neon database (or any Postgres):

```bash
pnpm install
cp .env.example .env    # then fill in real values (see "Environment variables")
pnpm db:migrate         # create the tables in your Neon database
pnpm db:seed admin --email you@example.com --password "at-least-12-chars" --name "You"
pnpm db:seed demo --password "at-least-12-chars"   # optional: demo roles, users and items
pnpm dev                # http://localhost:3000
```

Sign in at `/login` with the admin account, then open `/admin/test-crud`.

`pnpm dev` and `pnpm start` validate the whole environment before serving. `pnpm build` validates only the public `VITE_` variables, because those are baked into the bundle. Each command stops with a message naming every missing or invalid variable. See [.env.example](.env.example) for the full list. Set `VITE_SITE_URL` to the public origin (for example `https://example.com`) in every deployed environment: canonical, hreflang and Open Graph URLs are built from it. Visit `/health` to confirm the database connection; uptime monitors use `GET /api/health` (503 when the database is down).

## Environment variables

Everything is validated at startup with T3 Env (`src/server/env.ts` and `src/lib/env/client-schema.ts`). Only `VITE_` variables reach the browser.

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_APP_TITLE` | yes | Site name in the header and `<title>`. |
| `VITE_SITE_URL` | yes | Public origin, e.g. `https://example.com`, used for canonical, hreflang and Open Graph URLs. |
| `VITE_X_HANDLE` | no | The site's X handle (`@name`): every public page's card names it as `twitter:site` and `twitter:creator`. |
| `DATABASE_URL` | yes | Neon **pooled** connection string. |
| `DATABASE_URL_UNPOOLED` | no | Neon direct connection, used for migrations. Falls back to `DATABASE_URL`. |
| `BETTER_AUTH_SECRET` | yes | 32+ random characters (`openssl rand -base64 32`). Signs sessions. |
| `BETTER_AUTH_URL` | yes | The app's public URL, used for auth callbacks and links in emails. |
| `EMAIL_FROM` | yes | Sender, e.g. `Portfolio <hello@example.com>`. |
| `EMAIL_PROVIDER` | prod | `console` (dev) or `resend`. Production refuses to start with `console`. |
| `RESEND_API_KEY` | with Resend | Resend API key (`re_…`). |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Enable "Continue with Google" (both or neither). |
| `AUTH_REQUIRE_ADMIN_2FA` | no | `true` requires two-factor for everyone with an admin permission before they can use `/admin` (default `false`). |
| `AUTH_BREACHED_PASSWORD_CHECK` | no | `false` turns off the Have I Been Pwned check on new passwords (default `true`). |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | no | Cloudflare Turnstile on register, forgot-password and sign-in-code (both or neither). |
| `CSP_TRUSTED_TYPES` | no | Trusted Types in the CSP: `report` (default), `enforce` or `off` (0375). |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | no | Defaults for `pnpm db:seed admin`. |
| `DEMO_PASSWORD` | no | Default password for `pnpm db:seed demo`'s users. |
| `VITE_SENTRY_DSN` | no | Turns Sentry on (browser + server). |
| `VITE_SENTRY_DEV_TRACING` | no | Development only: `true` sends a trace for every request and navigation (off by default, it slows `pnpm dev`). |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST` | no | Turn PostHog on (opt-in, behind the consent banner). |
| `POSTHOG_SECRET_KEY` | no | Evaluates PostHog feature flags on the server instead of asking PostHog on each render. |
| `VITE_DEV_ROUTES` | no | For the e2e harness only: `true` keeps the `/dev` pages in a production build. The build and the server refuse it in production. |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | no | Upload source maps to Sentry during `pnpm build` (all three or none). |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | no | Image uploads (all three or none; server-only). Without them items have no images. See [docs/guides/attachments.md](docs/guides/attachments.md). |
| `CLOUDINARY_FOLDER` | no | public_id prefix for uploads (default `portfolio`). |
| `TASKLINE_REALTIME_KEY` | no | Ably API key for Taskline's live boards (Marquee's key may be the same); unset, open project pages poll every 10 s. <!-- @taskline --> |
| `TMDB_READ_TOKEN` | no | TMDB's API read token: Marquee's catalogue. Non-commercial use only. <!-- @marquee --> |
| `MARQUEE_PLAYER_BASE` | no | Where Marquee's relative source templates live, path included, when this app doesn't serve the player. <!-- @marquee --> |
| `MARQUEE_PROBE_SECRET` | no | Bearer token for Marquee's daily source probe (`/api/marquee/probe`, `.github/workflows/marquee-probe.yml`); unset, the route answers 404. <!-- @marquee --> |
| `MARQUEE_REALTIME_KEY` | no | Ably API key for Marquee's watch parties; unset, the party's UI is hidden. <!-- @marquee --> |
| `CHAAL_TOKEN_KEY` | no | Seals Chaal's Lichess tokens at rest (32 random bytes, base64; comma-separated to rotate). Unset, connecting Lichess is off. <!-- @chaal --> |
| `LICHESS_CLIENT_ID` | no | The OAuth client id Chaal shows Lichess (default `chaal`). <!-- @chaal --> |
| `LICHESS_APP_TOKEN` | no | A Lichess personal token with no scopes, server only: the opening explorer refuses calls without one. <!-- @chaal --> |
| `GEMINI_API_KEY` | no | Google AI Studio key (aistudio.google.com/apikey, the free tier): turns on "Ask about my work", Kharcha's receipt reading and Taskline's summaries and suggested subtasks (0378); unset, they are hidden. `AI_DAILY_LIMIT` (200) caps the calls a day; 0 turns them off. |
| `CRON_SECRET` | no | Bearer token for `/api/cron/*`: Coolify's scheduled tasks send it through `node cron.mjs <job>`, Vercel Cron through `vercel.json`; unset, the routes answer 404. |
| `INDEXNOW_KEY` | no | IndexNow key (8–128 letters, digits or dashes; `openssl rand -hex 16`), served at `/indexnow.txt`: published portfolio pages are announced to Bing and the other IndexNow engines when they change (0498). Set it only on the hosts that serve the domain; unset, nothing is sent. |
| `REQUEST_TIMEOUT_MS` | no | How long a server function or route may take before it answers `TIMEOUT` (default 30000; 0: no limit). Keep it under the host's function limit. |
| `VITE_MONETAG_TAG_URL`, `VITE_MONETAG_ZONE` | no | Monetag's MultiTag (script URL and `data-zone`): ads in Marquee only, after consent, never for a kids' profile (0301). |
| `MONETAG_PUSH_DOMAIN`, `MONETAG_PUSH_ZONE` | no | The push zone's `sw.js` options, served at `/sw.js` for Monetag's push notifications (0301). |
| `SERVER_TIMING` | no | `true` or `false`: whether responses carry `Server-Timing` (default: off in production). |
| `SLOW_REQUEST_MS` | no | A request slower than this leaves a `slow request` log line (default 2000; 0: never). |

## Architecture

```
src/
  routes/        file routes: _site (the portfolio at /), dev (demo and references, dev builds only), _public, _auth (sign-in), _authed (account), _admin,
                 _apps (/apps), _taskline, _marquee, _chaal, _kharcha (/app/<name>), f (a published form), l (a short link), api
  features/      feature code shared by client and server: schemas, queries, collections, components
  functions/     server functions: permission middleware + Zod validator + one call into src/server
  server/        SERVER-ONLY: env, db (Drizzle), auth, email, rbac, attachments, seo, repositories/services, Nitro routes
  middleware/    security headers + CSP nonce, CSRF, logging, error normalisation, auth/permissions, dev-only
  components/    shared UI: page, data-table, filters, navigation, dialogs, forms, layout, errors, ui (shadcn)
  lib/           isomorphic helpers: list contract, search params, seo, breadcrumbs, intl, validation, errors, stores
```

A request goes through the server entry (Sentry, locale), request middleware (headers, CSP nonce, CSRF), route guards, a loader that calls a server function (permission, validation, then a repository over Drizzle), and streams back as HTML that hydrates without refetching. The full walk-through is in [docs/guides/architecture.md](docs/guides/architecture.md).

## Guides

| Guide | Covers |
| --- | --- |
| [Architecture](docs/guides/architecture.md) | Layers and a request end to end |
| [CRUD](docs/guides/crud.md) | The one way to build a feature: its files, list page, writes, forms, server helpers, the generator |
| [Conventions](docs/guides/conventions.md) | File map, building blocks, list-page recipe, live examples |
| [Design system](docs/guides/design-system.md) | Tokens, presets, shells, the component kit, theming |
| [Routing, data, server functions](docs/guides/routing-data.md) | Loaders, SSR without refetching, streaming, server functions, errors |
| [Search params, filters, masking](docs/guides/search-filters-masking.md) | The URL list contract, filters, route masking, path params |
| [Tables and filters](docs/guides/tables-filters.md) | DataTable, FilterBar, chips, Pagination, bulk actions |
| [Forms](docs/guides/forms.md) | useAppForm, fields, validation, server field errors, rich text |
| [State](docs/guides/state.md) | Query (reads and mutations), DB (client-first apps), Store (preferences), URL |
| [RBAC](docs/guides/rbac.md) | Roles, permissions, guards, the permission matrix |
| [Attachments](docs/guides/attachments.md) | Cloudinary uploads and images |
| [SEO](docs/guides/seo.md) | Head tags, JSON-LD, sitemap, robots, manifest, icons |
| [i18n](docs/guides/i18n.md) | Messages, locale URLs, formatting |
| [Testing](docs/guides/testing.md) | Vitest, PGlite, Storybook, Playwright e2e and browser review |
| [Observability](docs/guides/observability.md) | Logs, Sentry, PostHog, feature flags |
| [Security](docs/guides/security.md) | Headers, CSP, CSRF, authorization, sanitizing |
| [Deployment](docs/guides/deployment.md) | Coolify (Docker) or Vercel, Neon or Postgres, migrations, cron |
| [Recipes](docs/guides/recipes.md) | Optional features: jobs, caching, rate limits, contact form, CSV, orgs, billing |
| [New project](docs/guides/new-project.md) | `pnpm strip-demo`, renaming, first admin, your first feature |
| [Portfolio](docs/guides/portfolio.md) | The portfolio at `/`: content, admin, media, the "Himal" design system <!-- @portfolio --> |
| [Apps](docs/guides/apps.md) | The showcase apps at `/apps`: guest sessions, ownership, adding an app <!-- @apps --> |
| [Taskline](docs/guides/taskline.md) | Taskline at `/app/taskline`: its shell, views, access matrix, services, admin <!-- @taskline --> |
| [Marquee](docs/guides/marquee.md) | Marquee at `/app/marquee`: the catalogue, sources, the player, the library, parties, the admin <!-- @marquee --> |
| [Chaal](docs/guides/chaal.md) | Chaal at `/app/chaal`: the board kit, play, puzzles, watch, community, the Lichess client <!-- @chaal --> |
| [Kharcha](docs/guides/kharcha.md) | Kharcha at `/app/kharcha`: money, splits and the ledger, Spend, budgets, people and threads, the admin <!-- @kharcha --> |

## Security

Security headers on every response, a nonce-based CSP on pages, CSRF checks on server functions, permission checks and input validation in every server function, server-side sanitizing of rich text, and verified image uploads. See [docs/guides/security.md](docs/guides/security.md).

## Deployment (Coolify or Vercel)

Production runs as a Docker image (`Dockerfile`) on a VPS with Coolify (decision 0344); `pnpm build` still produces Vercel's output on Vercel. Create a Neon (or any Postgres) database, set the variables above in the host's environment (including `VITE_SITE_URL`, `EMAIL_PROVIDER=resend` and `RESEND_API_KEY`), run `pnpm db:migrate` and `pnpm db:seed admin` against it, and deploy. Steps, cron and release checks: [docs/guides/deployment.md](docs/guides/deployment.md).

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm setup:local` | Fresh clone to runnable: `.env`, a generated secret, compiled messages and a local database. |
| `pnpm diagnose` | Check Node, `.env`, the database (latency, migrations) and ports, and print the fixes. |
| `pnpm dev` | Start the Vite dev server with SSR. |
| `pnpm dev:local` | The dev server on a local PGlite database in `.data/pglite`, kept between runs. |
| `pnpm dev:pg` | The dev server on Postgres 17 in Docker (production's major), kept in a named volume; the container stops with the server. |
| `pnpm dev:offline` | The dev server with no outside services: in-memory PGlite (migrated and seeded), console email, Sentry/PostHog/Cloudinary/Turnstile/Google off ([recipes](docs/guides/recipes.md#offline-development)). |
| `pnpm build` | Production build (client, SSR and Nitro server output in `.output/`). |
| `pnpm start` | Run the production build with Node, loading `.env` if present. |
| `pnpm gates` | Every gate below in order, narrowed to the files that changed, with a table of times. `--full` runs every suite whole; `pnpm gates:clean` stops what a killed run left behind. |
| `pnpm typecheck` | TypeScript in strict mode, no emit (the native TypeScript 7 compiler, incremental). |
| `pnpm check` | Biome lint + format check. Warnings fail the run. |
| `pnpm check:fix` | Apply Biome fixes and formatting. |
| `pnpm standard` | The standard's rules (folders, names, the one way for each thing) on the whole tree in two seconds; any deviation fails. `<file>` checks one file. |
| `pnpm docs:index` | Rewrite the index of `docs/decisions/` from its headings (a test fails when it is behind). |
| `pnpm knip` | Report unused files, exports, types and dependencies (`knip.json`). |
| `pnpm test` | Run the unit, component and server tests once (Vitest projects `unit`, `components` and `server`). |
| `pnpm test:watch` | Run the same three projects in watch mode. |
| `pnpm test:coverage` | The same run with v8 coverage (`coverage/`, HTML included), then a per-area table; fails under a floor of `vitest.config.ts`. |
| `pnpm test:mutation` | Stryker on the money code, the list contract and access (`--mutate <glob>` narrows; not in CI). |
| `pnpm test:load` | The hottest public endpoints against their p95 budgets, on a running harness server. |
| `pnpm test:visual` | Visual snapshots of the kit and the portfolio (images per platform; kept off CI). |
| `pnpm test:storybook` | Render every story in headless Chrome, twice (English/light, then Nepali/dark), run play functions and fail on any a11y violation. Uses the installed Chrome. |
| `pnpm test:e2e` | Build and start a production server (in-memory PGlite, emails captured by a fake Resend API), then run the flows (sign-up, sign-in code, password reset, Test CRUD, permissions, no-JS lists) and the browser review of every page in en/ne × light/dark × 390/768/1280. Uses the installed Chrome. |
| `pnpm db:generate` | Generate a SQL migration in `drizzle/` from schema changes. |
| `pnpm db:migrate` | Apply pending migrations (uses `DATABASE_URL_UNPOOLED` if set). |
| `pnpm db:check` | Check the migrations in `drizzle/` for consistency. |
| `pnpm db:lint` | Lint new migrations' SQL and say if a shipped one changed; `--ship` records new ones. |
| `pnpm db:studio` | Open Drizzle Studio. |
| `pnpm db:seed <name|all>` | The one entry for every seed (`--help` lists them; `--reset`, `--volume`; `docs/guides/database.md`, "Seeds"). The ones below are its names. |
| `pnpm db:seed admin` | Create the first admin user (flags or `ADMIN_*` env vars), or make an existing account one. |
| `pnpm db:explain` | Every list's and search's SQL with EXPLAIN ANALYZE on 20,000 rows a list; fails over its time budget or on a page that reads a big table whole. |
| `pnpm db:seed taskline` | Taskline's demo team: five accounts, every admin as a member, three projects and 60 tasks (`pnpm dev:local` runs it on a fresh database). Safe to rerun. <!-- @taskline --> |
| `pnpm db:seed demo` | Development data: editor and viewer roles, three users holding them (one with no role), 30 Test CRUD items. Safe to rerun. |
| `pnpm db:seed portfolio` | The portfolio's demo content, written only when there is no profile yet. <!-- @portfolio --> |
| `pnpm db:seed kharcha` | Kharcha's three demo accounts, who share a group, a few expenses and a payment (`pnpm dev:local` runs it on a fresh database). Safe to rerun. <!-- @kharcha --> |
| `pnpm tmdb:record` | Re-record Marquee's TMDB fixtures in `tests/fixtures/tmdb/` from the real API (`TMDB_READ_TOKEN`). <!-- @marquee --> |
| `pnpm marquee:probe` | Run Marquee's source probe. <!-- @marquee --> |
| `pnpm lichess:record` | Re-record Chaal's Lichess fixtures in `tests/fixtures/lichess/` from the real API. <!-- @chaal --> |
| `pnpm api:contracts` | Check that TMDB and Lichess still answer as the fixtures say (weekly on GitHub). |
| `pnpm engine:copy` | Copy Stockfish into `public/app/chaal/engine/` and `public/ne/app/chaal/engine/` (Vite runs it before dev and build). <!-- @chaal --> |
| `pnpm chaal:sounds` | Make Chaal's sound files in `public/chaal/sounds/`. <!-- @chaal --> |
| `pnpm portfolio:screens` | Retake the products' screenshots in `public/portfolio/screens/` from the e2e build (`<id>` narrows, `narrow` the phone-sized ones); `--gif` records the README's tour, `.github/readme/habits-tour.gif`. <!-- @portfolio --> |
| `pnpm portfolio:og` | Render the portfolio's social cards in `public/portfolio/og/` and the repository's social preview, `.github/readme/social-preview.png`. <!-- @portfolio --> |
| `pnpm i18n:translate` | Machine-translate Nepali for messages that have none (review the diff). |
| `pnpm i18n:check` | Report missing or empty translations, variables and plural forms. |
| `pnpm auth:schema` | Regenerate `src/server/db/schema/auth.ts` after changing Better Auth plugins. |
| `pnpm new:feature <name> [--public] [--localized]` | Generate a feature in the CRUD standard (table, migration, permissions, functions, routes, messages, tests, stories; public pages, text in both languages); see [docs/guides/crud.md](docs/guides/crud.md). Needs a committed tree. |
| `pnpm strip-demo` | Remove the removable layers (the portfolio, the apps, Taskline, Marquee, Chaal, Kharcha) for a neutral landing page; keep one with `--keep-<layer>`; it deletes itself once nothing is left. <!-- @strip-demo --> |
| `pnpm storybook` | Storybook dev server on http://localhost:6006. |
| `pnpm build-storybook` | Static Storybook in `storybook-static/`. |

## CI and git hooks

GitHub Actions (`.github/workflows/ci.yml`) runs typecheck, check, knip, a schema-vs-migrations check, test, test:storybook, test:e2e (5 shards, on Postgres), build and build-storybook on every pull request and push to `main`; `.github/workflows/security.yml` runs `pnpm audit`, gitleaks and CodeQL. `pnpm install` installs git hooks (`lefthook.yml`): Biome on staged files before a commit, typecheck and unused-dependency checks before a push. Dependabot opens grouped update PRs weekly. Version pinning rules: decision 0119.

## Testing

`pnpm test` runs unit, server (real SQL on PGlite) and jsdom component tests; `pnpm test:storybook` renders every story in Chrome twice (en/light, ne/dark) and fails on any accessibility violation; `pnpm test:e2e` runs the flows and the browser review against a production build; `pnpm test:coverage` prints coverage by area. What lives where and the patterns to copy: [docs/guides/testing.md](docs/guides/testing.md).

## Storybook

Stories sit next to their components (`*.stories.tsx`) and run in the app's providers with mocked server functions (`.storybook/`). The toolbar switches language and theme. `pnpm storybook` opens it; see [docs/guides/testing.md](docs/guides/testing.md#storybook).

## Internationalisation (English + Nepali)

English lives at `/`, Nepali under `/ne/`; every string is a message in `messages/en.json` and `messages/ne.json` (tests check parity and unused keys), and values are formatted with `src/lib/i18n/intl.ts`. See [docs/guides/i18n.md](docs/guides/i18n.md).

## Routing, data and server functions

Loaders call `ensureQuery(queryClient, …)` and components read with `useSuspenseQuery`, so pages render on the server and hydrate without refetching. Server functions are `createServerFn().middleware([requirePermission("…")]).validator(zodInput(schema)).handler(…)`. See [docs/guides/routing-data.md](docs/guides/routing-data.md).

## Forms

Build forms with `useAppForm` and the field library (`src/components/forms`), validated by one Zod schema from `src/lib/validation.ts` on both sides. Try every field at `/dev/forms` (`pnpm dev`). See [docs/guides/forms.md](docs/guides/forms.md).

## State: Query, DB and Store

Query for server data you read and its mutations for what you change (optimistic, rolled back on refusal), TanStack DB collections for client-first apps, the Store (cookies) for UI preferences, the URL for view state. See [docs/guides/state.md](docs/guides/state.md).

## Building a feature (the CRUD standard)

Every admin section is built one way: [docs/guides/crud.md](docs/guides/crud.md) is the only "add a feature" text, and `pnpm new:feature projects [--public] [--localized]` generates it, passing every gate as generated (an admin section with search, sort, pagination, create, edit with the version check, delete, an audit row for each change; `--public` adds public list and detail pages, `--localized` text in both languages). Starting a whole new project (strip the demo first): [docs/guides/new-project.md](docs/guides/new-project.md).

`/admin/test-crud` (admin) and `/dev/test-crud` (public, a dev reference) make up the reference feature. The Test CRUD files for each layer:

| Layer | File | What it shows |
| --- | --- | --- |
| Table | `src/server/db/schema/test-crud.ts` | Drizzle table. Then run `pnpm db:generate` and `pnpm db:migrate`. |
| URL contract and schemas | `src/features/test-crud/search.ts`, `schema.ts` | `listSchema` (search params, the list's input, defaults), one strict Zod schema for the form and the server, DTO schemas |
| Data access | `src/server/test-crud/repository.ts`, `service.ts` | `listPage`, `updateVersioned`, `uniqueViolation`, audited changes (`withAudit`), tested on PGlite (`tests/server/test-crud-*.test.ts`) |
| Server functions | `src/functions/test-crud.ts` | `requirePermission("test-crud:<action>")` then `withServices` on every function, `.validator(zodInput(schema))`, one service call; images as attachment ids |
| Keys and queries | `src/features/test-crud/keys.ts`, `queries.ts` | Loader `ensureQuery` for SSR; `mutationOptions` run by `useCrudMutation` (publish and delete show at once on every cached page, through the list's TanStack DB collection in `collection.ts`, and roll back) and `useCrudForm` |
| UI | `src/routes/_admin/admin/test-crud/*`, `src/features/test-crud/components/*`, `columns.tsx`, `filters.tsx` | `CrudListPage` with Test CRUD's columns, filters (status, tags, price, dates, image) and chip specs, URL sorting and paging, bulk delete, a "Quick edit" dialog via route masking (`QueryDialog`), a form split with `withForm`, toasts and the unsaved-changes guard |
| Public pages (a dev reference) | `src/routes/dev/test-crud/*`, `src/functions/test-crud-public.ts` | SSR card grid and detail page that work without JavaScript, a masked "Quick view" dialog, published items only, localized 404 for drafts and invalid slugs. They live under `/dev` (dev builds only), so their heads are private; a real public page uses `seo()`/`listSeo()` instead |

Images are Cloudinary attachments: uploaded straight from the browser with a server signature, verified, and linked when the item is saved ([docs/guides/attachments.md](docs/guides/attachments.md), decision 0098).

For a public page's head, use `seo({ title, description, path, image, jsonLd })` from `src/lib/seo.ts` (lists: `listSeo()`). It returns the title, description, robots, canonical URL, `hreflang` alternates for every locale plus `x-default`, Open Graph and Twitter tags, and JSON-LD. Private pages use `privateHead()`. The sitemap, robots.txt and the web manifest are server routes. See [docs/guides/seo.md](docs/guides/seo.md).

## Observability: Sentry and PostHog

Both optional and off without their variables. Every response carries an `x-request-id`, also in the log lines, the Sentry event and the error page; Sentry reports unexpected errors; PostHog is opt-in behind a consent banner; feature flags are evaluated on the server. See [docs/guides/observability.md](docs/guides/observability.md).

## Authentication

Better Auth (`src/server/auth/auth.ts`) provides:
- email and password sign-up with required email verification;
- email-code (OTP) sign-in;
- password reset;
- email change, with a security notice to the old address;
- password change and session management;
- two-factor authentication (authenticator app + backup codes), optionally required for admins;
- breached-password checks, an optional Turnstile captcha and a honeypot on the auth forms;
- account deletion confirmed by email, a JSON export of your data, and linking or unlinking Google;
- optional Google sign-in, which appears only when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set;
- an `admin` flag for the first administrator; everything else is roles and permissions edited in the admin area ([docs/guides/rbac.md](docs/guides/rbac.md)).

```bash
pnpm db:migrate                       # creates the auth tables
pnpm db:seed admin --email you@example.com --password "at-least-12-chars" --name "You"
```

- **Seeding an admin:** `db:seed admin` also reads `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` from `.env`. An account that already exists keeps its password and becomes an admin; with `NODE_ENV` or `VERCEL_ENV` set to `production`, add `--production`.
- **Protecting data:** Use `.middleware([requireUser])` or `.middleware([requirePermission("…")])` on server functions. The `_authed` and `_admin` layouts guard navigation (`_admin` asks the server when entering the area; any permission opens it), and each admin section route checks its own permission with `assertRoutePermission`.
- **Rate limits:** They are stored in the database and keyed by a trusted client IP (`src/server/auth/client-ip.ts`). Behind a reverse proxy other than Vercel, set that proxy's trusted header there.
- **Schema changes:** After changing auth plugins, regenerate the schema with `pnpm auth:schema`, then run `pnpm db:generate` and `pnpm db:migrate`.

## Email

- **Sending:** Call `sendEmail({ to, template, data, locale })` from server code (`src/server/email/send.ts`). Pass the recipient's language, not the current page's.
- **Templates:** They live in `src/server/email/templates/` and are registered in `index.ts` with a subject and sample data.
- **Preview:** In development, open `/dev/emails` to see every template in English and Nepali, as HTML and plain text. The preview only exists on the dev server.
- **Delivery in development:** Emails are printed to the terminal (console provider) unless `RESEND_API_KEY` is set.
- **Production:** Resend is required. A production server refuses to start with the console provider or without `RESEND_API_KEY`. To smoke-test a production build locally, set `RESEND_API_KEY` (and clear `EMAIL_PROVIDER`) for that run.

## Adding shadcn/ui components

```bash
pnpm dlx shadcn@latest add <component>
```

The shadcn CLI (4.21.0) currently writes `import { cn } from "cn"`. Replace it with `import { cn } from "@/lib/utils"` after adding a component. `pnpm typecheck` fails until you do. Never install the `cn` npm package to make it pass: it's an unrelated library (decision 0118). Delete the `"use client"` line the CLI puts on some components: it means nothing here, and the server build warns about each one (decision 0293).

## Contributing

Issues and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) has the setup (on Windows, a short path), the checks to run and what a pull request needs.

## License

MIT. See [LICENSE](LICENSE).


test
test
