# Master Plan: Bilingual SSR Portfolio App

This document is the single source of truth for the project. Every task reads it fully before starting and does **only** the phase it names. If reality forces a change to this plan, update this file in the same commit and record the reason in `docs/decisions.md`.

---

## 1. Goals

1. **Fast, SSR, SEO-friendly.** Public pages render fully on the server, work with JavaScript disabled, and ship correct meta, Open Graph, canonical and `hreflang` tags.
2. **Public side and admin side.** Anonymous visitors browse published content. Authenticated admins manage content through a protected admin area.
3. **Fully bilingual.** English (`en`, base locale) and Nepali (`ne`). Every user-facing string, email, validation message, meta tag and formatted value (date, number, NPR currency, relative time) is localized. Devanagari renders correctly without layout shift.
4. **Reference feature.** "Test CRUD" is the canonical, end-to-end example (schema, server functions, admin UI, public pages, events, tests, stories). Every future feature is built by copying its shape.
5. **Production quality.** TypeScript strict, no `any`, no `@ts-ignore`, no unexplained lint suppressions. Secrets never reach the client bundle. Observability, accessibility, security headers and tests are built in, not bolted on.

### Non-goals

- SMS or phone-based authentication.
- Multi-tenant or organisation features.
- Locales beyond `en` and `ne`. The setup must make adding one easy, but none are shipped.
- A CMS beyond what Test CRUD demonstrates.

### Global rules (apply to every phase)

- Check the current official docs for every library before using it. Follow the officially recommended TanStack Start / SSR integration. Do not rely on memory for APIs or versions.
- No `any`, no `@ts-ignore`, no disabled lint rule without an inline comment explaining why.
- After Phase 4, no hardcoded UI text. Everything goes through Paraglide in both locales.
- Server-only code (env, db, auth, email, secrets) must never be importable from client code.
- Every non-obvious choice goes in `docs/decisions.md` as **What**, **Why**, **Alternatives considered**.
- Every phase ends with `pnpm typecheck`, `pnpm check`, `pnpm test` (once tests exist) and `pnpm build`, all green with no warnings, followed by a conventional commit.
- Every phase ends with a short report: what was done, files touched, commands run and results, anything deferred or uncertain.

---

## 2. Stack

| Tool | Role |
| --- | --- |
| **TanStack Start** (React, Vite) | Full-stack framework: file-based routing, SSR, streaming, server functions, server routes. |
| **TanStack Router** | Type-safe routing, loaders, `beforeLoad` guards, Zod-validated search params, typed router context. |
| **TypeScript** (strict) | Type safety end to end, including route params, search params and server function I/O. |
| **Vite** | Dev server and bundler. Hosts the Start, Tailwind and Paraglide plugins. |
| **Tailwind CSS v4** | Styling via the official `@tailwindcss/vite` plugin, CSS-first config and design tokens. |
| **shadcn/ui** | Accessible, copy-in component primitives themed by our tokens. |
| **T3 Env** | Zod-validated environment variables, split into server and client schemas, failing fast at startup. |
| **Zod** | Single schema language for env, search params, forms, server function input and DTOs. |
| **Paraglide JS 2** (inlang) | Compile-time, tree-shakable i18n messages with URL-based locale routing for `en` and `ne`. |
| **TanStack Query** | Server-state cache with the official SSR integration for Start (dehydrate/hydrate handled for us). |
| **TanStack Form** | Headless, type-safe forms, composed via `createFormHook` into a reusable field library. |
| **TanStack DB** | Reactive client collections on top of Query for optimistic mutations with rollback (Test CRUD admin). |
| **TanStack Store** | Small reactive client stores: theme, admin sidebar, table preferences. |
| **Better Auth** | Email + password, email verification, email OTP, password reset, optional Google OAuth, admin roles, rate limiting. |
| **Drizzle ORM** | Type-safe SQL schema, queries and migrations via `drizzle-kit`. |
| **Neon** | Serverless Postgres. Driver choice (HTTP vs WebSocket pool) is decided in Phase 3. |
| **React Email** | Email templates as React components, localized through Paraglide. |
| **Resend** | Production email delivery behind our `EmailProvider` interface. |
| **Sentry** | Error and performance monitoring on client and server via the official TanStack Start SDK, with source maps. |
| **PostHog** | Consent-gated product analytics, pageviews, identify/reset and feature flags (`posthog-js` + `posthog-node`). |
| **Storybook** | Component workshop (Vite builder) with locale/theme toolbar, a11y addon and interaction tests. |
| **Vitest** + **Testing Library** | Unit, component and server-function tests with v8 coverage. |
| **Biome** | Single tool for linting and formatting. No ESLint or Prettier. |
| **pnpm** | Package manager. Lockfile committed. |

### Integration notes verified against official docs (2026-09-29)

These are starting points. Re-check the docs when the phase runs.

- **TanStack Start** is at Release Candidate status. Use the official starter and its documented hosting adapter.
- **Paraglide JS 2** has an official TanStack Start example (`TanStack/router` repo, `examples/react/start-i18n-paraglide`). It uses the Vite plugin, `paraglideMiddleware` in the server entry, and router `rewrite` with `deLocalizeUrl` / `localizeUrl`.
- **Better Auth** mounts its handler at a catch-all API route and requires the `tanstackStartCookies` plugin from `better-auth/tanstack-start` as the last plugin.
- **Sentry** ships `@sentry/tanstackstart-react`. It is marked alpha, so pin the version and record it in decisions.
- **Drizzle + Neon**: HTTP driver for single non-interactive queries, WebSocket driver when interactive transactions or sessions are needed.

### Deployment target (assumption, confirm before Phase 3)

Default target is a **Node-compatible serverless host (Vercel)** using TanStack Start's officially documented hosting adapter at the time of Phase 1. This drives the Neon driver choice in Phase 3 and the header mechanism in Phase 12. If the target changes, update this section and `docs/decisions.md`.

---

## 3. Target folder structure

Exact file names follow the official starter where it differs. Folder responsibilities are fixed.

```
.
├── docs/
│   ├── PLAN.md                  # this file
│   └── decisions.md             # ADR-style log of non-obvious choices
├── messages/
│   ├── en.json                  # Paraglide source messages (base locale)
│   └── ne.json                  # must have identical keys to en.json
├── project.inlang/              # inlang settings + paraglide.config.ts (compiler options)
├── drizzle/                     # generated SQL migrations (committed)
├── public/                      # static assets, self-hosted font files if needed
├── vite/
│   └── email-preview-plugin.ts  # dev-server-only /dev/emails (apply: "serve")
├── scripts/
│   ├── seed-admin.mjs           # creates the first admin user (wraps Better Auth create-admin)
│   └── coverage-report.mjs      # per-area coverage table (pnpm test:coverage)
├── .storybook/                 # main.ts, own vite.config.ts, preview (locale/theme toolbar), mocks/, vitest setups
├── src/
│   ├── routes/
│   │   ├── __root.tsx           # document shell, head, <html lang>, error/notFound
│   │   ├── health.tsx           # database health page (Phase 3)
│   │   ├── _public/verify-email, reset-password  # public: a signed-in user may need them
│   │   ├── _public/             # public layout: header, footer
│   │   │   ├── index.tsx
│   │   │   └── test-crud/
│   │   │       ├── index.tsx    # SSR card grid
│   │   │       └── $slug.tsx    # SSR detail page
│   │   ├── _auth/               # login, register, sign-in-code (OTP), forgot-password
│   │   ├── _authed/             # requires a session (account: profile, email, password, sessions)
│   │   ├── _admin/              # requires admin role (sidebar layout)
│   │   │   └── admin/test-crud/ # index (list), new, $id (edit)
│   │   ├── api/
│   │   │   └── auth/$.ts        # Better Auth handler
│   │   └── _public/dev/forms.tsx # dev-only form showcase (404 + tree-shaken in production)
│   ├── server/                  # SERVER-ONLY. Never imported by client code.
│   │   ├── env.ts               # T3 Env server schema
│   │   ├── db/
│   │   │   ├── client.ts        # Drizzle + node-postgres pool (Neon)
│   │   │   ├── connection-string.ts # sslmode normalisation
│   │   │   ├── health.ts        # database health check
│   │   │   └── schema/          # one file per domain (auth, test-crud)
│   │   ├── auth/                # Better Auth instance, session lookup, email locale, trusted client IP
│   │   ├── http/                # per-request AppError -> HTTP status record
│   │   ├── email/
│   │   │   ├── types.ts         # EmailProvider interface, EmailMessage
│   │   │   ├── providers/       # ConsoleProvider, ResendProvider
│   │   │   ├── config.ts        # selectEmailProvider() rules + getEmailProvider()
│   │   │   ├── templates/       # React Email templates + typed registry
│   │   │   ├── render.ts        # renderEmail(id, data, { locale }) -> subject/html/text
│   │   │   ├── send.ts          # sendEmail(): render in recipient locale + deliver
│   │   │   └── preview.ts       # helpers for the dev-only preview
│   │   ├── rich-text/           # sanitize.ts: allowlist sanitizer for rich-text HTML (returns SafeHtml)
│   │   ├── test-crud/           # repository.ts (Drizzle queries), service.ts (server fn logic), image.ts (signature checks)
│   │   ├── routes/              # Nitro routes (images.ts: GET /api/images/:id), registered in vite.config.ts
│   │   ├── analytics/           # posthog.ts: consent-gated server events + SSR feature flags (posthog-node)
│   │   └── plugins/             # Nitro plugins run at boot (validate-env.ts)
│   ├── middleware/              # Start middleware (isomorphic; outside src/server so start.ts can import it):
│   │                            #   security-headers (CSP nonce), csrf, logging, errors, auth (session/user/admin guards)
│   ├── functions/               # createServerFn definitions, grouped by feature
│   │   ├── health.ts
│   │   ├── feature-flags.ts     # server-evaluated PostHog flags (SSR-safe)
│   │   ├── dev.ts               # dev-only helpers (rich-text sanitize preview; refuses in production)
│   │   ├── test-crud.ts         # admin server functions (all behind requireAdminMiddleware)
│   │   └── test-crud-public.ts  # public reads: published items only, drafts are NOT_FOUND
│   ├── features/
│   │   ├── auth/                # auth UI, error mapping, validation, session queries
│   │   ├── dev/                 # dev-only pages (forms showcase)
│   │   └── test-crud/           # constants, schema.ts (shared Zod + DTOs), form-data.ts (create/update wire format),
│   │                            #   queries, collection (TanStack DB), components/
│   ├── components/
│   │   ├── errors/              # error, not-found and pending pages
│   │   ├── ui/                  # shadcn/ui primitives
│   │   ├── layout/              # header, footer, admin sidebar, language switcher, theme toggle,
│   │   │                        #   observability.tsx (consent banner, PostHog/Sentry sync)
│   │   └── forms/               # useAppForm/withForm (index.ts), contexts, field shell (a11y wiring),
│   │                            #   fields/ (text, number, choice, phone/otp, date/time, slider/tags/color,
│   │                            #   file/image, rich text), Form, SubmitButton, FormErrorSummary
│   │   └── rich-text-content.tsx # renders SafeHtml (the only innerHTML sink)
│   ├── lib/
│   │   ├── client-env.ts        # validated client env (import this)
│   │   ├── client-env.schema.ts # T3 Env client schema (also used by vite.config.ts)
│   │   ├── env.shared.ts        # env error formatting
│   │   ├── intl.ts              # locale-aware date, number, NPR currency, relative time
│   │   ├── intl-ne.ts           # portable CLDR ne data (browsers lack ICU ne)
│   │   ├── i18n/                # locale header + server-function locale middleware
│   │   ├── validation.ts        # localized Zod helpers
│   │   ├── date-only.ts         # "YYYY-MM-DD" calendar dates without time-zone drift
│   │   ├── safe-html.ts         # SafeHtml brand type
│   │   ├── query.ts             # QueryClient factory (per request on the server)
│   │   ├── errors.ts            # AppError + serialization adapter
│   │   ├── fn-input.ts          # zodInput(): Zod -> AppError(BAD_REQUEST) for server fn input
│   │   ├── session.ts           # Session types (router context, middleware)
│   │   ├── redirect.ts          # safe ?redirect= validation
│   │   ├── seo.ts               # page title template + seo(): canonical, hreflang, Open Graph
│   │   ├── csp.ts               # Content-Security-Policy builder + static security headers
│   │   ├── zod-config.ts        # Zod jitless mode (CSP forbids eval); imported first
│   │   ├── stores/              # TanStack Store: theme, sidebar, table prefs (cookie-backed, one store per router)
│   │   ├── db.ts                # TanStack DB client per request + queryClientOf() for query collections
│   │   ├── analytics.ts         # posthog-js wrapper: loaded only after consent
│   │   ├── observability/       # sentry.ts: shared Sentry options (no DSN = off)
│   │   ├── fonts.ts             # font preload links
│   │   └── utils.ts             # cn() and small helpers
│   ├── paraglide/               # GENERATED by the Paraglide Vite plugin (gitignored)
│   ├── routeTree.gen.ts         # GENERATED by the Start Vite plugin (committed)
│   ├── styles/
│   │   └── app.css              # Tailwind entry, tokens, light/dark themes, fonts
│   ├── router.tsx               # createRouter, context, Query + DB SSR integrations, preferences store, i18n rewrite
│   ├── client.tsx               # client entry (imports instrument.client first)
│   ├── instrument.client.ts     # Sentry browser init (only with VITE_SENTRY_DSN)
│   ├── instrument.server.ts     # Sentry server init (only with VITE_SENTRY_DSN)
│   ├── server.ts                # server entry: Sentry wrap, Paraglide middleware
│   └── start.ts                 # createStart: global request + function middleware
├── tests/
│   ├── setup/                   # env.ts (baseline env), dom.ts (jest-dom, cleanup, jsdom polyfills)
│   ├── unit/                    # schemas, validation, intl, env, provider selection
│   ├── components/              # every form field (forms/harness.tsx), layout components
│   ├── server/                  # server logic (PGlite), guards, route guards, auth/admin rejection, email providers
│   ├── email/                   # templates render in both locales
│   └── i18n/                    # message key parity
├── .env.example
├── biome.json
├── drizzle.config.ts
├── vite.config.ts
├── vitest.config.ts
├── tsconfig.json
└── package.json
```

Stories live next to their components as `*.stories.tsx`.

**Boundary rule.** Anything under `src/server/` is server-only. Phase 2 adds an automated guard (test and/or build check) that fails if client code imports it. Server functions in `src/functions/` may import `src/server/`. Components and routes call server functions and never import `src/server/` directly.

---

## 4. Phases

Each phase lists **Scope**, **Deliverables** and **Acceptance criteria**. Every phase also inherits the global rules in section 1: green `typecheck`, `check`, `test` (once present) and `build`, a decisions entry for each non-obvious choice, a conventional commit and a short report.

| Phase | Name | Task(s) |
| --- | --- | --- |
| 1 | Scaffold & tooling | 1 |
| 2 | Environment validation | 2 |
| 3 | Database | 3 |
| 4 | Internationalisation | 4 |
| 5 | Router, SSR & server functions | 5 |
| 6 | Email + authentication | 6 (email), 7 (auth) |
| 7 | Form system | 8 (core fields), 9 (advanced fields) |
| 8 | State & reactive data | 10 |
| 9 | Test CRUD | 11 (backend + admin), 12 (public) |
| 10 | Observability | 13 |
| 11 | Storybook + testing | 14 (Storybook), 15 (testing pass) |
| 12 | Polish & final verification | 16 |

### Phase 1: Scaffold & tooling

**Scope.** Create the app from the current official TanStack Start starter and set up tooling. No features.

**Deliverables**
- TanStack Start app from the official starter, TypeScript strict.
- Biome for lint and format. All ESLint/Prettier config and dependencies removed.
- Tailwind v4 via the official Vite plugin, with initial design tokens.
- shadcn/ui initialised for TanStack Start with button, input, card, dialog, dropdown-menu and sonner.
- Fonts: one Latin font and Noto Sans Devanagari (or equivalent), self-hosted or preloaded, `font-display` set, metric-matched fallbacks so there is no visible layout shift.
- `package.json` scripts: `dev`, `build`, `start`, `typecheck`, `check`, `check:fix`, `test`, `test:watch`, `db:generate`, `db:migrate`, `db:push`, `db:studio`, `storybook`, `build-storybook`. Stubs that print a clear "not installed yet" message are acceptable for later tools.
- `.gitignore` covering `node_modules`, build output, `.env`, generated Paraglide output.

**Acceptance criteria**
- `pnpm typecheck`, `pnpm check` and `pnpm build` pass with no warnings.
- `pnpm dev` serves the home page with SSR HTML visible via view-source.
- No ESLint or Prettier files or dependencies remain.
- Fonts load with preload links in `<head>` and no layout shift from font swap on the home page.

### Phase 2: Environment validation

**Scope.** Typed, validated environment for server and client.

**Deliverables**
- T3 Env server schema in its own file (`src/server/env.ts`) and client schema in its own file (`src/lib/env/client.schema.ts`, consumed via `src/lib/env/client.ts`). Client files avoid the `*.client.*` name, which TanStack Start import protection reserves for client-only code.
- Client: `VITE_APP_TITLE`, shown in the header and used in `<title>`.
- Server: `DATABASE_URL` (validated as a postgres URL), `EMAIL_PROVIDER` (`console` or `resend`), `RESEND_API_KEY` (optional), `EMAIL_FROM`.
- Complete, commented `.env.example`. `.env` gitignored.
- Startup fails with a clear, human-readable message on missing or invalid env.
- A test proving the server env module cannot be imported from client code.

**Acceptance criteria**
- Removing or corrupting a required variable makes `pnpm dev` and `pnpm start` fail immediately with a message naming it.
- The client bundle contains no server variable names or values, verified by searching the build output.
- The import-boundary test passes, and fails when the boundary is deliberately broken.

### Phase 3: Database

**Scope.** Drizzle + Neon wiring and migration tooling. No feature tables yet.

**Deliverables**
- Neon driver chosen from current Neon + Drizzle docs against the deploy target, recorded in `docs/decisions.md`.
- `drizzle.config.ts`, `src/server/db/schema/` and a server-only `src/server/db/client.ts`.
- Working scripts: `db:generate`, `db:migrate`, `db:push`, `db:studio`.
- A `health` server function that runs a trivial query and returns status and latency.

**Acceptance criteria**
- The health server function returns OK against a real Neon database.
- The db client is only imported from server code, enforced by the Phase 2 boundary check.

### Phase 4: Internationalisation

**Scope.** Paraglide JS 2 exactly as in the official TanStack Start example.

**Deliverables**
- Paraglide Vite plugin, server middleware and router URL rewrite.
- Locales `en` (base) and `ne`. URL strategy: `/` for English, `/ne/...` for Nepali. Cookie and `Accept-Language` fallbacks only as the docs recommend.
- `<html lang>` correct on SSR for both locales.
- Preload the Devanagari font subset only on `ne` pages (see decision 0007).
- Language switcher that preserves path and search params. (The URL hash is not preserved: browsers never send it to the server, so SSR cannot render it.)
- `src/lib/i18n/intl.ts` with date, number, NPR currency and relative-time helpers built on `Intl` and keyed to the current locale.
- Test asserting `messages/en.json` and `messages/ne.json` have identical keys.
- All existing UI text migrated to messages.

**Acceptance criteria**
- `/` renders English and `/ne` renders Nepali on the server, each with the correct `lang`.
- Switching language keeps the current path and query.
- No hydration warnings in the browser console when loading and switching both locales. The report states exactly how this was verified.
- Key-parity test passes and no hardcoded UI strings remain.

### Phase 5: Router, SSR & server functions

**Scope.** Routing architecture, data-loading patterns and the middleware skeleton.

**Deliverables**
- Root route with localized `head` (meta, title template), `errorComponent` and `notFoundComponent`.
- Typed router context with `queryClient` and a `session` slot.
- The official TanStack Query SSR integration for Start. No hand-written dehydrate/hydrate.
- Loaders using `ensureQueryData`, with `pendingComponent` and `errorComponent`.
- One streaming example: deferred promise with `Suspense` / `Await`.
- Zod-validated search params.
- Server function middleware: request logging, error normalisation to a typed error shape, placeholder `auth` and `admin` middleware.
- Layout routes `_public`, `_auth` (login/register stubs), `_authed` and `_admin` with wired `beforeLoad` hooks. Stub guards are allowed.

**Acceptance criteria**
- Data fetched in a loader is present in the SSR HTML and not refetched on hydration.
- The streaming example shows a fallback, then the streamed content.
- Invalid search params are corrected or rejected per schema.
- A thrown server error reaches the client as the normalised shape and renders the localized error component.

### Phase 6: Email + authentication

#### Phase 6a: Email system (Task 6)

**Deliverables**
- `EmailProvider` interface with `ConsoleProvider` (dev) and `ResendProvider`.
- Provider selection from env: console in development, Resend when configured, clear error in production when no provider is configured.
- React Email templates: verify email, OTP code, password reset, email changed, welcome. Localized via Paraglide in `en` and `ne`, with Devanagari rendering correctly.
- Dev-only preview route listing every template in both locales, unreachable in production builds.
- Tests for provider selection.

**Acceptance criteria**
- Each template renders in both locales in the preview route.
- A production build neither contains nor serves the preview route, verified by requesting it and by inspecting build output.
- Provider selection tests cover development, production with Resend, and misconfigured production.

#### Phase 6b: Authentication (Task 7)

**Deliverables**
- Better Auth with the Drizzle adapter and the official TanStack Start integration, including the `tanstackStartCookies` plugin. Auth schema generated and migrated.
- Email + password with required email verification, email OTP sign-in, password reset, and optional Google OAuth enabled only when its env vars are set.
- Admin plugin with `user` and `admin` roles. Rate limiting on auth endpoints.
- All auth emails sent through the Phase 6a email system.
- Localized pages: login, register, verify email, OTP, forgot password, reset password, account settings (name, email change, password change, active sessions).
- Real guards: `_authed` redirects to login with a return URL, and `_admin` checks the role on the server.
- Seed script creating an admin user from env or CLI arguments.
- No SMS or phone auth.

**Acceptance criteria**
- These flows work end to end in dev with the console provider: register, verify, log in, OTP login, forgot and reset password, email change, password change, session revoke.
- Anonymous users on `_authed` routes are redirected with a working return URL. Non-admins are refused on `_admin` routes by the server, not just hidden in the UI.
- The Google button is absent when its env vars are missing.
- Rate limiting triggers on repeated failed logins.

### Phase 7: Form system

#### Phase 7a: Core fields (Task 8)

**Deliverables**
- `createFormHookContexts` + `createFormHook`, exporting `useAppForm` and `withForm`.
- `src/lib/validation.ts`: localized Zod helpers (required, email, password strength, URL, number range, currency) returning Paraglide messages.
- Fields wired to shadcn/ui and fully accessible (label, description, `aria-invalid`, `aria-describedby`, error text): TextField, TextareaField, EmailField, PasswordField (show/hide + strength), NumberField, CurrencyField (NPR default, locale-aware), SelectField, ComboboxField, MultiSelectField, RadioGroupField, CheckboxField, CheckboxGroupField, SwitchField, UrlField, SubmitButton (pending/disabled), FormErrorSummary (focuses on submit failure).
- A Vitest + Testing Library test per field covering render, input, validation error and a11y attributes.

#### Phase 7b: Advanced fields (Task 9)

**Deliverables**
- PhoneField: libphonenumber-js, +977 default, country picker, stores E.164.
- OtpField: 6 digits, paste support, `autocomplete="one-time-code"`.
- DateField, DateRangeField and TimeField with locale-aware display.
- SliderField, TagsInputField, ColorField.
- FileField and ImageField with size/type validation, preview and drag-and-drop.
- RichTextField (Tiptap), loaded client-only with a server placeholder of matching dimensions, with a toolbar, and sanitized before storage and on render.
- Dev-only `/dev/forms` showcase rendering every field in both locales.
- Tests for every new field.

**Acceptance criteria (7a + 7b)**
- Every field has a passing test and appears in the showcase.
- Validation messages appear in the active locale.
- The rich text field causes no hydration warning and no layout jump on load.
- `/dev/forms` is unreachable in production builds.

### Phase 8: State & reactive data (Task 10)

**Deliverables**
- TanStack Store for theme (light/dark/system, no flash on SSR via cookie or inline script per best practice), admin sidebar open/collapsed, and persisted table preferences (page size, visible columns).
- A TanStack DB query-collection pattern backed by TanStack Query, ready for Test CRUD.
- A `docs/decisions.md` entry explaining when to use DB vs Query vs Store in this app, with examples.

**Acceptance criteria**
- A hard reload in dark mode shows no light flash.
- Sidebar and table preferences survive reload.
- No hydration warnings from theme or preference state.

### Phase 9: Test CRUD (reference feature)

#### Phase 9a: Backend + admin (Task 11)

**Deliverables**
- `test_crud` table: `id`, `slug` (unique), `title`, `summary`, `body` (rich text), `status`, `price`, `phone`, `tags`, `image`, `published_at`, `created_by`, `created_at`, `updated_at`. Migration generated and applied.
- One shared Zod schema used by both forms and server functions.
- Server functions for list (paginated, sortable, searchable, filterable), get, create, update, delete and bulk delete, all behind auth + admin middleware.
- Admin UI: table with URL-driven pagination, sort, search and filters (Zod search params); create/edit forms built only from the reusable fields; delete and bulk delete with confirmation; optimistic updates via TanStack DB with rollback; toasts; an unsaved-changes warning. Fully localized.

#### Phase 9b: Public side (Task 12)

**Deliverables**
- `/test-crud`: SSR card grid with search and pagination in the URL, skeletons and an empty state.
- `/test-crud/$slug`: SSR detail page with sanitized rich text and a localized 404 for missing or unpublished slugs.
- Responsive, built on design tokens, correct in both themes.
- Localized meta, Open Graph, canonical and `hreflang` (en/ne) tags on both pages.
- Only published items visible publicly.

**Acceptance criteria (9a + 9b)**
- Anonymous and non-admin calls to admin server functions are rejected server-side.
- A failed mutation visibly rolls back the optimistic change and shows a localized toast.
- Public pages render full content with JS disabled.
- Draft items return the localized 404 publicly.

### Phase 10: Observability (Task 13)

**Deliverables**
- Sentry via the official TanStack Start SDK: client + server, source maps uploaded on build, user context set after login and cleared on logout.
- PostHog client (`posthog-js`) and server (`posthog-node`): consent toggle with no tracking before consent, route-change pageviews, `identify` on login and `reset` on logout, one SSR-safe feature flag visibly affecting the UI, and Test CRUD events (created, updated, deleted, viewed).
- All Sentry and PostHog env vars added to T3 Env as optional.

**Acceptance criteria**
- With keys absent, the app runs and builds with no errors or warnings and makes no network calls to either service.
- With keys present, a test error appears in Sentry with a readable stack trace, and PostHog events appear only after consent.
- The feature flag renders identically on server and client.

### Phase 11: Storybook + testing

#### Phase 11a: Storybook (Task 14)

**Deliverables**
- Storybook (Vite builder) loading Tailwind and fonts.
- Toolbar toggles for locale (en/ne) and theme (light/dark).
- a11y addon enabled.
- Stories for every form field, the layout components (header, footer, admin sidebar, language switcher) and the Test CRUD components (card, table, form).
- Interaction tests (play functions) for the login form and the Test CRUD form.

#### Phase 11b: Testing pass (Task 15)

**Deliverables**
- Tests covering Zod schemas and validation helpers, every form field, Test CRUD server functions (including auth/admin rejection), auth guards, email templates in both locales, i18n key parity and env validation.
- v8 coverage enabled with a per-area report.

**Acceptance criteria (11a + 11b)**
- `pnpm build-storybook` passes and the a11y addon reports no violations.
- `pnpm test` is green and coverage is reported per area.

### Phase 12: Polish & final verification (Task 16)

**Deliverables**
- Security headers: CSP compatible with Sentry and PostHog, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- Accessibility and responsive review of every page in both locales and both themes at mobile, tablet and desktop widths, with fixes.
- README: setup, env vars, scripts, architecture overview, and how to add a new feature using Test CRUD as the template.
- `docs/decisions.md` finalised.
- A walk through the Definition of Done (section 5) item by item, fixing failures, then the final summary (section 6).

**Acceptance criteria**
- Every Definition of Done item is checked with evidence.
- Headers are verified on a production build response.

---

## 5. Definition of Done (whole project)

Each item must be verified with evidence such as command output, a test name or a described manual check. Nothing is assumed. All items were verified in Phase 12; the evidence is in the final summary and docs/decisions.md 0081–0082.

**Rendering & SSR**
- [x] All public pages render complete, readable content with JavaScript disabled.
- [x] No hydration warnings in the browser console on any page, in either locale or theme.
- [x] The streaming example works.

**Internationalisation**
- [x] `en` and `ne` message files have identical keys (test passes).
- [x] No hardcoded user-facing strings in UI, emails, validation or meta.
- [x] `<html lang>`, canonical and `hreflang` tags are correct per locale.
- [x] Dates, numbers, NPR currency and relative times format per locale.
- [x] Devanagari renders correctly with no font-swap layout shift.

**Theming & UX**
- [x] Light, dark and system themes work with no flash on load.
- [x] Every page is usable at mobile, tablet and desktop widths.

**Accessibility**
- [x] The Storybook a11y addon reports no violations on any story.
- [x] Every form field has a label, description, `aria-invalid`, `aria-describedby` and error text.
- [x] Keyboard navigation and visible focus work on all interactive elements. FormErrorSummary receives focus on a failed submit.

**Security**
- [x] No secrets or server-only modules in the client bundle (boundary test passes and a build output search is clean).
- [x] Admin server functions reject non-admins on the server.
- [x] Auth endpoints are rate limited.
- [x] Rich text is sanitized before storage and on render.
- [x] Security headers are present on production responses, and the CSP allows only required origins.
- [x] Dev-only routes (email preview, form showcase) are unreachable in production.

**Observability**
- [x] Sentry and PostHog no-op cleanly when keys are absent.
- [x] No analytics before consent.

**Quality gates**
- [x] `pnpm typecheck`, `pnpm check`, `pnpm test`, `pnpm build` and `pnpm build-storybook` are all green with no warnings.
- [x] No `any`, no `@ts-ignore`, no unexplained lint suppressions (verified by search).
- [x] Migrations are committed and apply cleanly to an empty database.
- [x] README and `docs/decisions.md` are complete and accurate.

---

## 6. Final summary format (end of Phase 12)

The final summary uses exactly these sections, in this order:

1. **Overview.** Two or three sentences on what was built and its current state.
2. **Definition of Done.** A table with columns *Item*, *Status* (pass / fail / partial) and *Evidence*, one row per item in section 5.
3. **Quality gates.** A table listing each script, its result and its warning count.
4. **Test coverage.** A table of line, branch and function coverage per area (schemas & validation, form fields, server functions, guards, email, i18n, env) plus overall.
5. **Architecture recap.** A short bulleted tour of the folder structure and the data flow from route to loader to server function to middleware to database, pointing to the README for detail.
6. **Key decisions.** The five to ten most important entries from `docs/decisions.md`, one line each.
7. **Known limitations and deferred work.** Everything not done or only partly done, with the reason.
8. **Recommended next steps.** A short, prioritised list.
9. **How to run.** The minimal commands to install, migrate, seed an admin and start the app.

---

## 7. Part 2: admin platform, RBAC, attachments, SEO and developer docs (Tasks 17–24)

Part 2 builds on the finished Part 1 app. It turns Test CRUD's one-off admin pieces into a reusable admin platform, adds role-based permissions that admins can edit, Cloudinary attachments, complete SEO, and documentation that lets any future session (human or AI) work on the app without re-discovering how it fits together.

### Part 2 rules (in addition to section 1's global rules)

- **Reuse before writing:** a page is assembled from shared building blocks (page header, breadcrumbs, data table, filter bar, pagination, dialogs, empty states, form fields). Feature code only adds columns, filters and fields. If a pattern appears twice, it becomes a component in `src/components/`.
- **Everything is SSR:** every page renders its real content on the server. No client-only data fetching for first paint, no hydration warnings, no console errors or warnings, and layout shift ≤ 0.01 on every page (measured with an empty cache).
- **Server is the authority:** permissions, validation and ownership are checked on the server for every server function and route. The UI only hides what the server would refuse anyway.
- **Docs move with code:** every task updates `CLAUDE.md` and the relevant guide in `docs/guides/` in the same commit.
- **Each task ends** with the section 1 gates, plus `pnpm test:storybook`, a browser review of the pages it touched (en/ne × light/dark × 390/768/1280: axe, overflow, console, CLS), a commit and a short report.

| Task | Phase | Name |
| --- | --- | --- |
| 17 | 13 | Part 2 plan (this section) |
| 18 | 14 | Setup audit + reusable admin/page building blocks |
| 19 | 15 | Filters, search params and route masking |
| 20 | 16 | RBAC: permissions, roles and the admin permission matrix |
| 21 | 17 | Attachments with Cloudinary |
| 22 | 18 | SEO everywhere |
| 23 | 19 | Module examples (how to use each piece in a page) |
| 24 | 20 | Developer docs, final verification and summary |

### Phase 14: Setup audit + reusable building blocks (Task 18)

**Deliverables**
- **Audit:** a written review (`docs/history/audit.md`) of every module against current official docs and best practice: routing and loaders, Query/DB/Store use, forms, i18n, auth, env, server functions, errors, observability, testing and file structure. Each finding has a verdict (keep, fix, improve) and a fix in this task or a named later task.
- **Folder structure:** a documented convention, with code moved to match it:
  - `src/components/` holds generic UI only
  - `src/features/<name>/` holds schema, queries, collection, components, columns and filters
  - `src/server/<name>/` holds repository and service
  - `src/functions/<name>.ts` holds thin server functions
- **Reusable components**, each with stories and tests:
  - `PageHeader`: title, description, actions, breadcrumbs.
  - `Breadcrumbs`: driven by route `staticData`/loader data, localized, a `<nav aria-label>` with `aria-current`, emitting `BreadcrumbList` JSON-LD on public pages.
  - `DataTable`: generic over the row type with column definitions; sortable headers bound to URL search; row selection with a bulk-action bar; column visibility from table preferences; loading skeleton and empty state; responsive.
  - `Pagination`: one component for admin and public, URL-driven, works without JS.
  - `ConfirmDialog`, `EmptyState`, `ListSkeleton`.
- **Refactor:** Test CRUD admin and public pages are rebuilt from these components with no behaviour change. Breadcrumbs appear on every admin page and on public detail pages.

**Acceptance criteria**
- The Test CRUD list page's feature code is only column, filter and action definitions plus data wiring.
- All previous tests and stories pass, with new stories for every new component.
- The audit document lists every module with a verdict.

### Phase 15: Filters, search params and route masking (Task 19)

**Deliverables**
- A reusable `FilterBar` with filter primitives: text search (debounced, also works as a plain GET form without JS), select, multi-select, boolean, number range, date range, and active-filter chips with "clear all".
- Typed search-param helpers (`src/lib/search.ts`): Zod-based parsing with defaults and `.catch()`, stripping defaults from URLs, preserving params across navigation, arrays and ranges in the URL, and a schema-to-loader-deps pattern.
- Test CRUD admin filters: status, tags, price range, published date range, has image. Each is URL-driven, SSR'd and supported by the repository (indexed where needed).
- TanStack Router **route masking**, two worked examples:
  - Opening an item's edit form from the admin list as a dialog over the list, with the URL masked to `/admin/test-crud/$id` (reload or share opens the full page).
  - A public "quick view" of an item over the grid, masked to its canonical `/test-crud/$slug`.
- Path params validated with Zod (`params.parse`), with localized 404 for invalid params.

**Acceptance criteria**
- Every filter combination is shareable by URL, survives reload, renders on the server and works with JS disabled (search, select and pagination).
- Masked routes show the masked URL. Reload, back/forward and opening in a new tab behave correctly.
- Tests cover search parsing, filter-to-query translation in the repository (PGlite) and both masking flows.

### Phase 16: RBAC: permissions, roles and the permission matrix (Task 20)

**Deliverables**
- Research the current Better Auth access-control options (admin plugin roles, `createAccessControl`, dynamic roles). Choose and record either Better Auth-native or app-level tables, keeping Better Auth sessions as the source of identity.
- **Permission catalog in code:** resources and actions, e.g. `test-crud:read|create|update|publish|delete`, `users:read|update`, `roles:manage`, `attachments:upload|delete`. Each has a localized label and description.
- **Data model:** `roles` (system roles `admin` and `user` plus custom roles), `role_permissions` and user to role assignment. Migration and seed. `admin` always has every permission and cannot be locked out.
- **Server:**
  - `requirePermission(...)` middleware for server functions, replacing `requireAdminMiddleware` where a finer permission applies.
  - Route guards by permission.
  - Permissions resolved per request and cached for the request; all checks happen on the server.
- **Client:** `useCan(permission)` and `<Can permission>`, which hide navigation, buttons and actions the user can't use. Admin sidebar items are filtered by permission.
- **Admin UI:**
  - A Users page (DataTable with filters; assign roles; ban and unban).
  - A Roles page (create, rename and delete custom roles).
  - A permission matrix: roles as columns, permissions grouped by resource as rows, checkboxes with a select-all per resource, saved with an optimistic update and rollback.
- **Tests:** middleware, guards, matrix save, escalation attempts (a user granting themselves `roles:manage`, editing system roles), and a live 403 replay.

**Acceptance criteria**
- An admin can create a role "Editor", tick `test-crud:read/create/update` in the matrix, assign it to a user, and that user can then do exactly those things in the UI and on the server, and nothing else.
- Removing a permission takes effect on that user's next request.

### Phase 17: Attachments with Cloudinary (Task 21)

**Deliverables**
- Research the current Cloudinary docs for signed direct uploads, the Node SDK, transformations and deletion.
- Optional env vars `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` (server-only), plus a public `VITE_CLOUDINARY_CLOUD_NAME`. Attachments are disabled cleanly when they're unset.
- **Upload flow:**
  1. The browser asks a server function for a signature, which checks the `attachments:upload` permission and the type, size and folder rules.
  2. The browser uploads directly to Cloudinary, with progress and the option to cancel.
  3. A server function verifies the upload with the Cloudinary API before writing an `attachments` row.
  4. The attachment is linked to an entity.
- **Data model:** an `attachments` table holding `public_id`, resource type, format, bytes, width/height, alt text, owner, the entity it's linked to, and created/deleted timestamps.
- **Lifecycle:** deletion removes the asset from Cloudinary, and a scheduled cleanup removes orphans.
- **Reusable UI:** `AttachmentField`/`ImageField` integration (single and multiple, drag and drop, reorder, alt text), an attachment list/gallery, and responsive `<Image>` delivery with Cloudinary transformations (`srcset`, `f_auto`, `q_auto`) and a fixed aspect ratio (no layout shift).
- **Migration:** Test CRUD's Postgres-stored image moves to Cloudinary attachments, and a gallery is added. CSP updated for Cloudinary's upload and delivery hosts.
- **Tests:** signature, verification, permission checks, orphan cleanup and the UI flow (with Cloudinary mocked). Live-verified against a real Cloudinary account if credentials are provided; otherwise the gap is reported.

**Acceptance criteria**
- An admin can upload, reorder, add alt text to and delete images on a Test CRUD item. The public page serves optimized responsive images with no layout shift.
- Uploads without permission, of the wrong type or too large are refused by the server.

### Phase 18: SEO everywhere (Task 22)

**Deliverables**
- An audit of every route's head tags. Every page has a localized title and description; private pages (auth, account, admin, dev) get `noindex`.
- `sitemap.xml` (dynamic: static pages plus published items, with hreflang alternates and `lastmod`) and `robots.txt` (points to the sitemap and disallows admin and API routes), both as server routes.
- JSON-LD:
  - `WebSite` and `Organization` on the home page
  - `BreadcrumbList` wherever breadcrumbs appear
  - an appropriate type for Test CRUD items (`Product` or `Article`)
  - validated against the schema.org types
- A default Open Graph image and per-item OG images (Cloudinary transformation once Phase 17 exists). Twitter cards, `theme-color`, favicon set and web manifest.
- An `seo()` helper extension for JSON-LD and robots. A test runs across every route and asserts title, description, canonical, hreflang and robots rules.

**Acceptance criteria**
- Every indexable page in both locales has a unique title and description, a canonical, hreflang (en, ne, x-default), Open Graph and valid JSON-LD.
- Private pages are `noindex` and are absent from the sitemap.

### Phase 19: Module examples (Task 23)

**Deliverables**
- A dev-only `/dev/examples` index linking one small, real page per module. Each page shows the recommended pattern, and the matching guide links to its source:
  - loader + Query (SSR, no refetch)
  - streaming with `Await`
  - search params + filters
  - route masking
  - forms (simple and with server field errors)
  - DataTable + bulk actions
  - TanStack DB optimistic update and rollback
  - Store preferences
  - permissions (`useCan`, guarded server function)
  - attachments upload
  - SEO head + JSON-LD
  - i18n + Intl formatting
  - error and not-found handling
  - analytics consent and feature flags
- Every example page is SSR'd, has stories or tests where it adds value, and returns 404 in production builds.

**Acceptance criteria**
- Each example page has no axe violations, no console warnings and no layout shift, and is unreachable in production.

### Phase 20: Developer docs, final verification and summary (Task 24)

**Deliverables**
- A root `CLAUDE.md` (the entry point for future AI sessions) covering:
  - the stack and versions
  - commands
  - the folder map
  - golden rules (SSR, i18n, server-only, permissions, reuse)
  - "how to add a feature"
  - where everything lives
  - pitfalls already solved (Windows path length, CSP/Zod jitless, Nitro image route, Start runtime-only server functions)
- `docs/guides/`: architecture, conventions and file structure, routing/data/server functions, search params and masking, forms, tables and filters, RBAC, attachments, SEO, i18n, state (Query/DB/Store), testing (unit, PGlite, Storybook, coverage), observability, security, and deployment. Each guide is short, links to its example page and code, and is kept accurate.
- The README links to the guides.
- A full verification run across every page (the Part 1 review method, extended to the new pages), all gates, and the Part 2 Definition of Done with evidence. The final summary uses the section 6 format.

### Part 2 Definition of Done

- [x] Admin and public pages are built from the shared building blocks. Breadcrumbs appear on every admin page and on public detail pages.
- [x] Every list has URL-driven, SSR'd filters, sorting and pagination; search and pagination work without JS.
- [x] Route masking examples work across reload, back/forward and new tab.
- [x] RBAC: the permission matrix edits role permissions, the server enforces every permission, and the UI reflects them. Escalation tests pass.
- [x] Attachments: Cloudinary signed uploads with server-side verification, permissions, cleanup and responsive delivery with no layout shift.
- [x] SEO: every page has correct head tags. Sitemap, robots and JSON-LD are valid; private pages are noindex.
- [x] A dev-only example page exists for every module, and it returns 404 in production.
- [x] `CLAUDE.md` and `docs/guides/*` are complete and accurate.
- [x] Every page in both locales and themes at 3 widths: no axe violations, no overflow, no console errors or warnings, no hydration warnings, and CLS ≤ 0.01.
- [x] All gates are green with no warnings: typecheck, check, test, test:storybook, build and build-storybook.

---

## 8. Editorial portfolio at /portfolio (static demo data)

A design-studio-style portfolio for a full-stack developer: big type, art direction and a story told in chapters, in both languages, on typed demo data that real data can replace later. The guide is [guides/portfolio.md](guides/portfolio.md); decisions 0105–0109.

### Constraints

- Nothing currently used changes behaviour. The only edits outside the section are additive:
  - the header opt-out (`src/lib/chrome.ts`, `site-header.tsx`)
  - one CSS import in `app.css`
  - "never inline fonts" in `vite.config.ts`
  - sitemap entries and test rows
  - `portfolio_*` messages
  - three font packages
- It follows the app's conventions: SSR loaders with `ensureQueryData` + `useSuspenseQuery`, Paraglide for UI text, `seo()` on every page, strict CSP, and CLS ≤ 0.01.

### Deliverables

- **Routes:** `/portfolio` (hero → manifesto → selected work → capabilities → process → impact → voices → journal → finale), `/portfolio/work` (`?discipline=` filter), `/portfolio/work/$slug`, `/portfolio/about`, `/portfolio/journal`, `/portfolio/journal/$slug`, `/portfolio/contact`, and a 404 in the section's chrome.
- **Content source:** a `PortfolioSource` port with a lazy-loaded fixture adapter, and query options per read.
- **Demo content in en and ne:** a profile, 7 case studies, 6 articles, experience, capabilities, process and testimonials.
- **"Ink & Paper" design system:**
  - scoped tokens, light/dark palettes and inverse bands, plus a fluid type scale and the editorial grid
  - CSS-only motion
  - generated cover and screen art
  - metric-matched fallbacks for every new face
- **Tests and stories:** unit tests (data, source, lib), component tests (header opt-out, menu, marquee, copy email), stories for every primitive and section, route-SEO and sitemap coverage.

### Definition of Done

- [x] No existing page changed: `/`, `/stack`, `/test-crud` and the admin area keep the site header (component test).
- [x] Every portfolio page is server-rendered complete, indexable with JSON-LD, and listed in the sitemap. A filtered work index is noindex.
- [x] Both locales, both themes, at 390/768/1280: no axe violations, no overflow, no console errors (apart from the browser's own line for the intentional 404), no CSP violations, and CLS ≤ 0.01.
- [x] Typecheck, check, test, test:storybook, build and build-storybook are green with no warnings.

---

## 9. Part 3: template hardening (Tasks 25–33)

Part 3 turns the finished app into a base template: it runs its own gates in CI, makes the browser review reproducible, closes the auth and data-integrity gaps a real product needs on day one, and makes starting a new project from it a short, scripted job. It comes from a review of the whole app against current starter kits (Epic Stack, the Better Auth and TanStack Start kits) and the official docs (2026-10-18).

### Part 3 rules (in addition to sections 1 and 7)

- **Core vs recipe:** items marked *(core)* ship in the base. Items marked *(recipe)* ship as a guide section plus a dev example or a script, not as code every project carries. When in doubt, it's a recipe.
- **Research first:** each task checks the current official docs (Better Auth plugins, TanStack Start, React, Vercel, Neon) before writing code, and records every choice in `docs/decisions.md`.
- **Nothing silently changes behaviour:** a change that existing users would notice (2FA enforcement, captcha, conflicts on save) is behind a documented setting or env var, with the default recorded in a decision.
- **Each task ends** with the section 7 gates. From Task 27 on, the browser review is the committed e2e suite, not an outside script.

| Task | Phase | Name |
| --- | --- | --- |
| 25 | 21 | Part 3 plan (this section). Done |
| 26 | 22 | Housekeeping, CI and repo hygiene. Done (decisions 0118–0120) |
| 27 | 23 | Committed e2e and browser-review suite. Done (decision 0121) |
| 28 | 24 | Data integrity and request tracing. Done (decisions 0122–0125) |
| 29 | 25 | Auth hardening and account lifecycle. Done (decisions 0126–0131) |
| 30 | 26 | Audit log and admin user management. Done (decisions 0132–0135) |
| 31 | 27 | Frontend quality: compiler, accessibility, real-user metrics. Done (decisions 0136–0140) |
| 32 | 28 | Template ergonomics: scaffolder, strip-demo, structure. Done (decisions 0141–0144) |
| 33 | 29 | Recipes for optional features. Done (decisions 0145–0150) |

### Phase 22: Housekeeping, CI and repo hygiene (Task 26)

**Deliverables**
- **Dependencies:** remove `cn` (unused third-party package; `cn` comes from `src/lib/utils.ts`) and `date-fns` (not imported; `react-day-picker` brings its own). Remove the `db:push` script: the project is migration-based and `push` changes the schema without a migration.
- **Knip** for unused files, exports and dependencies, configured for the Start, Storybook and Vitest entry points. `pnpm knip` runs in CI and before push.
- **Git hooks with lefthook:** Biome on staged files before commit; typecheck and `knip --dependencies` before push.
- **CI (GitHub Actions):** on every PR and push to `main`, run typecheck, check, knip, test, test:storybook, build and build-storybook, with the pnpm store cached (story tests use the runner's installed Chrome, so there is no browser download). Migrations are checked by applying `drizzle/` to a fresh PGlite/Postgres.
- **Dependency updates:** Dependabot, grouped (TanStack, Storybook, Vitest, Better Auth), with the pinning policy below.
- **Repo files:** `.nvmrc`/`.node-version` matching `engines`, a `LICENSE`, and `package.json` renamed from `portfolio` to the template's name.
- **Decisions:** a version-pinning policy (exact vs caret; today it's mixed), and the reason for running a dated Nitro 3 beta in production, with an upgrade trigger.

**Acceptance criteria**
- A PR with an unused export, an unused dependency, a lint warning or a failing story fails CI.
- `pnpm install && pnpm knip` is clean on `main`.

### Phase 23: Committed e2e and browser-review suite (Task 27)

**Deliverables**
- A Playwright project (`pnpm test:e2e`) that builds and starts a production server (`EMAIL_PROVIDER=resend` with a placeholder key, PGlite or a CI Postgres, `db:seed-demo`).
- **Browser review as code:** every page in en/ne × light/dark × 390/768/1280 is checked for axe violations, horizontal overflow, console errors and warnings, hydration warnings, CSP violations (`securitypolicyviolation` listener) and CLS ≤ 0.01 (a `PerformanceObserver` on `layout-shift`). The page list comes from the route tree, so a new route is reviewed automatically or fails until it's listed.
- **Flows:** sign up → verify email → sign in; sign-in code; password reset; admin creates, edits, publishes and deletes a Test CRUD item; permission matrix grant and revoke; a 403 for a user without a permission; JS-disabled search and pagination.
- Runs in CI (sharded if slow). `docs/guides/testing.md` replaces "the scripts live outside the repo" with how to run and extend the suite.

**Acceptance criteria**
- The section 7 browser review can be run by anyone with one command, locally and in CI.

### Phase 24: Data integrity and request tracing (Task 28)

**Deliverables**
- **Optimistic concurrency** *(core)*: edits send the version they started from (`updatedAt`); the repository updates only when it still matches and otherwise the service throws `CONFLICT`. The shared form shows "changed by someone else" with a reload action. Test CRUD and roles adopt it, and the conventions guide makes it part of the feature recipe.
- **Request IDs** *(core)*: one ID per request, returned as `x-request-id`, attached to every log line, Sentry event and error page (errors already carry `requestId`).
- **Health endpoint** *(core)*: a JSON server route for uptime monitors (`200` with DB latency, `503` when the DB is unreachable, no details leaked). The `/health` page stays as the human view.
- **Idempotency keys** *(recipe)*: a key on create/send actions so a double submit or retry doesn't duplicate rows or emails.

**Acceptance criteria**
- Two sessions editing the same item: the second save is refused with a localized conflict message and no data is lost (PGlite test and e2e).
- A server error's request ID appears in the response header, the log line and the Sentry event.

### Phase 25: Auth hardening and account lifecycle (Task 29)

**Deliverables**
- **Two-factor authentication** *(core)*: Better Auth `twoFactor` (TOTP + backup codes), set up and managed on the account page. A setting requires it for users with any admin permission. Better Auth's second factor only guards password sign-in, so the decision records the policy for email-code and Google sign-in.
- **Breached passwords** *(core)*: Better Auth `haveIBeenPwned` on sign-up, reset and change, with a localized message.
- **Bot protection** *(core)*: Better Auth `captcha` with Cloudflare Turnstile on register, forgot-password and sign-in-code (CSP updated, disabled cleanly when unconfigured), plus a honeypot field in the shared auth forms.
- **Account deletion and data export** *(core)*: delete confirmed by email (Better Auth `deleteUser`), cleaning up sessions and attachments; an export of the user's own data as JSON.
- **Linked accounts** *(core)*: a Google-only user can set a password; link and unlink Google, never leaving an account with no way in.
- **Last login method** and **passkeys** *(recipe)*: Better Auth `lastLoginMethod` and `@better-auth/passkey`.
- Emails for each new flow in both languages; rate limits for each new endpoint in `src/server/auth/auth.ts`.

**Acceptance criteria**
- An admin without 2FA is asked to set it up before entering `/admin` (when the setting is on); a breached password is refused; a deleted account can't sign in and its attachments are queued for cleanup.

### Phase 26: Audit log and admin user management (Task 30)

**Deliverables**
- **Audit log** *(core)*: an `audit_events` table (actor, action, target type and ID, before/after summary, request ID, IP, time), written by services inside the same transaction as the change (role edits, permission matrix saves, role assignments, bans, deletes, Test CRUD publish/delete). An admin list page built from the list contract, filtered by actor, action, target and date, guarded by a new `audit:read` permission.
- **User management** *(core)*: invite or create a user (email invite in both languages), revoke a user's sessions (and on ban), all through `src/functions/rbac.ts` with `requirePermission` (Better Auth's admin endpoints stay disabled, decision 0112).
- **Roles model documented:** `rbac.md` states that Better Auth's `user.role === "admin"` is the superuser flag and the RBAC tables hold everything else, or the flag moves into the RBAC tables; the choice is a decision.
- **Impersonation** *(recipe)*: guarded, audited, with a visible banner and a one-click exit.

**Acceptance criteria**
- Every admin action listed above leaves an audit row with its request ID; an Editor without `audit:read` gets a 403 on the audit page and its server function.

### Phase 27: Frontend quality (Task 31)

**Deliverables**
- **React Compiler** *(core, measured)*: `@rolldown/plugin-babel` with `reactCompilerPreset()` (React's docs for `@vitejs/plugin-react` 6+). Record build-time and bundle impact; remove manual memoization only where the compiler covers it.
- **Accessibility in the main app** *(core)*: a skip-to-content link in the shared layouts, and `prefers-reduced-motion` handling in `app.css` (the portfolio already has it).
- **Real-user Web Vitals** *(core)*: CLS, LCP and INP from visitors, sent to PostHog (respecting consent) or Sentry, so the CLS ≤ 0.01 rule is checked in production, not only locally.
- **CSP reporting** *(core)*: `report-to` with violations forwarded to Sentry, rate-limited.
- **Admin view transitions** and an **admin command palette** (`cmdk`, permission-filtered) *(recipe)*.

**Acceptance criteria**
- The compiler decision has before/after numbers; skip link and reduced motion pass the e2e suite; a forced CSP violation in a preview deploy shows up in Sentry.

### Phase 28: Template ergonomics (Task 32)

**Deliverables**
- **Feature scaffolder** *(core)*: `pnpm new:feature <name>` generates the Test CRUD shape (table, schema, repository + service with PGlite tests, permissions, guarded functions and their guarded-functions test entry, queries, admin routes, messages in both languages, sidebar link, stories). The generated feature passes every gate unchanged.
- **Strip the demo** *(core)*: a documented "starting a new project" checklist plus `scripts/strip-demo.mjs` that removes the portfolio, `/stack` and the Intl showcase (with their messages, sitemap entries and tests) and keeps Test CRUD and `/dev/examples` as references. The home page becomes a neutral landing.
- **Thin routes:** `_authed/account.tsx` and `admin/test-crud/index.tsx` move their UI into `src/features/<name>/components`, so the reference feature matches the conventions it teaches.
- **Docs:** CLAUDE.md's pitfalls split into "always relevant" and "per area" (the rest move into the guides); `src/lib` grouped by area (`list/`, `seo/`, `env/`) *(recipe)*.

**Acceptance criteria**
- A fresh clone → strip-demo → new:feature → all gates green, with no manual edits.

### Phase 29: Recipes for optional features (Task 33)

Each recipe is a guide section with a dev example or script, decided and documented, not shipped in every project:
- **Background jobs:** Vercel Workflow, Inngest or Trigger.dev (no long-running worker on Vercel), with retries; bulk email moves off the request.
- **Cursor pagination** in `src/server/db/list.ts` for large tables and feeds, next to the offset default.
- **Caching public pages:** `s-maxage`/`stale-while-revalidate` headers or prerendering for static content such as `/portfolio`.
- **Rate limiting server functions** with database storage, for public endpoints.
- **Contact form** (Resend, rate limit, Turnstile) for the portfolio.
- **Avatar upload** on the account page, through attachments.
- **CSV export** from `DataTable`; **soft delete** with undo toasts; **saved list views** (stored search strings).
- **Offline development:** mocks so `pnpm dev` runs without Cloudinary, Resend, PostHog or Sentry keys.
- **Preview deploys** with a Neon branch per PR and migrations applied automatically.
- **Changelog** with changesets or a conventional-commit check.
- **Organizations and billing** (Better Auth `organization` and Stripe plugins), as a recipe only: multi-tenancy stays a non-goal of the base.

### Part 3 Definition of Done

- [x] CI runs every gate, knip and the e2e suite on each PR; hooks run Biome and knip locally.
- [x] The browser review is a committed suite covering every route in both locales, both themes and three widths.
- [x] Concurrent edits are refused with a conflict message; request IDs link responses, logs and Sentry; a JSON health endpoint exists.
- [x] 2FA, breached-password checks, captcha, account deletion/export and linked accounts work in both languages.
- [x] Admin actions are audited and viewable; admins can invite users and revoke their sessions.
- [x] React Compiler decided with numbers; skip link, reduced motion, Web Vitals and CSP reporting in place.
- [x] Clone → strip-demo → new:feature → green gates, with no manual edits.
- [x] Every recipe has a guide section and a working example or script, except organizations and billing, which are guide-only by design (decision 0150).
- [x] All gates are green: typecheck, check, knip, test, test:storybook, test:e2e, build and build-storybook. One build notice remains from before Part 3 (Rolldown asks for a `debugName` on a code-splitting group); it doesn't fail the build.

---

## 10. Part 4: template v2 (Tasks 34–45, done)

Part 4 makes the template the base every project starts from, and the home of the owner's real portfolio:
- A personal portfolio at `/`, its content in the database and edited in the admin. The current demo site moves to `/dev` (dev builds only).
- Six showcase apps built in this repo under `/apps/<slug>` (Kanban, Expenses, Links, Notes, Forms, Habits), open to visitors through guest sessions.
- A "Graphite" design system (Linear-style, with accent, radius and density presets) and an admin component kit, replacing the stock shadcn look.
- One standard for CRUD, data fetching and permissions, applied to the existing sections **before** the portfolio and the apps are built on it.
- Fast in dev and production, with the libraries' unused features put to work.

This section is written so that **each task can be done in a fresh session that has read nothing else** but CLAUDE.md and this section. Every fact a task needs from the 2026-10-21 review is written here; where a task says "check", check the code or the docs, because versions move.

### 10.1 How to run a Part 4 task (every session)

The owner runs one task per session and clears the context between tasks. A session that is asked to do "Task N":

1. **Read** CLAUDE.md, then this whole section 10 (the rules, the findings in 10.4 and the task's own section), then the decisions and guides the task names. Read the code it names before changing it.
2. **Check the ground:** `git status` (expect a clean tree on `main`), `pnpm install`, `pnpm diagnose`. Prefer `pnpm dev:local` for running the app (a local database; the owner's Neon database is about 300 ms per query away).
3. **Research first:** check the current docs (context7) for every library API the task adopts; record surprises in the task's decision.
4. **Do only Task N.** If it can't be done as written, change this section in the same commit and record why in `docs/decisions.md`.
5. **Gates** (all green, no warnings): `pnpm typecheck`, `pnpm check`, `pnpm knip`, `pnpm test`, `pnpm test:storybook`, `pnpm build` then `node scripts/check-bundle.ts`, `pnpm build-storybook`, `pnpm i18n:check`, `pnpm test:e2e`. Before e2e, stop any server on port 3100 (`pnpm diagnose` says if one runs): the suite reuses it and would test the old build.
6. **Docs move with the code:** a decision entry for every non-obvious choice (next free number; supersede explicitly), the guide for the area, CLAUDE.md (commands, layout, pitfalls), and this section: mark the task done in the table (10.3) and replace its section with a short "Done" summary (what changed, numbers, deviations), as Task 34's.
7. **Commit on `main`**, one commit for the task (owner's instruction: no branches). Message `feat: Part 4 Task N, <name>` with a body listing the main changes, ending with the Co-Authored-By line. Don't push.
8. **Stop.** Report what was done, anything the owner must do (for example run a migration on Neon) and anything left over, then wait for the next prompt.

### 10.2 Owner's choices (2026-10-21) and Part 4 rules

| Topic | Choice |
| --- | --- |
| Showcase apps | Routes in this app under `/apps/<slug>`: Kanban, Expenses, Links (shortener), Notes, Forms (survey builder), Habits |
| Visitors trying the apps | Guest sessions (Better Auth `anonymous`), seeded sample data, deleted after 7 days, can upgrade to a real account and keep the data |
| `/dev` | The current demo site (home, `/stack`, public Test CRUD, `/dev/examples`, `/dev/forms`) lives there, **dev builds only** (404 in production) |
| Portfolio art direction | **Himalayan topography**: generative contour lines that react to cursor and scroll, earthy palette, big serif display. Refined 2026-10-23 (Task 40): the range printed in filled altitude layers that rise on scroll, Eczar for both scripts, the sky at Kathmandu's real hour |
| Admin look | **Linear-style "Graphite"**: dense, refined, one brand accent, keyboard-first, with accent, radius and density presets switchable in admin settings |
| Machine translation | UI strings only (`pnpm i18n:translate`). Admin content is typed in both languages (no translate button) |
| New libraries allowed | Motion (motion.dev), dnd-kit, Recharts (shadcn chart), TanStack Table |
| Git | Commit each task on `main`; no branches; don't push |

- **Order is fixed:** foundation (34) → routes (35) → design system and shells (36) → component kit (37) → CRUD standard (38) → portfolio data and admin (39) → portfolio design (40) → apps platform and Kanban (41) → Notes, Links (42) → Expenses, Habits (43) → Forms (44) → wrap-up (45). The portfolio and the apps are built only on the standardized kit.
- **Superseding decisions:** a new entry names the one it replaces. Planned: 0046 (Task 35 keeps it, restated), 0061/0103 (35), 0105 (35), 0140 (36), 0064/0066/0068 (38, 41), 0132 (38), 0141/0142 (35, 38), 0109 (40), 0112/0129/0045 (41). Already superseded in Task 34: 0020 (by 0155), 0073 (0152), 0075 (0154). Kept on purpose: 0040 (no Better Auth cookie cache), 0043/0090 (session in the root `beforeLoad`).
- **Screenshots for the owner's sign-off** after Task 36 (admin and auth) and Task 40 (portfolio): Playwright MCP, light and dark, 390 and 1280 wide, saved under `docs/history/screens/task-NN/` and listed in the task's summary.
- **Every new page** goes in `e2e/support/pages.ts` (reviewed or excluded with a reason), in `tests/unit/route-seo.test.ts` (indexable or private), and in the sitemap if indexable.
- **Every new string** goes in `messages/en.json`; run `pnpm i18n:translate` and **review the Nepali** (the free provider can be wrong; with `INLANG_GOOGLE_TRANSLATE_API_KEY` it's better). Never leave English in `ne.json`.
- **Bundle:** new pages must not grow the entry chunk; heavy libraries (Recharts, Motion, dnd-kit, Tiptap, TanStack Table) load in route chunks or on demand.

### 10.3 Status

| Task | Name | Effort | Status |
| --- | --- | --- | --- |
| 34 | Foundation: performance, dev speed, i18n tooling, structure, DX | high | Done (decisions 0151–0160) |
| 35 | Route restructure: portfolio at `/`, demo at `/dev`, a header per section, strip-demo layers | high | Done (decisions 0161–0163) |
| 36 | "Graphite" design system, admin shell, auth shell, dashboard | high | Done (decisions 0164–0166) |
| 37 | Admin component kit | high | Done (decisions 0168–0172) |
| 38 | The CRUD standard, applied to Test CRUD, users, roles, permissions and audit | xhigh | Done (decisions 0173–0175) |
| 39 | The dynamic portfolio: tables, admin, media library, public reads | high | Done (decisions 0176–0178) |
| 40 | "Himal" portfolio redesign at `/` | xhigh | Done (decisions 0179–0184) |
| 41 | Apps platform (guest sessions, shell, registry) and Kanban | xhigh | Done (decisions 0185–0189) |
| 42 | Notes and Links | high | Done (decisions 0190–0191) |
| 43 | Expenses and Habits | high | Done (decisions 0192–0194) |
| 44 | Forms (survey builder) | high | Done (decision 0195) |
| 45 | Wrap-up: guides, measurements, full review | medium | Done (decisions 0196–0200) |

"Effort" is the recommended reasoning effort for the session (`/effort` or the model picker).

### 10.4 Findings from the review that later tasks rely on

**Admin sections today** (Test CRUD, roles, permission matrix, users, audit). Fixed in Task 38:
- **Where the UI lives:** only Test CRUD follows "thin routes" (0143): `features/test-crud/components/admin-list.tsx`. Roles (`routes/_admin/admin/roles/index.tsx`, 140 lines), users (`users/index.tsx`, 204 lines), permissions and audit keep their UI in the route file.
- **Reads:** Test CRUD uses `useListPage` plus a TanStack DB `useLiveQuery`. Roles and permissions use `useSuspenseQuery` (unpaginated). Users and audit use `useListPage`.
- **Writes, four styles:**
  - Test CRUD: a TanStack DB collection with optimistic updates (`features/test-crud/collection.ts`, an LRU of 50 per-search collections).
  - Roles and users: plain `useMutation`.
  - Permission matrix: `useMutation` with a manual `onMutate` rollback.
  - Some forms call server functions directly in `onSubmit`.
- **Query keys, three shapes:**
  - test-crud: `{ all, lists, list, tags, details, detail, public… }`.
  - rbac: `{ all, roles, roleOptions, users, userList }`.
  - audit: `{ all, list }`.
  - The scaffolder template: `{ all, lists, list, detail }`.
- **Invalidation:** `invalidateTestCrudLists` for Test CRUD; `refreshRbac` (every rbac key plus the session) for rbac.
- **Dialogs and confirms:** the Test CRUD edit dialog is a masked route (`?edit=`). Roles and users use local `useState`. Every page defines its own confirm type (`DeleteRequest`, `Dialog`, `Confirming`).
- **Forms:**
  - Test CRUD reloads a stale version by remounting with a new key; roles by `form.reset()`.
  - `UserRolesDialog` has no stale check and no `clearServerErrorOnChange`.
  - Only Test CRUD has the unsaved-changes guard.
- **UI permission checks:** `useCan`, but also `usePermissions().includes` (test-crud admin-list, lines 125–127) and `hasAll(actor.permissions, …)` (users route, lines 106–108).
- **Toasts:** roles borrows `users_toast_failed` (roles/index.tsx:75).
- **Duplicates:**
  - `Actor` is defined 4 times: `rbac/can.tsx:36`, `user-roles-dialog.tsx:16`, `permission-matrix.tsx:14`, `server/rbac/service.ts:35`.
  - `notFound` 4 times: test-crud repository and service, rbac service, the template.
  - Slug code 3 times: `SLUG_PATTERN` and `slugify` in test-crud, `SLUG` in portfolio, `freeRoleKey` in rbac.
  - `day()` twice: `test-crud/filters.tsx:58`, `audit/filters.tsx:43`.
  - `testCrudIdSchema` and `testCrudIdParamSchema` are identical.
  - Skeleton column counts are hard-coded (5/4/5).
- **Server:**
  - **Version checks, two ways:** Test CRUD locks the row (`.for("update")`), compares `sameVersion`, then throws `staleError` (`server/test-crud/repository.ts:239`). Rbac puts `sameVersion` in the `UPDATE … WHERE` and returns a boolean (`server/rbac/repository.ts:157`).
  - **Uniqueness, two ways:** Test CRUD catches 23505 by constraint name (`isSlugConflict`, `repository.ts:159`). Rbac checks first (`roleNameTaken`, `emailTaken`), which races.
  - **Locking twice:** `setItemStatus` locks the row, then `setTestCrudStatus` opens a savepoint and locks it again.
  - **Services skipped:** `listTestCrud`, `listTestCrudTags` (`functions/test-crud.ts:18`) and rbac `listUsers` call the repository directly.
  - **Partial audit:** Test CRUD create and update aren't audited.
  - **Actor and naming:** services take `userId` in some places and `AuditActor` in others; rbac builds its own `actor()` (`functions/rbac.ts:35`). Server function names are mixed (`setTestCrudStatusFn`/`deleteTestCrudFn` vs `createTestCrud`), and return types are annotated in `functions/test-crud.ts` only.
- **File placement:**
  - Filters: `features/<x>/filters.tsx` for test-crud and audit, but `rbac/user-filters.tsx` for users.
  - `FILTER_KEYS`: in the schema for test-crud, in the filters file for users.
  - Columns: a constant (`testCrudColumns`) vs factories (`userColumns(id)`, `auditColumns()`).
  - Table ids: inline `"admin-roles"` vs a constant.
- **Size of one feature** (Test CRUD, the reference): about 2,700 lines of app code in 28 files, plus about 900 lines of tests.
- **Scaffolder** (`scripts/new-feature.mjs`, 16 `.tpl` files in `scripts/templates/feature/`):
  - It emits a simpler shape: search only, `useMutation`, no collection, no publish, no edit dialog.
  - It inserts at `// @new-feature:<slot>` markers in 8 shared files, appends 35 messages and runs drizzle generate, Biome, Paraglide and a build.
  - It has no rollback on failure.

**Shared components today:**
- **`page/`:** `Page` (`<main>` with widths), `PageHeader` (crumbs, title, description, actions), `Breadcrumbs`, `EmptyState`, `PageHeaderSkeleton`, `ListSkeleton`.
- **`data-table/`:** `DataTable` (custom, not TanStack Table) plus `DataTableColumn<Row>`, sort links, page-local selection with a bulk bar, a "…" row menu, `busy`; `DataTableColumnsMenu`; `DataTableSkeleton`.
- **`filters/`:** `FilterBar` (a GET form that works without JS), `SearchFilter`, `SelectFilter`, `BooleanFilter`, `MultiSelectFilter`, `NumberRangeFilter`, `DateRangeFilter`, `ActiveFilters`, `ClearFiltersButton`.
- **`forms/`:**
  - Core: `useAppForm`, `withForm`, `Form` (`method=post`), `SubmitButton`, `FormErrorSummary`, `FieldShell`, `formValidators`, `handleSaveError`, `clearServerErrorOnChange`, `StaleVersionAlert`, `UnsavedChangesGuard`.
  - 25 fields: Text, Email, Url, Textarea, Password, Select, Combobox, MultiSelect, RadioGroup, Checkbox, CheckboxGroup, Switch, Date, DateRange, Time, Number, Currency, Phone, Otp, Slider, TagsInput, Color, File, Image, RichText (Tiptap).
- **Other folders:**
  - `dialogs/`: `ConfirmDialog` only.
  - `navigation/`: `Pagination`, `SearchLink`, `useCloseOverlay`.
  - `layout/`: `admin-sidebar.tsx` (a cookie collapse toggle; icon-only on phones; tooltips are `title`), `site-header.tsx`, `site-footer.tsx`, `theme.tsx`, `language-switcher.tsx`, `impersonation-banner.tsx`, `observability.tsx`, `skip-link.tsx`.
- **`ui/` (shadcn new-york):** alert-dialog, badge, button, calendar, card, checkbox, command (cmdk), dialog, dropdown-menu, field, input, input-group, input-otp, label, native-select, popover, radio-group, select, separator, slider, sonner, switch, table, textarea.
  - Missing: sidebar, sheet, tooltip, tabs, avatar, skeleton, scroll-area, breadcrumb, hover-card, accordion, collapsible, toggle, toggle-group, chart, progress, alert, kbd, spinner, button-group, context-menu.
  - The unified `radix-ui` package is installed, so most of these need no new dependency.
- **Tokens:** `src/styles/app.css` is stock shadcn zinc (`--radius: .625rem`). It has no success, warning or info tokens, and `--chart-*` and `--sidebar-*` are defined but unused.

**Libraries, used vs not:**
- **Start:**
  - Used: `.validator`, middleware, server routes, `createIsomorphicFn`, `ClientOnly`, `Await`, `ScriptOnce`, serialization adapters.
  - Unused: `ssr: false | "data-only"`, prerender, `createClientOnlyFn`, `createServerOnlyFn`, `useServerFn`.
- **Router:**
  - Used: preload on intent, masking, `notFound`, `stripSearchParams`, `loaderDeps`, `createLink`, `useBlocker`.
  - Unused: `defaultStructuralSharing`, `retainSearchParams`, `linkOptions`, `getRouteApi`, `defaultViewTransition`.
- **Query:**
  - Used: `queryOptions`, key factories, `keepPreviousData`.
  - Unused: `mutationOptions`, `useMutationState`, infinite queries.
- **TanStack DB:** used only by Test CRUD's collection and `dev/examples/optimistic`. `routerWithDbClient` (src/router.tsx) puts 100.6 kB gzip on every page and is the only way DB state from SSR reaches the browser (0066).
- **Form:**
  - Used: `createFormHook`.
  - Unused: `withForm` (exported, never called), `withFieldGroup`, `formOptions`, async validators, linked fields (`onChangeListenTo`).
- **Drizzle:**
  - Used: `$inferSelect`, transactions, `.for("update")`, `onConflictDo*`.
  - Unused: `db.query` relational queries (v2 needs Drizzle 1.0, deferred by 0016), `$count`. DTO mappers are hand-written per feature.
- **Zod:**
  - Unused: `codec`, `strictObject`, `prettifyError`, `stringbool`, `.meta`.
- **Better Auth plugins enabled:** `admin`, `emailOTP`, `twoFactor`, `haveIBeenPwned`, `captcha` (Turnstile, when configured), `tanstackStartCookies`. Also on: database rate limiting, account linking, change email, delete user.

**The portfolio's content model today** (`src/features/portfolio/schema.ts`; fixtures in `src/features/portfolio/data/`, 8 projects and 6 posts). It becomes tables in Task 39:
- `localized(T)` is `z.object({ en, ne })`; `resolveLocalized(record, locale)` (`features/portfolio/lib/localize.ts`) turns a record into one language.
- **profile** (one record): name, initials (2), role, location, timezone, email, availability `{ status: open|limited|closed, note }`, headline[2–4], intro, manifesto, bio[≥2], principles[≥3 `{ title, body }`], impact[3–4 metric], socials[≥2 `{ network, handle, href }`], toolbox[≥6 strings], since, updated.
- **project:** slug, title (not translated), client, year, disciplines[] (product, frontend, backend, platform, ai), role, duration, summary, stack[≥3], featured, cover `{ motif: grid|orbit|waves|blocks|type|terrain|signal, glyph 1–3 chars }`, links[`{ label, href }`], metrics[3–4], body[≥4 case-study blocks].
- **metric:** value, format (number|compact|percent|multiplier|plus|ms|seconds), label.
- **experience:** id, company, role, start and end (YYYY-MM; end null means current), location, summary.
- **capability:** id, title, summary, skills[≥3].
- **processStep:** id, title, body, outputs[≥2].
- **testimonial:** id, quote, name, role, company.
- **post:** slug, title, excerpt, publishedAt, tags[], body[≥4 prose blocks]; reading time is computed.
- **Blocks:**
  - Prose: paragraph, heading, quote (+cite), code (ts, tsx, sql, bash, css; caption), list (≥2 items).
  - Case study: chapter (title, body[]), quote, code, architecture (nodes `{ id, label, detail, tier: client|edge|service|data }`, edges `[from, to]`), gallery (2–4 captions).
- **Reads:** `queries.ts` calls `portfolioSource` (the fixture adapter) inside `queryFn`, so client-side navigation runs it in the browser. Routes still use the deprecated `ensureQueryData`. The home page makes 7 separate queries.

**Performance facts (Task 34 measurements):**
- **Bundle:** every page loads 235.4 kB gzip of JavaScript plus 100.6 kB of TanStack DB. Admin users and roles add about 90–104 kB each, from forms and dialogs pulled in at page level (Tasks 37/38 should split them).
- **Database:** Neon from Kathmandu is about 300 ms per query.
- **`pnpm dev:local`:** Vite is ready in 3–5 s; the first page after a cold start takes 5–12 s (server-side transforms); a new page takes 0.3–0.4 s and a repeat about 50 ms.
- **Tests:** `pnpm test` 29 s; `pnpm test:storybook` 50–70 s; `pnpm test:e2e` 400 checks in 5.7 min.

### Task 34: Foundation (done)

- **Every page's JavaScript:** 399.4 → 235.5 kB gzip (−41%), plus TanStack DB's 100.6 kB until Task 41.
  - `pendingComponent` is code-split.
  - Route files import a feature's `search.ts`, not its form schemas, and `phone()` has its own module.
  - Browser Sentry, the toaster, the auth client and web-vitals load off the critical path.
  - `scripts/check-bundle.ts` holds the budget in CI (0151, 0152).
- **Per request:** the session is resolved once (`requestMemo`, 0153); feature flags never wait more than 300 ms (local evaluation with `POSTHOG_SECRET_KEY`, 0154); each section's layout preloads only its own fonts.
- **Dev:** one message module per locale (production keeps one per message), Babel and the React Compiler only on `src/`, server warmup, Sentry tracing off in dev, and `pnpm dev:local` on a persistent local PGlite (0155).
- **DX:**
  - `pnpm setup:local` and `pnpm diagnose` (0156).
  - `pnpm i18n:translate` and `pnpm i18n:check`, with the inlang plugins pinned in `node_modules` (0157).
  - `src/lib` grouped by area, hooks in `src/hooks`, Biome import boundaries, scripts in TypeScript, `engines` ≥ 22.18 (0158).
  - Query and Form devtools panels; `.vscode` recommendations.
- **Tests:**
  - One migrated PGlite per run; `reset()` truncates every table; Testing Library loads only under jsdom. `pnpm test` went from 43–50 s to 29 s (0159).
  - Both Storybook passes run in one run.
  - The guard test reads `src/functions` recursively.
  - e2e sign-ins are cleared per harness start.
- **Cleanup:** the legacy Postgres image table and its import script are gone (0160); the empty `sajdf` folders too; `components.json` points at `src/styles/app.css`; `audit.md` moved to `docs/history/`; CI gained a template job (strip-demo, new:feature, gates) and the bundle and i18n checks.
- **Deviations from the plan:**
  - **`Session.user.isAnonymous`** moves to Task 41, as an optional `isAnonymous?: true` on `Session` (like `twoFactorRequired`), which touches no consumer.
  - **First page after a cold `pnpm dev`:** 5–12 s on this Windows machine, not the 3 s target. Later pages take 0.3–0.4 s.
  - **Playwright retries:** it keeps one retry locally (a rare load-time layout shift in 400 checks; a pass on retry is still reported as flaky).
  - **CI shards:** they still build on their own. They run in parallel, so a shared artifact would save CI minutes, not time, and would add a deploy risk.
  - **Bundle check:** it doesn't look for `/dev` chunks; a plain build keeps the route files and gates them in `beforeLoad`. Task 35 adds env guards instead.
  - **`useSortedClasses`:** stays off (a nursery rule that doesn't know Tailwind 4 custom utilities).
  - **Scripts left as `.mjs`:** `new-feature` and `strip-demo` until their rewrites in Tasks 38 and 35; `install-hooks` because it runs during `pnpm install`.
- **Left for the owner:**
  - The Neon database is missing migrations `0008` (audit log) and `0009` (drops the Part 1 image table): run `pnpm db:migrate` with `.env` pointing at it.
  - pnpm 10.33 prints "Ignored build scripts: core-js, lefthook" on every install, whatever the config says; it is harmless.

### Task 35: Route restructure (done)

- **Routes (0161):**
  - The portfolio is the pathless `_site` layout: `/`, `/work`, `/work/$slug`, `/about`, `/journal`, `/journal/$slug`, `/contact`.
  - The old demo home, `/stack` and the public Test CRUD pages moved under `src/routes/dev/`, with `/dev/forms` and `/dev/examples`; `_public` keeps health, verify-email and reset-password (0046 restated). Every file moved with `git mv`.
- **Headers:**
  - The root renders none. `SiteHeader({ links })` is rendered by `_public`, `_auth`, `_authed` and `_admin` (no section links) and by `dev` (four links plus the footer); the portfolio keeps its own.
  - `src/lib/chrome.ts` is gone (supersedes 0105). One skip link per page: the root's; the portfolio's `<main>` spreads `MAIN_CONTENT`.
- **Session opt-out:** `staticData: { session: "skip" }` (`src/lib/session-scope.ts`). The root `beforeLoad` reads `matches` (router-core 1.171 passes them) and returns `{ session: null }`. `ImpersonationBanner` and `ObservabilitySync` pass `enabled: !useSessionSkipped()`. The root `beforeLoad`'s return type is written out: reading `matches` made the route types circular.
- **`DEV_ROUTES` (0162):**
  - `src/lib/dev-routes.ts` is used by the `/dev` layout, `devOnlyMiddleware`, `/dev/forms` and `functions/dev.ts` (now on the middleware). A plain build folds it to `false`: the layout's `beforeLoad` compiles to `throw notFound()`.
  - `VITE_DEV_ROUTES` is in the client schema and `.env.example`; `vite.config.ts` and the boot plugin refuse it when `VERCEL_ENV=production`.
  - The e2e harness builds with it. `test-crud-public.ts` and `stack.ts` run `devOnlyMiddleware`, and every `/dev` head is private.
- **SEO:**
  - The sitemap lists only `/` and the portfolio's pages (36 URLs); its Test CRUD query is gone.
  - Portfolio paths and the `Person` `@id` (`/#person`) are fixed; the portfolio home adds `WebSite` JSON-LD with the owner as publisher.
  - `organizationJsonLd` and `productJsonLd` are removed (their pages are private now). `listSeo()` is kept for the next public list (`@public` for knip).
- **Tests:**
  - `route-seo` keys indexable pages by path, so the home entry survives a strip.
  - `sitemap` no longer needs a database. `dev-examples` reloads the guards per env.
  - `site-chrome.test.tsx` is replaced by `section-headers.test.tsx`: the root renders no header, each layout renders one, a root 404 keeps its `<main>` and home link, and `_site` skips the lookup.
  - New: `strip-markers.test.ts`.
- **e2e:**
  - `isDevOnlyRoute` and `NOT_REVIEWED["/dev"]` are gone, and all 27 `/dev` pages are reviewed (23 of them new to the review). New `params: { from: "seeded-slug" }` (a published seeded item, `SEEDED_PUBLISHED_SLUG`: `SEEDED_ITEM_SLUG` is a draft); `masking/$id` uses a fixed `path`.
  - The flows use `/dev/test-crud`, and CI runs 5 shards.
  - Locally: 676 checks pass in 8.3 min (Task 34: 400 in 5.7 min).
- **strip-demo (0163):**
  - `scripts/strip-demo.ts` with the `portfolio` and `apps` layers (data lists at the top for Tasks 39–41), `--keep-portfolio`, `--keep-apps` and `--no-build`. Markers are in `scripts/lib/strip-markers.ts`; the old `demo` markers became `portfolio` markers or core.
  - When the portfolio goes, it writes the landing page (`scripts/templates/landing/index.tsx.tpl`), its messages and the route-test entry.
  - After that it runs knip's dependency fix and `pnpm install`, formats, compiles messages, writes a migration when tables go, and builds.
  - Once nothing is left, it deletes itself and CI's template job. CI's template job is a matrix: all, `--keep-apps`, `--keep-portfolio`.
- **Numbers:**
  - Entry JS 234.8 kB gzip (was 235.5).
  - `pnpm test`: 80 files, 632 tests. Storybook: 250.
  - The template matrix passes locally in a scratch worktree, all three variants: strip, `new:feature`, typecheck, check, knip, test, migrations.
- **Deviations and fixes found on the way:**
  - **Fixed while running the template matrix** (all predate this task and would have failed CI's template job):
    - `scripts/templates/feature` still imported the `src/lib` paths from before 0158.
    - knip's vite plugin loads `vite.config.ts` in serve mode, which validates the server env, so knip exited 2 without a `.env`. It now has `"vite": false`, with `vite.config.ts` as an entry.
    - `tests/setup/env.ts` only defaulted its values, so CI's `VITE_APP_TITLE` broke the manifest and SEO tests.
  - **Impersonation lands on `/account`, not `/`:** the portfolio never reads the session, so it shows no banner (0161).
  - **Kept dev-only:** `/dev/stack` and its functions are dev-only now too (their page is), not just the Test CRUD reads.
  - **Kept the script:** strip-demo keeps itself while a layer is kept (`--keep-…`), so the rest can be removed later; the plan said it always deletes itself.
  - **The scratch worktree** is at `C:\tw2`: `C:\tw` couldn't be deleted from the session (a protected path). Remove both.
  - **One Storybook flake:** Test CRUD's Quick View was not yet visible in one ne/dark pass. It passed on every rerun (3 of 3, and the full suite).

### Task 36: "Graphite" design system and shells (done)

- **Tokens (0164):** `src/styles/app.css` is Graphite: cool neutrals (hue 265), three layers (`--background`, `--surface-1`, `--surface-2`), near-black dark mode, an elevation scale, status tokens (`success`, `warning`, `info`, `danger` with `-foreground` and `-subtle`), a type scale (`text-display`…`text-caption`, registered in `cn`), Inter `cv11`/`ss01`, tabular figures in tables and `[data-figures]`. `THEME_COLORS` is `#fdfdfe` / `#0d0e11`.
- **Presets:** `accent` (indigo, violet, emerald, amber, rose), `radius` (sharp, default, round) and `density` (comfortable, compact) are preferences with cookies, rendered on `<html>` by `preferenceHtmlProps` (replaces `themeHtmlProps`); `useAppearance()` reads and sets them. Density drives `--control-height` (Button, Input, InputGroup, Select, NativeSelect, the filter bar) and `--row-padding` (table cells). Accent selectors match any element, so swatches can show other accents.
- **Contrast:** `tests/unit/design-tokens.test.ts` checks every text pair at 4.5:1 in all 10 accent × theme combinations (dark accents are light, with dark text).
- **shadcn primitives:** sidebar, sheet, tooltip, avatar, breadcrumb, kbd, skeleton. The CLI's `from "cn"` imports and `cn` package were reverted. Our sidebar has no cookie of its own (the `sidebar` preference), no `isMobile` state (CSS picks the sheet or the desktop form; shadcn's `use-mobile.ts` is dropped), a sticky container, a `<div>` inset and localized screen-reader text; `BreadcrumbPage` has no `role="link"`; `CommandDialog`'s hidden header moved inside the dialog (it sat outside every landmark).
- **Admin shell** (`src/components/admin-shell/`): `AdminShell`, `AppSidebar` (groups from `ADMIN_SECTIONS[].group`, tooltips when collapsed, a sheet on phones, the user in the footer), `Topbar` (trigger, breadcrumbs, palette button with `Kbd`, language, theme, the user menu on phones), `UserMenu`, `CommandMenu`. `components/layout/admin-sidebar.tsx` is gone. `ADMIN_SECTIONS` gained `group`, `keywords` and `permission: null` (personal pages); `permittedSections()`.
- **Command palette (0165, supersedes 0140):** recent pages (localStorage), sections, feature actions (`features/<name>/commands.ts` → `ADMIN_COMMANDS`; Test CRUD's "New Test CRUD item"), theme, language, sign out. `/dev/examples/command-palette` and its messages are removed (19 examples).
- **Dashboard (0166):** `getDashboard` (`src/functions/admin.ts`, `requireAdminAccessMiddleware`, in the guard test) → `src/server/admin/dashboard.ts`: Test CRUD totals and new this week, users (total, banned, new), roles, the last 10 audit events, each only with its read permission (`tests/server/admin-dashboard.test.ts`). The page: `StatCard`s (`components/data-display/stat-card.tsx`, with `StatusBadge` beside it), recent activity, quick actions.
- **Auth shell:** `_auth` and `_public` render `AuthShell` (page left, `ContourArt` right from `lg`, one column on phones); `_authed` renders `AppHeader`; `dev` keeps `SiteHeader`. `BrandMark`/`BrandName`/`ContourArt` are in `src/components/brand/`.
- **Breadcrumbs:** out of `PageHeader` (its `breadcrumbs` and `breadcrumbsJsonLd` props are gone). The admin topbar shows them; `/dev` pages render `<Breadcrumbs />` above the header.
- **Appearance page:** `/admin/settings/appearance` (any admin-area user; `privateHead`; e2e entry): radio tiles for theme, accent, radius and density with a live preview.
- **Stories:** `Admin/Shell` (expanded, collapsed, editor, command menu, user menu), `Admin/Dashboard` (admin, editor, appearance), `Layout/Auth shell` (sign-in, contours, app header ×2), `Data display/Stat card` (with status badges); page stories updated, the old sidebar stories removed.
- **Docs:** new `docs/guides/design-system.md`; conventions, new-project ("Theme"), seo, README and CLAUDE.md updated; decisions 0164–0166.
- **Numbers:** entry JS 236.2 kB gzip (was 234.8); `/_admin` adds 35.0 kB (the shell, in its route chunk). `pnpm test`: 83 files, 643 tests. Storybook: 278 story tests (both passes). e2e: 676 checks pass in 8.4 min, none flaky (Task 35: 676 in 8.3 min; the palette recipe's page went, the appearance page came).
- **Screenshots for sign-off** (`docs/history/screens/task-36/`, production build, en): `login`, `dashboard`, `test-crud`, `appearance` and `account`, each `-light|dark-390|1280.png` (20), plus `command-menu-dark-1280.png`, `sidebar-sheet-light-390.png` and `appearance-rose-round-compact-light-1280.png` (a non-default preset).
- **Deviations:**
  - **Entry JS grew 1.4 kB gzip** (the plan said it shouldn't grow): the root needs the preset state (`preferences.ts`, `useAppearance`) to render `<html>`'s attributes, and every route's options are in the entry (the appearance route, the dashboard's loader). The shell itself is in route chunks. The sidebar uses `Link`'s `activeProps` instead of `useMatchRoute` to keep that hook out of the shared router chunk.
  - **Alerts** don't use the status tokens yet: there is no `ui/alert` until Task 37 adds it; `StatusBadge` does.
  - **The palette's cmdk quirk:** after filtering, `aria-activedescendant` can briefly name a removed item (axe flags it while the dialog is open); the review never opens the palette, and its story closes it before the check (0165).
  - **Translations** were written by hand in both languages (then `pnpm i18n:check`), not machine-translated first.

### Task 37: Admin component kit (done)

- **Primitives:** tabs, scroll-area, hover-card, accordion, collapsible, toggle, toggle-group, chart, progress, alert, spinner, button-group, context-menu (shadcn CLI and registry; its `cn` package imports reverted again). Restyled: alert has `info`/`success`/`warning`/`destructive` in the status tones; tabs and toggles use `--control-height`; inactive tabs use `text-muted-foreground` (4.49:1 before); the spinner's label is a message; `Progress` passes `value` to Radix (shadcn's copy had no `aria-valuenow`); `ScrollArea` takes `label` for a focusable viewport; `chart.tsx` sets `--color-<key>` inline instead of injecting a `<style>`, and prints numbers with `formatNumber`. Story: `UI/Primitives`.
- **Page (`components/page/`):** `PageHeader` gains a `tabs` slot; `PageTabs`/`PageTab` (`createLink`, spread `linkOptions`: the roles section's Roles | Permissions tabs replaced its button); `DetailLayout`; `SettingsLayout`/`SettingsNavLink` (the Appearance page); `FormSection`, `FormCard`, `StickyFormBar` (`form-layout.tsx`; Test CRUD's form uses the bar); `EmptyState` v2 (`variant` `empty`/`no-matches`, `primaryAction`, `secondaryAction`; callers migrated).
- **Data display:** `StatCard` `trend` (a `Sparkline`); `DescriptionList`; `StatusOf` + `defineStatuses` (`TEST_CRUD_STATUS`; users and the examples use status badges); `UserAvatar`/`UserCell` (moved from the user menu; users and audit columns); `RelativeTime` (server `now`, then one shared minute clock); `CopyButton` (audit request ids); `Timeline`/`ActivityFeed` (the dashboard's activity).
- **Charts (0171):** `AreaChart`, `BarChart`, `DonutChart` (Recharts 3.10, `React.lazy` + `ClientOnly` into a fixed-aspect `ChartFrame` with a server skeleton and a visually hidden data table; the drawing `aria-hidden`, the pie's `rootTabIndex={-1}`); `Sparkline` in SVG. The dashboard shows Test CRUD by status as a donut.
- **Dialogs:** `ConfirmProvider` + `useConfirm()` (a promise; mounted in `AdminShell`, the `/dev` layout and Storybook) replaced `ConfirmDialog` and every per-page confirm state (Test CRUD, users, roles, the data-table example, the scaffolder template). `FormDialog`/`FormSheet` (inside `form.AppForm`: error summary, stale alert, Submit/Cancel, a discard confirm, the unsaved guard); the three RBAC dialogs use `FormDialog`.
- **DataTable v2 (0169):** on `@tanstack/react-table` 9.3 in manual mode, same column API plus `csv`; `toolbar`/`activeFilters` slots; a button group with saved views (`savedViews`), CSV (`exportName`) and the Columns menu (`DataTableColumnsMenu` merged in and deleted); `rowActions` returns `RowAction` data with `permission`/`hidden`/`destructive`/`separated`, also on right-click (non-modal); no actions column when no row has actions; a sticky header in a focusable frame past 15 rows; the first column pinned on phones. Callers migrated: Test CRUD, users, roles, audit, `/dev/examples/data-table` and `list-extras`, the scaffolder templates.
- **Fields (0168, 0170, 0172):** `AsyncComboboxField` and `RelationField` (Query + Command, debounced, `shouldFilter={false}`); `SortableList` (`@dnd-kit/react` 0.5.1 exact: Space/arrows/Space, Alt + ↑/↓, localized announcements) with `SortableListField`, `BlocksField` (typed union, collapsible blocks kept mounted), `KeyValueField`; `ImageGalleryField` (renamed from `AttachmentsField`, sortable via `SortableList`, the kit's `Progress`); `LocalizedField`/`LocalizedRichTextField` (`withFieldGroup`, en/ne tabs, "Nepali missing", a failed submit opens the tab with the error); `SlugField` + `slugValidators` (linked to a dotted source path, debounced server check re-run through `onChangeListenTo`; Test CRUD uses a new guarded `isTestCrudSlugFree`). None is registered on `useAppForm`. `slugify`/`SLUG_PATTERN` moved to `src/lib/slug.ts`.
- **Hooks:** `useHotkeys` + `useHotkeyLabel` (the palette's Ctrl/⌘ K and the topbar hint use them), `useDebouncedValue`, `useMediaQuery`.
- **Bundle (0168):** the users and roles pages lazy-load their dialogs: users 100.3 → 50.5 kB, roles 86.9 → 37.7 kB gzip on top of the root.
- **`/dev/examples`:** the frame uses `FormCard` and `DescriptionList` (`Facts` deleted); new `components` and `fields` pages (21 examples); list-extras uses the table's own CSV and views.
- **Found on the way:** a submit pressed while an async validator ran was silently dropped by TanStack Form (`canSubmit` is false while `isFieldsValidating`, already during the debounce); the shared `Form` now waits for validation (0172, jsdom test). Storybook pre-bundles the lazily loaded libraries (`optimizeDeps.include`), and the chart and rich-text stories preload their chunks in a loader.
- **Tests:** jsdom: confirm promise, async combobox (debounce), sortable list and image gallery from the keyboard, key-value, slug linking, the async submit; unit: `matchesHotkey`; PGlite: `isSlugFree`. `pnpm test`: 86 files, 656 tests. Storybook: 354 story tests (both passes; new: `UI/Primitives`, `Data display/Kit`, `Data display/Charts`, `Dialogs/Kit`, `Page/Layouts`, `Forms/Composite fields`, and the DataTable's context menu, columns menu, saved views and long page). `pnpm test:e2e`: 700 passed (the two new example pages in the review). The review caught the table frame without `relative` (an `sr-only` span widened phone pages) and `StickyFormBar`'s negative-margin bleed (wider than the `/dev` page padding at 768); both fixed. The flows now match the Title field exactly (the slug field's "Follow the Title" button) and the conflict flow waits for the save's POST (the slug check is a GET).
- **Docs:** design-system.md "Components" and five pitfalls; tables-filters.md (DataTable v2); forms.md (composite fields, the submit pitfall); recipes.md (resizable columns and expandable rows; CSV and views are built in); conventions, attachments, README, CLAUDE.md; decisions 0168–0172.
- **Deviations:**
  - **Entry JS grew 1.7 kB gzip** (236.3 → 238.0, within the 240 kB budget): the two new example routes and longer preload lists of shared chunks in the entry; no kit code is in it (a loader importing the components page module had pulled 150 kB in, now fixed by importing its query from `queries.ts`).
  - **`Sparkline` is SVG,** not a lazy Recharts wrapper; **pagination isn't a TanStack Table feature** (rows are one server page, `Pagination` stays links).
  - **`EmptyState` stays in `components/page/`** (the plan listed it under data display).
  - **Decision numbers start at 0168:** 0167 was taken by an uncommitted e2e change that left the working tree during this task.

### Task 38: The CRUD standard (done)

- **The standard (0173):** `docs/guides/crud.md` is the only "add a feature" text; CLAUDE.md, the README, `conventions.md`, `new-project.md` and the other guides point to it. Test CRUD, users, roles, the permission matrix and the audit log follow it: thin literal routes, UI in `features/<name>/components` reading the URL with `getRouteApi`, `search.ts`/`schema.ts`/`keys.ts`/`queries.ts`/`columns.tsx`/`filters.tsx` at the feature root.
- **Client helpers:** `src/lib/crud/` (`createCrudKeys`, `listSchema`, `idSchema`, `isoDateTime` codec, `defineFilters` with chip specs, and route helpers `listSearch`, `listLoader`, `loadDetailOr404`, `titleHead`); `src/components/crud/` (`CrudListPage`/`CrudListPending`, `useCrudMutation` with `patchRow`/`withoutRows`/`onRows`, `useCrudForm` + `CrudForm` + `crudFormKey`, `NewButton`, `RecordLink`); `QueryDialog` (dialogs that load a record: Test CRUD's edit dialog and quick view) and `availabilityValidators` (the invite form's email check).
- **Server helpers:** `src/server/db/crud.ts` (`listPage`, `findOrThrow`/`notFound`, `updateVersioned`, `uniqueViolation`, `isValueFree`, `uniqueSlug`, `withAudit`); `withServices`/`withPublicServices` (`src/middleware/services.ts`) and `Services` (`src/server/services.ts`); `changes()` for edit summaries; `sameVersion` handles Better Auth's `timestamp` columns (UTC). Functions call services only; the guard test allows `withServices` after `requirePermission`.
- **Writes (0174):** Query mutations through `useCrudMutation` (optimistic on every cached page, rollback, invalidation, shared failure toast, stale reload); Test CRUD's TanStack DB collection and LRU are deleted (DB stays for `/dev/examples/optimistic` and the apps).
- **Behaviour:** Test CRUD creates and edits are audited (0132's scope widened); role names are unique ignoring case (index `role_name_lower_unique`, **migration `0010_role_name_unique`**) and emails by their constraint, mapped to field errors; a user's roles save against their version (stale check and Reload in the dialog); the invite form checks the address as you type (`isUserEmailFree`, `users:invite`); one `Actor` type and `canGrant` rule; the matrix groups resources under the sidebar groups; shared messages for delete, save, failure and search (`crud_*`, `common_toast_failed`; 30 feature copies removed); `defaultStructuralSharing` on; the sidebar's sections are `linkOptions`; the sitemap takes the database and a list of feature sources.
- **Scaffolder v2 (0175):** `scripts/new-feature.ts` with `--public` and `--localized`, 28 templates in the standard's shape, a clean-tree check and rollback, new marker slots (`commands`, `sitemap`, `indexable`, `content-titled`, `unguarded-functions`). CI's template job commits the strip, then generates a plain feature and a `--public --localized` one.
- **Numbers:** Test CRUD's admin code 1,895 → 1,462 lines (−23%; the shared helpers are 1,191 lines); the roles, users and audit routes 495 → 91 lines. Entry JS 238.0 → 232.5 kB gzip. `pnpm test`: 86 files, 657 tests. Storybook: 354 story tests (both passes). `pnpm test:e2e`: 700 checks, 699 passed and 1 flaky (a load-time layout shift on the permissions page, passed on retry; see the deviations).
- **Checked in a scratch worktree:** `pnpm new:feature ci-pages --public --localized`, then typecheck, check, knip, test (664), test:storybook (364), i18n:check, the migration check and the full e2e (735 passed, the generated admin and public pages reviewed); and CI's flow: `strip-demo`, a plain feature and a `--public --localized` one, then typecheck, check, knip, test and the migration check.
- **Deviations:**
  - **A pre-existing flake on the permissions page:** at 390 px its first column wraps, and on a cold server a late font re-flows the rows (CLS 0.016–0.049 in about 1 of 50 reviews). The same happens with the matrix drawn without the new group rows, so the grouping isn't the cause; the local retry (Task 34) covers it.
  - **Fixed on the way:** the landing page `strip-demo` writes still passed `breadcrumbs={false}` to `PageHeader` (removed in Task 36), so CI's template job would have failed typecheck.
  - **Test CRUD shrank 23%, not ~40%:** it keeps its public pages, images, masked dialog and analytics, and gained audited creates and edits; the repeated wiring is what moved into the helpers (0173).
  - **React helpers live in `src/components/crud/`,** not `src/lib/crud/` (the plan's place for all of them): `lib` stays free of components.
  - **`listLoader(route, options)`** is called inside the loader instead of being the loader: a loader value typed outside the route lost its deps' type.
  - **`defineFilters` takes chip specs** (`textChip`, `choiceChip`, …) rather than `{ keys, chips }`: the keys come from the specs, and the chips stopped being per-feature code.
  - **The users and audit lists keep the default pending page** (only Test CRUD's list had its own).
  - **Found on the way:** the invite flow's e2e test took the first server-function response as the invite's (the new email check answers first); it now waits for the POST. Two PGlite tests lacked the 60 s setup timeout and timed out under load.
- **Left for the owner:** run `pnpm db:migrate` against Neon (migration `0010_role_name_unique`). Scratch copies to delete: `C:\tw6` (this task's git worktree: `git worktree remove --force C:/tw6`), `C:\tw5` (a half-deleted earlier copy, now a plain folder) and, from Task 35, `C:\tw` and `C:\tw2`.

### Task 39: The dynamic portfolio (done)

- **Data (0176):** tables `portfolio_profile` (one row), `portfolio_project`, `portfolio_post`, `portfolio_experience`, `portfolio_skill`, `portfolio_process_step`, `portfolio_testimonial`, `portfolio_contact_message` (**migration `0011_portfolio`**, which also turns `attachment.alt` into `{ en, ne }`, keeping the old text as English). Localized fields are `{ en, ne }` jsonb (`localizedText()`, `src/server/db/schema/columns.ts`); blocks, metrics and links are jsonb written only after the admin's Zod schemas (`features/portfolio/schema.ts`). Blocks now carry `id` and `type`; edges are `{ from, to }`; journal bodies are sanitized rich text per language.
- **Localized content (0178):** `src/lib/i18n/localized.ts` has `localized()`, `resolveLocalized`, `isFallback`, `localizedValue`; missing Nepali shows English and a record or block with no Nepali at all gets `lang: "en"`, which the pages put on its element (`CloudImage` marks fallback alt text too). `localizedRichText()` and `list()` joined `src/lib/validation.ts`.
- **Admin** (sidebar group "Portfolio"; permissions `portfolio:read|write|publish`, `messages:read|manage`, `media:read|write`, the demo Editor holds the portfolio and media ones): `/admin/portfolio/profile` (one form in a `SettingsLayout` with section anchors), `projects` and `journal` on the CRUD standard (list, filters, form, publish, delete, "Preview"), a reorder dialog for projects, `experience`, `skills`, `process`, `testimonials` on one `OrderedSection` page (drag to reorder, edit in a `FormSheet`), `messages` (the inbox: open marks read, reply, read/unread, archive, delete). The case study is edited as typed blocks (chapter, quote, code, system diagram with boxes and arrows, screens). A save may change a status only with `portfolio:publish`; reordering keeps the version. Every change is audited (21 new actions, 9 targets).
- **Media library (0177):** `/admin/media`: upload (the `media` scope: PDFs too, `media:write` on top of `attachments:upload`, straight into the library), describe in both languages, "used by", delete only what nothing uses (locks on both sides). `MediaField` + a lazy picker (search, select, upload) in the forms; `ImageGalleryField` stays for owned images and edits alt text in both languages. `ImageAsset` gained `format` and `url`; upload rules are per scope (`UPLOAD_RULES`).
- **Public reads:** `src/functions/portfolio-public.ts` (unguarded, declared in the guard test) → `src/server/portfolio/public.ts`: published rows only, one call per page (`getHome`), the locale as an input, `?preview=1` granted only to a session holding `portfolio:read` (noindex, a "Draft preview" notice). Page components moved to `features/portfolio/components/pages/` (routes stay thin). The `PortfolioSource` port and fixture adapter are deleted (0106 superseded); the sitemap lists published slugs with their last change; the home page's SEO uses the profile's SEO fields and social image.
- **Contact form:** `/contact` has a form (honeypot, Turnstile when set, 3 per 10 minutes per keyed IP hash) that saves to the inbox and emails the profile's address (`contact-message` template, en and ne); a failed email is logged.
- **Seeding:** the fixtures moved to `scripts/lib/portfolio-data/`; `pnpm db:seed-portfolio` (`scripts/lib/portfolio-seed.ts`, idempotent, never overwrites) runs from `db:seed-demo`, the e2e harness and every `dev:local`/`setup:local` start.
- **strip-demo:** everything is in the `portfolio` layer (paths, the `db:seed-portfolio` script, the schema file; `appSlug` behind `apps` markers). strip-demo now always runs `drizzle-kit generate` after a strip (the apps layer owns a column of a kept table) and formats `drizzle/meta`; `pnpm new:feature` puts its sidebar icon first in the import (the last name may carry a `// @portfolio` comment).
- **Numbers:** entry JS 232.5 → 237.8 kB gzip (budget 240); the profile page adds 75.2 kB, the media page's alt dialog loads on click. `pnpm test`: 87 files, 684 tests (new: `portfolio-admin`, `portfolio-public`, the media scope, the seed's conversions, fallback marking). Storybook: 354 story tests (both passes). `pnpm test:e2e`: 871 checks, 870 passed, 1 flaky (see the deviations), 19.8 min; new flows: create, publish and reorder a project (it appears on `/`), a draft only in a preview, the contact form reaching the inbox and the owner's email.
- **Checked in a scratch worktree** (CI's template job): `strip-demo --keep-portfolio` and `strip-demo` (all layers), each followed by `new:feature ci-sample` and `ci-pages --public --localized` (or a build), then typecheck, check, knip, test (695 and 619 tests) and the migration check.
- **Deviations:**
  - **`MediaField` picks from the library, not `ImageGalleryField`** (0177): shared and owned images differ in who edits the alt text and whether removing deletes the file.
  - **Only projects are reordered by hand;** posts stay chronological (the plan's posts table has no `sortOrder`). The projects list has no year filter.
  - **Entry JS grew 5.3 kB gzip** (the plan said new pages shouldn't grow it): route options are in every page's JavaScript (0151), and 15 new routes bring their loaders, search schemas and the server-function stubs their queries call. Still under the 240 kB budget.
  - **One e2e flake:** axe on the profile form (a long form with both languages mounted) timed out once at 390 px under load; it passed on retry.
  - **Found on the way:** CI's template job would have failed on two pre-existing gaps that this task exposed: strip-demo never wrote a migration for a layer that owns columns, and `new:feature`'s icon insertion broke on a commented import name (both fixed). Component tests that load the `_site` layout mock its server-function module (CLAUDE.md pitfall).
- **Left for the owner:** run `pnpm db:migrate` against Neon (migration `0011_portfolio`), then `pnpm db:seed-portfolio` (or edit the content in the admin after seeding). Scratch copies from earlier tasks are still there: `C:\tw`, `C:\tw2`, `C:\tw4`, `C:\tw5`, `C:\tw6` (`git worktree remove --force` for `C:/tw2` and `C:/tw6`).

### Task 40: "Himal" portfolio redesign (done)

**The brief was revised with the owner on 2026-10-23, before the build.** The first plan contradicted decision 0110: it brought back Fraunces, prayer-flag colours and hairline contours, all of which 0110 had rejected. A serif on cream "snow paper" with a red accent is also the commonest generated look. The owner's answers:
- direction: **Himal, "the map rises"**;
- live thing: **Kathmandu at this hour**;
- pictures: **public-domain archival**;
- audience: **clients and employers equally**, with "Get in touch" as the main action and the résumé beside it.

**How the design skills were used:**
- **taste-skill:**
  - the direction "The name as a monument" (seed 426837719) and its house rules;
  - `lint.mjs`: 0 FAIL;
  - `inspect.mjs`: 0 FAIL on home in both languages; see the deviations for the other pages.
  
  Its sheet and credits are in `.taste-skill/`, which is gitignored.
- **impeccable:**
  - `PRODUCT.md`;
  - the surface brief `.impeccable/surfaces/src-routes-site-tsx.md` with its direction contract (roll `seed:b3d9cd8a084181f1`), amended after review to the measured first viewport and the owner's contact field;
  - the craft floor and the detector (0 findings);
  - a fresh finish reviewer, in three rounds:
    1. **fix**, with 8 material fixes;
    2. **fix**: 5 resolved, 2 open, 3 regressions from the fix batch;
    3. **ship**.
  
  The ship verdict covers the scored fixes. The reviewer's ceiling notes are open headroom:
  - the real Kathmandu skyline with named summits;
  - map lettering;
  - print grain;
  - a device for the skills section;
  - a footer that closes on the range.
  
  The documenter wrote `DESIGN.md` and `.impeccable/design.json`.
- **frontend-design:** the two-pass token plan.
- **ui-ux-pro-max:** the Devanagari font data (read from its CSV; its search script needs Python) and its UX checklist.
- **awesome-design:** not used. It copies an existing brand, and this site must look like nobody else's.

**What was built:**
- **The system (0179):** `src/styles/himal.css` replaces `portfolio.css`.
  - Tokens are scoped under `.himal`.
  - Five fields: snow, ridge, pine, night and rhododendron. No two neighbouring sections share one.
  - The altitude ramp, with a snow line.
  - Flat sky bands for each phase of the day.
  - Five type sizes.
  - Rhododendron red marks actions (and the owner's contact field). Active states, selection and the reading line use ink.
  - The contrast test (`tests/unit/himal-tokens.test.ts`) checks every text pair on every field in both themes.
- **The art (0180):**
  - `lib/terrain/`: seeded noise, a height field per landform, marching squares, `reliefOf`, the panorama.
  - `components/art/`.
  - The sheets are flat fills, each lifted one step. The hero bleeds past its frame, so the low land runs off both edges, and a speck filter drops pebbles and holes.
  - `/work`'s board uses the same engine: one summit per project, with leader lines ending on the snow.
  - The output is deterministic and within budget (hero ≤ 35 kB, cover ≤ 8 kB), and every ring closes.
- **The live hour (0182):**
  - `lib/daylight.ts`: the sun's position from NOAA's algorithm, sunrise and sunset (within 2 minutes) and the phases of the day.
  - `generatedAt` on the profile read.
  - `useMinuteClock` (`src/hooks/use-minute-clock.ts`), shared with `RelativeTime`.
  - `HomeTime`, which adds the gap to the visitor's clock after hydration.
- **Pictures (0183):** five public-domain pictures from Wikimedia Commons in `public/himal/`, each with its origin beside it. Credited in the footer:
  - Sella 1899 (two);
  - Round Kangchenjunga 1903;
  - Kathmandu about 1920;
  - Landon's 1928 map of the valley.
- **Type (0184):**
  - Eczar in both scripts: Latin 25.8 kB, Devanagari 85.8 kB.
  - Metric overrides and measured fallbacks.
  - No font exemption left in `check-bundle.ts`.
  - `lib/fit.ts` fits the name and the email from Eczar's measured advance widths, so the name fills 98% of the width. From tablets up it never wraps.
  - Nepali headings start at 30px on phones.
- **Motion (0181):**
  - CSS, plus a 1 kB drift script.
  - The map rises on load: three bands of altitude lift from the flat map, compositor only.
  - The bands spread on scroll.
  - Reveals, a settle on the pictures, the preview swap, view transitions and a reading line.
  - All of it is off under reduced motion.
- **Pages:** every page of the `_site` layout was rewritten on the new primitives (home, `/work`, case study, about, journal, article, contact, 404). Routes, loaders and fields are unchanged. Every `_site` page head falls back to `public/himal/og.png` for its social image.
- **Removed:**
  - Dhaka's primitives and sections;
  - `lib/weave.ts`;
  - `portfolio.css`;
  - 18 unused messages;
  - the Anek fonts.

**Numbers:**
- **Gates:**
  - `pnpm test`: 89 files, 696 tests.
  - Storybook: 72 files, 362 story tests (both passes; new: `Portfolio/Art`, `Portfolio/Primitives`, the hero with a résumé).
  - `pnpm test:e2e`: 871 checks: 870 passed, and 1 failed twice while the machine was short of memory (the Test CRUD conflict flow, which this task doesn't touch; it then passed 3 times out of 3 alone).
- **Bundle:** entry JS 237.8 → 237.9 kB gzip (budget 240). Preloaded fonts are within budget with no exemptions (Eczar Latin 25.8 kB, Devanagari 85.8 kB).
- **Lighthouse, mobile, on `/`:** measured behind a brotli proxy, because the harness server doesn't compress (see the deviations).
  - Simulated throttling: home 64 (FCP 5.5 s, LCP 6.4 s, TBT 20 ms, CLS 0); `/login` 69; `/health` 72.
  - Applied throttling: home 65–79 (TBT 0.7–1.8 s, CLS 0.004); `/login` 90–95.

**Screenshots** for the owner's sign-off are in `docs/history/screens/task-40/` (WebP, 8.6 MB):
- home, work, a case study (`ledgerline`), about, journal, an article, contact and the 404, each in light and dark at 390 and 1280;
- home in Nepali at both widths;
- home at dawn (light) and at night (dark).

**Deviations:**
- **Lighthouse ≥ 95 is not met.**
  - **The simulated score is capped by the template's JavaScript:** around 400 kB of compressed module preloads on every page, which Lighthouse puts on the critical path. Even `/login`, with no portfolio code, scores 69.
  - **Where the portfolio costs more:** under applied throttling, home blocks 0.7–1.8 s against `/login`'s 0.2–0.3 s. A trace attributes it to the long page's first layout and React hydrating its sections; reduced motion changes little.
  - **What this task changed:** the first load animation (a clip-path per sheet inside the SVG) repainted the drawing every frame, so it became a transform-only lift.
  - **Carried to Task 45**, with the entry bundle.
- **The harness server doesn't compress,** so Lighthouse against port 3100 measures raw downloads. The guide's pitfalls say to measure behind compression.
- **One social image, not one per project:** `public/himal/og.png`, rendered once from the art with a scratch script. Projects still use their Cloudinary cover when they have one. There is no `scripts/render-og.ts`.
- **No Motion library** (0181).
- **The 1921 Everest plate was left out:** its photographer may still be in copyright in the UK.
- **The range fills about 57% of a 1280×900 first screen, not 60%:** the fold rule keeps "Get in touch" on the first screen. The contract was amended to match.
- **The contact section stays rhododendron,** as the brief says. The reviewer accepted this, and the contract now names it.
- **taste-skill's sheet was redrawn four times:**
  - type: its Unbounded/Onest have no Devanagari;
  - palette: the subject's colours in the dealt proportions;
  - photographs: archival pictures instead of its architecture set;
  - hero: the range instead of "a photograph for a letter".
- **The inspector's few-pictures rule fails on `/work`, `/contact` and the reading pages.** Those pages carry the owner's covers and screenshots, which the demo content doesn't have.
- **No placeholder résumé is seeded:** the hero shows the link once the owner uploads one. The story `Portfolio/Sections › HeroWithResume` shows its treatment.
- **Found on the way:**
  - The selected-work names had lost their headings, so screen-reader users lost them as landmarks and the portfolio flow couldn't find them. They are `h3` again.
  - `Math.hypot` and `**` aren't exact across engines, so the art uses `Math.sqrt` and plain multiplication (guide pitfall).

**Left for the owner:**
- Sign off on the screenshots before Task 41.
- Replace the sample content in the admin (projects, posts, testimonials, numbers), and add the portrait, the project screenshots and the résumé.
- From Task 39: `pnpm db:migrate` against Neon (migration `0011_portfolio`), then `pnpm db:seed-portfolio`.
- Scratch copies from earlier tasks: `C:\tw`, `C:\tw2`, `C:\tw4`, `C:\tw5`, `C:\tw6`.

### Task 41: Apps platform and Kanban (done)

**Guest sessions (0185, 0186), in the core:**
- **Setup:** Better Auth's `anonymous` plugin (after `twoFactor`; `disableDeleteAnonymousUser`, the name "Guest") and its client. `pnpm auth:schema` added only `user.is_anonymous`; **migration `0012_guests_kanban`** (with the Kanban tables). `Session.isAnonymous` is set by `getServerSession`.
- **Guards:**
  - `permissionsForUser` returns nothing for a guest; `requireUserMiddleware` refuses guests (UNAUTHORIZED), `requireAppUser` (`src/middleware/apps.ts`) lets them in; `/api/account/export` refuses them.
  - `_authed` sends a guest to the new `/upgrade` page (under `_auth`); `_auth` treats a guest as signed out.
  - `refuseGuestPaths` (Better Auth `hooks.before`) refuses guests on `GUEST_REFUSED_PATHS` (0134's owner-only list plus `/send-verification-email`; two-factor's sign-in steps stay open) and refuses `/sign-in/anonymous` to someone signed in. `/delete-anonymous-user` is in `disabledPaths`.
  - `sendEmail` refuses `.invalid` addresses; `ObservabilitySync` never identifies a guest; users list, role counts and dashboard exclude guests (`isAccount`).
  - Rate limit: 5 guest sign-ins per hour per IP; per-user quotas in each app's service.
- **Keeping the data:** `startGuest` seeds every app's sample rows in the guest's language and sets the signed `guest_claim` cookie; `claimGuest` moves the rows and uploads and deletes the guest in one transaction, from `onLinkAccount` and from `claimGuestData` (after every sign-in, two-factor included, and on the verify-email landing).
- **Cleanup:** `GET /api/cron/guests` (Nitro route, daily in `vercel.json`, bearer `CRON_SECRET`): guests older than 7 days, their rows by cascade, their uploads through the attachments service.

**Apps platform (0187):**
- **Registry** in two halves: `src/features/apps/registry.ts` (what pages show) and `src/server/apps/registry.ts` (`seedGuestData`, `claim`, `usage`).
- **Frame:** the `_apps` layout (`AppsLayout`): app header with the app switcher, the case-study link, language, theme and the user (or "Log in"); the guest banner; `ConfirmProvider` and `DbScope`.
- **Pages:** `/apps` (gallery) and `/apps/kanban` (landing with "Try it now", or the user's boards) are indexable and in the sitemap; `/apps/kanban/$boardId` is private (someone else's board is a 404).
- **Ownership:** `owner_id` on every app table, `ownedBy` in every query; app functions run `requireAppUser` then `withAppServices` (the guard test has an `APP_FUNCTIONS` list for them).
- **Admin:** `/admin/apps` (group "Apps", `apps:read`): guests now, accounts and guests per app (stacked bars), rows per app.
- **TanStack DB (0189, supersedes 0066):** `routerWithDbClient` and its package are gone; `DbScope` provides a DbClient per QueryClient to the apps and the optimistic example; live queries render on the server from the Query cache (`useLiveSuspenseQuery`), nothing DB-specific is streamed.

**Kanban (0188):** tables `kanban_board`, `kanban_column`, `kanban_card`; fractional order keys (`src/lib/fractional-index.ts`); dnd-kit sortables (cards grouped by column, columns that also take cards), Space/arrows/Space or Alt + arrows, localized announcements; TanStack DB collections over the board query with optimistic moves and rollback; card sheet (title, description, labels, due date, checklist); quotas (20 boards, 500 cards, 12 columns per board); the guest's "Getting started" board.

**strip-demo:** the `apps` layer (paths, the Kanban schema, marked lines in shared files); guest sessions stay with the core.

**Tests:** PGlite `apps-kanban` (ownership isolation, moves, collation, quotas, seed, claim, usage) and `guests` (permissions, admin exclusions, email, the cookie, claim and rollback, cleanup); unit `fractional-index` and `kanban-moves`; jsdom `kanban-board` (keyboard moves, announcements, adding a card); stories `Apps/Kanban` and `Apps/Platform`; e2e `apps.spec.ts` (a guest moves a card with the keyboard, registers, verifies and keeps the board; a guest signs in to an account with two-factor and keeps it; a guest can't enter the admin area or change an account); review pages `/apps`, `/apps/kanban` (visitor and member), the board, `/admin/apps` and `/upgrade`.

**Numbers:**
- `pnpm test`: 94 files, 747 tests. Storybook: 374 story tests (both passes; see the deviations for a flake). `pnpm test:e2e`: 946 checks, all passed, none flaky, 15.8 min (Task 40: 871).
- **Every page's JavaScript:** 338.5 → 245.6 kB gzip (−93 kB): TanStack DB left every page. The entry line is 245.6 kB against a budget raised from 240 to 250 kB, because TanStack Query's core, which the removed `tanstack-db` chunk group had absorbed, is back in it; `check-bundle.ts` now fails if DB's code is ever preloaded by every page. The board page adds 157.8 kB on top of the root.

**Deviations:**
- **Guest sessions are core, not the `apps` layer:** the column is in the Better Auth–generated schema and the guards are in the auth middleware; without apps nothing starts a guest session (0185).
- **The registry is two files**, and has no `projectSlug`: the case-study link comes from a published project whose "App" field (Task 39's `appSlug`) names the app; the case study's "Try the live app" link uses the same field (it was behind `LIVE_APPS = false`).
- **`requireAppUser` and `withAppServices` live in `src/middleware/apps.ts`** (the `apps` layer), not in `auth.ts`.
- **No Turnstile on guest sign-in:** the rate limit and the weekly cleanup bound the cost (0185).
- **The plugin's own guest deletion is off:** the claim deletes the guest in its transaction, after moving the rows.
- **The entry budget went from 240 to 250 kB** (see the numbers).
- **Found on the way:** `/dev/examples/optimistic`'s loader imported a constant from its collection module, which would have kept DB in every page (moved to `queries.ts`); an `sr-only` label in the board's scroll region widened phone pages (the region is `relative`); the apps header was too wide at 390 px signed out (the brand shows its mark only, and "Log in" hides on phones where the landing has its own button).
- **Fixed while running CI's template matrix:** `new:feature` read every entry of `src/server/db/schema/` as a file (the new `apps/` folder broke it); `todayInZone` (Kanban only) needed `apps` markers; the apps' case-study query moved into the portfolio's `queries.ts` (inside `apps` markers) so either layer strips cleanly.
- **Template matrix:** in a scratch worktree, all three variants (all layers, `--keep-apps`, `--keep-portfolio`) pass strip-demo, both `new:feature` runs, typecheck, check, knip, test and the migration check.
- **A Storybook flake, older than this task:** in the dark/Nepali pass an overlay story (Test CRUD's quick view or edit dialog, UI primitives' overlays) is sometimes not yet visible when checked: 1 run in 3 to 5, on this task's tree and on Task 40's commit alike; each passes on rerun.

**Left for the owner:**
- Run `pnpm db:migrate` against Neon (migration `0012_guests_kanban`).
- To link Kanban to its case study, write the project and set its "App" field to `kanban`.
- Scratch copy to delete: `C:\tw7` (no longer a git worktree, just a folder this session couldn't remove).

### Task 42: Notes and Links (done)

**Notes (0190):**
- **Table `note`** (**migration `0013_notes_links`**, with Links' tables): title, sanitized body, `body_text`, tags, pinned, archived, `share_token`, and a stored generated `search tsvector` (title A, body text B, the `simple` configuration) with a GIN index. Devanagari words with vowel signs stay whole tokens in PGlite.
- **Search:** `websearch_to_tsquery('simple', q)` ranked by `ts_rank`; the server returns ids, the list shows those rows of its collection. The search box is the shared `FilterBar`.
- **List:** a TanStack DB collection (new, pin, archive, delete optimistic, rolled back with a toast); the archive and a tag are links.
- **Editor:** `useCrudForm` (stale-version check), `RichTextField`, tags, up to 8 images.
- **Uploads for app users:** `UploadTransport` on `uploadImage` and `ImageGalleryField` (`transport`, the admin's is the default); Notes' functions on the new `notes` scope, 30 uploads per user per hour; `withAppServices` adds `context.imageStore`.
- **Sharing:** accounts only; a 144-bit token, revoked by clearing it. `/apps/notes/s/$token` is public, shows no owner or tags, and is `noindex` in the head and in `X-Robots-Tag` (route request middleware, `src/middleware/robots.ts`).
- **Quotas:** 500 notes. **Guest seed:** three notes (one pinned) in the guest's language.

**Links (0191):**
- **Tables** `link` (slug unique, target, title, `active`, `expires_at`, `blocked_at`) and `link_click` (`at`, `referrer_host`, `country`, `device`; no IP, no user agent).
- **Rules:** slugs `[a-z0-9-]{3,32}` minus a reserved list, or 7 random characters; targets http(s), no credentials, ≤ 2,048 characters, never this site's host; the slug never changes; 200 links and 30 creates an hour per user.
- **Redirect `/l/$slug`:** request middleware (`src/middleware/short-links.ts`) finds the link and the handler returns the 302 (`private, no-store`, `x-robots-tag`) or falls through to the localized 404. Only an account's live link redirects (not paused, expired, blocked or a guest's). Clicks are recorded with `waitUntil`; HEAD isn't counted.
- **Link page:** 30 days by day in Nepal time (a bar chart), top referrers and countries (ranked bars; country names in English, `lang="en"` in Nepali), devices (a donut), the QR code with SVG and PNG downloads.
- **Moderation `/admin/links`** (group "Apps", `links:moderate`, admins only by default): every link and its owner, search and state filter, block/unblock (confirmed) and delete, audited (`link.block`, `link.unblock`, `link.delete`); a blocked link stays off whatever its owner does.
- **Guest seed:** two links with 40 sample clicks; they go live when the guest signs up.

**Shared changes:** both apps in the registries (gallery, switcher, sitemap, `/admin/apps`); `richTextToText` (`src/server/rich-text/sanitize.ts`) and `formatDayMonth` (`src/lib/i18n/intl.ts`), both in `apps` markers; 181 messages written by hand in both languages.

**Tests:**
- PGlite `apps-notes` (19: ownership, sanitizing, the stale save, pin and archive order, quota, ranked search, phrases and exclusions, Devanagari, any query text, images linked and deleted with the note, someone else's upload refused, guest upload limit, share and revoke, guests refused, seed, claim, usage) and `apps-links` (18: ownership, random and taken slugs, a past expiry, the create limit, quota, the redirect and what a click keeps, HEAD, every non-redirecting state, a blocked link turned on, 30 days in Nepal time and rankings, moderation listing and audit, seed, claim makes links live, usage, device and referrer parsing).
- Unit `notes-list` (which notes the page shows, in which order).
- Stories `Apps/Links` (new, invalid, edit, states).
- e2e `notes-links.spec.ts`: a guest writes and searches notes but can't share; a shared note is public, `noindex` and gone when unshared; a short link redirects and is counted; a guest's short link is a 404. Review pages: `/apps/notes` and `/apps/links` (visitor and member), a note's editor, the shared note (signed out), a link's page, `/admin/links`; `/l/$slug` is in `NOT_REVIEWED`.

**Numbers:**
- `pnpm test`: 97 files, 792 tests. Storybook: 382 story tests (see the deviations for the flake). `pnpm test:e2e`: 1,046 checks, all passed, none flaky, 13.9 min (Task 41: 946).
- **Bundle:** entry JS 245.6 → 248.9 kB gzip (budget 250): ten new routes bring their options, loaders and search schemas (0151). On top of the root: the notes list 126.1 kB (TanStack DB, as Kanban), the editor 77.5 kB; the link page's charts load on demand.
- **Template matrix, all layers** (scratch worktree): strip-demo, build, typecheck, check, knip, test (631) and the migration check pass.

**Deviations:**
- **Singular table names** (`note`, `link`, `link_click`), like the rest of the schema; the plan said `notes`, `links`, `link_clicks`.
- **Moderation blocks rather than disables:** `blocked_at` is separate from the owner's `active`, so an owner can't undo a moderator.
- **The redirect is a route with an empty component and request middleware,** not a plain server route: Start's `next()` falls through only to a route with a component, and such a route may not import server code (0191).
- **Notes' pin and archive live in the list,** not the editor; the editor saves title, body, tags and images against a version.
- **Country names stay English in Nepali** (marked `lang="en"`): browsers don't ship Nepali region names.
- **Entry JS grew 3.3 kB gzip** (the plan says new pages shouldn't grow it); still under the 250 kB budget, with 1.1 kB left. Task 45 should look at route options in the entry.
- **The Storybook overlay flake is more frequent on this machine:** each full run failed one to three overlay stories, a different one each time (the admin shell's user menu, the confirm and dialog stories, Test CRUD's edit dialog), none of them new; the same files pass when run alone. Recorded in Task 41 as 1 run in 3 to 5.
- **Found on the way:** the link's click total read 0 (an unqualified column in a subquery) and the per-day query failed in Postgres (a parameterized GROUP BY); both caught by the PGlite tests (guide pitfalls). In dev, the first load of the new pages never finished in the browser on this machine (Vite's cold start), so the pages were checked on the production build (the review and the flows).

**Left for the owner:**
- Run `pnpm db:migrate` against Neon (migrations `0012_guests_kanban` and `0013_notes_links`).
- Grant `links:moderate` to a role other than admin if someone else should moderate short links.
- Scratch folder to delete: `C:\tw8` (no longer a git worktree).

### Task 43: Expenses and Habits (done)

**Expenses (0192):**
- **Tables** (**migration `0014_expenses_habits`**, with Habits'): `expense_category` (name unique per owner in any case, colour, icon), `expense_transaction` (`amount_minor` bigint, NPR or USD, `occurred_on`, note, category or null, the import's key), `expense_budget` (category, month, currency; unique), `expense_import` (idempotency keys).
- **Dashboard** `/apps/expenses?month=&currency=`: spent, budgeted and count tiles; a donut by category in the categories' colours; six months of bars; budget progress ("left" or "over"); the month's expenses (add, edit, delete in a dialog). Amounts are minor units end to end; totals per currency, never converted; Devanagari digits in Nepali through `formatCurrency`.
- **Categories** `/apps/expenses/categories`: name, colour, icon; deleting keeps the expenses (uncategorized) and drops the budgets.
- **CSV import** `/apps/expenses/import`: `parseCsv` (RFC 4180, tested) in `src/lib/csv.ts`; a file or pasted text; columns guessed from the header and changeable, a date order and a default currency; a preview of every line through `previewImport` and the server's `importRowSchema`, with the problems listed by line; up to 1,000 valid rows sent once with an idempotency key kept in Postgres (a repeat returns the first result; another owner or other rows is a CONFLICT); missing categories made. **CSV export** with localized headers the import recognizes.
- **Quotas:** 5,000 expenses, 30 categories, 10 imports an hour. **Guest seed:** five categories, six months of spending, a dollar expense, three budgets.

**Habits (0193):**
- **Tables** `habit` (name, colour, weekday bitmask, daily target 1–20, archived) and `habit_checkin` (habit, day, count; primary key habit and day).
- **Streaks and rates** in `src/features/apps/habits/streaks.ts`, on calendar days with today from Kathmandu: unscheduled days skipped, today open until done, a day done at its target; unit-tested across month, year and leap-day boundaries and at midnight in Kathmandu.
- **List** `/apps/habits` (in use or archived): each habit's schedule, target, streak and 30-day rate, and a 7-day strip of check-in buttons (a TanStack DB collection: optimistic, rolled back with a toast; the refetch brings the new streak).
- **Habit page** `/apps/habits/$habitId`: streak, best, rate and days done this year, and a server-rendered SVG heatmap (53 × 7, four levels of the habit's colour); edit, archive, delete.
- **Quotas:** 20 habits; check-ins for today and the 366 days before. **Guest seed:** three habits begun 60 days ago with streaks and gaps.
- **Stretch goals not done:** the Bikram Sambat view and the reminder digest.

**Shared:** both apps in the registries (gallery, switcher, sitemap, `/admin/apps`); a colour palette for app rows (`src/features/apps/colors.ts`); `addDays`, `weekdayOf`, `addMonths`, `monthDays` (`date-only.ts`) and `formatMonthShort` (`intl.ts`) in `apps` markers (Links uses the shared `addDays` now); `StatCard` takes a `format`, `DonutChart` takes `colors`; 217 messages written by hand in both languages.

**Entry bundle (0194):** route loaders under `_apps` import their `queries.ts` on demand, so an app's queries and server-function stubs leave every page's JavaScript; applied to the new routes and to Kanban's, Notes' and Links'.

**Tests:**
- Unit: `csv` (parsing), `habit-streaks` (date helpers, streaks, rates, heatmap), `expenses-import` (dates, amounts, currencies, the header guess, the preview).
- PGlite `apps-expenses` (15: ownership, someone else's category refused, month totals, trend and budgets, the current month in Kathmandu, category delete, names unique in any case, import once per key, key reuse refused, a refused import rolled back, export, quota, seed, claim merging categories, usage) and `apps-habits` (10: ownership, set and clear, days allowed in Kathmandu, overview and stats, archive and delete, quota, seed, claim, usage).
- Stories `Apps/Expenses` (new, invalid, edit, categories) and `Apps/Habits` (new, no days, check-in states, heatmap).
- e2e `expenses-habits.spec.ts`: a guest adds an expense and imports a CSV with a bad line left out; a guest checks a habit in and the streak grows, and its year is drawn. Review pages: `/apps/expenses` and `/apps/habits` (visitor and member, with harness data), `/apps/expenses/categories`, `/apps/expenses/import`, `/apps/habits/$habitId`.

**Numbers:**
- `pnpm test`: 101 files, 845 tests. Storybook: 398 story tests (see the deviations for the flake). `pnpm test:e2e`: 1,132 checks, all passed, 1 flaky (the existing Test CRUD conflict flow, passed on retry), 16.6 min (Task 42: 1,046).
- **Bundle:** entry JS 248.9 → 248.4 kB gzip (budget 250), with five new routes (0194). On top of the root: the habits list 124.4 kB (TanStack DB), the expenses dashboard's charts load on demand.

**Deviations:**
- **Singular table names** (`expense_category`, `expense_transaction`, `expense_budget`, `habit`, `habit_checkin`), like the rest of the schema; the plan said `categories`, `transactions`, `budgets`, `habits`, `checkins`.
- **Budgets and totals are per currency**, with an NPR/USD switch on the dashboard (no conversion).
- **Streaks are computed on the server** for the list and the page (from every check-in); the strip's cells are optimistic and the streak follows after the save.
- **Kanban's, Notes' and Links' route loaders changed** (on-demand queries, 0194): the five new routes would otherwise have put the entry over its budget.
- **Found on the way:** axe's label-content-name-mismatch on the check-in buttons (an `aria-label` without the visible text; now visible text plus an `sr-only` sentence); deleting a habit from its own page refetched it as a 404 (the delete now invalidates the overview only); a long category name in a chart's screen-reader table widened phones (`sr-only` doesn't wrap and a table can't shrink: `ChartFrame` now clips it in an `sr-only` div); the stat tiles' `h3` followed the `h1` (axe heading-order: an `sr-only` h2 "At a glance", as on `/admin/apps`).
- **The Storybook overlay flake:** three full runs each failed one known overlay story (the admin shell's user menu, UI primitives' overlays, Test CRUD's quick view), a different one each time and none new; an earlier full run on this task passed all 398.

**Left for the owner:**
- Run `pnpm db:migrate` against Neon (migrations `0012_guests_kanban`, `0013_notes_links` and `0014_expenses_habits`).

### Task 44: Forms (done)

**Forms (0195):**
- **Tables** (**migration `0015_forms`**): `form` (slug unique, random and never changed; title, description, `fields` jsonb, status draft or published, `published_at`) and `form_response` (`data` jsonb, `submitted_at`, `ip_hash`; it carries the form's owner, so `ownedBy`, the claim and the cleanup cover it).
- **Field definitions:** a Zod discriminated union of nine types (short and long text, email, number, one choice, several choices, rating 1–5, date, consent), each with label, help, required and its own settings; fields and options have ids, so answers survive renames. `toZodSchema(fields)` makes the response schema, used by the public form's validators and again by the server (`tests/unit/forms-fields.test.ts`, 32 tests).
- **Builder** `/apps/forms/$formId`: a palette of the nine types, the questions (drag a type in at its place, or its add button; reorder by drag, Space/arrows/Space or Alt + ↑/↓, all announced), a settings panel per question (options sortable), a live preview of the draft; Save against the loaded version (stale: Reload), problems shown under their settings; Publish and Take down (accounts only; publishing keeps the version).
- **Public page** `/f/$slug`: outside every section (its own frame, no session lookup), server-rendered from the definition with TanStack Form, `noindex` in the head and `X-Robots-Tag`; an account's published form only. Submission: honeypot, Turnstile, 5 an hour per sender and form, the form's schema (problems per question), 1,000 responses per form.
- **Results** `/apps/forms/$formId/results?page=`: response count, questions and completion tiles; per question bars for choices, the average and 1–5 spread for ratings, average and range for numbers, agreement for consent, the newest text answers; the responses in a `DataTable` (25 a page); CSV export of every response.
- **Quotas:** 20 forms. **Guest seed:** "Café feedback" (five questions, twelve responses) in the guest's language, a draft.

**Shared:** Forms in both registries (gallery, switcher, sitemap, `/admin/apps`: forms, published, responses); `clientIpHash` (`src/server/auth/client-ip.ts`) shared with the contact form; `NameDialog` moved to `src/features/apps/components/`; `DataTable` gained `scrollRegion`; 185 messages written by hand in both languages.

**Tests:**
- Unit `forms-fields` (definitions, `toZodSchema` for every type, the whole response, results, answers as text and CSV).
- PGlite `apps-forms` (19: ownership, list counts, slugs, the stale save and the kept version, quota, publishing rules, delete cascade, the public read, a guest's form never public, storing, schema problems per field, honeypot, Turnstile, the rate limit, the response cap, results and paging, seed, claim, usage).
- jsdom: the stale-error listener (below).
- Stories `Apps/Forms` (required answers, answered, the builder's palette and keyboard move, choice settings).
- e2e `forms.spec.ts`: a guest gets the sample survey and its results, adds a question from the keyboard and saves, but can't publish; an account builds, previews and publishes a form, someone signed out fills it in at its link (`noindex`), the response shows in the results, and the link is a 404 once taken down. Review pages: `/apps/forms` (visitor and member, with harness data), the builder, the results, `/f/$slug` (signed out).

**Numbers:**
- `pnpm test`: 103 files, 899 tests. Storybook: 406 story tests, both passes (one of two full runs failed Expenses' "Invalid" dialog story, the overlay flake of Tasks 41–43: it passed 2 of 3 runs alone and the second full run passed). `pnpm test:e2e`: 1,194 checks, all passed, none flaky, 14.4 min (Task 43: 1,132).
- **Bundle:** entry JS 248.4 → 249.8 kB gzip (budget 250; see the deviations). On top of the root: the builder 135.7 kB (dnd-kit and the form kit), the results page's charts load on demand.

**Deviations:**
- **Singular table names** (`form`, `form_response`), like the rest of the schema; the plan said `forms`, `form_responses`.
- **The builder isn't a TanStack Form:** a draft in the page, validated whole on save with the server's schema (0195); the public form is TanStack Form, as planned.
- **Slugs are random and fixed** (ten letters and digits): the plan only said unique.
- **No moderation page:** a published form needs an account and collects no passwords or files; recorded in 0195 as a follow-up if forms are abused.
- **Entry JS grew 1.4 kB gzip** (248.4 → 249.8, budget 250): four new routes bring their options (0151), as in Task 42. 0.2 kB is left, so Task 45 must move route options out of the entry before anything else is added.
- **Found on the way, in the form kit:** after a failed submit, a field fixed by typing kept its error until it lost focus, and the message leaving moved the page between the press and the release of the next click, so Send did nothing (the public form's flow caught it). `clearServerErrorOnChange` now also clears the submit's and the blur's errors of the changed field (forms guide, pitfalls). Forms without that listener (outside `useCrudForm`) still behave the old way; Task 45 can decide whether every form gets it.
- **Found on the way, in the table kit:** a wide table whose rows hold no link or button scrolled sideways without a tab stop (axe scrollable-region-focusable); `DataTable`'s new `scrollRegion` makes the frame one.
- **In dev on this machine the guest's "Try it now" didn't hydrate in time** (as in Task 42), so the pages were checked on the production build (the harness, the review and the flows).

**Left for the owner:**
- Run `pnpm db:migrate` against Neon (migrations `0012_guests_kanban` to `0015_forms`).
- To link Forms to a case study, set a published project's "App" field to `forms`.

### Task 45: Wrap-up (done)

**Entry bundle (0197):** every route loader imports its feature's queries on demand, as the apps' did (0194): admin, portfolio, `/dev` and the `_apps` layout, plus two `/dev` examples that called a functions module. Every page's JavaScript went from 249.8 to 246.4 kB gzip (budget 250); the entry chunk's server-function stubs from 94 to 11.

**Forms (0196):** `useAppForm` clears a field's stale errors on change for every form (Task 44's listener), before a form's own listener.

**Review:** `/code-review` (high) over `c129243..HEAD` plus this task. Fixed (0199):
- app quotas counted under a transaction-scoped advisory lock (`lockQuota`), and a form's response cap in one transaction with it;
- an Expenses import's retry answered before the hourly import limit;
- the short-link middleware's `URIError` on `/l/%E0` (but see the deviations: h3 throws first);
- a short link can't target this site with a port, a trailing dot or `www.`;
- a public form whose questions changed asks the respondent to reload;
- the forms barrel's dead export.

Kept, with the reason in 0197 and 0200: the loaders' on-demand import (a chunk before the request on a cold navigation; preload on intent hides it) and the results page reading every response (at most 1,000).

**The promise:** a fresh clone, `pnpm setup:local`, then `pnpm dev:local` works. The check found that Paraglide's CLI ignores the config's `outputStructure`: `pnpm typecheck` rewrote a running dev server's messages, and a fresh clone's first `dev:local` failed to load one. Every CLI call now passes the flag (0198). The CI template matrix (strip-demo with all layers, `--keep-apps`, `--keep-portfolio`; both `new:feature` runs; typecheck, check, knip, test and the migration check) passes in a scratch clone; on the way it found:
- the new `links-target` test missing from strip-demo's apps list;
- `clientIpHash` unused with both layers stripped (Task 44): it stays a core helper for public forms, tagged `@public` for knip;
- a Habits test that failed after midnight: `createHabit` took a `now` but let the database stamp `created_at`, so the habit's first day followed the real clock; it now inserts `createdAt: now`.

**Numbers (0200):**
- **Bundle:** every page 246.4 kB gzip; the heaviest routes: Kanban board 160.3, form builder 132.7, notes list 127.6, habits list 124.2.
- **`pnpm dev:local`:** ready in 2.8–3.7 s (15.9 s on a fresh clone's first start); first page 5.5–8.5 s; a new page 0.1–0.4 s (the first app page 18 s, the dependency optimizer); a repeat 0.1–0.4 s.
- **Lighthouse 13.6 mobile (simulated, behind brotli):** `/` 89, 97, 94; `/login` 100, 99, 99.
- **Gates:** `pnpm test` 104 files, 905 tests, 79 s; Storybook 406 story tests, 181 s; `pnpm test:e2e` 1,194 checks, all passed, none flaky, 14.8 min. An earlier run lost its harness halfway (the PGlite proxy's own `pg` client failed with "unexpected parseComplete" after the hanging malformed-URL test); it didn't recur.

**Deviations:**
- **Lighthouse ≥ 95 on `/`** is met by one run in three (median 94); the home page's blocking time is hydration of the long page.
- **Malformed URLs hang the Node server (upstream, not fixed):** Nitro's h3 (2.0.1-rc.22) runs `decodeURI` on the path before any app code, so `/work/%E0` is an uncaught `URIError` and a request that never gets an answer (on Vercel the function fails). h3 2.0.8 no longer decodes there; it needs a Nitro upgrade (3.0.261029-rc is out), a task of its own.
- **A dev-server race, not fixed:** a request in the first seconds after Vite prints its address can get a 503 ("Vite environment nitro is unavailable", Nitro 3 beta).
- **An e2e flow depended on request order:** "an editor gets a 403 from the audit log's server function" replayed the first server-function call of the navigation; with the loader importing its queries first, a session call can come first, so it now takes the call that answers with audit entries.
- **Guides:** `design-system.md`, `crud.md`, `apps.md` and `portfolio.md` already matched the code (every path they name exists); this task added the new pitfalls (forms, apps, CLAUDE.md).

**Left for the owner:**
- Run `pnpm db:migrate` against Neon (migrations `0012_guests_kanban` to `0015_forms`; `pnpm diagnose` lists 4 unapplied).
- Decide on a Nitro upgrade (with h3 2.0.8) to fix malformed URLs (deviations).
- Scratch folders to delete: `C:/tw9` and `C:/tw9-logs` (this task's fresh clone and matrix logs).

**After Task 45 (the owner's review, decisions 0201–0202):**
- **Fixed:** malformed URLs (Nitro 3.0.261029-rc with h3 2.0.8: an immediate 400), the dev server's 503 right after start, the message-module error on a dev start after a build, and the home page hydrates section by section.
- **Guest sessions:** "Too many attempts" came from the per-address limit (5 an hour, and every dev attempt is 127.0.0.1): now 30 an hour, none in dev builds, and a message that names the limit.
- **Loading states:** a navigation line in every section's frame, a pending page that fits each frame, the portfolio's printed panorama, and a spinner on "Try it now".
- **Still open:** Lighthouse on `/` is 87–97 run to run (≥ 95 in about half); `content-visibility` reached 98–99 but made checkers read the dark fields' text against snow, so it was dropped (0201).
- **Still as designed:** the loaders' on-demand import (0197) and the results page reading every response (0200). The harness crash of one e2e run didn't recur.

---

## 11. Part 5: Taskline, a standalone project management app (Tasks 46–58, done)

Part 5 turns the Kanban showcase app into **Taskline**, a full project management app with its own URL, shell and brand. It serves one team that the admin runs from `/admin`, and keeps a guest sandbox so visitors can try it.

Like section 10, this section is written so that **each task can be done in a fresh session that has read nothing else** but CLAUDE.md, section 10.1 (the procedure) and this section. Where a task says "check", check the code or the docs, because versions move.

### 11.1 How to run a Part 5 task

The procedure is section 10.1's, with these differences:
- **Read:** CLAUDE.md, 10.1, then this whole section 11: the choices (11.2), the facts (11.4), the architecture (11.5), the rules (11.6) and the task's own section.
- **Gates (owner, 2026-10-31):** every gate of 10.1 step 5 on every task, but **e2e only for what the task changed**: the flow specs that touch its code and the review of its new or changed pages, e.g. `pnpm test:e2e e2e/flows/apps.spec.ts e2e/flows/rbac.spec.ts` or `pnpm test:e2e e2e/review.spec.ts --grep /app/taskline`. The full `pnpm test:e2e` runs once when Part 5 is complete (Task 58). The task's summary lists which specs ran.
- **Commit:** `feat: Part 5 Task N, <name>`, one commit on `main`, not pushed.
- **"Done" summary:** mark the task done in 11.3 and replace its section with a short summary (what changed, numbers, deviations, left for the owner), as Part 4 did.
- **Architecture changes:** if a task changes 11.5, update 11.5 in the same commit and record why in `docs/decisions.md`.

### 11.2 Owner's choices (2026-10-31)

| Topic | Choice |
| --- | --- |
| What it is | A full project management app grown from Kanban. Besides the core: sprints and backlog, time tracking, timeline and dependencies, custom fields and automations |
| Who uses it | **One team, admin-run.** There is one team workspace. A logged-in admin controls projects, members, workflows, fields, automations, templates, time and settings from `/admin` (RBAC permissions). Members work on the projects they belong to |
| Visitors | **Guest sandbox kept.** A guest gets a private, seeded sandbox workspace with placeholder teammates, claimed on sign-up like the other apps' data (0186) |
| Feel | **Standalone.** It must not feel hosted inside another app: no apps header, app switcher or portfolio chrome. It has its own shell (sidebar app), landing, sign-in pages, account page, 404, manifest, title suffix and email branding |
| Name and URL | **Taskline** at **`/app/taskline`** (a working name; the owner may rename it, so the base path lives in one helper, 11.5) |
| Look | **Own brand on Graphite:** the Graphite tokens and component kit, its own accent (scoped `data-accent`, default `emerald`), wordmark and shell |
| Existing Kanban data | Each owner's boards become their Taskline sandbox (same ids). `/apps/kanban` redirects; Kanban's code is removed |
| Git | As Part 4: commit each task on `main`, no branches, don't push |

### 11.3 Status

| Task | Name | Effort | Status |
| --- | --- | --- | --- |
| 46 | Foundation: the `taskline` layer, core tables, access, activity, permissions, sandbox seed and claim | xhigh | Done (decisions 0203–0207) |
| 47 | The standalone shell: layout, brand, landing, auth pages, home, project directory, palette | high | Done (decision 0208) |
| 48 | Board, list and the task; Kanban's data migrated, redirected and removed | xhigh | Done (decisions 0209–0211) |
| 49 | Admin control panel I: overview, projects, members and invitations, settings, activity | high | Done (decisions 0212–0213) |
| 50 | Collaboration: comments, @mentions, watchers, attachments, inbox, email, the daily cron | high | Done (decision 0214) |
| 51 | More views: calendar, my work, saved views, search, CSV import | high | Done (decision 0215) |
| 52 | Sprints and backlog: planning, start and complete, burndown, velocity | high | Done (decisions 0216–0217) |
| 53 | Time tracking: estimates, timer, timesheets, admin timesheets and locks | high | Done (decision 0218) |
| 54 | Timeline, milestones and dependencies | xhigh | Done (decision 0219) |
| 55 | Custom fields | high | Done (decision 0220) |
| 56 | Automations and recurring tasks | xhigh | Done (decisions 0221–0222) |
| 57 | Templates, reports and project updates | high | Done (decisions 0224–0225) |
| 58 | Wrap-up: full sandbox, guide, template matrix, measurements, review | medium | Done (decisions 0226–0227) |

- **Order is fixed:** each task builds on the ones before. 46 → 48 make a working app; 49 makes the admin real; 50–57 add the modules.
- **Decisions:** numbered from the next free one (0228 after Task 58).

### 11.4 What exists today (facts the tasks rely on)

**Kanban (decision 0188), replaced in Task 48** (its data moved into Taskline by migration, 0210; what follows is what it was):
- **Tables** (`src/server/db/schema/apps/kanban.ts`, migration `0012_guests_kanban`):
  - `kanban_board` (owner_id, name);
  - `kanban_column` (board_id, name, position);
  - `kanban_card`: column_id, board_id, title, description, labels `text[]` (5 colours: red, amber, green, blue, violet), due_on `date`, checklist `jsonb` (`{ id, text, done }[]`), position.
  - Positions are fractional order keys compared with `collate "C"` (`src/lib/fractional-index.ts`: `generateKeysBetween`, `isOrderKey`).
- **Code:**
  - `src/server/apps/kanban/{repository,service}.ts`: every query is `ownedBy(table, ownerId)`; quotas of 20 boards, 500 cards and 12 columns per board, under `lockQuota`.
  - `src/functions/apps/kanban.ts`: 11 functions, `requireAppUser` → `withAppServices`.
  - `src/features/apps/kanban/`: `types.ts`, `schema.ts` (ids from the browser), `queries.ts`, `collections.ts` (TanStack DB query collections over the board query; handlers save, `refetch()`, `{ refetch: false }`), `moves.ts`.
  - Components: `board.tsx` (dnd-kit sortables, Space/arrows or Alt+arrows, announcements), `board-page.tsx`, `card-sheet.tsx`, `kanban-home.tsx`.
  - Routes `src/routes/_apps/apps/kanban/{index,$boardId}.tsx`.
- **Tests:** `tests/server/apps-kanban.test.ts`, `tests/unit/kanban-moves.test.ts`, `tests/components/apps/kanban-board.test.tsx`, stories `kanban.stories.tsx`, and the flows in `e2e/flows/apps.spec.ts`.
- **Shared lists that name it:**
  - `APP_SLUGS` and `APPS` (`src/features/apps/registry.ts`), `APP_SERVERS` (`src/server/apps/registry.ts`, which `GUEST_DATA` in `src/server/guests/data.ts` spreads);
  - the guard test's `APP_FUNCTIONS`;
  - `scripts/strip-demo.ts` (apps layer), `e2e/support/pages.ts`, `tests/unit/route-seo.test.ts`;
  - messages `kanban_*`;
  - `docs/guides/apps.md` ("Kanban (0188)").
- **Portfolio link:** portfolio projects link to an app through `portfolio_project.app_slug` (`appSlug: text()` in `src/server/db/schema/portfolio.ts`).

**Platform pieces Taskline uses:**
- **Guests (0185, 0186):**
  - `startGuest` seeds every `GUEST_DATA` entry `{ slug, seedGuestData(tx, userId, locale), claim(tx, from, to) }`. Claims run from `onLinkAccount` and from `claimGuestData` (`src/server/guests/`).
  - Guests have no permissions; `sendEmail` refuses their `.invalid` addresses; `GET /api/cron/guests` deletes unclaimed guests after 7 days (cascade).
- **App gate:** `requireAppUser` and `withAppServices` (`src/middleware/apps.ts`, the `apps` layer), and `ownedBy`, `AppServices` and `lockQuota` (`src/server/apps/ownership.ts`). `lockQuota` takes a transaction-scoped advisory lock (0199).
- **RBAC:**
  - the catalog `PERMISSION_CATALOG` (`src/features/rbac/permissions.ts`, `apps:start/end` markers, `// @new-feature:permissions`) with labels in `features/rbac/labels.ts`;
  - `canEnterAdmin` = holding any permission;
  - `requirePermission` → `withServices` in functions, `assertRoutePermission` in `beforeLoad`, `useCan`/`<Can>` in the UI.
- **Admin:**
  - `ADMIN_GROUPS` and `ADMIN_SECTIONS` (`src/features/admin/sections.ts`, `// @new-feature:admin-sections`); `AdminShell` with the topbar breadcrumbs and command palette (`src/components/admin-shell/`);
  - the CRUD standard (`docs/guides/crud.md`: `listSchema`, `createCrudKeys`, `listPage`, `updateVersioned`, `withAudit`, `CrudListPage`, `useCrudMutation`, `useCrudForm`, `loadDetailOr404`, `titleHead`);
  - `/admin/apps` shows per-app usage only, never the data (`apps:read`).
- **Kit:**
  - `DataTable` (bulk actions, `exportName` CSV, `savedViews` in localStorage), `FilterBar` (works without JS);
  - `Timeline` (`components/data-display/activity-feed.tsx`), `UserAvatar`, `StatCard`, `StatusBadge`, `RelativeTime`;
  - charts (`CartesianChart`, `DonutChart`, `Sparkline`; Recharts, lazy);
  - `useConfirm`, `FormDialog`, `AsyncComboboxField`, date fields, `sortable-list`;
  - `rich-text-field` (TipTap 3: `@tiptap/react`, `@tiptap/starter-kit`; sanitized by `src/server/rich-text/sanitize.ts`).
- **Patterns in the other apps:**
  - Notes: image uploads through an app `UploadTransport` (`features/apps/notes/uploads.ts`; attachments with an `entity_type`) and a `simple` tsvector with GIN;
  - Forms: definitions as data (`fields.ts` → `toZodSchema`, 0195);
  - Expenses: CSV import (`src/lib/csv.ts`, mapping, preview, idempotency key);
  - Habits: SVG drawn on the server (heatmap).
- **Design:**
  - accent presets `indigo` (default), `violet`, `emerald`, `amber` and `rose` on `data-accent`, which **work on any element** (design-system.md, "Scoped accents");
  - `tests/unit/design-tokens.test.ts` checks every accent × theme.
- **Background work:**
  - `waitUntil` from `@vercel/functions` (as `src/server/apps/links/redirect.ts`);
  - Vercel Cron runs **daily** jobs (`vercel.json`: `/api/cron/attachments`, `/api/cron/guests`; Nitro routes in `vite.config.ts`, bearer `CRON_SECRET`, listed in `knip.json`).
  - There is **no SSE or websocket code** in `src/`.
- **Auth pages:** `src/routes/_auth/{login,register,sign-in-code,forgot-password,upgrade}.tsx` and their components in `src/features/auth/components/` (`login-form.tsx`, `account-page.tsx`…). Email templates are in `src/server/email/templates/emails.tsx` (an `Invite` exists for `users:invite`).

### 11.5 Architecture (every task follows it)

**Layer and folders:** a new strip-demo layer, `taskline`, independent of `apps`.

| Piece | Path |
| --- | --- |
| App routes | `src/routes/_taskline/route.tsx` (pathless layout) → `src/routes/_taskline/app/taskline/…` |
| Admin routes | `src/routes/_admin/admin/taskline/…` |
| Feature code | `src/features/taskline/` (`links.ts`, `shell/`, `board/`, `list/`, `task/`, `sprints/`, `time/`, `timeline/`, `fields/`, `automations/`, `templates/`, `reports/`, `admin/<section>/`) |
| Server | `src/server/taskline/` (`access.ts`, `activity.ts`, `rev.ts`, `notify/`, `<module>/{repository,service}.ts`, `admin/`) |
| Functions | `src/functions/taskline/*.ts` (app), `src/functions/taskline-admin/*.ts` (admin) |
| Schema | `src/server/db/schema/taskline/*.ts`, exported from the schema index with `// @taskline` |
| Middleware | `src/middleware/taskline.ts`: `requireTasklineUser`, `withTasklineServices` |
| Cron | `src/server/routes/cron-taskline.ts` → `GET /api/cron/taskline` |

- **strip-demo:** shared files mark Taskline's code with `taskline:start`/`taskline:end` or a trailing `// @taskline`. `scripts/strip-demo.ts` gains the layer, with `--keep-taskline`. A file two layers use goes in strip-demo's `SHARED` list, removed only when both go (since Task 58 `csv-source.tsx` and `db/quota.ts`, apps and Taskline).
- **`lockQuota`:** moves to core (`src/server/db/quota.ts`); the apps import it from there.
- **Base path:** `features/taskline/links.ts` has typed `linkOptions` helpers. Every link uses them, so renaming the app is a folder move plus this file.

**Shell and brand:**
- **`TasklineShell`**, built like `admin-shell` (shadcn sidebar; one header per section, 0161).
  - **Sidebar:** workspace switcher (only when the user has both Team and Sandbox), Home, Inbox (unread badge), My timesheet, Search (⌘K), starred and recent projects, New task.
  - **Topbar:** breadcrumbs, the running-timer pill, and the user menu (Account, My settings, language, theme, "Admin" when `canEnterAdmin`, sign out). A project's view tabs are in its header, under its name (Task 48, 0211).
  - **Phones:** the sidebar is a sheet.
- **Brand:** the `TasklineMark` wordmark; the `emerald` accent on `<html>` through `staticData.brand` (Task 47, 0208: a scoped `data-accent` on the shell root missed portalled menus); the title suffix `· Taskline`; favicons and `manifest.webmanifest` (`scope` and `start_url` `/app/taskline`, a Nitro route like `src/server/routes/manifest.ts`); Taskline-branded emails.
- **The layouts** (Task 47: `_taskline` is the section, with its brand, title and public 404; `_shell` is the signed-in app):
  - the shell mounts `ConfirmProvider` and `<DbScope>` (0189: TanStack DB exists only below it, so the landing and sign-in pages don't load it);
  - reads the session;
  - makes every inner page `noindex`, with the landing the only indexable page;
  - shows guests a banner ("Your sandbox is deleted after 7 days" → Taskline sign-up);
  - renders its own `notFoundComponent` and `errorComponent` inside the frame (portfolio pitfall: a layout's `notFoundComponent` replaces the layout).
- **Own pages:**
  - the landing `/app/taskline` (`seo()`, sitemap, JSON-LD `SoftwareApplication`; signed-in visitors, guests included, are redirected to `/app/taskline/home`);
  - `/app/taskline/sign-in` and `/sign-up` (the shared auth forms in a `TasklineAuthFrame`, redirecting back into Taskline);
  - `/app/taskline/account` (the `account-page.tsx` sections; a guest goes to sign-up).
- **The `/apps` gallery:** shows a featured Taskline card (inside taskline markers). Taskline isn't an `APP_SLUGS` entry.

**Tenancy and access** (replaces `ownedBy` for Taskline):
- **Workspaces:** `tl_workspace.kind` is `team` (exactly one; created by Task 46's migration with default settings) or `sandbox` (one per user; `owner_id` cascades on delete).
  - URLs carry the workspace as `$ws`: the team's slug (a setting, default `team`) or the literal `sandbox`, which means the caller's own sandbox.
  - Reserved slugs: `sandbox`, `home`, `inbox`, `settings`, `account`, `sign-in`, `sign-up`.
- **Members:** `tl_member` (workspace, user, role) is the identity everywhere: assignee, reporter, comment author, time entry, watcher.
  - `user_id` is nullable: the sandbox's placeholder teammates have none, and when a user is deleted it becomes null (`on delete set null`, with a `display_name` snapshot), so history keeps a name.
  - Guests are never team members; the admin's member picker excludes `is_anonymous`.
- **Roles:**
  - team role: `member` | `viewer`;
  - project role: `lead` | `member` | `viewer`;
  - project visibility: `team` | `private`.
- **RBAC** (catalog, inside taskline markers): `taskline: ["read", "manage", "configure", "time"]`.
  - `read`: the admin pages, and read-only access to any team project in the app;
  - `manage`: projects, project members, team members, invitations, and lead-equivalent rights on any team project;
  - `configure`: workflows, labels, fields, automations, templates, workspace settings;
  - `time`: every timesheet, editing others' entries, locking periods, exports.
  - The team role is *not* an RBAC permission: any permission opens `/admin` (`canEnterAdmin`).
- **One resolver**, `src/server/taskline/access.ts`: `resolveWorkspace(tx, user, ws)` and `resolveProject(tx, user, ws, key)`.
  - They return `{ workspace, member, projectRole, can: { view, comment, edit, manage, logTime } }`, or throw `notFound`.
  - What the caller can't see reads as a 404, never a 403: someone else's data is simply not found (0187). What they can see but not change (a viewer pressing "move", an archived project) is FORBIDDEN with a reason (`assertCan`; decided in Task 46, 0204).

| Caller | Team-visible project | Private project |
| --- | --- | --- |
| Account not on the team, or a guest | 404 | 404 |
| Team viewer | view, comment | 404 unless a project member (then their project role) |
| Team member | view, comment, edit; can join if the settings allow | 404 unless a project member |
| Project lead | everything, project settings included | same |
| `taskline:read` / `taskline:manage` | read / lead-equivalent | read / lead-equivalent |
| Deactivated member | nothing (history kept) | nothing |
| Sandbox owner | lead on everything in their own sandbox | n/a |

- **Functions:**
  - App functions run `requireTasklineUser` → `withTasklineServices` (`context.db`, `context.user` with `isGuest` and `permissions`, `context.imageStore`), and every service calls the resolver before anything else.
  - Admin functions follow the CRUD standard: `requirePermission("taskline:…")` → `withServices` → a service using `withAudit`.
  - The guard test gets `TASKLINE_FUNCTIONS` (the app list, `// @taskline`); admin files are covered by the existing permission rule.
- **Quotas** (under `lockQuota`):
  - sandbox: 5 projects, 1,000 tasks, 20 statuses per project, 500 time entries;
  - team: limits in the workspace settings, with high defaults.
  - Comments, invitations and imports are rate limited (recipes.md, "Rate limiting server functions").

**Data model** (`tl_` tables; each task adds its own):

| Table | Columns and notes | Task |
| --- | --- | --- |
| `tl_workspace` | kind, slug, name, owner_id?, `settings` jsonb (Zod `workspaceSettings`, below), version. Partial unique: one `team`; unique owner_id | 46 |
| `tl_member` | workspace_id, user_id? (set null), display_name, role, title, capacity_minutes_week, `notify` jsonb (per kind: instant / digest / off), locale (the email language, Task 50), deactivated_at. Unique (workspace, user) | 46 |
| `tl_invitation` | workspace_id, email (lowercase), role, invited_by, project_id? (set null), expires_at, accepted_at, revoked_at; one open per (workspace, email) | 46, 49 |
| `tl_retired_key` | workspace_id, key, retired_at: a deleted project's key, never handed out again | 49 |
| `tl_project` | workspace_id, key (2–6 `A-Z0-9`, unique per workspace, never reused), name, description html + text, color, icon, visibility, status (active / paused / completed / archived), health? (on track / at risk / off track), lead_id, start_on, target_on, `settings` jsonb (sprints, time, estimation `points` or `time`, block completion while blocked, done-column days), task_seq, rev bigint, version, archived_at | 46 |
| `tl_project_member` | project_id, member_id, role; primary key on both | 46 |
| `tl_star` | member_id, project_id | 46 |
| `tl_status` | project_id, name, category (backlog / unstarted / started / completed / canceled), color, position (order key, `collate "C"`), wip_limit? | 46 |
| `tl_label`, `tl_task_label` | label: workspace_id, project_id? (null = workspace-wide), name (unique per scope, any case), color | 46 |
| `tl_task` | workspace_id, project_id, number (unique per project, from `task_seq` under the project's row lock; ref `KEY-12`), type (task / bug / story / epic), title, description html + text, status_id, priority (0 none … 4 urgent), assignee_id?, reporter_id?, parent_id? (depth ≤ 2), position (board), checklist jsonb, start_on, due_on, completed_at (set when the status's category becomes completed or canceled), generated `search` tsvector (`simple`: title A, text B), version, deleted_at (trash) | 46 |
| `tl_task_watcher` | task_id, member_id | 46 |
| `tl_activity` | workspace_id, project_id, task_id?, actor_id?, kind, data jsonb (from / to), at; indexes (project, at desc) and (task, at) | 46 |
| `tl_comment` | project_id, task_id, author_id?, body html + text, mentions uuid[], edited_at, deleted_at | 50 |
| `tl_notification` | user_id (cascade), workspace_id, kind, project_id, task_id?, actor_id?, data (a snapshot for the sentence), email (instant / digest / none, fixed when made), created_at, read_at, emailed_at; index (user, read_at, created desc), a partial index on the unsent | 50 |
| `tl_saved_view`, `tl_import` | saved view: workspace_id, project_id (required, 0215), member_id, name (unique per project, member and view, any case), view (list / board / calendar), search, shared. Import: key (the idempotency key), project_id, user_id, fingerprint, result | 51 |
| `tl_sprint`, `tl_sprint_snapshot` | sprint: project_id, name, goal, state (planned / active / completed), start_on, end_on, started_at, completed_at, committed and completed points and tasks; partial unique on the active sprint per project. Snapshot: (sprint, day) scope and done, as points and as tasks (the close of the day, 0216). `tl_task` gains sprint_id, points, rank (one fractional order across the project) | 52 |
| `tl_time_entry` | workspace_id, project_id, task_id?, member_id, on_day, minutes, started_at, ended_at (null = running), note, billable; partial unique: one running timer per member (the service keeps one per person). `tl_task` gains estimate_minutes; sprints and snapshots their minutes | 53 |
| `tl_milestone`, `tl_task_dependency` | milestone: project_id, name, description, due_on, completed_at, position. Dependency: blocker_id, blocked_id (check `≠`; no cycles, checked with a recursive CTE). `tl_task` gains milestone_id | 54 |
| `tl_field` | workspace_id, project_id?, name, type (text / number / select / multi_select / date / member / checkbox / url), options jsonb (with ids), required, position, archived_at. `tl_task` gains `fields` jsonb (GIN) | 55 |
| `tl_automation`, `tl_automation_run` | automation: workspace_id, project_id?, name, enabled, trigger, conditions and actions jsonb, created_by_id, version. Run: automation_id, task_id? (set null), outcome (ok / skipped / failed), detail, key (once per task and due date for the daily job), at. `tl_task` gains recurrence jsonb, `tl_comment` automation (the rule's name) | 56 |
| `tl_template`, `tl_project_update` | template: workspace_id, name (unique per workspace, any case), description, definition jsonb (built-ins live in code), version. Update: project_id, author_id (set null), health, body html + text, created_at | 57 |

- **`workspaceSettings`** (Zod, defaults in code):
  - name and slug;
  - who creates projects (`admins` / `members`), default visibility, whether team members may join team-visible projects;
  - working days (default **Sunday–Friday**), week start (**Sunday**), time zone (`APP_TIME_ZONE`, Asia/Kathmandu), digest hour (07:00);
  - default notification modes, team quotas, trash retention (30 days), timesheet lock date, done-column window (14 days);
  - the statuses new projects start with (`defaultStatuses`, null for the built-in five) and the task types offered (`taskTypes`) (Task 49).

**Server patterns:**
- **Every app write is one transaction:** `resolveProject` → the change → `recordActivity(tx, …)` → `bumpRev(tx, projectId)` → notifications (Task 50) → automations (Task 56).
- **The audit log and the activity log:** admin-area writes also go through `withAudit` (the admin audit log); app data never goes in the audit log (0186) but always in `tl_activity`.
- **Concurrency:** title and description save with their version (an integer `version` column, `saveVersioned` in `src/server/taskline/rev.ts`, `StaleVersionAlert`; not `updated_at`, which every patch moves: 0205). Single-field patches (status, assignee, priority, dates, position) are last-write-wins and leave an activity entry.
- **Freshness without websockets:**
  - a GET `getProjectRev` is polled every 10 s while the tab is visible, and on focus; a changed `rev` refetches the page's collections;
  - the inbox's unread count is polled every 60 s.
  - There is no SSE infrastructure, and Vercel functions with Neon don't suit long connections (decision 0209).
- **Client state:**
  - the board, list and backlog use TanStack DB collections over the loader's query (Kanban's `collections.ts` pattern);
  - admin writes use `useCrudMutation` (0174);
  - route files never import a collection module, and loaders import `queries.ts` on demand (0194).
  - TipTap, Recharts, the timeline and the automation builder load lazily. `node scripts/check-bundle.ts` after every build.

**Notifications and email** (Task 50, extended by later tasks):
- **Kinds:** assigned, mentioned, comment on a watched task, status change on a watched task, due tomorrow, overdue, added to a project, invited, sprint started or completed, automation "notify", timer stopped automatically. Creating, being assigned or commenting makes you a watcher.
- **Instant email** (default only for assigned and mentioned) is sent after the commit with `waitUntil` (the service's `deliver`), one email per recipient and task; a second one about the same task within 5 minutes goes to the digest instead (coalescing, 0214). Everything else goes in the daily digest.
- **Templates:** `TaskNotification` (`taskline-notification`), `DailyDigest` (`taskline-digest`) and `TeamInvite` (`taskline-invite`) in the recipient's language (`tl_member.locale`), branded Taskline. Guests and placeholders get none.
- **`GET /api/cron/taskline`** runs daily at 01:15 UTC, 07:00 Kathmandu (`vercel.json`; daily is all Vercel's free plan allows), so the schedule is the digest hour. Each step is idempotent and independent:
  - due and overdue notices;
  - digests;
  - sprint snapshots (52);
  - auto-stopping timers older than 12 h (53);
  - automation time triggers and recurrence catch-up (56; run before the notices and digests, which then carry what they said);
  - purging trash past retention;
  - expiring invitations.

**Routes (app, under `/app/taskline`):**
- `/` (landing), `/sign-in`, `/sign-up`, `/account`, `/home` (my work), `/inbox`, `/settings` (my notifications)
- `/$ws/projects`, `/$ws/search`, `/$ws/timesheet`
- `/$ws/p/$key` (overview), `/$ws/p/$key/{board,list,calendar,timeline,backlog,sprints/$sprintId,milestones,reports,time}` (`reports`: `?range=`)
- `/$ws/p/$key/settings/{general,members,workflow,labels,fields,automations,trash}` (lead)
- `/$ws/t/$ref`: the task page (`WEB-12`). Every view opens it as a sheet through route masking (`unmaskOnReload: true`).

**Routes (admin, group `taskline` in `ADMIN_GROUPS`, sections inside markers):**

| Section | Permission | Task |
| --- | --- | --- |
| `/admin/taskline` (overview: KPIs, created vs completed, project health, active sprints, sandbox usage as counts only) | read | 49, extended by 52, 53, 57 |
| `/admin/taskline/projects`, `/projects/new`, `/projects/$id` with tabs as routes `/{members,workflow,labels}` (details, members, workflow, labels, fields, automations; archive, transfer lead, delete by typing the key, JSON or CSV export, "Open in Taskline") | read / manage | 49 |
| `/admin/taskline/members` (add accounts, team role, title, capacity, deactivate with reassignment, workload) and `/admin/taskline/invitations` (invite by email, resend, revoke) | read / manage | 49 |
| `/admin/taskline/settings` (`workspaceSettings`), `/admin/taskline/activity` | configure / read | 49 |
| `/admin/taskline/workflows` (default statuses, task types, workspace labels) | configure | 49 |
| `/admin/taskline/timesheets` (entries, the lock date, CSV) and `/timesheets/utilization` | read and time | 53 |
| `/admin/taskline/fields` | configure | 55 |
| `/admin/taskline/automations` (with the run log) | configure | 56 |
| `/admin/taskline/templates`, `/admin/taskline/reports` | configure / read | 57 |

### 11.6 Rules for every Part 5 task

- **Both sides:** a module ships its member UI and its admin UI together, each behind its guard.
- **The access matrix** (`tests/server/taskline-access.test.ts`) grows with every function. For each new function: a non-member, a viewer, a deactivated member and another user's sandbox are refused; `taskline:read` reads and `taskline:manage` writes.
- **The sandbox seed and the claim** grow with every module (placeholder teammates' tasks, sprints, time and so on, in both languages). The guest flow in e2e keeps passing.
- **Every new page:** in `e2e/support/pages.ts` and `tests/unit/route-seo.test.ts` (only the landing is indexable).
- **Strings:** every string in both message files (`pnpm i18n:translate`, then review the Nepali).
- **Dates:** calendar days are `YYYY-MM-DD` strings compared with `todayInZone(APP_TIME_ZONE)`. Weeks start on the workspace's week start; working days come from the settings.
- **Keyboard first:** every drag has a keyboard path, announced (as Kanban's moves). Shortcuts go through `useHotkeys` and are listed in the shortcuts dialog.
- **Bundle:** no new page grows the entry chunk; heavy parts are route chunks or lazy.
- **Docs move with the code:** `docs/guides/taskline.md` (created in Task 46, a section per module), decisions, CLAUDE.md (guide table, layout, pitfalls).

### Task 46: Foundation (done)

Taskline's data, access and server core, tested on PGlite, with no UI (decisions 0203–0207; [docs/guides/taskline.md](guides/taskline.md)). Kanban is untouched.

- **Layer:** `taskline` in `scripts/lib/strip-markers.ts` and `scripts/strip-demo.ts` (`--keep-taskline`, CI's template matrix), with a `SHARED` list for `src/lib/fractional-index.ts` (apps and taskline). `lockQuota` moved to `src/server/db/quota.ts` (0206).
- **Tables:** 12 `tl_` tables in `src/server/db/schema/taskline/{workspace,project,task}.ts`, migration `0016_taskline`, which inserts the team workspace with `{}` settings. Check constraints on every enum-like column and on project keys; partial unique indexes for the one team and for label names per scope.
- **Server:** `access.ts` (`resolveWorkspace`, `resolveProject`, `projectAccess`, `assertCan`), `activity.ts`, `rev.ts` (`bumpRev`, `nextTaskNumber`, `saveVersioned`), `rules.ts`, `sandbox.ts` (seed, claim and merge, `TASKLINE_GUEST_DATA`), and repository + service pairs for workspaces/members, projects (create with the five default statuses, the versioned form, state, archive, star, join, project members), workflow (statuses with category, order and WIP limit; delete moves tasks; labels) and tasks (create, versioned title and description, patch, move, checklist, subtasks to three levels, trash and restore, `completed_at` by category). `src/middleware/taskline.ts`.
- **Functions:** 31 in `src/functions/taskline/{workspaces,projects,workflow,tasks}.ts`, in the guard test's `TASKLINE_FUNCTIONS`. **Permissions:** `taskline: [read, manage, configure, time]` with labels in both languages.
- **Guests:** the `GUEST_DATA` entry; a sandbox with 3 placeholder teammates, the project `WEB`, 3 labels and 10 tasks, in English or Nepali.
- **Dev data:** `pnpm db:seed-taskline` (`scripts/lib/taskline-seed.ts`, plain SQL): 5 accounts, every admin as a member, 3 projects (one private), 60 tasks. `pnpm dev:local` runs it on a fresh database.
- **Tests:** 47 on PGlite: the access matrix (23 operations × 8 kinds of caller × team, private and sandbox contexts, 21 cases), workspace and cross-workspace refusals, numbers under 20 concurrent creates, categories and `completed_at`, status deletion, the trash, nesting, versions, activity and watchers, quotas under concurrency, seed (both languages), claim, merge (`WEB` → `WEB2`), cascades, and the demo seed. `pnpm test`: 108 files, 959 tests; `test:storybook` 412; build and bundle green (entry 238.9 kB). e2e for what changed (11.1): the flows of `apps`, `account`, `rbac`, `notes-links`, `expenses-habits` and `forms` (guest start and claim, the permission matrix, the apps' quotas), 17 passed in 1.1 min; an earlier full run, stopped midway, had passed 299 checks with none failing.
- **Deviations:**
  - Refusals of what the caller can see are FORBIDDEN with a reason, not 404 (0204; 11.5 updated).
  - `version` is an integer bumped only by form saves (`saveVersioned`), not `updated_at` and `updateVersioned` (0205).
  - Team member management, settings saves and invitations are left to Task 49, whose section now lists them with the key-reuse rule.
  - The functions are knip entries until Task 47's pages call them; the e2e harness doesn't seed the demo team yet (both noted in Task 47).
- **For the owner:** run `pnpm db:migrate` on Neon (migration `0016_taskline`), and `pnpm db:seed-taskline --password …` there if you want the demo team.

### Task 47: The standalone shell (done)

Taskline at `/app/taskline` as a product of its own (decision 0208; [docs/guides/taskline.md](guides/taskline.md), "The shell").

- **Frames:** `_taskline` (brand, `· Taskline` titles, noindex, a public 404) with the public frame and `TasklineAuthFrame`; `_shell` with `TasklineShell`: sidebar (wordmark, workspace switcher with both workspaces, Home, Projects, Search, starred and recent projects, the user), topbar (breadcrumbs, search, language, theme; the user on phones), palette (every project, pages, "New project" per workspace allowed, shortcuts, preferences, sign out), shortcuts dialog (`?`), guest banner, `ConfirmProvider`, `DbScope`, the navigation line, and its 404 and errors inside the frame (`SectionHome` sends them to Taskline).
- **Brand:** `TasklineMark`/`TasklineWordmark`, `staticData.brand` (`src/lib/section-brand.ts`: the accent on `<html>`, the icons and manifest in the root's head), `public/taskline/` (SVG, 32, 180, 192, 512, maskable), the manifest as a Nitro route per locale, `seo({ siteName })`.
- **Pages:** the landing (sandbox, sign in and up; sitemap, JSON-LD `SoftwareApplication`; signed-in visitors go to Home), sign-in and sign-up (the shared forms; `RegisterForm` taken out of `/register`, `/verify-email?redirect=`), the account page (`signedOutTo`), Home (open tasks across workspaces by due date, recent projects, "Start a sandbox", "Ask an admin to add you"), `/$ws/projects` (cards or a list, archived, stars, a create dialog with a suggested key), `/$ws` (redirects to its projects) and a first `/$ws/p/$key` overview (description, progress by status, members) so the sidebar, palette and directory link somewhere.
- **Server:** `getTasklineNav` and `listMyTasklineTasks` (`src/server/taskline/home/`), resolving each of the caller's workspaces; in the guard test and covered by three PGlite tests.
- **The gallery:** a featured Taskline card on `/apps` (taskline markers).
- **Tests:** PGlite (navigation and Home per caller: lead, member, viewer, deactivated, `taskline:read`, guest, outsider; archived projects leave), jsdom (`tests/components/taskline/`: navigation, switcher, guest banner, palette, shortcuts), stories (desktop, guest, palette, phone through the `mobile1` viewport global, in en/light and ne/dark), the breadcrumbs' `params`, route SEO for the landing. `pnpm test`: 109 files, 970 tests; `test:storybook` 420. e2e for what changed (11.1): `taskline`, `apps`, `auth` and `account` flows (14 passed), and the review of every Taskline page, `/apps`, `/admin/apps`, `/register`, `/verify-email`, `/account`, `/account/delete` and the 404 (two runs, 72 and 132 checks, all passed). The e2e database now has the demo team (`seedTaskline`; no flow counts users).
- **Numbers:** every page's JavaScript 242.1 kB gzip (238.9 before; budget 250): Taskline's eleven route definitions and the landing's head strings (0151). Build, bundle check and `build-storybook` green.
- **Deviations:**
  - The sidebar has no Inbox, My timesheet or New task yet, the topbar no view tabs or timer pill, and the user menu no "My settings": they come with their modules (Tasks 48, 50, 53). The user menu has a language item instead of a theme one (the topbar has the theme toggle).
  - The workspace breadcrumb reads `params.ws` ("Team" or "Sandbox"), not the workspace's name: a loader-based crumb above a child that 404s broke hydration (0208, taskline.md pitfalls).
  - `src/functions/taskline/*.ts` stay knip entries: the board, list and lead settings (Task 48) call the rest.
- **For the owner:** nothing to migrate. On Neon, `pnpm db:seed-taskline --password …` gives the landing's sign-in a demo team to show.

### Task 48: Board, list and the task; Kanban replaced (done)

Taskline's daily work, and Kanban's data moved into it (decisions 0209–0211; [docs/guides/taskline.md](guides/taskline.md), "The project's views", "The lead's settings", "Freshness", "Kanban, moved in").

- **Project layout** (`$ws/p/$key/route.tsx`): the header (name, key, visibility, archived or read-only, people, "Join" when a team member may join) with view tabs (Overview, Board, List, Settings for leads) around the view; one project query for every view; rev polling (`useProjectFreshness`, 10 s while visible and on focus).
- **Overview:** progress by category and per status, people, the project's feed (`Timeline`, activity as sentences in both languages).
- **Filters** (one `FilterBar` and chips, in the URL): text or ref, status, assignee (me, none, a member), label, priority, type, due.
- **Board:** Kanban's board, moves and collection ported to statuses and tasks: WIP warnings, closed tasks hidden after the done-column window (with a count), quick add, swimlanes by assignee or priority, the card face (ref, type, priority, assignee, labels, due, subtask and checklist progress), keyboard moves and announcements; readers get no handles.
- **List:** `DataTable` on the list contract (sort, page, page size, `?group=status|assignee` on the server; `DataTable` gained `groupOf`), inline status, assignee and priority, bulk changes (status, assignee, priority, label add or remove, trash), CSV export, saved views.
- **The task:** one panel as a masked sheet over the board and the list and as `/$ws/t/$ref`: fields saved at once (optimistic), versioned title and description (TipTap, lazy, stale alert), subtasks (quick add, progress), checklist, activity tab, copy link, trash and restore. Sidebar "New task" (a dialog, then the task's page).
- **Lead settings** (`settings/{general,members,workflow,labels,trash}`, FORBIDDEN page for those who can see but not run the project): the project form with done-column days, state, health and archive; project members; statuses (create, rename, colour, category, WIP, up and down, delete with a target); labels; trash (restore, delete for good).
- **Server:** `listTasklineTaskPage`, `bulkUpdateTasklineTasks`, `purgeTasklineTask`, `listTasklineProjectActivity`, `getTasklineProjectRev`, `locateTasklineProject` (in the guard test and the access matrix); `ProjectTasks` gained `doneColumnDays` and `readAt`, `TaskSummary` `updatedAt`; activity kind `task.deleted`. `knip.json`'s Taskline functions entry (and strip-demo's) is gone.
- **Kanban replaced:** `0017_kanban_to_taskline` (custom, PL/pgSQL) and `0018_drop_kanban`; `/apps/kanban` (301 to the landing) and `/apps/kanban/$boardId` (301 to the project's board for whoever may see it, else a temporary redirect to Taskline) in `src/routes/_taskline/apps/kanban/`; Kanban's code, registry entries, 86 `kanban_*` messages, tests, stories, strip-demo paths, e2e harness helper and apps.md section removed; strip-demo's `SHARED` list is empty (`fractional-index.ts` is Taskline's). A case study whose App field says `taskline` links to Taskline.
- **Tests:** PGlite `taskline-views.test.ts` (16: list filters, sort, grouping, paging; bulk; purge; feed; rev; finding by id), `taskline-kanban-migration.test.ts` (8: the migration on fixture rows of an account and a guest with a sandbox holding KB1, then the drop), six operations added to the access matrix; unit `taskline-moves.test.ts`; jsdom `board.test.tsx` (keyboard moves, WIP, lanes, quick add, readers) and `task-panel.test.tsx` (the fields); stories for the board and the task (both themes). The guest-claim flows of `apps.spec.ts` moved to Taskline's sandbox. `pnpm test`: 111 files, 985 tests; `test:storybook` 88 files, 428 tests. E2E (11.1): `taskline.spec.ts` and `apps.spec.ts` (9 flows) and the review of `/app/taskline`, `/apps` and the 404 pages (276), all passing.
- **Numbers:** every page's JavaScript 244.9 kB gzip as `check-bundle.ts` counts it (242.1 before; budget 250): thirteen route definitions. Build, `build-storybook`, `i18n:check` green.
- **Deviations:**
  - The view tabs are in the project's header, not the topbar (11.5 updated): they belong with the project's name, and the topbar keeps the breadcrumbs.
  - The board doesn't reorder columns: the workflow page does, with up and down buttons.
  - Two function wrappers no page needed were removed (`getTasklineProject`, `listTasklineWorkspaces`; their services stay), and "Join project" was added so `joinTasklineProject` has its caller.
  - `ErrorPage` renders as a section below a `Page` (`InsideMain`), so a view's error inside the project's `<main>` doesn't add a second one.
  - Rolldown moved clsx into tailwind-merge's chunk, which the entry then imported directly (+8.7 kB on the count while every page already loaded it); a `clsx` code-splitting group in `vite.config.ts` keeps the earlier layout (0211).
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0017_kanban_to_taskline`, then `0018_drop_kanban`; `0016_taskline` too if it isn't applied yet): Kanban's boards become sandbox projects and its tables go.
  - `check-bundle.ts` counts the root's direct preloads, not the chunks they import: counted that way, every page loads 260.7 kB (258.0 before this task). Consider measuring the full closure and setting the budget on it.

### Task 49: Admin control panel I (done)

The admin runs the team from `/admin/taskline` (decisions 0212–0213; [docs/guides/taskline.md](guides/taskline.md), "The admin").

- **The group:** "Taskline" in `ADMIN_GROUPS` with six sections (overview, projects, members, workflows, activity, settings), the palette's "New Taskline project", functions in `src/functions/taskline-admin/` (33, in the guard test) and services in `src/server/taskline/admin/`, every change audited (22 audit actions, 5 targets). A project change runs the app's own service inside `withAudit`'s transaction, as the admin seen as a lead-equivalent Taskline caller.
- **Overview:** active projects, open, overdue, done this week, created against completed over twelve weeks (`BarChart`), project health, the people, sandboxes as counts.
- **Projects:** a `CrudListPage` (status, visibility, lead, search; CSV, saved views; archive at once), `/projects/new` (key checked while typing, lead, visibility, colour), and `/projects/$id` with tabs as routes: details (the versioned form, status and health, "Make lead"), members (add, role, remove), workflow and labels (shown; edited in Taskline). Archive and restore, JSON or CSV export, delete by typing the key, "Open in Taskline".
- **Members:** the team with role, title, weekly capacity, open and overdue tasks and projects; "Add people" (a `RelationField` over accounts not on the team, guests excluded); edit; deactivate with reassignment or unassigning (activity per task); reactivate. **Invitations** on their own page (a tab beside Members): invite by email with a role and an optional project, resend, revoke; the `taskline-invite` email (signed Taskline); acceptance in Better Auth's `session.create.after` hook for a verified, non-guest account (expired and revoked refused, a deactivated member reactivated, impersonated sessions skipped); 30 sends an hour per admin.
- **Settings:** name, slug (reserved segments refused), project creation, default visibility, joining, done-column and trash days, working days, week start, time zone (checked), digest hour, quotas (never below what exists), with `useCrudForm` against the workspace's `version`.
- **Workflows:** default statuses for new projects (`workspaceSettings.defaultStatuses`), task types (`taskTypes`, enforced by the tasks service; the panel offers only those), workspace labels (unique by name, every project's `rev` moves).
- **Activity:** `tl_activity` with filters (project, actor, kind, days), as the app's sentences.
- **Schema:** `0019_taskline_admin`: `tl_retired_key`; `tl_invitation` gains `project_id`, `revoked_at` and a partial unique index on open invitations (it moved to `schema/taskline/project.ts` to reference projects); `tl_activity_workspace_idx`. `insertProjectWithWorkflow` refuses retired keys and takes a lead; `ProjectTasks` gained `taskTypes`; `suggestKey` moved to `features/taskline/schema.ts` (two forms use it); `sendEmail` takes a `siteName`.
- **Tests:** PGlite `taskline-admin.test.ts` (19: create, list, delete with the retired key, a stale edit, the lead's transfer, archive and export; adding members and guests refused, deactivation with and without reassignment, edits; invitations accepted, duplicated, unverified, expired, revoked, resent, reactivating; settings with a reserved slug, a bad zone, a quota below usage, a stale save and a new slug; workflows' statuses and task types; workspace labels; the overview and the activity; week starts), the guard test (33 admin functions); stories `Taskline/Admin` (overview, settings, workflows; both themes); e2e: an admin creates a project and invites someone, who signs up from the email, verifies and lands in it, and gets a 404 once deactivated. `pnpm test`: 112 files, 1,011 tests; `test:storybook` 90 files, 434 tests. E2E (11.1): `taskline.spec.ts` and `rbac.spec.ts` (12 flows) and the review of `/admin/taskline/*` and `/admin` (156), all passing.
- **Numbers:** every page's JavaScript 248.0 kB gzip as `check-bundle.ts` counts it (244.9 before; budget 250): fifteen route definitions; the pages and their queries load with their routes. 289 messages in each language (the brand name is `TASKLINE_NAME`, not a message), the Nepali written by hand. Build, `build-storybook`, `i18n:check` green.
- **Deviations:**
  - A project's workflow and labels are shown in the admin and edited in Taskline's lead settings (which `taskline:manage` opens): one editor each (0213).
  - The project page's tabs are routes (`/projects/$id/members`…), as `PageTabs` links, not `?tab=`; invitations have their own page beside Members.
  - Notification defaults aren't on the settings form yet: nothing sends notifications before Task 50.
  - The invitation is accepted at session start, not on a page with a token (0212).
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0019_taskline_admin`).
  - The bundle count is 2 kB under its budget: Task 50 onwards adds routes, whose definitions are in every page (0151). Consider the closure measurement noted under Task 48 before the budget is raised.

### Task 50: Collaboration and notifications (done)

Comments, mentions, watchers, files, the inbox, Taskline's emails and the daily job (decision 0214; [docs/guides/taskline.md](guides/taskline.md), "The conversation and notifications").

- **Schema:** `0020_taskline_collab`: `tl_comment` (project, task, author, sanitized body and its text, `mentions uuid[]`, edited and deleted), `tl_notification` (account, workspace, kind, project, task, actor, a `data` snapshot, `email` instant / digest / none, read and emailed), `tl_member.locale` (the email language). Activity kinds `comment.added`, `comment.deleted`, `attachment.added`, `attachment.removed`.
- **Server:** `collab/` (comments with mentions read from the sanitized HTML and kept for members who may see the task, edit own, delete own or as lead, 30 per ten minutes; watching; files on tasks and comments through Taskline's upload functions, 60 an hour), `notify/produce.ts` (in the write's transaction: assigned, mentioned, comment and status on watched tasks, added to a project; never the actor, only members with an account who may see the project, once per change, by mode), `notify/deliver.ts` (instant email after the commit through `services.deliver`, coalesced per recipient and task within five minutes into the digest; the digest), `notify/inbox.ts` (inbox, unread count, read and unread, "My settings" saved on every member row), `cron.ts` and `GET /api/cron/taskline` (01:15 UTC: due and overdue notices, digests, trash purge with files, invitation expiry; each step idempotent). Deleting a task for good marks its and its comments' files removed. 15 functions in `src/functions/taskline/{collab,inbox}.ts`, in the guard test; six operations in the access matrix (`comment` is a level of its own there, and commenting and watching need a member row).
- **Editor:** `@tiptap/extension-mention` 3.32 (Tiptap aligned to 3.32.2); `RichTextField` takes `mentions`; the sanitizer keeps a `<span>` only as a mention node with a UUID id (`mentionedIds` reads them).
- **Pages:** the task's Comments tab (list, edit, delete, a box with `@` suggestions and files), its Files section, a Watch toggle; `/app/taskline/inbox` (unread or all, more pages, read and unread each, all read) and `/app/taskline/settings` ("My settings": a mode per kind over the team's default, the email language); the sidebar's Inbox with its unread badge (polled every minute) and "My settings" in the user menu. The admin's settings gained the notification defaults.
- **Email:** `taskline-notification` and `taskline-digest` templates, in the member's email language, signed Taskline.
- **Sandbox:** a three-comment conversation with a mention of the owner, and the owner's inbox holding it and an assignment (never emailed); the claim moves notifications to the account and remaps comment authors, mentions and notification actors.
- **Tests:** PGlite `taskline-collab.test.ts` (14: mentions only of viewers and sanitized; watchers and the mentioned-once rule; edit and delete rights and empty comments; files linked and removed on purge; assignees and status changes; nobody who can't see the project, a new project member told; modes off and digest, defaults not stored; placeholders and guests never emailed; one instant email per recipient and task, coalescing into the digest, the digest once; the recipient's language and read rows left out; due and overdue once per due date, the whole job twice; trash purge and invitation expiry; the inbox's own rows only, deactivated hidden, a claim moving them), the access matrix (+6 operations), jsdom (the conversation and watching), stories (`Taskline/Inbox`, the task's conversation), the email template tests. `pnpm test`: 113 files, 1,032 tests; `test:storybook` 92 files, 440 tests. E2E (11.1): `taskline.spec.ts` (10 flows, the new one: assigning reaches the inbox and the email, a mention emails the one mentioned), `apps.spec.ts` and `rbac.spec.ts` (4), and the review of every `/app/taskline` page and `/admin/taskline/settings` (288), all passing.
- **Numbers:** every page's JavaScript 248.5 kB gzip as `check-bundle.ts` counts it (248.0 before; budget 250): two route definitions. 98 new messages in each language, the Nepali written by hand. Build, `build-storybook`, `i18n:check` green.
- **Deviations:**
  - Files are images and PDFs, not any file: the upload flow verifies Cloudinary image assets, and raw uploads need their own signing and checks (0214).
  - Coalescing doesn't delay the first email; a second one about the same task within five minutes goes to the digest (a function can't wait five minutes).
  - Notifications caused from the admin (its services run inside `withAudit`'s transaction) are emailed in the digest, not at once.
  - The `invited` kind isn't produced: an invitation is its own email (0212). `digestHour` stays a setting; with one run a day, the cron's schedule is the hour.
  - The inbox shows notifications of workspaces the caller still belongs to; a private project they left still shows its old notices' snapshot.
  - The demo team (`pnpm db:seed-taskline`) has no comments or notifications yet.
  - `test:storybook` once failed on the admin shell's "User menu open" in ne/dark and passed on both reruns (menu timing; untouched by this task).
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0020_taskline_collab`).
  - The new Vercel cron needs `CRON_SECRET` (already used by the other two jobs); emails need Resend as before.
  - The bundle count is 1.5 kB under its budget, and Tasks 51 onwards add routes (0151): consider the closure measurement (Task 48's note) before raising it.

### Task 51: More views and finding things (done)

The calendar, My work, saved views, search and the CSV import (decision 0215; [docs/guides/taskline.md](guides/taskline.md), "Finding things").

- **Schema:** `0021_taskline_views`: `tl_saved_view` (unique per project, member, view and name in any case; checks on the kind and the search string) and `tl_import` (idempotency keys).
- **Calendar** (`$ws/p/$key/calendar`, a view tab): month or week by due or start date (`?mode`, `?by`, `?date`, the filters), over the board's collection; weeks from the workspace's week start, days off shaded, "No date" beside it; drag, keyboard drag, or Alt + arrows (a day, a week; an undated task goes to the day shown), announced, the focus following the task. A pure grid in `calendar/grid.ts`.
- **My work** (Home): open tasks assigned or watched, in every workspace (`?show=assigned|watching|all`), grouped overdue, today, this week, later, no date; `listMyTasklineTasks` returns `assigned`, `watching` and `weekEnd`.
- **Saved views** on the list, the board and the calendar: per member, shared by editors, replaced by name, 50 per project; `DataTable`'s `savedViews` takes a `SavedViewsStore` (localStorage stays the default), and the menu shows who shared a view.
- **Search:** `/$ws/search` (a GET form that searches on submit; a ranked prefix tsquery over the tsvector, open before closed, archived projects included; an exact reference redirects from the loader) and the palette's task results across workspaces with "Search every task for …".
- **CSV import** (the list's "Import CSV", editors; a lazy dialog): Expenses' steps, with the picker moved to `components/forms/csv-source.tsx` and `parseCsvDay` to `lib/csv.ts` (Expenses uses both; its picker's messages became `csv_*`); names matched without case, unmatched ones reported; once per key; 1,000 rows, 10 an hour, the task quota; no notifications.
- **Server:** `views/`, `search/`, `tasks/import.ts`; `reserveTaskNumbers`, batch inserts; six functions in `src/functions/taskline/find.ts` (in the guard test; five in the access matrix: search reads a workspace and is tested on its own). **Sandbox:** Asha's shared view "Due this week"; the claim moves views and import keys.
- **Tests:** PGlite `taskline-find.test.ts` (11: prefix queries; search only of visible projects, ranks, open before closed, no trash; references; Devanagari and the palette across workspaces; views own, shared, replaced, rights, the cap, seed and claim; the import's matching, numbering, escaping, watchers and activity; once per key, concurrency, other rows and accounts refused; readers, outsiders and the quota), the access matrix (+5 operations), Home's test for watched tasks; unit `taskline-calendar.test.ts` (Sunday-first and Monday-first grids, steps, groups) and `taskline-import.test.ts`; jsdom `calendar.test.tsx` (keyboard moves, undated, readers); stories `Taskline/Calendar` (month, week, keyboard, reader; both themes). `pnpm test`: 117 files, 1,055 tests; `test:storybook` 94 files, 448 tests. E2E (11.1): `taskline.spec.ts` (11 flows, the new one: import, keyboard reschedule, a view shared and opened by another member, search and a reference), `expenses-habits.spec.ts` and `no-js.spec.ts` (the shared picker, forms), `apps.spec.ts`, and the review of every `/app/taskline` page with the new calendar (month; a week by start date), search (empty; results) and My work (both): 720 checks passed, then the calendar's 24 after its handle grew to 24 px (axe target-size). The palette flow caught server task results outranking a project; they now come after the projects.
- **Numbers:** every page's JavaScript 249.2 kB gzip as `check-bundle.ts` counts it (248.5 before; budget 250): two route definitions; the import dialog, the calendar and the search page load with their routes or on demand. 107 new messages in each language (15 renamed from `expenses_import_*` to `csv_*`, one removed), the Nepali written by hand. Build, `build-storybook`, `i18n:check` green.
- **Deviations:**
  - `tl_saved_view.project_id` is required (11.5 updated): every view is a project's.
  - The import is a dialog on the list, not a page (one route definition fewer in every page, 0151); imports notify nobody.
  - Search isn't in the per-project access matrix (it reads a workspace and keeps only visible projects); its own tests cover outsiders, guests and private projects.
  - The saved views' list loads after hydration (it's inside a closed menu): no loader, no route bytes.
  - Fixed on the way: `todayInZone`, `addDays`, `weekdayOf`, `addMonths` and `monthDays` sat inside `apps` markers, so CI's `--keep-taskline` template job would have stripped what Taskline imports; they are core now.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0021_taskline_views`).
  - The bundle count is 0.8 kB under its budget, and Tasks 52 onwards add routes (backlog, sprints, time, timeline…): decide on the closure measurement (Task 48's note) or a new budget before Task 52.
  - `suggestKey` in `features/taskline/schema.ts` splits names on `/s+/` (the letter s), not `/\s+/`, so "Website relaunch" suggests "WEB", not "WR" as its comment says. Left as it is (flows may rely on it); a one-character fix.

### Task 52: Sprints and backlog (done)

Sprints, the backlog and their charts (decision 0216; [docs/guides/taskline.md](guides/taskline.md), "Sprints and backlog"), and the bundle budget measured as what every page loads (decision 0217, the owner's choice before the task).

- **Schema:** `0022_taskline_sprints`: `tl_sprint` (state, dates, started and completed, committed and completed points and tasks; one active per project, a partial unique index) and `tl_sprint_snapshot` (sprint, day, scope and done as points and tasks); `tl_task` gains `sprint_id` (set null), `points` (0–100) and `rank` (one fractional order across the project, backfilled in number order by the migration). Activity kinds `sprint.created`, `updated`, `deleted`, `started`, `completed`.
- **Server:** `sprints/{repository,service}.ts`: plan (up to 10 planned), edit (an active sprint keeps its first day), delete (planned only), start (a later start becomes today; the commitment and the starting snapshot are stored), complete (done stored, today's close written, the unfinished tasks to the next planned sprint, a new one or the backlog), `rankTask`, the report; scope leaves canceled tasks out, done is the completed category. Seven functions in `src/functions/taskline/sprints.ts` (in the guard test and the access matrix: everything needs `edit`, the report `read`). `createTask` and `patchTask` take a sprint and points, the list filters by sprint (`active`, `none`, one), `listTasks` carries the open sprints, the velocity (the last three completed) and the sprint count, Home and the admin's overview their active sprints, the daily job a snapshot step (each active sprint's close of yesterday, once), and the `sprint` notification goes to the project's members.
- **Pages:** the Backlog tab (sprints on): sections with totals against the velocity, drag, keyboard drag or Alt + ↑ ↓ across sections (announced), points in the row, quick add, "New sprint" (suggested name and dates), Start, Complete (where the unfinished tasks go), Edit, Delete, Report; `/$ws/p/$key/sprints/$sprintId` (numbers, burndown with a working-days ideal, burnup, velocity, the tasks, `?by=points|tasks`, a switcher); the lead's General settings gained "Use sprints" and "Estimate in"; the task's Sprint and Points; points on board cards; the Sprint filter on the board, list and calendar; active sprints on Home and the admin's overview. The charts kit gained `LineChart` (dashed series, gaps for missing values).
- **Sandbox and demo team:** `WEB` in the sandbox and the demo team's `APP` plan in sprints (a completed sprint with its days, the active one, a planned one, points); the claim moves sprints with their project.
- **Bundle (0217):** `check-bundle.ts` follows every static import from the preloads. Every page loads 265.7 kB gzip (249.9 by the old count of direct preloads, 249.2 before this task); the budgets are 275 kB per page and 300 kB per route (the heaviest, the portfolio's project editor, 266.5 kB). The backlog adds 149.2 kB (dnd-kit and the kit), the report 13.3 kB by the old count; the dialogs load when opened, the charts on demand.
- **Tests:** PGlite `taskline-sprints.test.ts` (14: one active sprint and the start's commitment and snapshot; readers, dates, another project's sprint; notifications; completion with carry-over to the next, a new one or the backlog, the stored numbers, the velocity; deleting; snapshots once a day, archived projects; ranks and the history; the list's sprint filter; Home; the sandbox in Nepali and the claim; the migration's ranks), the access matrix (+7 operations), the demo seed's sprints; unit `taskline-sprints.test.ts` (8: the burndown's days, carry-over, ideal line, tasks, a late completion; the backlog's layout, drops, steps, placeholder ranks); jsdom `backlog.test.tsx` (keyboard moves across sections, totals and points, readers); stories `Taskline/Backlog` (sections, keyboard, reader) and a `LineChart` story. `pnpm test`: 120 files, 1,081 tests; `test:storybook` 96 files, 456 tests. E2E (11.1): `taskline.spec.ts` (12 flows, the new one: a guest plans a sprint, moves a task into it by keyboard, completes the active one and starts the next, then reads both reports) and the review of every Taskline page with the backlog (sprints on and off) and the active and completed reports (528 checks), all passing.
- **Numbers:** 124 new messages in each language, the Nepali written by hand. Build, `build-storybook`, `i18n:check` and the bundle check green.
- **Deviations:**
  - Sprint operations need `edit`, not the lead's `manage`, and the "sprints" setting only shows or hides them (the server doesn't refuse when it's off).
  - With time estimation, the totals and charts count tasks: minutes come with Task 53, which should count `estimate_minutes` there.
  - The sprint filter (board, list, calendar) wasn't in the plan; the board shows the active sprint with it.
  - The bundle budget is measured differently (0217), so its number rose from 250 to 275 without growth.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0022_taskline_sprints`).
  - `pnpm db:seed-taskline` gives `APP` sprints only on a database where the team has no projects yet (the seed writes projects once).

### Task 53: Time tracking (done)

Estimates, the timer, time by hand, My timesheet, a project's time and the admin's timesheets (decision 0218; [docs/guides/taskline.md](guides/taskline.md), "Time").

- **Schema:** `0023_taskline_time`: `tl_time_entry` (workspace, project, task `set null` so a purged task's time stays on the project, member, day, minutes 0–1,440, the timer's start and end, note, billable; a partial unique index keeps one running timer per member); `tl_task.estimate_minutes` (0–60,000); sprints and snapshots gain their minutes (`committed_minutes`, `completed_minutes`, `scope_minutes`, `done_minutes`). Activity kind `time.logged`; audit actions `taskline.time.update`, `delete`, `lock` on the target `taskline-time-entry`.
- **Server:** `time/{repository,rules,service}.ts`: the timer (one per person: starting stops the caller's other one in any workspace and logs it; stamped by the server; under a minute is dropped; 12 hours at most), time by hand, edits and deletes (the caller's own, anyone's with `taskline:time` in the team; a running timer is stopped or discarded, not edited), the timesheet's cells (`planCell`: the fewest entries changed), copying last week, the timesheet and a project's time; the lock date and future days refused for everyone; the time quota under the quota lock. The task's detail carries its time, the nav the running timer. The daily job's first step stops timers that ran 12 hours and sends the `timer` notification. Nine functions in `src/functions/taskline/time.ts` (in the guard test; six operations in the access matrix, the timesheet and stopping tested on their own), seven admin functions in `src/functions/taskline-admin/time.ts` (`taskline:time`) over `admin/time.ts` (list with totals, edit and delete audited, the lock, utilization, CSV). The admin's settings count time entries against the quota; the overview shows the team's time this week.
- **Pages:** the task's Estimate field, Start and Stop in its header, and a Time tab (logged against the estimate, log by hand, the entries with edit and delete); the topbar's timer pill (the task, the time so far, Stop); the sidebar's and the palette's "My timesheet" (`$ws/timesheet`: the week grid, keyboard editing, totals, capacity, add a row, copy last week, `?week=`); the project's Time tab (`$ws/p/$key/time`: estimated, logged, billable, left; by task or member; the newest entries); the lead's "Track time" setting; `/admin/taskline/timesheets` (entries with filters and totals, edit dialog, delete, "Lock period", CSV) and `/timesheets/utilization` (each member against capacity over days chosen). Durations are typed as "1h 30m", "1:30", "1.5" and in Devanagari digits (`time/duration.ts`).
- **Sprints in time:** a project estimating in time counts estimated minutes in its totals, snapshots, commitment, completion and velocity, and the backlog and report measure hours (`?by=hours`), as Task 52 had left for this task; the backlog's rows take an estimate there.
- **Sandbox and demo team:** estimates on five of WEB's tasks and a week of time by the owner and the teammates with notes in the guest's language; the claim moves the entries, stopping a guest's running timer first. The demo team's tasks are estimated and their assignees logged time on started and done ones.
- **Tests:** PGlite `taskline-time.test.ts` (15: one timer per person and the history, under a minute and the 12-hour cap, two starts at once, the daily job's stop and notice once, future and locked days for everyone and unlocking, whose time and `taskline:time`, a running timer, the quota, cells, the week and suggestions, copying, whose timesheet, a project's time with a purged task, the admin's list, totals, filters, utilization and CSV, sprints in hours, the sandbox's time in Nepali and the claim); the access matrix (+6 operations); updated sprint, admin and fixture tests; unit `taskline-time.test.ts` (11: durations both ways and in Nepali, a cell's plan, totals, capacity, utilization's days, the burndown in hours); jsdom `timesheet.test.tsx` (3: open cells, arrows, Enter and Escape, an invalid value); stories `Taskline/Time` (the week, the keyboard, the pill) and the task's Time. `pnpm test`: 123 files, 1,112 tests; `test:storybook` 98 files, 464 tests. E2E (11.1): `taskline.spec.ts` (14 flows, the two new: a guest's timer survives a reload and stops from the topbar, time is logged by hand and typed in the timesheet; an admin's lock makes the days up to it read only and refuses logging there) and the review of every `/app/taskline` and `/admin/taskline` page with My timesheet, a project's time (by task and by member) and the admin's timesheets and utilization: 569 checks passed and 18 failed on the first run (a wide table's scroll with nothing focusable, and the task's tabs and header too wide at 390 px), then 660 and 60 passed after the fixes.
- **Numbers:** every page's JavaScript 267.5 kB gzip (265.7 before; budget 275): four route definitions and the shell's timer pill. 136 new messages in each language (one, `taskline_velocity_tasks`, removed), the Nepali written by hand. Build, `build-storybook`, `i18n:check`, `db:check` and the bundle check green.
- **Deviations:**
  - The timer is one per person, not per member: starting one in the sandbox stops the team's (a person times one thing at once); the partial unique index is per member, the service stops the others.
  - A timer counts 12 hours at most when stopped by hand too, not only when the job stops it; one under a minute is dropped.
  - Time entries outlive their task (`set null`): the project's Time page shows what purged tasks left.
  - The admin's timesheets need `taskline:read` (every `/admin/taskline` page does) as well as `taskline:time`; the lock date is set there, not on the settings form, and it isn't after today.
  - Utilization is a page of its own (a tab beside the entries), and the CSV export is built on the server from every matching entry, not the table's page.
  - Not planned but done: sprints count hours when estimating in time (Task 52's note), the admin's overview shows the week's time, and the project's "Track time" setting.
  - The kit gained `ScrollRegion` (`components/data-display/scroll-region.tsx`): the review's axe failed the hand-written wide tables (the project's "by member", utilization) whose sideways scroll held nothing focusable.
  - Fixed on the way: `strip-demo`'s taskline layer missed Task 51's and 52's test files and `.storybook/mocks/functions/taskline-admin`, which CI's every-layer template job would have kept; `createTask` now stores an estimate it's given.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0023_taskline_time`).
  - `pnpm db:seed-taskline` gives the demo team time only on a database where the team has no projects yet (the seed writes projects once).

### Task 54: Timeline, milestones and dependencies (done)

Milestones, dependencies across a workspace's projects, the completion rule and the timeline (decision 0219; [docs/guides/taskline.md](guides/taskline.md), "Timeline, milestones and dependencies").

- **Schema:** `0024_taskline_timeline`: `tl_milestone` (project, name, description, day, completion, order key; 50 per project) and `tl_task_dependency` (blocker, blocked; a check refuses a task on itself; both sides cascade); `tl_task.milestone_id` (`set null`). Activity kinds `milestone.created`, `updated`, `deleted`, `completed`, `reopened`, `dependency.added`, `removed` (each side of a dependency gets its entry naming the other task).
- **Server:** `timeline/{repository,rules,service}.ts`: milestones (create, edit, reorder without history, complete and reopen, delete; editors), dependencies (both tasks in one workspace, possibly two projects, the caller able to edit both; idempotent; a loop refused by a recursive CTE under the workspace's advisory lock, so two opposite adds at once can't both pass; 50 on a side; both projects' `rev`), `taskDependencies` (the visible links and a count of the hidden ones) and `assertCompletable` (the project's `blockCompletionWhileBlocked`: moving into a completed status refused while an open task blocks it, naming the visible blockers; canceling allowed), called by `moveTask` and the list's bulk status change. `TaskSummary` gained `milestoneId` and `blocked` (an open blocker anywhere, one query per page of summaries), `TaskDetail` its `dependencies`, `ProjectTasks` the milestones and the project's own dependencies; the list filters by milestone and `blocked` in SQL; `createTask` and `patchTask` take a milestone of the project. Five functions in `src/functions/taskline/timeline.ts` (in the guard test and the access matrix). The admin's JSON export carries the milestones, each task's milestone and the project's dependencies; the admin's activity has the new kinds.
- **Pages:** the Timeline tab (`$ws/p/$key/timeline`: `?zoom=day|week|month`, `?group=none|epic|milestone|assignee`, `?date=`, the filters; bars from start to due over an `aria-hidden` SVG of the grid, days off, today's line, milestone diamonds and dependency arrows, conflicts in the danger colour with "Starts before WEB-2 ends"; bars are buttons: drag to move, drag the end to resize, Alt + ← → and Alt + Shift + ← →, announced; a hidden table with the same facts; the geometry in `timeline/layout.ts`); the Milestones tab (`$ws/p/$key/milestones`: progress, late and done, the tasks, add, edit, complete, reorder, delete); the task's Milestone field and Dependencies section (blocked by, blocks, from other projects, hidden ones counted, add by reference or search, remove); a "Blocked" badge on board cards and list rows; the Milestone and Blocked filters on every view; the lead's "A blocked task can't be completed" switch.
- **Sandbox and demo team:** start dates on seven of WEB's tasks, the milestones "Design signed off" (done) and "Launch", four dependencies (one starting before its blocker ends), in the guest's language; the claim keeps them. The demo team's WEB has a beta and a launch milestone, start dates (every project) and four dependencies.
- **Tests:** PGlite `taskline-timeline.test.ts` (7: milestones and their tasks, history and order, the cap; dependencies blocking until the blocker closes or goes to the trash, both pages, the list's filter, removal and purge; self, direct and transitive loops, two opposite adds at once, the cap; across projects, edit on both, the hidden count; the completion rule on the board and in bulk, canceling allowed; the sandbox in Nepali and the claim into WEB2), the access matrix (+5 operations; its cases got a 60 s timeout: about seventy writes each, past 15 s under the full suite), the admin's export; unit `taskline-timeline.test.ts` (12: ranges, paging, ticks, days off, bars cut and outside, rows and groups, conflicts, arrows, keyboard steps, drags, a milestone's progress); jsdom `timeline.test.tsx` (4: keyboard moves and resizes with the focus kept, scheduling an undated task, the marks and the table, readers); stories `Taskline/Timeline` (days, by milestone in weeks, reader) and the task's Dependencies. `pnpm test`: 126 files, 1,136 tests; `test:storybook` 100 files, 472 tests. E2E (11.1): `taskline.spec.ts` (16 flows, the two new ones: a guest reschedules a task on the timeline by keyboard, saved across a reload, and reads the milestones; with the project's rule on, a blocked task is refused Done and put back, a dependency is added by reference and removed, and the task completes once its blockers are) and the review of every `/app/taskline` page with the timeline (weeks; days by milestone; months by assignee) and the milestones (with and without): 480 checks, all passing.
- **Numbers:** every page's JavaScript 268.1 kB gzip (267.5 before; budget 275): two route definitions. 101 new messages in each language, the Nepali written by hand. Build, `build-storybook`, `i18n:check`, `db:check` and the bundle check green.
- **Deviations:**
  - The bars are HTML buttons positioned over the SVG, not SVG shapes: focus rings and names inside SVG aren't reliable (0219). The grid, days off, today's line and the arrows are the SVG.
  - Adding or removing a dependency needs edit on both tasks' projects, not only the one being changed: a dependency limits what the other task may do.
  - A blocker in a project the caller can't see still blocks; the task's page counts it without naming it.
  - Changing a status's category to completed (the lead's workflow settings) closes its tasks without the completion rule.
  - The timeline has no saved views (`tl_saved_view.view` is list, board or calendar); its zoom, grouping and filters are in the URL.
  - Not planned but done: the Milestone filter on every view, the milestones and dependencies in the admin's JSON export, start dates and milestones in the demo team.
  - Fixed on the way: `formatDayMonth` and `formatMonthShort` sat inside `apps` markers in `lib/i18n/intl.ts`, so `strip-demo --keep-taskline` would have removed what Taskline's sprints (and now the timeline) import; they are core now.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0024_taskline_timeline`).
  - `pnpm db:seed-taskline` gives the demo team milestones and dependencies only on a database where the team has no projects yet (the seed writes projects once).

### Task 55: Custom fields (done)

Custom fields on tasks, the workspace's and a project's (decision 0220; [docs/guides/taskline.md](guides/taskline.md), "Custom fields").

- **Schema:** `0025_taskline_fields`: `tl_field` (workspace, project or none, name unique per scope in any case, type, options jsonb with ids, required, order key, archived; checks on the name and the type) and `tl_task.fields` (jsonb by field id, a GIN index). Activity kinds `field.created`, `updated`, `deleted`; audit actions `taskline.field.create`, `update`, `delete` on the target `taskline-field`.
- **Rules** (`features/taskline/fields.ts`, pure and shared): the definition as a Zod union over eight types (text, number, single and multiple choice, date, person, checkbox, link), `toTaskFieldsSchema` (what a change's values must be, in the browser and on the server), values as words, the filters (`?cf=<field>:<value>`) and CSV cells.
- **Server:** `fields/{repository,rules,service}.ts`: definitions per scope (30 per scope under a lock, 50 options), changes (a type never changes; an option taken out comes off every task; archive keeps values, delete removes them), values checked on create, patch and import (a person an active member), merged in SQL so two fields changed at once both stay, a history entry per changed field; a required field refuses completing (the board, the task, the list's bulk change). `listTasks` carries the fields, summaries their values, the list filters in SQL (`?` and `@>`). Three app functions (`src/functions/taskline/fields.ts`, the lead's) and four admin ones (`taskline-admin/fields.ts`, `taskline:configure`, audited), in the guard test; three operations in the access matrix. The admin's project export carries the values as words.
- **Pages:** the lead's `$ws/p/$key/settings/fields` and `/admin/taskline/fields` (one shared editor: type, required, archived, options, the tasks with a value for the admin; up and down, archive or restore, delete; a dialog loaded when opened, with the options sortable by keyboard); the task's side panel (an editor per type, required marked); a list column per field, hidden until shown (`DataTable`'s new `defaultHidden`, remembered as `shownColumns`), in the CSV when shown; a filter per field in every view's filter bar with its chip (several selects named `cf`: `formSearchPatch` collects them into a list, `FilterBar` re-syncs them); the CSV import maps a column per field and types the cells in the preview; history sentences ("set Severity to High").
- **Sandbox and demo team:** WEB's own Area, Reviewer and Signed off in the guest's language, with values on most tasks; the claim moves them and turns the guest's person values into the account's. The demo team has the workspace's Severity on most tasks, and WEB's Reviewer and Signed off.
- **Tests:** PGlite `taskline-fields.test.ts` (5: scopes, rights, names, the cap and the audit; values of each kind refused or kept, merging, history, option renames and removals, archive and delete; the required rule on the board and in bulk, canceling, archived; the list's filters by option, empty, value, me, past and future; the import; the export; the sandbox in Nepali and the claim), the access matrix (+3 operations), the demo seed's fields; unit `taskline-fields.test.ts` (10: definitions and inputs, every type's values, patches, required, words, filters, the URL param, CSV cells), `preferences.test.ts` (a column hidden by default), `search.test.ts` (selects of one name); stories `Taskline/Admin` (Fields) and `Taskline/Task` (CustomFields). `pnpm test`: 128 files, 1,155 tests; `test:storybook` 100 files, 476 tests. E2E (11.1): `taskline.spec.ts` (17 flows, the new one: a guest adds a choice field, gives WEB-3 a value that survives a reload, filters the list by it, then a required box stops Done until ticked), `rbac.spec.ts`, `apps.spec.ts` and `no-js.spec.ts` (6), and the review of every `/app/taskline` and `/admin/taskline` page with the new settings pages: 684 checks, all passing.
- **Numbers:** every page's JavaScript 269.0 kB gzip (268.1 before; budget 275): two route definitions. 79 new messages in each language, the Nepali written by hand. Build, `build-storybook`, `i18n:check`, `knip` and the bundle check green.
- **Deviations:**
  - "Required" means needed before a task is completed, not on creation: the board's quick add and the import would otherwise need every required field.
  - The list doesn't sort by a field (its sort is an enum in the URL contract); filters and columns do the finding.
  - The admin's project page has no fields tab: the workspace's fields are `/admin/taskline/fields`, a project's are its lead's settings (one editor each, as workflows and labels, 0213).
  - The demo team's Signed off isn't required: flows complete WEB's tasks in the team.
  - Not planned but done: the history sentences for values, the admin's export, `DataTable`'s `defaultHidden` columns, and repeated selects in `FilterBar`.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0025_taskline_fields`).
  - `pnpm db:seed-taskline` gives the demo team fields only on a database where the team has no projects yet (the seed writes projects once).

### Task 56: Automations and recurring tasks (done)

Automations, the workspace's and a project's, and recurring tasks (decisions 0221, 0222; [docs/guides/taskline.md](guides/taskline.md), "Automations and recurring tasks").

- **Schema:** `0026_taskline_automations`: `tl_automation` (workspace, project or none, name, enabled, trigger, conditions and actions jsonb, creator, version) and `tl_automation_run` (automation, task `set null`, outcome ok / skipped / failed, detail, a `key` with a partial unique index for the daily job's once-per-due-date runs); `tl_task.recurrence` (jsonb) and `tl_comment.automation` (the name of the rule that wrote it). Activity kinds `automation.created`, `updated`, `deleted` and `task.recurred`; audit actions `taskline.automation.create`, `update`, `delete` on the target `taskline-automation`.
- **Rules** (`features/taskline/automation-rules.ts`, pure and shared): ten triggers, six kinds of condition, ten kinds of action as one Zod definition; `matchesConditions` and `triggerMatches`. `recurrence.ts`: the rule as stored (anchor, place in the series), `nextOccurrence`, `nextDue` (never before today), `dueByNow` (the catch-up), the shifted start.
- **Server:** `automations/{repository,service,engine,hooks,recurrence,scope}.ts`. The services hand the engine their events at the end of the change's transaction (create, patch, move, bulk, comment, sprint start; parents whose subtasks are all closed); each enabled rule whose trigger fires checks the task as it is now, then runs its actions in a savepoint: a refusal rolls that rule back, is logged as failed, and the change stands. No chaining (the engine writes through repositories). Its history is `via: "automation"` (`recordSystemActivity`), its comments are signed with its name, its notices name it (the `automation` kind, now offered in "My settings"). Saving checks the rule names only what its scope has (a workspace rule: categories, workspace labels and fields, members). The daily job gained two steps before the notices and digests: the time triggers (once per task and due date, the run log pruned after 30 days) and the recurrence catch-up. Closing a repeating task creates the next one (a copy, checklist unticked, the rule moved to it). Six app functions (`src/functions/taskline/automations.ts`, the lead's) and six admin ones (`taskline-admin/automations.ts`, `taskline:configure`, audited), in the guard test; six operations in the access matrix; the repeat is set through `patchTasklineTask`. The admin's JSON export carries a project's rules and each task's repeat.
- **Pages:** the lead's `$ws/p/$key/settings/automations` and `/admin/taskline/automations` (one shared editor: each rule as a sentence with its last run, an on/off switch, edit, delete; the builder, a sheet loaded when opened, with sortable conditions and actions and "would match N open tasks now"; the run log); the task's Repeat field and its dialog; history and notice sentences in both languages.
- **Sandbox and demo team:** WEB's three rules in the guest's language (subtasks done closes the parent; new bugs to Bikash with the Bug label, one run in the log; a reminder two days ahead) and a monthly blog post; the claim moves the rules and remaps the members and merged labels they name. The demo team: a workspace rule (urgent bugs tell the lead), WEB's subtask rule with two runs, a weekly task in OPS.
- **Tests:** PGlite `taskline-automations.test.ts` (12: rights, references, versions, the cap and the audit; a run's actions, history, notice and log; the savepoint's rollback; no chaining; conditions and disabled rules; subtasks done, a viewer's comment, a label, a sprint's start; the daily job once per due date; the preview; a series moving and ending; the catch-up once; the sandbox's seed and claim), the access matrix (+6 operations), the demo seed's rules; unit `taskline-automations.test.ts` (9: conditions, triggers, the definition's refusals, the form both ways, weeks from either week start, month ends and leap years, the catch-up, ends, Kathmandu's day); stories `Taskline/Automations` (rules, builder), `Taskline/Admin` (Automations) and `Taskline/Task` (Repeat). `pnpm test`: 130 files, 1,178 tests. Stories run in both projects for the changed files: 6 files, 30 tests. E2E (11.1): `taskline.spec.ts` (19 flows, the new one: the admin builds a rule in WEB's settings, completes a task from its sheet, reads the automation in its history and the run log, the lead finds its notice in her inbox, and the rule is deleted), `rbac.spec.ts` and `apps.spec.ts` (22 passed), and the review of every `/app/taskline` and `/admin/taskline` page with the new ones (720 checks), all passing.
- **Numbers:** every page's JavaScript 269.6 kB gzip (269.0 before; budget 275): two route definitions; the builder and the repeat dialog load when opened. 215 new messages in each language, the Nepali written by hand. Build, the bundle check, `i18n:check`, `knip` and `db:check` green.
- **Deviations:**
  - `pnpm typecheck` runs `tsc` with a 4 GB heap (0222): two more routes put it past Node's default 2 GB here.
  - The CSV import and the tasks a repeat or an automation creates fire no automations; a status's category changed in the workflow settings fires none either.
  - Canceling a repeating task also makes the next one (it skips an occurrence); trashing it or "Stop repeating" ends the series. The catch-up makes only the latest occurrence that has come, not each missed one.
  - Runs are logged for every fired trigger, matching or not (kept 30 days), so "why didn't it run?" has an answer.
  - A rule acts with its own rights (a viewer's comment can fire one that assigns), and the member whose change fired it isn't notified of what it did.
  - Fixed on the way: a rule that commented and notified lost its notice to the comment's (one notice per person per change): its own notices go first.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0026_taskline_automations`).
  - `pnpm test:storybook` (all stories) was stopped by Claude Code when the machine ran low on memory; the changed stories passed in both projects. Run it once before pushing.
  - `taskDetail` reads with `Promise.all` inside writes' transactions, which pg warns about in the e2e server's log ("client.query() when the client is already executing a query"); left as it was.

### Task 57: Templates, reports and project updates (done)

Templates, a project's reports and the admin's, and project updates (decisions 0224, 0225; [docs/guides/taskline.md](guides/taskline.md), "Templates", "Reports and project updates").

- **Schema:** `0027_taskline_templates`: `tl_template` (workspace, name unique in any case, description, definition jsonb, version) and `tl_project_update` (project, author `set null`, health, body html and text). Activity kinds `project.update_posted`, `project.update_deleted`; audit actions `taskline.template.create`, `update`, `delete` on the target `taskline-template`.
- **Definition** (`features/taskline/template-definition.ts`, pure and shared): statuses, labels, fields, automations, settings, milestones and sample tasks. Rows carry local uuids the rest refers to, so a rule is the shape a project stores; `ruleFitsTemplate` refuses a member, a sprint or anything outside the template. Stored rows are read through the schema.
- **Server:** `templates/{builtin,repository,service}.ts` (five built-ins in messages; `chooseTemplate`, checked against the quotas; `applyTemplate`, in the project's transaction, through repositories: nobody notified, no rule fired); `reports/service.ts` with `features/taskline/reports/metrics.ts` (cycle and lead time from `task.moved`, weeks, overdue at each close, workload, milestones at risk); `projects/updates.ts`; `admin/{templates,reports}.ts`. Five app functions (`taskline/templates.ts`, `taskline/reports.ts`, three in `taskline/projects.ts`) and seven admin ones (`taskline-admin/templates.ts`, `taskline:configure`, what "New project" offers `taskline:manage`; `taskline-admin/reports.ts`, `taskline:read`), in the guard test; four operations in the access matrix. The admin's JSON export carries the updates.
- **Pages:** `$ws/p/$key/reports` (a view tab, `?range=`, a CSV per report); the overview's Updates and their dialog; "New project" in the app and the admin with a template and "Starts on"; `/admin/taskline/templates` (the team's and the built-ins; a JSON form checked as it's typed; import, export, copy, delete); "Save as template" on the admin's project page; `/admin/taskline/reports` (health, workload against capacity, time by project and member, each with CSV); "Last update" on the admin's overview.
- **Kit:** `DataTable`'s `scrollRegionLabel` (a page with several scroll regions needs names of their own, axe's `landmark-unique`); `downloadJson` in `src/lib/csv.ts`, which the project export now uses too.
- **Sandbox and demo team:** Asha's update on WEB in the guest's language, setting its health; the claim makes a guest's updates the account's. The demo team has two updates on WEB, which is at risk, and a saved template, "Website launch".
- **Tests:** PGlite `taskline-templates.test.ts` (26 with the seed's: the built-ins in both languages, what a project from a template has, a refusal over quota, a workspace label reused, nothing fired or notified, the admin's create and its audit, the round trip through "Save as template" and a file, stale saves and taken names, what a definition refuses, updates, both reports from real moves, the sandbox), the access matrix (+4 operations), the demo seed read back as "New project" reads it; unit `taskline-reports.test.ts` (13: cycle and lead time, percentiles, weeks, overdue, workload, milestones); stories `Taskline/Reports` and `Taskline/Admin` (Templates, Reports). `pnpm test`: 132 files, 1,220 tests. `pnpm test:storybook`: 104 files, 498 tests. E2E (11.1): `taskline.spec.ts` (20 flows, the new two: a project from a template with its statuses, field and automation, its reports and a CSV, a posted update; the admin saving a project as a template, offering it and deleting it), `rbac.spec.ts` and `apps.spec.ts` (24 passed), and the review of every `/app/taskline` and `/admin/taskline` page (768 checks: 752 passed at once, and the 16 on the two reports pages passed once their tables were named; the changed pages then ran again, 72 passed).
- **Numbers:** every page's JavaScript 270.6 kB gzip (269.6 before; budget 275). 209 new messages in each language, the Nepali written by hand. Build, the bundle check, `i18n:check`, `knip` and `db:check` green.
- **Deviations:**
  - The admin edits a template's definition as JSON, not in a builder (0224). A built-in reads only; "Copy" starts from it.
  - "Save as template" leaves out rules naming a member, a sprint, or a workspace label or field, and says how many; workspace labels on tasks don't travel.
  - Scrum's template turns sprints on but plans none: a sprint is days, which a template doesn't know.
  - Overdue over time uses today's due dates, since tasks don't keep earlier ones (0225).
  - Project updates are written once and notify nobody; deleting one leaves the health. `tl_template` gained `version` for the form.
  - `taskline:read` sees time totals on the admin's reports, as 11.5 sets; the entries stay `taskline:time`'s.
- **For the owner:**
  - Run `pnpm db:migrate` on Neon (`0027_taskline_templates`).
  - The demo team's template and updates are written only while the team has no projects, so an existing database doesn't gain them from `pnpm db:seed-taskline`.

### Task 58: Wrap-up (done)

The sandbox checked and finished, the review with its fixes, the template matrix and the measurements (decisions 0226, 0227).

- **Sandbox:** already held everything the plan listed; checked as a guest in both languages on 15 pages. Two fixes: the guest's own name in their language, and a past for the two done tasks, so the reports have cycle and lead times.
- **Review:** `/code-review` (high) over `062f35e..HEAD`: ten findings, nine fixed with a test each (`tests/server/taskline-wrap-up.test.ts`, 11 tests), one kept because 0220 chose it. Fixed: an invited viewer's project role; archived projects really read only (`assertCanArchive` for restoring); the daily job's instant emails; a time rule's run claimed only on a match; "assign to the lead" with no lead; a deleted project's files; no email to who lost access; billable time in "Copy last week"; the key suggested from a name.
- **Template matrix:** failed at first (the CI job hadn't run since Task 46). Fixed: `vite.config.ts`'s markers, `richTextToText` out of the apps markers, `SHARED` now holding `csv-source.tsx` and `db/quota.ts`, Taskline's emails in `taskline-emails.tsx`, helpers tagged `@public`. Then all four rows green, both `new:feature` runs included.
- **Numbers (0227):** on a 10,000-task seed the list, My work and search take 22–98 ms; the board 153 ms at 1,000 tasks and 907 ms (4.5 MB) at 8,000. Every page 270.5 kB gzip (budget 275). Lighthouse on the landing 90, 96, 97. `pnpm dev:local` ready in 3.6–4.8 s, first page 12.8–15.5 s. `pnpm test` 133 files, 1,231 tests; Storybook 104 files, 498 tests; `pnpm test:e2e` 1,945 checks, all passed, none flaky, 24.9 min.
- **Deviations:**
  - The plan's seed ran on PGlite, not Neon: the owner's database isn't a place for 10,000 sample tasks.
  - Three more matrix rows than the plan asked, since nothing else runs them before a push.
  - CLAUDE.md changed only in its status line: decision 0223 takes priority over the plan's list. Its Taskline bullet, kept "while Part 5 is in progress", is the owner's to move.
  - No migration.
- **For the owner:**
  - Decision 0223's documentation pass (16 files: CLAUDE.md, the guides, `decisions.md`) was already uncommitted when this task began, and it's still uncommitted: this commit holds only Task 58's lines of the two files they share.
  - The board's limit (0227): decide before a team puts thousands of tasks in one project.
  - Run the matrix, or push, before starting Part 6: the template job only runs in CI.

**Out of scope for Part 5:**
- several workspaces per tenant, and billing (the organizations recipe is the way);
- a client portal or public boards;
- websockets and presence;
- Jira and Trello importers;
- the Bikram Sambat calendar;
- native and offline apps;
- AI features.

---

## 12. Part 6: Parda, a movie, series and anime streaming product (Tasks 59–70 with 65a and 69a, done)

Part 6 adds **Parda** (पर्दा, "the screen"), a streaming product with its own URL, shell and brand, built as a layer the way Taskline was (0208).
- **Catalogue:** TMDB.
- **Playback:** third-party embed players, held as admin-managed sources and ordered automatically by measured speed, buffering and quality. Vidy plays first today, and viewers can choose another server.
- **Watch parties:** a shared link plays one title together, and one viewer's buffering pauses the others where the player allows it.
- **Visitors** browse and watch without an account. Saving or joining a party starts a guest session. The admin runs curation, sources, takedowns and reports from `/admin/parda`.

Like sections 10 and 11, **each task can be done in a fresh session that has read nothing else** but CLAUDE.md, section 10.1 and this section. Where a task says "check", check the code or the docs, because versions and third-party players move.

**Part 6 starts after Part 5 (Tasks 54–58), when the owner says so.**

### 12.1 How to run a Part 6 task

As 11.1, with these differences:
- **Read:** CLAUDE.md, 10.1, then this whole section 12.
- **e2e:** only for what the task changed, e.g. `pnpm test:e2e e2e/flows/parda.spec.ts` or the review of `/app/parda`. Use PowerShell for `--grep /app/...`, because Git Bash rewrites the path. The full `pnpm test:e2e` runs once, in Task 70.
- **Commit:** `feat: Part 6 Task N, <name>`, one commit on `main`, not pushed.
- **"Done" summary:** mark the task in 12.3 and replace its section with a summary (what changed, numbers, deviations, for the owner).
- **Decisions:** numbered from the next free one when the task is written, nothing reserved. The first Part 6 decision records Parda as a layer at `/app/parda`, scoped guests (12.5) and the legal posture (12.2).

### 12.2 Owner's choices (2026-11-03; playback, ads and parties revised 2026-11-04)

| Topic | Choice |
| --- | --- |
| What it is | A full streaming product for movies, series and anime: discovery, complete title details, and playback first |
| Where | **A layer of its own like Taskline**, at **`/app/parda`**, admin at `/admin/parda`, removable with `pnpm strip-demo` |
| Name | **Parda** |
| Look | **Dark by default, light allowed:** "system" resolves to dark in Parda, and an explicit Light choice wins. Its own tokens on Graphite: **"Masking"**, the owner's pick from the comps in Task 60 (0232). Phone and laptop weigh equally, and Nepal stays quiet: the name and the Nepali type, no motifs |
| Catalogue | TMDB (read token in the local `.env` as `TMDB_READ_TOKEN`, never committed; the v3 API key isn't needed) |
| Playback | **Servers 1 to 4 on a placeholder player** at `/parda/api/{n}/...` (changed 2026-11-04, 0228), until the owner connects a real provider. Viewers can choose a server. Sources are rows the admin adds, edits, removes and reorders, with no deploy |
| Order | **Automatic:** real viewers and a daily probe score the sources, the order changes once a day, and each play starts on the best source for that viewer and title. The admin can pin a source or switch to a manual order |
| Quality | **Highest by default,** by choosing the source. No player lets our page set its quality, so slow connections start on an adaptive source |
| Resume | **Per player:** a start position from our record where the player takes one, and the player's own memory on Viduki (the owner checked) |
| Ads | **The iframes run without a `sandbox`** (the owner accepted this on 2026-11-04), because every usable player refuses one (12.4). A click in a player can therefore open a popup or redirect the tab. A web page can't block ads inside another origin's frame, so Parda ranks cleaner players higher and adds a click shield where the player obeys commands, a redirect guard, an *Install uBlock Origin Lite* button and an ads report. The player isn't proxied, its stream isn't extracted, and its sandbox check isn't evaded |
| Watch party | **In scope** (2026-11-04), through a hosted realtime service. Full sync with pause on buffering on players that obey commands (XPass today). Other players start together and can resync |
| Legal | Today's servers play no video (0228), and TMDB is non-commercial only. So: a playback kill switch, a takedown list enforced everywhere, a notice page that also says players bring their own ads and trackers, `noindex` on watch and party pages, no ads and no payments |
| Git | As Part 5 |

### 12.3 Status

| Task | Name | Effort | Status |
| --- | --- | --- | --- |
| 59 | Foundation: the `parda` layer, TMDB client and cache, sources and adapters, CSP, the legal controls, the player lab | xhigh | Done (decisions 0228–0231) |
| 60 | Design direction and the theme plumbing (the owner picks a comp) | high | Done (decision 0232) |
| 61 | Shell, brand, auth pages and the media kit | high | Done (decision 0233) |
| 62 | Home and hubs | high | Done (decision 0234) |
| 63 | Title, credits, person and collection pages | xhigh | Done (decision 0235) |
| 64 | The player, progress and Continue watching, guests | xhigh | Done (decision 0236) |
| 65 | Admin I: sources, kill switch, takedowns, reports, settings | high | Done (decision 0237) |
| 65a | Source ranking: viewer rollups, the daily probe, automatic order | high | Done (decision 0238) |
| 66 | Search and discover | high | Done (decision 0239) |
| 67 | Library (My List, Favourites, History, ratings) and profiles | xhigh | Done (decision 0240) |
| 68 | Schedule and new-episode alerts | high | Done (decision 0241) |
| 69 | Admin II: overview, curation, home layout | high | Done (decision 0242) |
| 69a | Watch party | xhigh | Done (decision 0243) |
| 70 | Wrap-up: full e2e, Lighthouse, template matrix, finish review | medium | Done (decisions 0244–0245) |

- **Order is fixed.** The legal controls exist from 59 and get their admin UI in 65, right after public playback.
- **Lettered tasks** keep the numbers of later parts unchanged.
- **Nav links and rails arrive with their routes and data,** never before.

### 12.4 What exists today (facts the tasks rely on)

Checked 2026-11-03; check again, because these services change.

**TMDB:**
- Bearer auth works. Images come from `https://image.tmdb.org/t/p/{size}`: posters w92…w780, backdrops w300/w780/w1280/original, plus logos, stills and profiles.
- One `{movie|tv}/{id}?append_to_response=credits,videos,images,recommendations,similar,content_ratings,keywords,external_ids,watch/providers` call returns everything a title page needs.
- Anime is `discover/tv?with_genres=16&with_original_language=ja` (about 5,500 titles).
- The upper limit is about 40 requests per second per IP; respect 429.
- Free for non-commercial use only. It requires the TMDB logo and the notice "This product uses the TMDB API but is not endorsed or certified by TMDB". Watch-provider data needs the JustWatch attribution.
- **Nepali:**
  - `ne-NP` had 0 of 20 overviews and 2 of 20 titles on popular movies;
  - genre names are `null` in Nepali, so they are our own messages (19 movie + 16 TV genres);
  - overviews fall back to English.
- **Regions:** NP is missing from both the certification and the watch-provider regions (US and IN are present). The region falls back to the admin default.

**Not used (0228):** none of the players below is seeded, adapted or framed. This table is a record of what was measured, not a list to build from. Where 12.2, 12.5 and later tasks name them, read "the provider the owner connects": until then, Servers 1 to 4 and the `parda` adapter (which obeys commands and takes `{start}`) stand in.

**Players** (measured 2026-11-04 from Kathmandu, in automated Chrome with autoplay forced on: one run each on *Fight Club* (`550`), *Breaking Bad* (`1396`) S1E1 and *Attack on Titan* (`1429`) S1E1, plus one movie run at 5 Mbps. Task 59's lab rechecks all of this in normal Chrome):

| Source | Embed URLs | Messages to the parent | Start position | Measured |
| --- | --- | --- | --- | --- |
| **Vidy** | `https://www.vidy.st/movie/{id}`, `/tv/{id}/{s}/{e}`. Params `color`, `progress`, `autoplay`. The TV route plays anime, so no AniList mapping is needed | JSON strings: `PLAYER_EVENT` with `data: { event, currentTime, duration, id, mediaType, season, episode }` (`play` has `timestamp` instead of `currentTime`, and their docs show a flat shape), `MEDIA_DATA` with `data` as a JSON string keyed `movie-550` | `progress` | Started in 3.8, 5.9 and 5.8 s with no click. 1080p on all three, 2160p in its own menu, **not adaptive**. No stalls, but at 5 Mbps 4 s of stalls in 30 s and an 8.5 s seek. 0–1 popups per 3 clicks. Video from `ultramoss.top` and `moon.goldenkite.top`. Ignores commands |
| **Viduki 1, 2** | `https://www.viduki.net/{n}/movie/{id}?color={hex}`, `/{n}/tv/{id}/{s}/{e}?color={hex}` | Objects: `MEDIA_DATA` only, about 50 a second, keyed by TMDB id (movie `progress: { watched, duration }`, TV `show_progress["s1e1"].progress`). Server 1 documents `viduki:all-servers-failed` (`stage` is `initial`, `manual-switch` or `playback-error`, plus `status` and `media`) | Its own memory (the owner checked) | Started 2–4 s after a click, sometimes only after several clicks. Mostly 720p, adaptive. No stalls in any run, 5 Mbps included. **No popups in any run.** Video from `p16-sg.tiktokcdn.com` (1) and `husvu445bey.com` (2). Ignores commands. Their site loads `disable-devtool` and a devtools detector |
| **XPass** | `https://play.xpass.top/e/movie/{id}?autostart=true`, `/e/tv/{id}/{s}/{e}?autostart=true` | Objects: `{ type: "player.event", id, event: { name, position, duration } }`, with names `ready`, `position`, `play`, `pause`, `seek`, `end`, `volume`, `error`. It also forwards Yandex Metrica strings (`__yminfo`) | `seek` command | **Obeys commands:** `{ type: "player.action", action, ... }` with `play`, `pause`, `seek` + `position`, `playAt`, `setVolume`, `mute`, `unmute`, `setMute` (pause and seek tested). Started in 6–15 s, sometimes after a click. Up to 1080p, adaptive, up to 15 s to ramp up. TV stalled 3.8 s, no stalls at 5 Mbps. 1 popup per 3 clicks. Most trackers: `mc.yandex.ru`, `tags.crwdcntrl.net`, `match.adsrvr.org`, `cm.g.doubleclick.net`, `ib.adnxs.com` |
| **VidRock** | `https://vidrock.to/movie/{id}`, `/tv/{id}/{s}/{e}`. Params `autoplay`, `autonext`, `theme`, `download` (on by default), `nextbutton`, `episodeselector`, `lang` | Objects: `PLAYER_EVENT` with `data: { event, currentTime, duration, tmdbId, mediaType, season, episode }`, `MEDIA_DATA` with an array | None documented | Started 2–4 s after a click. Movie 1080p, TV 360p with a 5.5 s stall, anime "Content unavailable" with no message to us. No stalls at 5 Mbps. 1–2 popups per 3 clicks. Video from `lightspeed.colocolocolo.workers.dev`, and several of XPass's trackers. Ignores commands |
| **VidZee** (disabled) | `https://player.vidzee.wtf/embed/movie/{id}`, `/embed/tv/{id}/{s}/{e}`. The documented `/v2/embed/...` returned 404 | As VidRock, with `MEDIA_DATA` keyed by id | None documented | Plays under any sandbox, but in every run its frame navigated away to ad domains or an error about 12 s in, which automation may have triggered. 480p–1080p. Same video CDN as VidRock |
| **VidFast** (disabled) | `https://vidfast.vc/movie/{id}`, `/tv/{id}/{s}/{e}`, TMDB or IMDb. Params `autoPlay`, `startAt`, `theme`, `server`, `hideServer`, `sub`, `nextButton`, `autoNext` and more. Nine mirror origins | Documented: `PLAYER_EVENT` with `data`, `MEDIA_DATA` keyed `m533535`, `t63174` | `startAt` | Documents commands (`{ command: "play" }`, `pause`, `seek` + `time`, `volume`, `mute`, `getStatus`). Never left "FETCHING, ONE MOMENT..." in 3 runs, which automation may have caused, and opened a popup on 5 of 5 clicks |
| **VidLink** (disabled) | `https://vidlink.pro` | Docs not read | Unknown | The site and its embeds returned a Cloudflare 502 throughout |
| **Viduki 3, 4** (disabled) | `https://www.viduki.net/{3,4}/...` | None seen, so no progress | Unknown | Pickers wrapping other providers. 3 defaults to VidFast and never started (a popup on 5 of 5 clicks). 4 plays XPass, with the same results |

Across the players:
- **Sandbox:** a `sandbox` attribute, with or without `allow-popups`, stops every usable player. Viduki says "EMBED BLOCKED", Vidy "Iframe Sandbox Detected", VidRock "Sandbox Not Allowed", VidFast "Please Disable Sandbox", XPass "Sandbox Detected". Only VidZee plays.
- **Missing everywhere:** a buffering event, and a documented way to set quality. Buffering has to be inferred; position updates arrive 4–7 times a second on Vidy, VidRock and XPass.
- **Timecodes differ between sources:** the same episode ran 3480–3502 s and the same anime episode 1541–1550 s. *Fight Club* was 8348 s everywhere.
- **Hosts:** bare `vidy.st` and `viduki.net` redirect (301) to `www`, and `allow="autoplay"` fails after a cross-origin redirect (Vidy's docs), so templates use the final host. Viduki's messages come from `https://www.viduki.net`.
- **Clicks:** popups followed clicks only. No run redirected the top page, though the sample is small.

**Reused from the repo** (copied as patterns when they belong to another layer, because `--keep-parda` must build alone, 0215):
- `SectionBrand` and `useSectionAccent` (`src/lib/section-brand.ts`);
- Taskline's shell, palette, manifest and cron routes (copied);
- `GUEST_DATA` and `claimGuest` (`src/server/guests/`);
- the kit: `FilterBar`, `SearchLink`, `Sheet`, `HoverCard`, `Tabs`, `ScrollRegion`, `Skeleton`, `EmptyState`, `useConfirm`, `useHotkeys` + `Kbd`, `Pagination`, charts;
- `CloudImage`'s srcset pattern;
- `enforceRateLimit` (`src/server/http/rate-limit.ts`);
- `todayInZone`;
- React Email and Resend.

**What doesn't exist yet:**
- a horizontal rail or carousel;
- an image component for images that aren't from Cloudinary;
- a server-side data cache;
- a frame-only CSP option (`frameOrigins` also goes into `script-src`, for Turnstile);
- an upstream-unavailable error code;
- a way for a section to set its default theme. `.dark` comes from the preference in `preferenceHtmlProps`, `SystemThemeScript` and `ThemeSync` (`src/components/layout/theme.tsx`), and `ThemeColor` and `Toaster` follow it too.

**Guests today:**
- `seedGuest` seeds every `GUEST_DATA` owner (the apps' samples and a Taskline sandbox).
- Anonymous sign-in is limited to 30 per IP per hour, shared with the apps' Try and Taskline's sandbox.
- Guests are deleted 7 days after creation (`GUEST_LIFETIME_DAYS`).
- `refresh()` calls `router.invalidate()`.

**Bundle:** the entry was 267.5 of 275 KB after Task 53, and every route definition adds about 0.3 KB (0217). Task 63 raised the budget to 280 KB at 275.9 (0235), Task 67 to 285 KB at 280.9 (0240).

### 12.5 Architecture (every task follows it)

**Paths:**

| Part | Path |
| --- | --- |
| Routes | `src/routes/_parda/route.tsx` (pathless layout: `staticData: { brand: PARDA_BRAND }`, `pardaHead`, its own 404) and `src/routes/_parda/app/parda/**`; admin at `src/routes/_admin/admin/parda/**` |
| Feature | `src/features/parda/`: `brand.ts`, `links.ts` (`pardaLinks`), `search.ts`, `keys.ts`, `queries.ts`, `lib/fonts.ts`, `shell/`, `kit/`, `home/`, `title/`, `player/` (UI, `stall.ts` and isomorphic `adapters/`), `party/`, `search/`, `discover/`, `library/`, `profiles/`, `schedule/`, `admin/` |
| Server | `src/server/parda/`: `tmdb/` (client, cache, mappers, `store.ts` singleton), `catalog/`, `library/` (`progress.ts`), `profiles/`, `player/` (`sources.ts`, `ranking.ts`), `party/`, `notify/`, `admin/`, `guest-data.ts`, `cron.ts`, `manifest.ts`; each module a `repository.ts` + `service.ts`; `ownedByProfile` |
| Functions | `src/functions/parda/*.ts` (catalogue: `withPardaCatalog`; library: `requirePardaViewer` → `withPardaServices`), `src/functions/parda-admin/*.ts` (`requirePermission` → `withServices`, TMDB from the singleton) |
| Middleware | `src/middleware/parda.ts`. `withPardaCatalog`: optional session, active profile from a `pd_profile` cookie, region and cap, a per-IP limit without a session. `requirePardaViewer`: session (guests allowed), creating the default profile `on conflict do nothing` |
| Schema | `src/server/db/schema/parda/*.ts`, tables `pd_*`, exported with `// @parda` |
| Nitro | `src/server/routes/{parda-manifest,cron-parda,parda-probe}.ts` (cron copied from `cron-attachments.ts`), `vercel.json`, `vite.config.ts` with `// @parda` |
| Styles | `src/styles/parda.css` scoped to `html[data-section=parda]`, imported in `app.css` inside `/* parda:start */ … /* parda:end */` |
| Design | `.impeccable/surfaces/parda.md` (direction contract), `docs/design/parda.md` (DESIGN record); the portfolio's `.impeccable`/`DESIGN.md` paths in strip-demo narrowed to its own files, `.impeccable/config.json` in `SHARED` |
| Storybook | `.storybook/mocks/functions/parda*.ts`, one per functions file |
| Layer | `"parda"` in `LAYERS`; a full `SPECS.parda` (sentinel, paths, knipEntries, schema, `crons: ["/api/cron/parda"]`, `packageScripts: ["tmdb:record", "parda:probe"]`, with `scripts/probe-sources.ts` and `.github/workflows/parda-probe.yml` in its paths); the CI strip matrix |

**Shared changes (core, unmarked):**
- **Theme:** `SectionBrand` gains `id` (rendered as `data-section` on `<html>`), `defaultScheme?: "dark"` and `themeColors?` (the browser UI's colours).
  - The resolved theme feeds `preferenceHtmlProps`, `SystemThemeScript`, `ThemeSync` (given a `theme` prop), `ThemeColor` and `<Toaster>`. It's set during SSR, so there's no flash and portals match.
  - The e2e review's light pass sets an explicit light cookie on Parda pages.
- **Guests:** `guest_scope` in `startGuest`. A cookie set before `signIn.anonymous()` limits seeding to that section's owners; without it, behaviour is as today.
- **Auth refresh:** while the player is mounted, auth refreshes use `refreshAuth(queryClient)`, so the iframe isn't remounted.
- **CSP:** a frame-only `embedOrigins` in `src/lib/http/csp.ts`.
- **`Rail`:** CSS scroll-snap, previous and next buttons, a named `region`, items as links, no JS before interaction.
- **Error code:** `UPSTREAM_UNAVAILABLE` (503) in `src/lib/errors.ts`, plus its messages.

**Catalogue:**
- **Env** (the `CLOUDINARY_*` pattern in `src/server/env.ts`): `TMDB_READ_TOKEN`, `TMDB_API_BASE`, `TMDB_IMAGE_BASE`, `PARDA_PLAYER_BASE`, `PARDA_PROBE_SECRET`, `PARDA_REALTIME_KEY`, and `PARDA_REALTIME_URL` for the e2e stand-in only.
  - They also go in `.env.example`, the README, `scripts/diagnose.ts`, the `OFF` lists of `scripts/dev-offline.ts` and `tests/setup/env.ts`, the harness `APP_ENV` regex, and `tests/unit/env.test.ts`.
  - Without a token, Parda shows "catalogue not configured".
- **Client:** `createTmdb(config, fetcher = fetch)`. 8 s timeout, one retry on 5xx, one `Retry-After` wait on 429, `include_adult=false`, `log()`.
  - **Rails degrade** to an inline "couldn't load", because `onCaughtError` logs AppErrors of 500 and above. Only a title page throws, to a 503 page.
- **Lean DTOs:** Zod mappers keep only the fields pages use, because the dehydrated state is in the HTML.
- **Cache** `tmdb/cache.ts`: LRU with a TTL per class (configuration and genres 7 d, details 24 h, lists 1 h, search 10 min), stale-while-revalidate, in-flight coalescing.
  - Keyed by `{path, params, locale, region, cap, cache_epoch}`. Purge bumps `pd_settings.cache_epoch`.
  - Takedowns and sources are read from Postgres with a 30 s TTL. No CDN page caching (0147).
- **Locale:** `ne-NP` filled in from the cached `en-US` response.
- **Images:** `TmdbImage` takes a server-built `{ src, srcSet, width, height }`, with fixed aspects (2:3, 16:9). The billboard is preloaded with the same `imagesrcset` and `imagesizes`; everything else is lazy.
- **Kids:** lists TMDB can filter are discover queries with the cap's exact US certificates (`certification_country=US&certification=G|PG`; `certification.lte` lets NR in, 0240). Search, trending of both types, recommendations and the rest are filtered through `pd_title.certification`, which the daily job fills in; an unknown certificate is out.
- **Takedowns and caps** are applied in `catalog/service.ts` only, and tested from every entry point.
- **Fixtures:**
  - `scripts/record-tmdb-fixtures.ts` (`pnpm tmdb:record`) writes `tests/fixtures/tmdb/`.
  - Tests inject the fixtures as the fetcher.
  - `e2e/harness/tmdb.ts` serves them, placeholder images, and a **fake player** (a complete document that passes axe). It speaks each adapter's messages on cue (`?shape=vidy`, `viduki`, `xpass`, `player-event`), including failures and stalls, and it obeys the `xpass` commands.
  - CI never calls TMDB, a real player or the realtime service. The daily probe is a separate scheduled workflow, not part of CI.

**Playback:**
- **Sources** (`pd_source`): name (en/ne), movie and TV URL templates (`{id}`, `{imdb}`, `{season}`, `{episode}`, `{color}`, `{lang}`, `{start}`), origins, adapter, sandbox (`none`, `popups` or `strict`, default `none`), adaptive, needs click, CDN group, auto-fallback, enabled, pinned, position.
  - **Seeded enabled, in this order (0228):** Server 1, 2, 3 and 4, on `/parda/api/{n}/movie/{id}` and `/parda/api/{n}/tv/{id}/{season}/{episode}`, adapter `parda`.
  - **CDN groups** mark rows that fail together.
  - `PARDA_PLAYER_BASE`, when set, points every relative template at that host.
  - Validated when saved: a path on this app, or https with the template's host in the row's origins.
  - `player/sources.ts` fills templates server-side.
- **Adapters** (`features/parda/player/adapters/`) are the only code per provider. Each turns messages into one event stream (`ready`, `position`, `play`, `pause`, `seeked`, `ended`, `failed`) and declares what the player can do:

  | Adapter | Used by | Commands | Start position |
  | --- | --- | --- | --- |
  | `parda` | Servers 1 to 4, and any player speaking our protocol | Yes | `param` |
  | `none` | Custom rows that report nothing | No | `none` |

  The real provider adds its adapter here if it doesn't speak `parda`.

  - A message counts only when `event.origin` is in the source's origins, `event.source` is its iframe and the payload passes the adapter's Zod schema. Anything else is ignored, including the Yandex Metrica strings XPass forwards.
  - Adapters return early on messages they don't use, because Viduki sends about 50 a second.
  - `player/stall.ts` infers buffering: the position hasn't moved for 1.5 s while the player says it's playing, ignoring the 3 s after a seek or a command. Ranking and parties share it.
- **Server choice:** the switcher lists **Auto** first, then the enabled sources in ranked order with their measured quality ("Vidy · 1080p"). Auto is the default. A pick is stored per browser (`pd_server`, try/catch) and Auto clears it. A picked source that fails stays picked; a toast offers the next one (decision 0247).
  - Switching keeps the viewer's place where the new player takes a start position, 30 s earlier because timecodes differ between sources.
- **Starting and failing:**
  - The watch loader returns two filled, ordered lists (`ok` and `slow`). The client picks one on mount and only then sets the iframe's `src`, so a slow connection never loads the wrong player. SSR renders the poster in the same box, so nothing shifts.
  - A source has failed on the adapter's `failed` (`all-servers-failed`, XPass's `error`), or (until decision 0247, which made it only an offer to switch) when the position hasn't moved by its deadline: its p90 start time plus 5 s, between 12 and 30 s (15 s before there's data).
  - On a needs-click source the deadline starts at the viewer's first click in the player (a window `blur` while the iframe has focus), with a hint to press play. No click at all isn't a failure.
  - A failure moves to the next source in a different CDN group, then to the rest: "Trying Viduki 1…", then "Not available right now" with the trailer and *Report*.
  - A `none` source can't report anything, so it never auto-falls back and isn't scored.
  - **Stuttering:** 2 stalls or 6 s stalled within the first 2 minutes offers a toast, "Playback is stuttering. Try a smoother server?". Parda never switches on its own once a title is playing.
- **CSP:** `embedOrigins` is built from the enabled sources plus `https://www.youtube-nocookie.com`, read in `.server()` in `security-headers.ts` and cached 30 s. The player lab's route also allows disabled rows. Player origins never enter `script-src` or `connect-src`. `img-src` gains the TMDB image origin and `https://i.ytimg.com`.
- **The iframe:** `allow="autoplay; encrypted-media; fullscreen; picture-in-picture"` (no `allowfullscreen`) and `referrerpolicy="origin"`. It has a `sandbox` attribute only when its row asks for one, always without `allow-top-navigation`. A poster facade on title pages; the iframe loads at once on the watch page.
  - **What this means:** without a sandbox, a click in a player can open a popup or redirect the tab, and the ad behind it may be malicious. The same-origin policy still stops a player reading our page, cookies or storage.
- **Ad protection.** A page can't block what happens inside another origin's frame, so this limits the damage:
  - **Ranking:** popups per click lower a source's score (below).
  - **Click shield** (sources with commands, XPass today): after `ready`, a transparent layer takes all clicks, and Parda's own controls send commands: play, pause, a seek bar, volume, shortcuts, and fullscreen on our wrapper. The iframe never gets a click, so click-triggered popups and redirects can't fire. A *Player menu* button lifts the layer for subtitles and quality, and warns that clicks may open ads. If the lab shows XPass won't start from a parent click, the first click passes through.
  - **Redirect guard:** a window `blur` while the iframe has focus means a click inside the player. For the next 5 s `beforeunload` is armed, so a redirect from that click asks before leaving. At any other time, closing the tab doesn't prompt.
  - **Install uBlock Origin Lite button** (the owner's request, 2026-11-04), on the watch page's player bar and the notice page, with a short line saying players can show ads and this extension can block them.
    - **What it does:** a page can't install an extension, so the button is a link styled as a button. It opens the official store page in a new tab (`target="_blank" rel="noopener"`), and the viewer confirms there.
    - **Which store,** from the browser on mount (`blockerStore(userAgent)`):
      - Chrome and other Chromium browsers: `https://chromewebstore.google.com/detail/ublock-origin-lite/ddkjiahejlhfcafbddmgiahcphecmpfh`
      - Edge: `https://microsoftedge.microsoft.com/addons/detail/ublock-origin-lite/cimighlppcgcoapaliogpjjdehbnofhn`
      - Firefox: `https://addons.mozilla.org/firefox/addon/ublock-origin-lite/`
      - Safari: `https://apps.apple.com/app/ublock-origin-lite/id6745342698`
    - **Without JavaScript or extension support:** SSR renders the same button linking to the notice page's section, which lists all four stores, so nothing shifts on mount. Where extensions aren't supported, such as Chrome on Android, the button stays on that link, and the section also names Brave and AdGuard DNS.
    - **Hiding it:** a page can't tell whether the extension is installed, so the viewer hides the button with *Don't show again* (`pd_blocker_hint`, per browser, try/catch). The notice page always keeps the links.
    - **The wording promises nothing:** a player may still show ads, or refuse to play with a blocker, until the lab has checked it.
  - **Reports:** `pd_report` gets the kind `ads`, shown per source in the admin.
- **Progress:**
  - Real `watched` and `duration` from the adapter, saved at most every 15 s and on `pagehide` (`fetch keepalive`), throttled inside the upsert, with the source that played.
  - **Resume depends on the adapter:** `param` fills `{start}` from our record, and `command` seeks after `ready`, so both work across devices, 30 s earlier when the recorded source was a different one. `self` is the player's job. Its storage is per browser, so with `self` or `none` on another device a toast says "You were at 34:10" when the first report is more than 60 s behind ours.
- **`pd_play`:** one row per playback (`playback_id`), `viewer_kind`, the source, failed, `start_ms` (iframe set to first moving position), `stall_count`, `stall_ms`, `watched_s`, `switched_away`, the band (`slow`, `ok` or `unknown`) and `in_party`. `set null` foreign keys, no IP or user agent.

**Source ranking** (Task 65a):
- **Real viewers are the main signal:** `pd_play` carries start time, stalls, failures and switching away, on each viewer's real connection. The parent can't read resolution or bitrate inside a cross-origin player, so viewers say nothing about quality. Party plays don't count, because the source is forced and pauses are shared.
- **The daily probe supplies quality and ads:** `scripts/probe-sources.ts` (`pnpm parda:probe`) and `.github/workflows/parda-probe.yml` (daily, plus manual dispatch) run Playwright with real Chrome on each source and three sample titles.
  - **It reports:** alive, top height and ladder (adaptive or not), popups per click, top-page redirects and video hosts, to `POST /api/parda/probe` (`Authorization: Bearer <PARDA_PROBE_SECRET>`, strict Zod, 404 without the secret). `GET` on that route returns the rows and the titles (the most popular movie, series and anime).
  - **How it runs:** one throwaway browser context per source, one iframe on a routed HTTPS page. Each second it reads the longest `<video>` in every frame, falling back to the player's position messages, and takes the ladder from `RESOLUTION=` lines in `#EXTM3U` responses. It clicks the centre at intervals if nothing plays, closes popups at once and saves nothing from responses.
  - **It stays honest:** it's an ordinary automated browser and never hides that. A site may refuse it (VidFast may be such a case), so a probe failure alone never demotes a source with viewer data.
  - **Its limits:** runners aren't in Nepal, so its speed isn't scored. Expect about 30 minutes a day, roughly 900 Actions minutes a month; check that against the repo's allowance.
- **Score** (`player/ranking.ts`, pure and unit-tested), over the last 7 days:

  `score = availability × (0.4 × quality + 0.4 × smoothness + 0.2 × speed) − ads`
  - availability: 1 − failure rate;
  - quality: 1080p or more is 1, 720p 0.67, 480p 0.44, unknown 0.5;
  - smoothness: 1 − stall seconds per watched minute ÷ 6, floor 0;
  - speed: 1 − median start ÷ 20 s, floor 0;
  - ads: 0.1 × popups per click.

  The task may tune the weights, with the reasons in a decision. A test checks that the measured table in 12.4 ranks Vidy first.
- **Data needed:** under 20 plays in the window, a source uses probe numbers for what they cover and neutral values for the rest. With neither, it keeps its seed position. In auto mode, 5% of plays start on an eligible source with under 20 plays, so new sources get data.
- **Two orders:** `cron-parda.ts` recomputes the scores once a day, so the order can't flap; each play makes the orders from them and the rows as they are (0238), so pins and the mode apply at once. `ok` sorts by score. `slow` puts adaptive sources first, then sorts by score, because Vidy's fixed bitrate stalled at 5 Mbps.
- **At click, per viewer:** `player/sources.ts` reads the cached orders (30 s, with the sources) and this title's failures, which takes milliseconds and calls no player. Failed playbacks of a title from two clients within 24 h send that source last for that title for 24 h (`pd_source_title_fail`; one client can't, 0238). The client treats `navigator.connection.downlink` under 10 (Chrome caps it at 10) or `saveData` as `slow`. Browsers without the API use `ok`.
- **Rejected:** racing hidden iframes multiplies ads, trackers and data use. A speed test from the browser reaches the embed host, not the video CDN that does the work.
- **Admin:** `pd_settings.source_order` is `auto` or `manual`. Pinned rows stay on top in either mode. The sources page shows each row's score, plays, failure rate, median start, stalls, quality, popups, `ads` reports and last probe.

**Watch party** (Task 69a):
- **The service is Ably** (0243). A party's channel token is an Ably JWT minted on the server.
- **The link:** a viewer with a session (guests allowed) creates a party on the watch page and shares `/app/parda/party/$code`. The code is random and unguessable. Joining starts a guest session if needed. At most 10 people. A party ends after 12 h idle. Party pages are `noindex` and never listed anywhere.
- **One source:** everyone plays the same source, because timecodes differ between sources. A party starts on the highest-ranked source with commands, and otherwise on the top source. Only the host changes it; everyone reloads, 30 s earlier.
- **A lobby first:** everyone taps *Ready*, which is the gesture autoplay needs. The host starts when ready, or it starts once all are.
- **Two modes, from the source's adapter:**
  - **Full sync** (commands: XPass today, VidFast if the lab shows it plays): play, pause and seek reach everyone, and the click shield is on. Drift over 2 s gets a hard seek, because no player documents speed control, so expect 1–2 s of drift and visible jumps.
  - **Start together** (every other source): a shared countdown, then each player runs on its own, with no shared pause and no pause on buffering. A chip shows how far behind you are. *Resync* reloads at the group's position where the player takes a start position. The UI says this source can't pause together and offers to switch to one that can.
- **Buffering, in full sync:** when `stall.ts` fires for someone, the others pause and see "Waiting for Sam". When that viewer's position moves for 1 s, everyone seeks to it and plays. After 30 s the host can *Continue without Sam*, so one bad connection can't hold the room.
- **Who controls:** anyone can play, pause and seek. The host changes the source and ends the party. If the host leaves, the longest-present member takes over.
- **Realtime:** Vercel functions can't host WebSockets, so a hosted service carries the messages. Ably by default, Pusher as the alternative; the task checks both free tiers. `features/parda/party/channel.ts` is a thin `PartyChannel` interface and holds the only provider code.
  - A server function mints a short-lived token limited to this party's channel. The API key stays on the server.
  - Without `PARDA_REALTIME_KEY`, the party UI is hidden.
  - The SDK is imported only on the party page, and `connect-src` gains its hosts only when the key is set.
- **Clocks:** each client estimates its offset from server time, and shared state is `{ playing, position, at }`.
- **State:** `pd_party` holds the fields below for late joiners and reloads, saved at most every 15 s and on pause. The channel is the live truth.
- **Controls:** the kill switch and a takedown end a party. Each member's own progress is recorded as usual.

**Continue watching rules** (`library/progress.ts`, unit-tested case by case):
- **Started** after 60 s or 2%. **Finished** at ≥ 92%, or ≤ 5 min left on a movie, ≤ 2 min on an episode.
- **What a series shows:**
  - the episode in progress;
  - after a finished one, the **next unwatched**: across seasons, skipping specials and marked episodes;
  - when the next one hasn't aired, the series moves to Schedule;
  - when it's complete, it leaves the rail.
- **Order:** latest first. After 6 months untouched it leaves the rail but stays in History. *Remove* hides a title until it's played again.
- **Marks** (watched or unwatched, by episode, season or series) move the pointer. *Rewatch* clears our record only.
- **Without a session,** progress is kept in localStorage (50 entries, try/catch) and imported once when a session starts. Accounts sync across devices.

**Data model** (each table in the task that first needs it):

| Table | Holds | Task |
| --- | --- | --- |
| `pd_settings` (one row, `version`) | region, languages, kids' cap, banner, `playback_enabled`, `cache_epoch`, `source_order` | 59 |
| `pd_source` (`version`) | the sources above | 59 |
| `pd_title` | snapshot by media type + TMDB id: titles en/ne, poster, backdrop, year, genres, runtime, certification, popularity rank, `refreshed_at` | 59 |
| `pd_blocked_title` | takedowns: reason, who, when | 59 |
| `pd_profile` | owner (cascade), name, avatar, kids, cap, PIN hash, region, audio language, autoplay | 64 |
| `pd_progress` | profile, title, season, episode, watched, duration, source, finished, marked, `updated_at`; unique per episode | 64 |
| `pd_continue_state` | per profile and title: hidden until played, rewatch reset | 64 |
| `pd_play`, `pd_report` | playbacks; viewer reports (kind, including `ads`; source, note, status, resolved by) | 64 |
| `pd_source_stat`, `pd_source_probe`, `pd_source_title_fail` | daily viewer rollups per source and band, with the scores and orders; probe results; recent failures per source and title | 65a |
| `pd_search_stat` | day, normalized query, count, zero results (search page only, no user) | 66 |
| `pd_list_item` | profile, kind (`watchlist` or `favourite`), title, added | 67 |
| `pd_favourite_person`, `pd_rating`, `pd_account` | favourite people; like or not for me; the account's email digest | 67 |
| `pd_follow_state`, `pd_notification` | last episode seen per followed series; alerts | 68 |
| `pd_billboard`, `pd_collection` (+ `_item`), `pd_rail`, `pd_daily_stat` | curation, layouts, rollups | 69 |
| `pd_party`, `pd_party_member` | code, host, title, season, episode, source, state, position, `state_at`, `expires_at`; per member a name, joined, last seen and left | 69a |

**Routes** (few, for the bundle):
- **Pages:**
  - `/app/parda`, `/$hub` (movies, series, anime), `/discover`, `/search`;
  - `/$type/$id` (movie or series, with a slug; a wrong slug gets a 301) and `/$type/$id/credits`;
  - `/person/$id`, `/collection/$id`, `/c/$slug`.
- **Watching and the library:** `/watch/$type/$id` (`?s=&e=`), `/party/$code`, `/library/$tab`, `/schedule`.
- **Accounts and the rest:** `/profiles`, `/sign-in`, `/sign-up`, `/about`, and `/$`, which answers Parda's 404 in its frame (0233).
- **Admin:** `/admin/parda` plus sources, titles, reports, settings, curation and layout, and the player lab.

**SEO:**
- **Indexable:** home, hubs, discover, title, credits, person, collection and curated pages, and the notice page `/about` (0233). They use `seo({ siteName: "Parda" })` and JSON-LD, and are listed in `INDEXABLE`. Pages titled from TMDB also go in `CONTENT_TITLED`.
- **`noindex`:** watch, party, library, profiles, schedule, sign-in and sign-up.
- **Sitemap** through `SITEMAP_SOURCES`, from `pd_title`: the top 250 of each media type (500 in all), minus takedowns, at their slugged address (0235); curated collections join with Task 69.

**Admin:**
- Permissions `parda:read`, `parda:curate`, `parda:moderate` and `parda:configure`, with labels, audit actions and targets, `ADMIN_SECTIONS` and commands.
- `assertRoutePermission` on each admin route. Every write `withAudit`.

**Guard test:**
- `PARDA_PUBLIC_FUNCTIONS`, a regex check that catalogue functions start with `withPardaCatalog`;
- `PARDA_FUNCTIONS` for the library functions;
- admin functions in `GUARDED_FUNCTIONS`;
- `tests/server/parda-access.test.ts`: own profile, another's, a guest, a kids cap, a blocked title, playback off, a wrong party code, a full party, a token for another party's channel.

### 12.6 Rules for every Part 6 task

- **Design flow** (Task 60 sets it, every UI task follows it):
  - build with `ui-ux-pro-max:ui-styling` on shadcn;
  - finish with `impeccable` critique and polish, plus Playwright MCP screenshots at 390/768/1280 in en/ne, dark and light, fixing what they show;
  - the admin overview uses `dataviz`.
  - Never imitate a real streaming service's look.
- **Layer independence:** nothing is imported from the portfolio, apps or Taskline layers. Shared code is core and unmarked (0215).
- **Every new page:** in `e2e/support/pages.ts` (a `parda:start/end` block) and `tests/unit/route-seo.test.ts`.
- **Every new functions file:** its Storybook mock and its guard-test entry. **Every library function:** its row in the access matrix.
- **Catalogue reads** go through `catalog/service.ts` (takedowns, caps, the epoch).
- **Strings:** both message files. TMDB text falls back to English.
- **Player size:** `width: min(100%, (100dvh − bar) · 16/9)` with `aspect-ratio: 16/9`, never `100vw`. Console warnings fail e2e, so keep iframe attributes warning-free.
- **Bundle:** no page grows the entry beyond the budget. Loaders `await import()` their queries (0194). Measure after each task.
- **Docs:** `docs/guides/parda.md` (a section per module), decisions, CLAUDE.md.

### Task 59: Foundation and the legal controls (done)

**Done** (decisions 0228–0231; the guide is [parda.md](guides/parda.md)).

**What changed:**
- **Layer:** `"parda"` in `LAYERS`, `SPECS.parda`, markers and CI's strip matrix. The portfolio's `.impeccable` paths are narrowed, and `.impeccable/config.json` and `ScrollRegion` are in `SHARED`.
- **Catalogue:** env, TMDB client, cache, singleton, mappers, Nepali fill-in, 27 genre messages, `UPSTREAM_UNAVAILABLE` (503), and `catalog/service.ts` applying takedowns and the epoch.
- **Fixtures:** `pnpm tmdb:record`, the owner's recording in `tests/fixtures/tmdb/` (512 KB), and `e2e/harness/tmdb.ts`.
- **Playback:** `pd_source` seeded with Servers 1 to 4 on the owner's routes, template filling and validation, the `parda` and `none` adapters, `stall.ts`, `PlayerFrame`, and `embedOrigins` from sources cached for 30 s.
- **Placeholder player:** `/parda/api/{1-4}/movie/:id` and `/tv/:id/:season/:episode`. It plays no video, speaks the `parda` protocol, obeys commands and rehearses failures with `?cue=`. It's also e2e's fake player.
- **Controls:** `pd_settings`, `pd_title`, `pd_blocked_title`, and `cron-parda.ts` with the daily refresh.
- **Player lab:** `/admin/parda/player-lab` (`parda:configure`).

**Deviations (0228):**
- **The players measured in 12.4 aren't seeded, adapted or framed.** The owner chose placeholder routes and will connect a provider later, so 12.2, 12.4 and 12.5 changed.
- **The lab's hand-run questions wait for that provider:** quality, stalls, popups, sandbox, resume, the click shield, the redirect guard, uBlock, mobile, and the TV certification filters. Decision 0231 leaves the sandbox open until then.
- **Later tasks depending on a real player's behaviour** (the click shield and redirect guard in 64, the probe in 65a, buffering in 69a) build against the placeholder, and need checking when the provider arrives.
- **`PARDA_PROBE_SECRET` and `PARDA_REALTIME_KEY`** arrive with Tasks 65a and 69a. No temporary knip entries were needed.

**Numbers:** entry 271.1 of 275 kB (270.5 before). `pnpm test` 136 files, 1,285 tests. `pnpm test:storybook` 104 files, 498 tests: two earlier full runs each failed in stories this task doesn't touch (four, then one, all different), and those stories passed alone, so this looks like flakiness under load. E2e run: `e2e/flows/parda.spec.ts`, `e2e/flows/rbac.spec.ts`, and the review of `/admin/parda/player-lab` (12 of 12). All five rows of CI's template job (all layers and each `--keep-…`) pass in a scratch copy, with both `new:feature` runs.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0028_parda_foundation`).

### Task 60: Design direction and the theme plumbing (done)

**Done** (decision 0232; the contract is [.impeccable/surfaces/parda.md](../.impeccable/surfaces/parda.md)).

**What changed:**
- **Direction:** three worlds comped with real titles, Home, Title and Player at 390 and 1280, dark and light, plus Nepali Home: The Listings, Masking and Cyclorama. **The owner picked Masking:** two masks hold the interface and fit each picture's shape, and subtitle yellow is the one colour. The comps are in `.impeccable/mocks/parda/` (gitignored, because they load TMDB's images).
- **`src/styles/parda.css`:** both themes under `html[data-section="parda"]`, redefining Graphite's tokens so the shared kit follows, plus the `pd-*` utilities and the motion rules.
- **Fonts:** Anek Devanagari with no-shift fallbacks measured in Chrome, and `pardaFontPreloads`, two files per locale.
- **Theme plumbing:** `SectionBrand` gains `id`, `defaultScheme` and `themeColors`. `sectionTheme()` resolves the theme for `preferenceHtmlProps`, `ThemeSync` (now given a `theme` prop), `ThemeColor` and `<Toaster>`. `SystemThemeScript` needs no change, because it reads `data-theme`. The review's light pass sets the cookie on `/app/parda` pages.
- **Tests:** `tests/unit/parda-tokens.test.ts`, `tests/unit/section-brand.test.ts`, and the "Parda/Tokens" stories, which check the real cascade against a rose accent and a round radius.

**Deviations (0232):**
- **Two font packages for one family.** Anek's variable Devanagari files are 258 and 726 kB, over the 150 kB preload budget. Latin uses the variable width file (114 kB) and Devanagari the static 700 cut (95 kB).
- **No generated comps.** No image generator is available here, so the comps are real pages captured with Playwright. That also made the decision page's build path code-led.
- **`themeColors`** is new in `SectionBrand`, because Graphite's light browser colour would look wrong beside the stone mask.
- **Task 61's header changed:** a solid top mask, not transparent over the billboard.
- **Nothing renders on a Parda page yet.** `_parda` arrives in Task 61, so dark by default on a real page and the light pass are first exercised there.

**Numbers:** entry 271.4 of 275 kB (271.1 before). Preloads: English 111.7 + 47.1 kB, Nepali 92.3 + 118.4 kB, each under the 150 kB budget. Run, per the owner's changed-files rule: the token, section-brand, preferences, strip-marker and e2e-page tests, the "Parda/Tokens" stories in en/light and ne/dark, `e2e/flows/parda.spec.ts` (8 of 8), and the review of `/admin/parda/player-lab` and `/app/taskline/sign-in` (24 of 24). The full suites wait for Task 70.

**Left for the owner:** nothing.

### Task 61: Shell, brand, auth pages and the media kit (done)

**Done** (decision 0233; the guide's "Shell and brand" and "The media kit").

**What changed:**
- **Layout and brand:** `src/routes/_parda/route.tsx` with `PARDA_BRAND` (`id: "parda"`, dark by default, `themeColors` `#d9d6ce` and `#08080a`), `pardaLinks`, `pardaTitle` and `pardaHead`, `pardaFontPreloads`, the manifest route in both languages, and `public/parda` (icons rendered from `icon.svg`, and TMDB's own logo).
- **Frame on every page:** the solid top mask (wordmark, Home and About, language, theme, Sign in or the account menu), the footer (TMDB's logo and notice, the notice page, the analytics choice) and the phone's tab bar.
- **Pages:** a private placeholder home, the notice page `/app/parda/about` (indexable, in the sitemap: TMDB and JustWatch, playback, players' ads, the four uBlock Origin Lite stores and `#ad-blocker`, takedowns), sign-in and sign-up copied from Taskline's, and Parda's 404 through `/app/parda/$`.
- **Kit:** `TmdbImage`, `PosterCard` (preview on a resting mouse), `BackdropCard`, `EpisodeCard`, `PersonCard`, `Rail` (core) and `Top10Rail`, `RatingBadge`, `CertBadge`, `ProgressBar`, the `Billboard` (visible pause, held on hover and focus, still under reduced motion, three pictures mounted), and a skeleton for each. `tmdb/images.ts` returns the kit's `PardaImage` and gains still and profile sizes.
- **Stories:** "Parda/Kit" (7) and "Parda/Shell" (4), on drawn stand-in pictures (`.storybook/mocks/parda.tsx`, now also the tokens stories' decorator).
- **Tests:** five new flows in `e2e/flows/parda.spec.ts` (the brand and dark default, an explicit light choice, the 404 in the frame, the manifests, the tab bar); the new pages in `e2e/support/pages.ts`; About in `INDEXABLE`.

**Deviations (0233):**
- **The home is a private placeholder.** The header's Home link needs a route, and its billboard and rails come with Task 62's data. Task 62 makes it indexable and adds it to the sitemap.
- **One frame for sign-in and sign-up too,** not an auth frame with a picture panel like Taskline's.
- **The Top 10's rank sits under each poster,** because big numerals beside posters imitate a known service (12.6).
- **`/app/parda/$`** is a route the plan didn't list: without it the site's 404 answered.

**Numbers:** entry 272.5 of 275 kB (271.4 before). Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, build-storybook, the route-SEO, e2e-pages, strip-marker, sitemap, message-usage, layout, TMDB, token and section-brand tests, the Parda stories in en/light and ne/dark (30 of 30), and `e2e/flows/parda.spec.ts` with the review of every `/app/parda` and `/admin/parda` page (85 of 85). The full suites wait for Task 70.

**Left for the owner:** nothing.

### Task 62: Home and hubs (done)

**Done** (decision 0234; the guide's "Home and hubs").

**What changed:**
- **Pages:** `/app/parda` and `/app/parda/$hub` (movies, series, anime), indexable, in the sitemap (`PARDA_SITEMAP`), with JSON-LD and the first billboard picture preloaded per width. Rails come from `src/server/parda/catalog/rails.ts`: Top 10 today, trending, popular, top rated, coming soon or on the air, and genre rails; anime has aired today, new this season, popular, top rated, films and four keyword rails (Tokyo's dates).
- **Loading:** `getPardaHub` returns the billboard (5 titles with their details) and the first two rails; the loader starts `getPardaRail` for the rest, which stream behind skeletons of their exact size. A rail TMDB can't answer says "couldn't load" in place.
- **Catalogue gate:** `withPardaCatalog` (`src/middleware/parda.ts`) and `src/functions/parda/catalog.ts` (`PARDA_PUBLIC_FUNCTIONS` in the guard test); anonymous HTTP calls limited per IP. Lean answers: image paths plus one `imageBase`, overviews cut, labels named on the client.
- **Title page stub** `/app/parda/$type/$id` (the owner's choice, so cards and the billboard's *Details* have a target): backdrop, tagline, title, facts, overview; private.
- **Nav:** Movies, Series and Anime in the top mask and the tab bar.
- **Kit fixes:** captions have one height (two title lines, one detail line), so skeletons match their cards; `Rail`'s heading row is `min-h-8`; numbers and dates go through `formatNumber`/`formatDate` (raw `Intl.NumberFormat("ne")` broke hydration in Chrome).
- **Fixtures:** named by path plus picking parameters (`fixtureName`), every rail and each billboard's details recorded, details trimmed, one line per file: 96 files, 1.5 MB.
- **Tests:** hubs, streaming, takedowns in rails and billboard, TMDB down, unknown rails, the title page (server); mixed lists, the anime season, fixture names (unit); three e2e flows; the review of the hubs and a title.

**Deviations (0234):**
- **The title page stub** belongs to Task 63, which replaces it and makes it indexable.
- **Genre rails don't link to Discover yet:** Discover is Task 66, which adds the links.
- **No kids' cap yet:** profiles arrive in Task 64, so `withPardaCatalog` passes no cap.
- **No "Parda/Home" story:** the page reads its route and queries; the e2e review covers it in every width, language and theme. The shell stories show the unconfigured screen instead of the old placeholder.

**Numbers:** entry 274.3 of 275 kB (272.5 before): three routes and the hub heads. Task 63's routes need room; consider trimming or raising the budget there, with a decision. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test` (138 files, 1,306 tests), the Parda and rail stories in en/light and ne/dark (56 of 56), build-storybook, `e2e/flows/parda.spec.ts` (16 of 16) and the review of every `/app/parda` and `/admin/parda` page (120 of 120). The full suites wait for Task 70.

**Left for the owner:** nothing (no migration).

### Task 63: Title, credits, person and collection pages (done)

**Done** (decision 0235; the guide's "A title's pages").

**What changed:**
- **Pages:** `/app/parda/{movie|series}/{id}-{slug}` (the stub replaced, now `$type/$id/index.tsx`), `…/credits`, `/app/parda/person/$id` and `/app/parda/collection/$id`, all indexable, in `INDEXABLE` and `CONTENT_TITLED`, with JSON-LD (`Movie`/`TVSeries`, `WebPage`, `Person`, `CollectionPage`), the 1280 backdrop as og image and the hero preloaded. A missing or wrong slug is a 301; the slug comes from the English title (`features/parda/slug.ts`) and every card links with it.
- **Title page, in the plan's order:** hero (backdrop, tagline, poster, logo in dark or title, year · certificate · runtime or seasons · ★ (votes) · genres, status and next episode), actions (Play loads the first enabled source in the hero's box, Trailer in a YouTube-nocookie dialog, Share), overview, episodes (`?season` through `SearchLink`, specials last; 30 episodes a page with `?page`; Upcoming marks; a "New episode" banner; a sheet per episode from `?episode` with guest stars, directors and writers), cast rail and the credits page by department, key crew, details (dates, original title and language, spoken languages, networks, companies, countries, budget and box office, certificates by country, alternative titles, keywords), where to watch legally with JustWatch's credit, videos, a gallery the arrow keys browse, the franchise banner, More like this, Similar, collapsed reviews and links out.
- **Person:** biography, known for (most voted, no talk shows), filmography by department and year, links. **Collection:** its films in release order.
- **"Surprise me":** `/app/parda/surprise?from=`, a redirect to a random title from the page's popular and top rated lists, linked beside the billboard's *Details* (never preloaded).
- **Server:** `catalog/requests.ts` (shared with the recorder), richer `mapDetails` with `fillInDetails`, `tmdb/pages.ts` (season, credits, person, collection), `catalog/title-page.ts`, `catalog/people.ts`, `catalog/sitemap.ts` (top 250 of each media type from `pd_title`, minus takedowns, in `SITEMAP_SOURCES`), and five more functions in `src/functions/parda/catalog.ts` (guard list and Storybook mock updated). Takedowns apply to recommendations, similar, filmographies and collections; a blocked title's season and credits are 404s.
- **Fixtures:** re-recorded with the new appends, each recorded title's full credits and first season, three actors and the collection: 160 files, 3.4 MB. `pardaFixturePath` gives the review a page of each kind.
- **Tests:** `tests/server/parda-title.test.ts` (sections, the player and the kill switch, Nepali names and fill-in, takedowns everywhere, season paging and failure, credits, person, collection, Surprise me, the sitemap), `tests/unit/parda-slug.test.ts`, seven new flows in `e2e/flows/parda.spec.ts`, and the review of a movie, a series, credits, a person and a collection.

**Deviations (0235):**
- **My List, ♥, Like, Mark watched, season progress and watched bars aren't shown** until their tables exist (Tasks 64 and 67).
- **Keywords aren't links** until Discover (Task 66).
- **Play is a facade in the hero,** not a link: the watch page is Task 64.
- **The entry budget is 280 kB** (was 275).

**Numbers:** entry 275.9 of 280 kB (274.3 before). Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test` (140 files, 1,324 tests), the Parda and rail stories in en/light and ne/dark (56 of 56), build-storybook, `e2e/flows/parda.spec.ts` (23 of 23) and the review of every `/app/parda` and `/admin/parda` page (168 of 168). The full suites wait for Task 70.

**Left for the owner:** nothing (no migration).

### Task 64: The player, progress and Continue watching (done)

**Done** (decision 0236; the guide's "Watching and progress").

**What changed:**
- **Watch page** `/app/parda/watch/{movie|series}/{id}-{slug}` (`?s=&e=`), noindex: every enabled source filled except `{start}`, in the `ok` and `slow` orders (seed order until Task 65a), picked on mount for the connection and the stored server (`pd_server`); fallback to another CDN group on `failed` or the 15 s deadline (needs-click: from the first click); "Trying Server 3…", then "Not available right now" with the trailer and *Report*; the server menu (Auto first; a switch starts 30 s earlier); the stuttering toast; the click shield and Parda's controls (play, pause, seek, full screen, *Player menu*); the redirect guard; Up next (10 s countdown, Cancel, the profile's autoplay); the episodes sheet; shortcuts N, P, E, T, Esc, K; theater mode; *Report a problem* (rate limited, `ads` among its kinds); the *Install uBlock Origin Lite* hint.
- **Progress:** saved from the first moving position, every 15 s, on pause, end, switch and `pagehide` (keepalive), throttled inside the upsert; `pd_play` per playback. "You were at…" for players that keep their own memory. Without a session, the browser keeps it (`pd_progress`, 50 entries) and it's imported when one starts.
- **Continue watching** on the home (the server's for a session, the browser's otherwise, its space kept by the `pd_local` cookie), with *Remove*; on the title page Play says *Resume · 23 min left*, *Next: S2 E6* or *Rewatch*, with the movie's bar, episode and season bars and marks (episode, season, series).
- **Tables** `pd_profile`, `pd_progress`, `pd_continue_state`, `pd_play`, `pd_report` (migration `0029_parda_player`, which also puts Servers 1–2 and 3–4 in two CDN groups). **Middleware** `requirePardaViewer` (default profile `on conflict do nothing`, the `pd_profile` cookie) and `withPardaServices`; `withPardaCatalog` caps a kids' profile.
- **Guests:** `guest_scope` in `startGuest` (`GuestData.section`, `guestOwnersFor`), Parda's `GUEST_DATA` entry (no samples; the claim merges profiles), the banner with the deletion date. A mark, *Remove* or *Rewatch* starts a Parda guest; watching doesn't.
- **Tests:** `tests/unit/parda-library.test.ts` (the rules, the machine, `blockerStore` for each browser), `tests/server/parda-library.test.ts` (profiles, the throttle, started and finished, next across seasons, marks, *Remove*, *Rewatch*, import, the watch page, plays, reports, claim merge, scoped seeding), `tests/server/parda-access.test.ts` (the library's matrix), the guard test's `PARDA_FUNCTIONS`, nine e2e flows and the review of the watch page.

**Deviations (0236):**
- **The rules live in `src/features/parda/library/progress.ts`,** isomorphic, because the browser applies them to its own progress.
- **Watching never starts a guest:** library actions do; progress without a session stays in the browser.
- **No volume control:** the `parda` protocol has no volume command.
- **"A needs-click source with no click → no fallback"** is a unit test: no seeded source needs a click, and a changed row reaches the server only after the 30 s cache.
- **Checked against the placeholder only:** the click shield, the redirect guard and resume wait for the real provider (0228).

**Numbers:** entry 276.6 of 280 kB (275.9 before). `pnpm test` 143 files, 1,377 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, the Parda and rail stories in en/light and ne/dark (30 of 30), build-storybook, `e2e/flows/parda.spec.ts` with the review of every `/app/parda` and `/admin/parda` page (225 of 225). The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0029_parda_player`).

### Task 65: Admin I, control (done)

**Done** (decision 0237; the guide's "Controls and the admin").

**What changed:**
- **Sources** `/admin/parda/sources` (`/new`, `/$id`): every field of 12.5 in the CRUD standard, server field errors for templates and origins (`sourceFieldProblems`), enable, disable, pin and delete as row actions, the dnd-kit reorder dialog, open and ads reports per row, "Test in the player lab" (`?source=`), a sandbox warning, and the kill switch above the list. A new source starts disabled.
- **Takedowns** `/admin/parda/titles` (`/new`): block by type, TMDB id and reason (named from `pd_title`), search, unblock. One per title: `pd_blocked_title_unique` (migration `0030_parda_admin`).
- **Reports** `/admin/parda/reports`: open first, filters for status, kind, source and text, resolve, dismiss and reopen, resolve and dismiss in bulk (`CrudListPage` gained `bulkActions` and `notice`).
- **Settings** `/admin/parda/settings`: the kill switch (confirmed), region, kids' cap, players' languages, banner, purge. The banner now shows under Parda's top mask (`getPardaBanner`), and `languages` decides `{lang}` (`playerLanguage`).
- **Every write** is audited (`parda.*`), uses the row's integer version where a form saves, and clears the controls' 30 s cache in that process (`controls.invalidate()`).
- **Permissions, sections, commands:** four admin sections, "New Parda source" and "Block a title" in the palette; read with `parda:read`, change with `parda:configure` (sources, settings) or `parda:moderate` (takedowns, reports).
- **Tests:** `tests/server/parda-admin.test.ts` (13: field errors, versions, state, order, delete keeps plays and reports, takedowns, reports, settings, the kill switch and purge), the guard test's four files and `getPardaBanner`, the "Parda/Admin" stories, seven admin pages in the review, and four e2e flows (a source frames, then leaves the switcher and the CSP when disabled, then is deleted; a takedown is a 404 and leaves the home's rails, then comes back; a report resolved in bulk leaves the open queue; the banner shows and hides).

**Deviations (0237):**
- **No seeded disabled rows:** the seed is Servers 1 to 4, enabled (0228).
- **"Old `pd_play` rows remain with a null source"** is checked on PGlite: the e2e source is an https origin that doesn't exist, so nothing plays from it.
- **Takedowns leave rails, pages and the sitemap;** search and discover come with Task 66, through the same service.
- **The source order setting** (`auto` or `manual`) stays with Task 65a.

**Numbers:** entry 278.7 of 280 kB (276.6 before): nine routes. Tasks 65a onward need room; consider trimming route options or raising the budget, with a decision. `pnpm test` 144 files, 1,394 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, `pnpm test:storybook` (536 of 536), build-storybook, `e2e/flows/parda.spec.ts` with the review of every `/app/parda` and `/admin/parda` page (313 of 313). The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0030_parda_admin`; it fails if a title is already blocked twice, which no screen could do before).

### Task 65a: Source ranking (done)

**Done** (decision 0238; the guide's "Ranking").

**What changed:**
- **Rollup:** the daily job's second step (`player/stats.ts`) rolls the last 7 days of `pd_play` up per source and band (party plays out) with the probe's runs into `pd_source_stat`, and scores each source (`player/ranking.ts`, the plan's weights unchanged). Rollups, probes and spent failures older than 35 days are pruned.
- **At click:** the watch page orders from the latest scores and the rows as they are: pinned first, then by score (an unscored row keeps its seed slot) or the admin's order; `slow` puts adaptive sources first; sources failing on this title go last; 5% of plays start on a source short of data once another has some. Deadlines come from the p90 start, the server menu's quality from the admin or the probe.
- **Per-title failures:** `pd_source_title_fail`, written when a playback turns failed, with its own rate limit; a failure from a second client within 24 h sends the source last for that title for 24 h.
- **Probe:** `GET`/`POST /api/parda/probe` (`PARDA_PROBE_SECRET`, a 404 without it), `scripts/probe-sources.ts` (`pnpm parda:probe`), `.github/workflows/parda-probe.yml` (daily, 01:40 UTC, skipped without the `PARDA_PROBE_URL` variable), `pd_source_probe`.
- **Admin:** the order's mode beside the kill switch (`setPardaSourceOrder`, audited); the sources page's rank, score, plays, failure rate, median start, stalls, quality, popups and last probe; the form's adaptive flag and top quality default to "From the probe" (`pd_source.adaptive` nullable, `pd_source.quality` new; migration `0031_parda_ranking`).
- **Tests:** `tests/unit/parda-ranking.test.ts` (each factor and floor, neutral values, under 20 plays, the seed fallback, the 12.4 table ranks Vidy first, pins, manual, slow, skips, exploration), `tests/unit/parda-probe.test.ts`, `tests/server/parda-ranking.test.ts` (the rollup, the skip and its 24 h, one client, pinned and manual orders, slow, deadlines, exploration, the probe route, the admin's view), the guard test's `setPardaSourceOrder`, and four e2e flows (the probe route; automatic vs manual order; a slow connection on an adaptive source; a title's failing source tried last).

**Deviations (0238):**
- **Orders aren't stored,** only scores, so pins and the mode apply at once.
- **One client can't hide a source:** the second failure must come from someone else, besides the rate limit.
- **Skipped sources go last** instead of leaving the order.
- **The probe measured only the placeholder** (start time; no video, so no quality, ladder, popups or hosts). It needs the real provider, and its Actions minutes are checked after its first runs.
- **E2E sets standings through the harness;** the rollup is covered on PGlite.
- **Found on the way:** `SPECS.parda` in `scripts/strip-demo.ts` didn't list Tasks 64 and 65's tests (`parda-library`, `parda-access`, `parda-admin`); it does now.

**Numbers:** entry 278.7 of 280 kB (unchanged: no new routes). `pnpm test` 147 files, 1,436 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, `pnpm test:storybook` (536 of 536), build-storybook, `e2e/flows/parda.spec.ts` (41 of 41) and the review of every `/app/parda` and `/admin/parda` page (276 of 276). The full suites wait for Task 70.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0031_parda_ranking`).
- To run the probe: set `PARDA_PROBE_SECRET` in Vercel and in the repo's Actions secrets, and the Actions variable `PARDA_PROBE_URL`; after the first runs, check the Actions minutes (deployment.md).

### Task 66: Search and discover (done)

**Done** (decision 0239; the guide's "Search and Discover").

**What changed:**
- **Overlay:** the top mask's Search (a link to the page without JavaScript), Ctrl/⌘ K and `/` open a lazy cmdk overlay: recent searches, recently viewed and trending when empty; TMDB's multi search after a 250 ms pause, with "See all results" first, titles and people; arrow keys and Enter.
- **Search page** `/app/parda/search` (noindex): All / Movies / Series / People, 20 a page up to 500, a GET form that searches on submit; for nothing found, tips, Discover and trending. `pd_search_stat` (migration `0032_parda_search`) counts a search the page really showed (page 1, all kinds, not a preload), per UTC day and normalized query, with no user or IP.
- **Discover** `/app/parda/discover` (indexable, in the sitemap): `FilterBar` with type, genres, years, score, runtime, language, a series' status, network or studio, sort; chips; the 500-page cap; `?keyword=` named from TMDB. Pure requests in `catalog/discover-requests.ts`, with vote floors for score and date sorts.
- **Links:** Discover in the top mask and the tab bar (About moves to the footer on phones; About and the language show in the top mask from `lg`), genre, language and keyword rails' "See all", a title's keywords.
- **Limits:** a search without a session has its own per-IP limit (150 per 5 minutes, page loads included); over it, the page and the overlay say so.
- **Server:** `tmdb/search.ts`, `searchCatalog` and `keywordName` in `catalog/service.ts` (takedowns), `catalog/search.ts`, `catalog/discover.ts`, `src/functions/parda/search.ts` (guard list and Storybook mock).
- **Fixtures:** re-recorded with search, Discover's samples, the first search hit's title, a keyword and two spare billboard titles: 224 files, 4.6 MB.
- **Tests:** `tests/unit/parda-discover.test.ts` (the URL contract, every filter's TMDB parameters, floors, type-only filters, rails' Discover), `tests/server/parda-search.test.ts` (tabs, nothing found, TMDB failing, Nepali fill-in, takedowns in the page and the overlay, the statistics, Discover's samples, keywords, rails' "See all"), the "Parda/Search" story, seven e2e flows (the overlay and Enter, a hit and recently viewed, nothing found, the page without JavaScript, Discover's filters and chips, a keyword and a rail's "See all") and six pages in the review.

**Deviations (0239):**
- **The kids' cap doesn't filter search or Discover yet:** kids' profiles arrive with Task 67, which applies the cap everywhere.
- **About left the phone's tab bar** for Discover.
- **`pd_search_stat` isn't pruned yet:** Task 69 reads and prunes it.

**Numbers:** entry 279.9 of 280 kB (278.7 before): two routes and Discover's contract. The next task with a route must trim route options or raise the budget, with a decision. `pnpm test` 149 files, 1,462 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, `pnpm test:storybook` (538 of 538), build-storybook, `e2e/flows/parda.spec.ts` (46 passed, 1 flaky: "marking a season watched", which passed on retry) and the review of every `/app/parda` page (252 of 252). The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0032_parda_search`).

### Task 67: Library and profiles (done)

**Done** (decision 0240; the guide's "The library and profiles").

**What changed:**
- **Tables** (migration `0033_parda_library`): `pd_list_item` (My List and ♥), `pd_favourite_person`, `pd_rating`, `pd_account` (the digest opt-in), `pd_title.certification_checked_at`.
- **Library** `/app/parda/library/{list,favourites,continue,history}` (noindex): My List and ♥ with type and order links and 24 a page, favourite people, Continue watching as a grid, History by day with *Remove* per title and day and *Clear history* (confirmed). Saving writes the title's snapshot to `pd_title`, so lists sort without TMDB.
- **Buttons:** + My List on every poster (`PosterCard`'s new `action`), My List, ♥, Like and Not for me in the title hero, ♥ on a person's page, My List and ♥ in the player's bar. The layout loads the profile's saved keys for a session; without one, the first press starts a Parda guest.
- **Home:** "Because you liked …" and "New from people you love", awaited for a session. **Nav:** My List in the top mask from `lg` (About from `xl`) and in the tab bar; the account menu shows the profile's picture and links My List and Profiles.
- **Profiles** `/app/parda/profiles` (noindex): the picker, add, edit and delete (at most five; the default is never a kids' one), eight drawn pictures, kids with a cap, region (Automatic or a TMDB region), players' language, autoplay, PIN locks (scrypt, five tries per 15 minutes, the cookie carries an HMAC proof), the email digest for accounts. A kids' profile can only switch; a locked profile is changed only from inside it. Switching reloads Parda.
- **Kids' cap** in `catalog/service.ts`: capped discover queries with exact US certificates for lists TMDB can filter (`kids-requests.ts`), `pd_title`'s certificates for the rest (the daily job fills 400 a run), a 404 over the cap. The cap left the cache key.
- **Region:** the profile's, else `x-vercel-ip-country` when TMDB has it, else the admin's. **Players' language:** the profile's when the admin lists it.
- **Guests:** the claim merges My List, ♥, people and likes.
- **Fixtures:** a kids' home (16 files, `pnpm tmdb:record --kids`).
- **Tests:** `tests/unit/parda-kids.test.ts`, `tests/server/parda-saved.test.ts`, `tests/server/parda-profiles.test.ts`, the access matrix's nine library rows and a profiles matrix, the guard test's sixteen functions, the "Parda/Library" stories, three e2e flows (My List and ♥ to the library; History; a kids' profile and a PIN) and seven library and profiles pages in the review.

**Deviations (0240):**
- **The PIN locks a profile,** not a kids' profile's exit: locking the parents' profiles keeps a kid in theirs.
- **No automatic "Who's watching?":** the picker is linked from the account menu.
- **Signed out, the library says how it starts;** the browser's own progress stays on the home's rail.
- **The e2e kids' home has no billboard or Top 10:** both are the mixed trending list, filtered through certificates the harness never fills.
- **The digest is the opt-in only;** Task 68 sends it.
- **The entry budget is 285 kB** (was 280).

**Found on the way:** the flows that start a guest with their first click clicked before hydration (Task 64's "marking a season watched" was flaky for that reason); they wait for the network to settle now. The title hero's actions crushed its facts at 768 px with four more buttons; they sit under the title until `xl`.

**Numbers:** entry 280.8 of 285 kB (279.9 before). `pnpm test` 152 files, 1,512 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, `pnpm test:storybook` (544 of 544), build-storybook, `e2e/flows/parda.spec.ts` (50 of 50) and the review of every `/app/parda` page (336 of 336). The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0033_parda_library`). The daily job fills the kids' certificates over its next three runs; until then a kids' profile sees TMDB-filtered rails but few search hits.

### Task 68: Schedule and new-episode alerts (done)

**Done** (decision 0241; the guide's "Schedule and alerts").

**What changed:**
- **Following:** a series in My List or ♥, or played or marked in the last six months. No Follow button.
- **Tables** (migration `0034_parda_alerts`): `pd_follow_state` (per series), `pd_notification` (per profile, a season's range), `pd_account.locale` (the digest's language).
- **The daily job's new steps:** the new-episode check (`notify/check.ts`: each followed series once a day, an ended one weekly, at most 1,500 a run, seven at a time under 35 requests a second, stopping after ten failures in a row; the first check only records where a series is; the alerts in the transaction that moves the state, minus a profile that already finished the range and a kids' profile its cap refuses), then the digest (`notify/digest.ts`, after the commits: per account that chose it, the week's unread alerts, in its language, claimed before sending, `parda-digest` in `parda-emails.tsx`). Pruning: states unchecked for 60 days, alerts over 90 days.
- **Bell** in the top mask for a session (the layout loads it): the latest 30 alerts, the unread count, opening marks read, an alert opens the watch page at its first new episode, the footer leads to the schedule.
- **New episodes** rail on the home (part of `getPardaForYou`): each series once until its range's last episode is finished.
- **Schedule** `/app/parda/schedule` (noindex): followed series for 14 days (next episode and that season's dates, through the catalogue), anime airing for 7 (`getPardaAnimeWeek`, open to everyone), by day from today in `x-vercel-ip-timezone` (else `APP_TIME_ZONE`). Linked from the account menu, the bell and the footer.
- **Functions:** `src/functions/parda/alerts.ts` (`getPardaInbox`, `markPardaInboxRead`, `getPardaFollowing`; the access matrix's alerts rows) and `src/functions/parda/schedule.ts` (`PARDA_PUBLIC_FUNCTIONS`), each with its Storybook mock. `setPardaDigest` takes the page's locale.
- **Tests:** `tests/unit/parda-alerts.test.ts` (what's new, due, pacing, the days, the labels), `tests/server/parda-alerts.test.ts` (baseline, followers by list, ♥ and progress, whole seasons, who already watched, takedowns, caps, TMDB gone or down, the job, the digest once and in its language, failures handed back, the bell, the rail, both halves of the schedule, the zone), the access matrix, two e2e flows (the bell, its watch link, the rail and the schedule for a guest; a visitor's schedule) with `POST /e2e/parda-alert`, and the schedule in the review (signed out and as the viewer).

**Deviations (0241):**
- **"Followed" is defined here,** with no Follow button.
- **The check's state is per series,** not per profile: one TMDB call per series.
- **The schedule reads TMDB through the cache at page load,** not `pd_follow_state`, so a series followed today shows today.
- **The e2e schedule has no anime:** the week's list shares the "Airing today" recording, and its titles' details aren't recorded; PGlite tests patch the airing data.

**Numbers:** entry 281.2 of 285 kB (280.8 before). `pnpm test` 154 files, 1,546 tests. Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, the build and the bundle check, `pnpm test`, `pnpm test:storybook` (542 of 544: "Parda/Search › Overlay" timed out in both passes under load with the story still loading, and passed alone with the shell and library stories, 16 of 16), build-storybook, `e2e/flows/parda.spec.ts` with the review of every `/app/parda` and `/admin/parda` page (508 of 508). Screenshots of the bell, the rail and the schedule at 390 and 1280, en and ne, dark and light, showed one redundant line, fixed. The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0034_parda_alerts`). The digest needs Resend configured in production (it is for the auth emails already). The first daily run only records where each followed series is; alerts start the day after.

### Task 69: Admin II, overview and curation (done)

**Done** (decision 0242; the guide's "Curation and the overview").

**What changed:**
- **Tables** (migration `0035_parda_curation`): `pd_billboard`, `pd_collection`, `pd_collection_item`, `pd_rail`, `pd_daily_stat`, and `pd_play.viewer_key`.
- **Overview** `/admin/parda` (`?range=today|7d|30d`): plays in each window, open reports, unique viewers a day, watch time, the failure rate, plays without an account, a 30-day chart by kind of viewer, top titles, top and zero-result searches, and each server's failures.
- **Daily job:** `player/daily.ts` rolls days up into `pd_daily_stat` (a missed run fills in) and deletes `pd_play` and `pd_search_stat` after 90 days.
- **Billboard** `/admin/parda/billboard` (`/new`, `/$id`): a TMDB title picker, the page, order, dates and tagline in en/ne. Live slots lead the page's billboard and its rail fills the rest.
- **Collections** `/admin/parda/collections` (`/new`, `/$id`): en/ne name and description, slug, up to 50 ordered titles, published. Shown at `/app/parda/c/$slug` (indexable, in the sitemap) and as rails.
- **Layout** `/admin/parda/layout`: each page's rails and published collections, reordered with dnd-kit, each with a switch.
- **Functions:** `src/functions/parda-admin/overview.ts` and `curation.ts` (`parda:read`, `parda:curate`), `getPardaCurated` (`PARDA_PUBLIC_FUNCTIONS`), each with its Storybook mock. Eight audit actions, three targets, four sections and two commands.
- **Tests:** `tests/server/parda-curation.test.ts` (slots, dates, takedowns and caps, order, versions, collections, slugs, the sitemap, layouts, the picker, the rollup, the prune, the overview), three e2e flows with `POST /e2e/parda-curated` and `/e2e/parda-plays`, four stories, and the review of the nine new pages.

**Deviations (0242):**
- **Unique viewers are per day:** `pd_play` holds no identity, so `viewer_key` changes each UTC day; 7 and 30 days show the average per day.
- **`pd_rail` isn't seeded:** no rows means the config's order, and a rail added in code joins at the end.
- **"Curation" is two pages,** billboard and collections.
- **Server failure rate is a table with meters,** not a chart: one server drew a page-wide block, and a rate means little without its plays beside it.
- **Added:** a collection's optional description, and a slot's page.

**Numbers:** entry 283.4 of 285 kB (281.2 before). Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, db:check, the build and the bundle check, build-storybook, 18 test files (312 tests), the `Parda/Admin` stories in en/light and ne/dark (16 of 16), `e2e/flows/parda.spec.ts` (55 of 55) and the review of the nine new pages (108 of 108). Nine screenshots of 6 pages, in a sample of widths, languages and themes, showed a wrong column heading and an oversized failure chart, both fixed; the `impeccable` critique wasn't run. The `dataviz` validator passes the chart's colours in light; in dark, separation and contrast pass and the lightness band fails on hex values estimated from the shared tokens, which are unchanged. The full suites wait for Task 70.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0035_parda_curation`). Unique viewers count from the first play after that; older plays have no key.

### Task 69a: Watch party (done)

**Done** (decision 0243; the guide's "Watch party").

**What changed:**
- **Service:** Ably, on its free package (200 connections, 200 channels, 6 million messages a month, 50 messages a second per channel; Pusher's has 100 connections). The browser loads `ably/modular` only on the party's page, 38.2 kB gzipped, in its own chunk.
- **Tables** (migration `0036_parda_party`): `pd_party` and `pd_party_member`.
- **Server:** `src/server/parda/party/` (`service.ts`, `repository.ts`, `token.ts`, an Ably JWT minted without a server SDK), eight functions in `src/functions/parda/party.ts` each with its access-matrix row, `getPardaParty` in `watch.ts`, a daily step that ends idle parties and deletes them a week later, and the guest claim.
- **Client:** `src/features/parda/party/`: `sync.ts` (the pure reducer), `clock.ts`, `channel.ts` (`PartyChannel`, the only provider code), `source.ts`, `use-party-room.ts`, `party-page.tsx`, `watch-together.tsx`.
- **Page:** `/app/parda/party/$code` (noindex through the layout), and *Watch together* on the watch page's bar.
- **Shared with the watch page:** `player/player-chrome.tsx` (`ShieldControls`, `playerBox`), `player/report.ts`, `player/redirect-guard.ts`.
- **Stand-in:** `e2e/harness/parda-relay.ts`, a WebSocket relay that checks the same tokens, reached through `PARDA_REALTIME_URL`. The placeholder player gained a `rehearse-stall` command, because a cue can't let go of a stall.
- **Tests:** `tests/unit/parda-party.test.ts` (the reducer, the clock, the source), `tests/server/parda-party.test.ts`, the access matrix, ten e2e flows with two browsers, and the review of the party's page.

**Deviations (0243):**
- **`pd_party_member` is new:** the 10-person limit, the longest-present rule and a member id that isn't a user id need a row per member.
- **`PARDA_REALTIME_URL` is new,** for the e2e stand-in only.
- **The kill switch and a takedown reach a room through its next pulse** (at most 30 s, plus the controls' 30 s), not a server-side publish: no server SDK, and it works with the channel down.
- **A room starts by itself only with two or more people:** alone, the host presses *Start now*, because friends may still be on their way.
- **A party starts where the host is** on the watch page, not at 0.
- **`pardaHead`, not `privateHead()`,** as the watch page: the layout already makes it noindex, so `route-seo.test.ts` needs no entry.
- **Everyone with a full-sync source loads the player at *Ready*** and holds it paused; start together loads when the countdown ends.

**Numbers:** entry 283.7 of 285 kB (283.4 before). Run, per the owner's changed-files rule: typecheck, check, knip, i18n:check, db:check, the build and the bundle check, build-storybook, the Parda, guard, env, route-SEO, e2e-pages, strip-marker, CSP and i18n test files (33 files, 536 tests), `e2e/flows/parda.spec.ts` (66 of 66) and the review of the party and watch pages (48 of 48). No story shows these pages, so `test:storybook` wasn't run. Screenshots of the watch page, lobby, live room and waiting state at 390, 768 and 1280 in en and ne, dark and light, showed nothing to fix; the `impeccable` critique wasn't run. The full suites wait for Task 70.

**Not tested:** the real service. No key exists yet, so `connectAbly` and the CSP's Ably hosts have never run; every flow used the stand-in. The token follows Ably's documented JWT format and the SDK's types.

**Left for the owner:**
- Create an Ably account and app, and put its API key in `PARDA_REALTIME_KEY` (local `.env` and Vercel).
- Then open a party in two browsers once, to check the real service.
- Run `pnpm db:migrate` on Neon (`0036_parda_party`).

### Task 70: Wrap-up (done)

The reviews with their fixes, the design record, the measurements and the template matrix (decisions 0244, 0245).

- **Security review** over `6c5c4e5..HEAD`, run by an agent with the `/security-review` brief: the skill itself needs `origin/HEAD`, which this clone lacks. One MEDIUM finding, fixed with tests. With every profile locked and no cookie proof, the fallback handed over the locked default, whose PIN could then be lifted. Now an account keeps one profile without a PIN, and `PardaViewer.opened` says whether the PIN was really entered. Everything else was found sound (0244).
- **Finish review** (`impeccable-finish-reviewer`, 97 screenshots against the contract and the comp): "ship after fixes".
  - **Fixed:**
    - the phone billboard's actions were under the tab bar, so its poster now narrows to the height left;
    - the billboard has Play (when a source can start it) and My list;
    - a lighter scrim that still passes 4.5:1;
    - Nepali titles that showed the original language (TMDB answers that way, so a Nepali title now counts only in Devanagari);
    - yellow kept to its three jobs, square corners, the 404 in Anek, the title at 64 px at 1280, "My list";
    - the placeholder player fits a phone's frame.
  - **Kept:** the logo in dark (0235), the shared kit's empty states and slider.
  - **Left for the owner:** the watch page's lower mask as the comp draws it, and the masks' glide between pages, which was never built.
- **Design record:** `docs/design/parda.md` (`impeccable-documenter`), stripped with the layer.
- **Numbers (0245):**
  - **Library queries:** 0.1–5 ms on 47,680 progress rows, every one on an index; no new index.
  - **JavaScript:** every page 283.5 of 285 kB; Parda's home adds 60.7 kB, a title 70.6, profiles 196.9.
  - **Lighthouse mobile,** behind an HTTP/2 + brotli proxy: home 73–80, a title 80–85, with accessibility 100 and CLS 0. **The ≥ 95 target isn't met:** for an image LCP, Lantern counts all 150 early requests (285 KB JS, 159 KB fonts), so LCP simulates at 3.8–4.6 s against 375 ms observed. The hero is now preloaded first in `<head>` (`preloadHero`).
  - **Tests:** `pnpm test:e2e` 2,598 passed and 1 flaky (`/admin/audit`'s CLS on a loaded machine; not Parda), 37.1 min; after the last change, Parda's flows 66/66 and its review 396/396. `pnpm test` 157 files, 1,653 tests; Storybook 116 files, 552 tests.
- **Template matrix:** CI's template job by hand, in scratch clones with CI's env: all layers, each `--keep-…`, and `--keep-parda --keep-taskline`. It failed at first, since the job hadn't run since Task 59:
  - stripping every layer left an open brace in `e2e/review.spec.ts` (Biome had moved a `// @parda` off its line), so that block now uses `parda:start`/`parda:end`;
  - `--keep-parda` lost Taskline's `ChartColumnIcon`, so Parda's overview has its own icon;
  - `setGuestScope` is tagged `@public`.

  Then all six rows passed, both `new:feature` runs included (0244).
- **Deviations:**
  - `/security-review` ran as an agent with its brief (above).
  - Lighthouse misses its target, recorded rather than chased: what's left is bytes shared with every page, or Anek's preload, both the owner's call.
  - `vitest.config.ts` pre-bundles `react-dom` for the stories: the new `preload` import was found mid-run and reloaded the browser, failing 30 stories.
  - The shared `NotFound` gains `titleClassName`.
  - No migration.
- **For the owner:**
  - Decide on the watch page's lower mask, the masks' glide and the Lighthouse target (0244, 0245).
  - Run `pnpm db:migrate` on Neon: nine migrations are pending there (`pnpm diagnose`).
  - Push, or run the template job, before Part 7.

**Out of scope for Part 6:**
- viewer comments and reviews (TMDB's are shown);
- downloads;
- chat or voice in watch parties;
- title requests;
- proxying or rewriting a player to strip its ads, extracting its stream into our own player, or evading its sandbox check;
- payments and ads of our own;
- native apps.

---

## 13. Part 7: Chaal, a chess app on Lichess (Tasks 71–85, done)

Part 7 adds **Chaal** (चाल, "a move"), a chess product built on the Lichess API. It has its own URL, shell and brand, and is a layer the way Taskline and Parda are (0208).
- **Data and online play:** Lichess (`lichess.org`, the opening explorer, the tablebase).
- **Engine:** Stockfish in the browser, for analysis and offline play.
- **Visitors** use everything public without an account: analysis and the engine, puzzles, TV, broadcasts, players, tournaments and local games. To play online or record anything on Lichess, they connect a Lichess account to their session (a guest's or a member's).
- **The admin** runs features, limits, connections, health and curation from `/admin/chaal`.

Like sections 10–12, **each task can be done in a fresh session that has read nothing else** but CLAUDE.md, section 10.1 and this section. Where a task says "check", check the code or the docs, because versions and the Lichess API move.

**Part 7 starts after Part 6 (Tasks 59–70), when the owner says so.**

### 13.1 How to run a Part 7 task

As 12.1, with these differences:
- **Read:** CLAUDE.md, 10.1, then this whole section 13.
- **e2e:** only for what the task changed, e.g. `pnpm test:e2e e2e/flows/chaal.spec.ts` or the review of `/app/chaal`. Use PowerShell for `--grep /app/...`, because Git Bash rewrites the path. The full `pnpm test:e2e` runs once, in Task 85.
- **Commit:** `feat: Part 7 Task N, <name>`, one commit on `main`, not pushed.
- **"Done" summary:** mark the task in 13.3 and replace its section with a summary (what changed, numbers, deviations, for the owner).
- **Decisions:** numbered from the next free one when the task is written, nothing reserved. The first Part 7 decision records Chaal as a layer at `/app/chaal`, the connect-to-session identity, the token vault and streams through the server (13.5).

### 13.2 Owner's choices (2026-11-03)

| Topic | Choice |
| --- | --- |
| What it is | A full chess app on Lichess: play online, against the Lichess AI, against the local engine and over the board; puzzles; analysis with engine, explorer and tablebase; TV and broadcasts; players and their games; tournaments, teams and studies |
| Where | **A layer of its own like Taskline**, at **`/app/chaal`**, admin at `/admin/chaal`, removable with `pnpm strip-demo` |
| Name | **Chaal**, a working name (the base path lives in `features/chaal/links.ts`) |
| Identity | **Connect Lichess to a session.** Public features need nothing. Connecting (OAuth PKCE) attaches a Lichess account to the session's user, guest or member. A guest's connection and data are claimed on sign-up |
| Engine | **Stockfish (WASM) in a Web Worker,** the single-threaded lite build. GPL-3.0, shipped unmodified as separate files with its licence and source linked, and loaded only when needed |
| Board | **Our own board on Graphite + chess.js** (BSD-2) for the rules. No chessground or chessops (GPL-3.0) |
| Admin | **Admin controls for everything that needs them:** feature switches, limits, OAuth scopes, defaults, connections and blocks, API health, curation, overview |
| Look | **Very good and clean UI/UX:** our own brand on Graphite, board first, quiet chrome. The owner picked "Diagram" in Task 72 (decision 0258). Never imitates Lichess or chess.com |
| Fair play | Lichess's rules are product rules: no engine, cloud eval or explorer for a game the user is playing; one request at a time; attribution and "not affiliated" |
| Git | As Part 5 |

### 13.3 Status

| Task | Name | Effort | Status |
| --- | --- | --- | --- |
| 71 | Foundation: the `chaal` layer, the Lichess client and cache, fixtures and the fake Lichess, connecting (OAuth, vault), spikes | xhigh | Done (decisions 0254–0257) |
| 72 | Design direction: comps (the owner picks), tokens, boards, pieces, sounds | high | Done (decision 0258) |
| 73 | Shell, brand, home, auth pages, settings, about | high | Done (decisions 0259, 0260) |
| 74 | The board kit and the game model | xhigh | Done (decisions 0261, 0262) |
| 75 | Analysis board and the engine | xhigh | Done (decisions 0263, 0264) |
| 76 | Play offline: the computer and over the board | high | Done (decision 0265) |
| 77 | Play online I: streams, challenges, the Lichess AI, the live game | xhigh | Done (decision 0266) |
| 78 | Play online II: quick pairing, correspondence, notifications | high | Done (decision 0267) |
| 79 | Admin I: settings, connections and blocks, API health | high | Done (decision 0268) |
| 80 | Puzzles | high | Done (decisions 0269, 0270) |
| 81 | Players and games | high | Done (decision 0271) |
| 82 | Watch: TV, live games, broadcasts | high | Done (decision 0272) |
| 83 | Community: tournaments, teams, studies | high | Done (decision 0273) |
| 84 | Admin II: overview and curation | high | Done (decision 0274) |
| 85 | Wrap-up: full e2e, accessibility pass, template matrix, finish review | medium | Done (decisions 0275, 0276) |

- **Order is fixed.** The feature switches exist from Task 71, and the admin gets their UI in Task 79, right after online play.
- **Nav links arrive with their routes,** never before.

### 13.4 What exists today (facts the tasks rely on)

**Lichess API** (spec v2.0.178, checked 2026-11-03; check again):
- **OAuth:**
  - PKCE `S256` only; "unregistered and public clients… choose any unique client id".
  - Authorize at `https://lichess.org/oauth`; get the token with `POST /api/token` (form encoded, with the same `client_id` and `redirect_uri` as the authorize request); revoke with `DELETE /api/token` (204).
  - Tokens last about a year, with no refresh. They match `[A-Za-z0-9_]` and can be up to 512 characters long.
  - Lichess: tokens must never be shipped to users.
- **Scopes we use:** `board:play`, `challenge:read`, `challenge:write`, `puzzle:read`, `puzzle:write`, `follow:read`, `follow:write`, `study:read`, `study:write`, `team:read`, `team:write`, `tournament:write`, `preference:read`.
- **Limits:** "Only make one request at a time". On a 429, wait a minute (sometimes longer). Documented endpoints send `Access-Control-Allow-Origin: *`.
- **Streams (ndjson):**
  - `/api/stream/event`:
    - an empty line every 7 s;
    - on open it sends all current challenges and games;
    - **only one per token**: opening another closes the previous one.
  - `/api/board/game/stream/{id}`: `gameFull` first, then `gameState`, `chatLine` and `opponentGone`. It closes when the game ends.
  - Public: `/api/stream/game/{id}`, `/api/tv/feed` and `/api/tv/{channel}/feed`.
  - `/api/board/seek`:
    - sends empty lines until the seek is accepted;
    - disconnecting cancels the seek;
    - open the event stream first.
  - Broadcast rounds are PGN streams: `/api/stream/broadcast/round/{id}.pgn`.
- **Board API:**
  - normal accounts; "Engine assistance, or any kind of outside help, is forbidden";
  - **Rapid, Classical and Correspondence only**. Blitz is allowed for direct challenges, AI games and bulk pairing; bullet is not allowed at all;
  - seeks take `time` 0–180 min plus `increment` 0–180 s, or `days` 1/2/3/5/7/10/14;
  - moves: `POST /api/board/game/{id}/move/{uci}` (`offeringDraw`), plus `draw/{accept}`, `takeback/{accept}`, `resign`, `abort`, `claim-victory`, `claim-draw`, `berserk` and chat.
- **Challenges** (checked in Task 77, decision 0266): a real-time challenge to a player expires after 20 s unless the request stays open (`keepAliveStream`, then `{"done": …}`); a correspondence one waits. `POST /api/challenge/open` makes a link any two players can join, and `accept?color=` joins it as a side. Decline reasons: `generic`, `later`, `tooFast`, `tooSlow`, `timeControl`, `rated`, `casual` (and four for variants and bots). Clock starts are 0, 15, 30, 45, 60, 90 s or whole minutes to 3 h, increments 0–60 s. An ongoing game's export is delayed 3–60 s, so a game's first paint reads the Board API stream's first line.
- **Lichess AI:** `POST /api/challenge/ai` with level 1–8, a clock of 0–10800 s plus 0–60 s increment (or `days`), colour and fen. The game arrives on the event stream.
- **Puzzles** are public domain:
  - `daily` and `{id}`;
  - `next` (`angle`, `difficulty` easiest…hardest, `color`; it returns only unseen puzzles when authenticated, and is not for mass download);
  - `batch/{angle}`: GET with `nb` 1–50, and POST to submit solutions (`puzzle:write`);
  - `dashboard/{days}`, `replay/{days}/{theme}` and `activity` (`puzzle:read`).
  - Checked in Task 80 (decision 0269): a batch's puzzles carry no FEN (the daily one has `fen` and `lastMove`), so the game's PGN is replayed to the puzzle's position; `color` works only with `nb=1`; the POST takes JSON `{ solutions: [{ id, win, rated }] }` and, with `nb`, answers the next batch too; a replay with nothing left is a 404.
- **Analysis:**
  - `GET /api/cloud-eval`: cached positions only, `multiPv` up to 5, 404 when not cached; "a few positions here and there";
  - the explorer at `explorer.lichess.org` (`/masters`, `/lichess`, and `/player`, which is ndjson) **needs a token**: any token, no scope; 401 without one (checked in Task 71, decision 0257), so visitors use `LICHESS_APP_TOKEN`;
  - the tablebase at `tablebase.lichess.org/standard`.
- **Tournaments:**
  - `GET /api/tournament` is public; join and withdraw need `tournament:write`; the games export is public (20 games/s without a token);
  - Swiss tournaments are listed through `/api/team/{id}/swiss`.
- **Checked in Task 71** (decision 0257, details in [chaal.md](guides/chaal.md), "Spikes"):
  - streams through Nitro are unbuffered; Vercel stops a function after 300 s on Hobby (up to 800 s on Pro), so the stream route closes at 270 s;
  - the explorer needs a token (above);
  - every public stream answers `access-control-allow-origin: *`, and preflights allow `Authorization`;
  - the TV feed sends `featured` then `fen` lines; a spectated game sends every position so far before the live ones; a broadcast round streams PGN with `[%eval]` and `[%clk]`.
- **Still not checked on Lichess itself** (they need a live account; left for the owner, decisions 0266 and 0267): Board API seeks and their rating range, `/api/account/playing` and berserk (Task 78), the kept-open challenge's first line (both shapes are read), joining one's own open challenge with `color`, chat and the claims after an opponent leaves. Task 77 built them against the spec and the fake Lichess. There's no Board API rematch: "Play again" starts a new challenge.

**The repo** (as of Part 5; check after Part 6):
- **CSP:**
  - built by `src/lib/http/csp.ts` (`buildCsp`) and applied by `src/middleware/security-headers.ts` to `text/html` responses in production only;
  - `script-src` uses a nonce plus `'strict-dynamic'`; `style-src` is `'self' 'unsafe-inline'`; `connect-src` is `'self'` plus Sentry, PostHog and Cloudinary;
  - no `worker-src`, no `'wasm-unsafe-eval'`;
  - Part 6 adds `embedOrigins`, read in `.server()`;
  - COOP `same-origin` comes from routeRules (`vite.config.ts`). There's no COEP, so no `SharedArrayBuffer`: single-threaded Stockfish.
- **Auth:**
  - Better Auth 1.7 (`src/server/auth/auth.ts`): admin, emailOTP, twoFactor, anonymous (`onLinkAccount: linkGuest`), and Google;
  - no `genericOAuth`;
  - no app-level encryption helper.
- **Outbound HTTP:**
  - clients take `fetcher = fetch` (`createCloudinary`);
  - Part 6 adds `createTmdb` (8 s timeout, retries, 429), an LRU cache (`src/server/parda/tmdb/cache.ts`), `UPSTREAM_UNAVAILABLE`, `guest_scope`, `SectionBrand.id`/`data-section`, and an e2e stand-in server (`e2e/harness/tmdb.ts`).
- **Not in `src` before Part 7:** no SSE, ndjson or streaming code, no Web Worker, no WASM (Task 71 added the streams, Task 75 the engine's worker). Nitro routes are registered in `vite.config.ts` (`nitro({ routes })`, `defineHandler`).
- **To reuse:**
  - the dnd-kit model in `src/features/taskline/calendar/calendar.tsx` (`useDraggable`, `useDroppable`, `Accessibility.configure`);
  - `enforceRateLimit` (`src/server/http/rate-limit.ts`);
  - env in `src/server/env.ts`, plus the dev-offline `OFF` list, `tests/setup/env.ts`, the harness `APP_ENV` regex and `tests/unit/env.test.ts`.
- **Bundle:** the entry was 283.7 kB after Part 6, 284.4 after Tasks 71 and 72, 286.3 after Task 73, 286.9 after Task 75, 287.7 after Task 76, 288.5 after Task 77, 288.6 after Task 78, 289.9 after Task 79, 290.5 after Task 80, 291.4 after Task 81 and 292.9 after Task 82 (built as CI builds, without Sentry or PostHog keys); each route definition adds about 0.3 kB (0217). Task 73 raised the budget to 290 kB for Part 7's routes (0260), and Task 80 to 295 kB for Tasks 80–84's (0270); Task 85 measures and trims.

### 13.5 Architecture (every task follows it)

**Paths:**

| Part | Path |
| --- | --- |
| Routes | `src/routes/_chaal/route.tsx` (pathless layout: `staticData: { brand: CHAAL_BRAND }`, `chaalHead`, its own 404) and `src/routes/_chaal/app/chaal/**`; admin at `src/routes/_admin/admin/chaal/**` |
| Feature | `src/features/chaal/`: `brand.ts`, `links.ts` (`chaalLinks`), `search.ts`, `keys.ts`, `queries.ts`, `chess/` (chess.js wrapper, game tree, PGN, clocks, figurines, spoken moves), `board/` (the kit), `engine/` (worker client), `live/` (streams, tab leader), `shell/`, `home/`, `play/`, `game/`, `analysis/`, `puzzles/`, `watch/`, `players/`, `events/`, `teams/`, `studies/`, `settings/`, `admin/` |
| Server | `src/server/chaal/`: `lichess/` (client, queue, ndjson, schemas, cache, store), `connect/` (`oauth.ts`, `vault.ts`, repository, service), `play/`, `puzzles/`, `analysis/`, `local/`, `admin/`, `stats.ts`, `guest-data.ts`, `cron.ts`, `manifest.ts` |
| Functions | `src/functions/chaal/*.ts` (public reads: `withChaalPublic`; personal: `requireChaalUser` → `withChaalServices`), `src/functions/chaal-admin/*.ts` (`requirePermission` → `withServices`) |
| Middleware | `src/middleware/chaal.ts` |
| Nitro routes | `src/server/routes/chaal-{oauth,stream,manifest}.ts` and `cron-chaal.ts`: `/api/chaal/oauth/{start,callback}`, `/api/chaal/stream/{events,game/:id,challenge,seek}` (the challenge stream keeps a real-time challenge open, Task 77; the seek stream a seek on a clock, Task 78), the manifest and `/api/cron/chaal`; `vite.config.ts` and `vercel.json` with `// @chaal`, and knip entries. These aren't in the client route tree, so they don't cost entry bytes |
| Schema | `src/server/db/schema/chaal/*.ts`, tables `ch_*`, exported with `// @chaal` |
| Assets | `public/chaal/` (icons, pieces, sounds); `public/chaal/engine/` is filled from the `stockfish` package by `pnpm engine:copy` (hashed names, gitignored, `COPYING` included) |
| Styles | `src/styles/chaal.css`, scoped to `html[data-section=chaal]` |
| Storybook | `.storybook/mocks/functions/chaal*.ts`, one per functions file |
| Layer | `"chaal"` in `LAYERS`; a full `SPECS.chaal` (sentinel, paths, knipEntries, **every** schema file, crons, packageScripts `lichess:record` and `engine:copy`); the CI strip matrix |

**Shared changes (core, unmarked):**
- **CSP:** on `/app/chaal` pages, `connect-src https://lichess.org` (public streams) and `worker-src 'self'`.
  - The engine files get their own header through routeRules: `script-src 'self' 'wasm-unsafe-eval'`.
  - No page-level `'wasm-unsafe-eval'`: Task 71 showed a dedicated worker follows its own response's CSP (0257).
- **Cache:** Parda's LRU core moved to `src/server/cache/lru.ts` (with `peek`), and both layers use it (Task 71, 0255).

**The Lichess client** (`server/chaal/lichess/`):
- **Constructor:** `createLichess({ apiBase, explorerBase, tablebaseBase, userAgent }, fetcher = fetch)`.
- **Env** (the `CLOUDINARY_*` pattern, with `.env.example`, README, diagnose, `OFF` lists, the harness regex and the env test):
  - `LICHESS_API_BASE`, `LICHESS_EXPLORER_BASE`, `LICHESS_TABLEBASE_BASE`;
  - `LICHESS_CLIENT_ID` (default `chaal`);
  - `CHAAL_TOKEN_KEY` (32 bytes, base64; several, comma-separated, rotate it: the first seals, all open; without it, connecting is off and public features still work);
  - optional `LICHESS_APP_TOKEN`: a personal token with no scopes, server only, for explorer calls when the visitor has no token and the explorer needs one.
- **JSON calls:** an 8 s timeout, one retry on 5xx for GETs, and Zod-mapped lean DTOs (the dehydrated state is in the HTML).
- **One request at a time:**
  - a serial lane per key and per instance: `public`, or a connection, which has a separate **play lane** so moves never wait behind reads;
  - a 429 sets a cooldown (60 s, doubling on repeats): in `ch_connection.cooldown_until`, or in `ch_settings` for public calls, read with a 5 s TTL so every instance sees it;
  - during a cooldown, reads serve the stale cache, or else `RATE_LIMITED` with a "Lichess asks us to wait a minute" state.
- **User-Agent:** `Chaal/<version> (+<site>/app/chaal/about)`. **Logging:** `log()` on every call (class, status, ms; never the token), plus counters for the health page.
- **Cache TTLs:**
  - the daily puzzle until the next UTC midnight, a puzzle by id 7 d, visitors' puzzle batches by round (10 min for the first, then 1 min), a player's puzzle dashboard 10 min (Task 80);
  - TV channels 5 s (Task 82: with one export of their games, 5 s too);
  - profiles and the tournament list 60 s;
  - broadcasts 5 min (Task 82: a round 20 s while it's played, a tournament a minute while a round is, a board's PGN 20 s while its result is `*`; the streamers a minute);
  - leaderboards 1 h;
  - the explorer: masters 7 d, Lichess 1 h;
  - the tablebase 30 d;
  - cloud eval 1 d.

  Keys carry `cache_epoch`. Personal reads aren't shared between users.
- **Fixtures:**
  - `scripts/record-lichess-fixtures.ts` (`pnpm lichess:record`) writes `tests/fixtures/lichess/`;
  - `e2e/harness/lichess.ts` is a **fake Lichess**:
    - OAuth (an Approve page), the token, the account;
    - the event stream, and a game stream with a scripted opponent and clocks (moves checked with chess.js);
    - the AI, seeks, TV feeds, puzzles, the explorer, the tablebase, cloud eval, tournaments, teams, studies and broadcasts.
  - CI never calls Lichess.

**Connecting Lichess** (`server/chaal/connect/`):
- **Start** (`GET /api/chaal/oauth/start?return=`):
  - needs a session; the page starts a scoped guest first (`guest_scope=chaal`);
  - `return` must be an `/app/chaal` path (no open redirect);
  - the state and `code_verifier` go in a sealed, HttpOnly, SameSite=Lax cookie for 10 minutes;
  - the scopes come from the enabled features.
- **Callback:**
  - checks the state, exchanges the code, reads `/api/account`, and upserts `ch_connection`;
  - a Lichess account belongs to one site user: connecting it from another is refused with a clear message (only the claim moves a guest's).
- **Vault** (`vault.ts`):
  - AES-256-GCM through WebCrypto with `CHAAL_TOKEN_KEY`, and a key id prefix so the key can be rotated;
  - the token is decrypted only inside a service call;
  - never logged, returned or dehydrated; a test checks the HTML and every function's output.
- **Disconnect:** `DELETE /api/token` (best effort), then the row is deleted.
- **A 401 from Lichess** sets `revoked_at` and the UI shows "Reconnect".
- **Scopes by feature:**
  - play → `board:play challenge:read challenge:write`
  - puzzles → `puzzle:read puzzle:write`
  - social → `follow:read follow:write`
  - studies → `study:read study:write`
  - teams → `team:read team:write`
  - tournaments → `tournament:write`
  - preferences → `preference:read`

  A connection that lacks a scope a newly enabled feature needs shows "Reconnect to allow …".

**Live play** (`features/chaal/live/`, `server/routes/chaal-stream.ts`):
- **Token streams go through our server.** The stream routes check the session and the connection, open the Lichess stream, and pass each line on as ndjson after the Zod mapping (unknown types are dropped, keepalives pass through).
- **Duration:** the route closes a little before the function's maximum duration (Task 71 measures it), and the client reconnects at once. Nothing is lost, because both streams restate everything when they open.
- **One event stream per token:** one tab holds it under a Web Lock (`chaal-events`) and shares events over a `BroadcastChannel`. Another tab takes over when that one closes. Two devices take turns, the client backing off from 1 s to 30 s (Task 77).
- **Public live data** (TV feeds, spectating with `/api/stream/game/{id}`, broadcast PGN) is read **by the browser from lichess.org**, so viewers don't share our server's IP limits (if CORS allows; else through our stream route).
- **Clocks** come from `wtime`/`btime` at receipt plus a monotonic local clock, so a reconnect doesn't make them jump.
- **Moves:** `makeMove` (UCI format checked; Lichess judges legality). The board shows the move at once and rolls back on a refusal. One premove is sent when the turn arrives.
- **Fair play:**
  - while the user has a real-time game in progress, the engine, cloud eval and the explorer are off everywhere in Chaal, with a banner saying why;
  - a correspondence game can't be opened in analysis until it ends;
  - the lock is the browser's, fed by the event stream: the same data is public at Lichess, so a check on our server would protect nothing (Task 77, decision 0266).

**The engine** (`features/chaal/engine/`):
- **Build:** the `stockfish` package's lite single-threaded build: 19.0.1, `stockfish-19-lite-single.js` (28 KB) and `.wasm` (1.85 MB); the package unpacks to 205 MB, so `engine:copy` copies only those and `Copying.txt` (0257). It ships with immutable cache headers, its own `script-src 'self' 'wasm-unsafe-eval'`, its licence, and a source link on `/about`.
- **API:** `createEngine()`, UCI over postMessage:
  - `analyse(fen, { multiPv, depth | movetime })` streams `{ depth, multipv, score, pv }`;
  - `bestMove(fen, { level })` maps levels 1–8 to `Skill Level`/`UCI_Elo`;
  - `stop` and `quit`.
- **Lifecycle:** one engine per page, started on demand with download progress, paused when the tab is hidden, and ended on leave. Limits (depth, hash, multi-PV) come from `ch_settings`.
- **Bundle:** the client is a lazy import, and the worker files are outside the bundle.

**Rules and the board** (`features/chaal/chess/`, `board/`):
- **Rules:** chess.js for legality, SAN, FEN and the draw rules.
- **Our game tree** (`tree.ts`): each node has id, ply, uci, san, fen, children, comments, NAGs, eval and clock.
- **PGN** with variations, comments and NAGs (`pgn.ts`: our own, Task 74, decision 0261). Imports are capped at 500 KB and 2,000 plies.
- **Standard chess only.** Variant games show in archives with "Open on Lichess".
- **The board:**
  - HTML squares on the diagram plate (the board themes are CSS), `aspect-ratio: 1`, sized by its container (CLS 0); coordinates outside the frame (the look, 0258); orientation;
  - drag with our own Pointer Events handling plus click-click (Task 74, decision 0262: not dnd-kit);
  - legal-move dots, capture rings, last move, check, selection and premove marks;
  - a promotion picker (auto-queen is a setting);
  - arrows and circles in analysis;
  - a 150 ms slide with one ease, none under reduced motion.
- **Keyboard and screen readers:**
  - the board is a focusable grid: arrow keys move a cursor, Enter or Space picks up and drops;
  - a move input ("Nf3", "e2e4") with legal suggestions;
  - moves are spoken in words in both languages ("Knight to f3, check"), through one polite live region.
- **Notation:** figurine SAN on screen (it reads the same in both languages); letters in PGN.
- **Pieces, boards and sounds:**
  - the cburnett pieces (multi-licensed by the author; used under the 3-clause BSD licence, attributed: Task 72, decision 0258);
  - board colour themes as token sets: "diagram" (hatched, the default), "print" and "stone" (Task 72);
  - our own sounds (`pnpm chaal:sounds`), silent until the first interaction.
- **Kit:** `Board`, `MiniBoard` (static HTML drawn on the server), `MoveList`, `MoveInput`, `Clock`, `PlayerStrip`, `EvalBar`, `EvalGraph` (our own SVG, decision 0262), `Material`, `GameControls`, `PromotionPicker`, `ResultBanner` (Task 74), and `OpeningName` (Task 75, with the explorer's names). Every piece has a story.

**Data model** (each table arrives in the task that first needs it):

| Table | Holds | Task |
| --- | --- | --- |
| `ch_settings` (one row, `version`) | feature switches (Task 71: `features`, `guests_may_connect`, `extra_scopes`, `cache_epoch`, the public cooldown; Task 77: `play` with the AI's max level and rated allowed, and a `chat` feature; Task 82: `watch`, the TV channels shown and the streamers), quick-pair controls, AI max level, rated allowed, chat, guests may connect, extra scopes, defaults (board, pieces, sounds), engine limits, banner and maintenance (en/ne), `cache_epoch`, public cooldown | 71 |
| `ch_connection` | user (the primary key, cascade), Lichess id (unique), username, title, sealed token, scopes, expiry, connected and last used, `cooldown_until` and `cooldown_ms`, `revoked_at` | 71 |
| `ch_block` | a site user or a Lichess username, reason, by, at | 71 |
| `ch_preference` | per user: board, pieces, sounds, volume, auto-queen, premove, confirm moves, coordinates, notation, zen. Without a session these live in localStorage, imported once | 73 |
| `ch_analysis` | owner, title, the tree (jsonb), start FEN, PGN tags, orientation, move count, updated (Task 75) | 75 |
| `ch_local_game` | owner, mode (engine or board), level, colour, clock, PGN, result, status, times; also the layout, the clocks left, the reason and the move count (Task 76) | 76 |
| `ch_activity` | user (`set null`), kind (game started by mode, puzzle, analysis, connect), at; also the mode and a `ref` (the game's or analysis's id, counted once per player, Task 77). Pruned after 90 days | 77 |
| `ch_api_stat`, `ch_api_error` | hourly calls, errors, 429s and ms per endpoint class (instance counters flushed with `waitUntil`); the last 500 errors, never a token | 79 |
| `ch_puzzle_attempt` | owner, puzzle, won, ms, themes, rating, synced to Lichess | 80 |
| `ch_featured`, `ch_home_section`, `ch_daily_stat` | curation, home order, rollups | 84 |

**Routes** (few, for the entry budget; merged into params if the budget is tight):
- **Public:**
  - `/app/chaal`, `/play`, `/analysis`;
  - `/puzzles` and `/puzzles/$id`;
  - `/watch` and `/watch/$channel`;
  - `/broadcasts` and `/broadcasts/$id`;
  - `/players` and `/players/$username` (`?tab=games`);
  - `/game/$id`;
  - `/tournaments` and `/tournaments/$id`;
  - `/teams` and `/teams/$id`;
  - `/studies` and `/studies/$id`;
  - `/about`.
- **Personal:** `/local/$id`, `/settings`, `/sign-in`, `/sign-up`.
- **Admin:** `/admin/chaal` (the overview, Task 84; a redirect to the settings before it, Task 79), plus `settings`, `connections`, `health` and `curation`, with a temporary `lab` page.

**SEO:**
- **Indexable:** home, play, analysis, puzzles, watch, broadcasts, players (leaderboards), tournaments and about. They use `seo({ siteName: "Chaal" })` and JSON-LD (`WebApplication`), and are listed in `INDEXABLE` and the sitemap.
- **`noindex`:** profiles, games, a puzzle by id, teams, studies, local games, settings and the auth pages (third-party content and people's names).

**Admin:**
- permissions `chaal:read`, `chaal:configure`, `chaal:moderate` and `chaal:curate`, with labels, audit actions and targets, `ADMIN_SECTIONS` and commands;
- `assertRoutePermission` on each admin route; every write `withAudit`.

**Guard test:**
- `CHAAL_PUBLIC_FUNCTIONS` (they must start with `withChaalPublic`);
- `CHAAL_FUNCTIONS`;
- admin functions in `GUARDED_FUNCTIONS`;
- `tests/server/chaal-access.test.ts` covers: no session, a guest, a member, a blocked user, a feature that is off, a missing scope, a revoked token, and another user's game or analysis.

**Guests:** Chaal's `GUEST_DATA` entry seeds nothing. Its claim:
- moves the connection (unless the account already has one; then the guest's token is revoked);
- moves preferences (the account's own win);
- moves local games, analyses and puzzle attempts.

### 13.6 Rules for every Part 7 task

- **Design flow** (the owner: "very good and clean"):
  - as 12.6: `ui-ux-pro-max:ui-styling` on shadcn, then `impeccable` critique and polish;
  - Playwright MCP screenshots at 390/768/1280, en/ne, dark and light, fixing what they show;
  - `dataviz` for admin charts.
- **Chaal's UX rules:**
  - **Board first:** on play, puzzle and analysis pages the board is the largest thing on screen, sized `min(container, 100dvh − chrome)`.
    - A phone never scrolls to reach the board, the clocks or the move buttons.
    - Actions sit within thumb reach.
  - **Calm:** one primary action per screen and quiet chrome. Zen mode (`z`) during play leaves only the board, clocks and names.
  - **Instant:** a move shows within a frame. The connection state is a small dot, and a reconnect banner appears only after 3 s without a connection.
  - **Keyboard:**
    - ←/→/Home/End step through moves; `f` flips the board; `/` opens the move input; `z` toggles zen; `?` lists the shortcuts;
    - ⌘K finds players, pages and actions.
  - **Every state is designed:** empty, loading (sized skeletons), error, offline, "Lichess asks us to wait", feature off, not connected, missing scope.
  - **Motion:** one ease, transform and opacity only, and reduced motion respected.
  - **Not a copy:** never imitate Lichess or chess.com. The footer and `/about` say "Powered by Lichess, not affiliated", and every Lichess game and profile links to lichess.org.
- **Layer independence** (0215): nothing is imported from the portfolio, apps, Taskline or Parda; patterns are copied.
- **Lichess calls** go only through the client (lanes, cooldown, log, counters). Tokens exist only inside services.
- **Admin controls:**
  - every feature's `ch_settings` switch and its server check arrive with the feature;
  - from Task 79 on, each task also adds its controls to the admin, in the same task.
- **Every new page:** e2e pages (a `chaal:start/end` block) and the route-SEO test.
- **Every functions file:** a Storybook mock, a guard-test entry, and a row in the access matrix.
- **Strings:**
  - both message files;
  - chess words come from the guide's en/ne glossary, and the puzzle themes are our own messages;
  - opening names stay as Lichess gives them.
- **Untrusted text:** names, bios, chat and study comments are shown as text, never HTML; links get `rel="nofollow ugc noopener"`.
- **Bundle:**
  - loaders `await import()` their queries (0194);
  - chess.js and the board load only with the pages that use them, and the engine is never in a page's JavaScript;
  - measure after every task.
- **Docs:** `docs/guides/chaal.md` (a section per module plus the glossary), decisions, CLAUDE.md.

### Task 71: Foundation, spikes and connecting Lichess (done)

**Done** (decisions 0254–0257; the guide is [chaal.md](guides/chaal.md)).

**What changed:**
- **Layer:** `"chaal"` in `LAYERS`, `SPECS.chaal`, `// @chaal` markers, `--keep-chaal` in CI's strip matrix. The permissions `chaal:read`, `chaal:configure`, `chaal:moderate` and `chaal:curate` with their labels, an admin group "Chaal" with the lab. `src/server/cache/lru.ts` is core and in `SHARED` for Parda and Chaal.
- **Client:** the env variables (`LICHESS_API_BASE`, `LICHESS_EXPLORER_BASE`, `LICHESS_TABLEBASE_BASE`, `LICHESS_CLIENT_ID`, `CHAAL_TOKEN_KEY`, `LICHESS_APP_TOKEN`, in `.env.example`, the README, diagnose, the `OFF` lists, the harness and the env test); `createLichess` with lanes, an 8 s timeout, a GET retry after a 5xx, 429 cooldowns shared through Postgres, Zod-mapped answers, logging and counters; the ndjson reader; Chaal's cache on the shared LRU (Parda's TMDB cache now sits on it too, unchanged); the singletons in `store.ts`.
- **Fixtures:** `pnpm lichess:record` (the daily puzzle, the TV channels, a cloud eval, a tablebase position, the TV feed's first lines; the explorer with `LICHESS_APP_TOKEN`), `events.ndjson` by hand from the API's examples, and the fake Lichess in `e2e/harness/lichess.ts`.
- **Connecting:** the OAuth routes (`/api/chaal/oauth/{start,callback}`, PKCE, a sealed state cookie, safe return paths), the vault (AES-256-GCM, key ids, rotation by listing keys), `ch_connection`, `ch_settings`, `ch_block` (migration `0039_chaal_foundation`), disconnect, 401 → revoked, scopes by feature, `withToken`, the middleware (`withChaalPublic`, `requireChaalUser`, `withChaalServices`), `CHAAL_GUEST_DATA` and its claim, the error reasons `lichess-wait` and `lichess-reconnect`.
- **Streams:** `/api/chaal/stream/events`, the user's event stream through our server, mapped, closing itself at 270 s with a `reconnect` event.
- **Lab** `/admin/chaal/lab` (`chaal:configure`): connect, the account, scopes and state, disconnect, open and time the event stream, the setup (never a key), this server's Lichess calls and a check of the public lane. `/admin/chaal` redirected there until the overview (Task 84).
- **Functions:** `getChaalStatus` (public), `getChaalConnection` and `disconnectChaal` (personal), `getChaalLab` and `checkChaalPublicLane` (admin), each with its Storybook mock, guard-test entry and access-matrix row.

**Spikes** (decision 0257): streams pass through Nitro unbuffered; Vercel allows 300 s on Hobby; the engine is 1.85 MB and never needs a page-level `'wasm-unsafe-eval'`; the explorer needs a token; public streams allow CORS; the TV, spectator and broadcast payloads are recorded in the guide. Board API seeks, chat and endings need a live account and wait for Task 77.

**Deviations:**
- **`ch_connection` is keyed by the user** (not a surrogate id), so the token exchange has a lane before the row exists (0254).
- **Scopes are stored as asked;** `/api/token/test` isn't called (Lichess grants all or none, 0256).
- **The fake Lichess covers what Task 71 uses:** OAuth, the token, the account, the event stream and recorded reads. The game stream with a scripted opponent, seeks, the AI, puzzles, tournaments, teams, studies and broadcasts join it with the tasks that use them (PLAN 13.5 lists them all).
- **No explorer fixtures yet:** recording them needs `LICHESS_APP_TOKEN`, which this machine doesn't have; Task 75 records them.
- **Return paths** may also be `/admin/chaal/...`, for the lab.
- **The engine's files and `engine:copy`** arrive with Task 75; this task only measured them.

**Numbers:** entry 284.4 of 285 kB (283.7 before), built as CI builds it, without Sentry or PostHog keys; this machine's `.env` adds them and its build is over the budget (299.4 kB), as it was before this task. `pnpm test` 162 files, 1,728 tests. E2E run: `e2e/flows/chaal.spec.ts` (9 of 9; its first 8 also repeated three times on one worker, 24 of 24), `e2e/flows/rbac.spec.ts`, and the review of `/admin/chaal/lab` (12 of 12). Storybook: the admin shell and RBAC stories in en/light and ne/dark (26 of 26), and `pnpm build-storybook`. CI's template job, in scratch worktrees: `--keep-chaal` and `--keep-parda` (which strips Chaal) pass every step.

**Fixed on the way:**
- `scroll-region.tsx` is in strip-demo's `SHARED` for Chaal too (the lab uses it), or `--keep-chaal` deleted it.
- `AccountSectionFrameProvider` (core, used only by Parda since 0249) is marked `@public`, as `setGuestScope` is (0244): without it, knip failed every template row that strips Parda.
- A new connection revokes the user's earlier token even when it's the same Lichess account.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039_chaal_foundation`).
- To try connecting on the deployment: set `CHAAL_TOKEN_KEY` (`openssl rand -base64 32`) in Vercel, and optionally `LICHESS_CLIENT_ID` (your domain) and `LICHESS_APP_TOKEN` (a personal token with no scopes, for the explorer). Then open `/admin/chaal/lab`, connect, and time the event stream there (spike 1 on Vercel).
- With `LICHESS_APP_TOKEN` in `.env`, run `pnpm lichess:record` once to add the explorer's recordings.

### Task 72: Design direction (done)

**Done** (decision 0258; the guide's "The look"; the contract is [.impeccable/surfaces/src-routes-chaal-route-tsx.md](../.impeccable/surfaces/src-routes-chaal-route-tsx.md)).

**What changed:**
- **Direction:** the owner answered the interview (follow the device for light and dark; Nepal quiet; phone and laptop equal). Impeccable's direction round put five sketches of the live game screen on its decision page: Airmail (the roll), Diagram (the pick), Score staff and Bitmap specimen (competitive challengers), and the category standard. Four declined worlds were shown demoted. **The owner picked Diagram:** the board is a printed chess diagram, paper and ink, one vermilion. The owner then approved full comps of Home, a live game, Analysis and a puzzle at 390 and 1280, in light and dark (`.impeccable/mocks/chaal/board.html`, gitignored).
- **`src/styles/chaal.css`:** both themes under `html[data-section="chaal"]`. It redefines Graphite's tokens so the shared kit follows, squares the radius, and adds the `ch-*` utilities, the board tokens and the motion rules. It is imported in `app.css` between `chaal:start` and `chaal:end`.
- **Boards:** three themes as token sets, `diagram` (hatched, the default), `print` and `stone` (`CHAAL_BOARD_THEMES`, chosen by `data-ch-board`).
- **Pieces:** the 12 cburnett SVGs, unmodified from Wikimedia Commons, in `public/chaal/pieces/cburnett/`, with `LICENSE.txt`.
- **Sounds:** nine of our own, from `scripts/chaal-sounds.ts` (`pnpm chaal:sounds`), in `public/chaal/sounds/`.
- **Type:** Mukta 800 (`@fontsource/mukta`) as "Chaal Display", with metric overrides and fallbacks measured in Chrome. `chaalFontPreloads` preloads two files per locale.
- **Tests:** `tests/unit/chaal-tokens.test.ts` checks text at 4.5:1 and square marks at 3:1 on every board theme in both themes. It also checks the motion rules, the preloads, the pieces and the sounds. The "Chaal/Tokens" stories (Colours, Type, Boards) check the real cascade against a rose accent and a round radius; they use `withChaal` in `.storybook/mocks/chaal.tsx`.
- **strip-demo:** the new files and `chaal:sounds` are in `SPECS.chaal`.

**Deviations (0258):**
- **The contract's path** is `.impeccable/surfaces/src-routes-chaal-route-tsx.md`, the name impeccable's CLI derives from the target, not `chaal.md`.
- **The comps were made with impeccable alone.** `ui-ux-pro-max`, `taste-skill` and `frontend-design` weren't run: impeccable's round already covered the direction, the interview and the comp discipline.
- **Fewer full comps than Parda's.** The owner picked from first-viewport sketches of one screen, and only the chosen world was comped in full. As in Parda, there was no image generator, so the comps are HTML captured with Playwright.
- **Three board themes, not four.** A fourth high-contrast theme can't give one mark colour 3:1 against both a white and a dark square.
- **The pieces are under BSD 3-clause, not CC BY-SA 3.0.** The author offers both; BSD has no share-alike.
- **The sounds are WAV,** 3 to 22 kB each, so no encoder is needed. They load only on first use.
- **Nothing renders on a Chaal page yet.** `CHAAL_BRAND` and the section arrive with `_chaal` in Task 73, so the tokens are exercised only by the stories and the test, and Task 73 wires in `chaalFontPreloads`.

**Numbers:** entry 284.4 of 285 kB, unchanged: the look adds CSS and public files, no JavaScript. Built as CI builds, without the Sentry and PostHog keys; with the keys in `.env` the entry is 299.3 kB. Preloads (wired in Task 73): Mukta Latin 21.0 kB, Devanagari 100.6 kB. Pieces 14.4 kB, sounds 111.9 kB in all. Run, per the changed-files rule: `tests/unit/chaal-tokens.test.ts` (7) and `tests/unit/strip-markers.test.ts`; the "Chaal/Tokens" stories in en/light and ne/dark (6 of 6, axe included); `typecheck`, `check`, `knip`, `build` and the bundle check. No page changed, so no e2e run.

**Left for the owner:** nothing.

### Task 73: Shell, brand, home, auth pages, settings and about (done)

**Done** (decisions 0259 and 0260; the guide's "The shell and pages").

**What changed:**
- **Layout and brand:** `src/routes/_chaal/route.tsx` with `CHAAL_BRAND` (`id: "chaal"`, follows the device, `themeColors` `#f3f2ee`/`#121211`), `chaalFontPreloads`, noindex by default and its own 404. Its loader reads the status, and for a session the connection and preferences. The mark (four diagram squares, two hatched) in `public/chaal/icon.svg` and PNGs rendered from it; the manifest at `/app/chaal/manifest.webmanifest` (and `/ne`); `chaalLinks`, `CHAAL_PATHS`, `CHAAL_SITEMAP`; the `· Chaal` suffix.
- **Shell:** the top bar (wordmark Chaal चाल, sections, search, language, theme, account), the admin's notice (`ch_settings.banner`), the footer ("Powered by Lichess, not affiliated", about, credits, Stockfish source), the phone's tab bar with More, the account menu (a dot for the connection; connect or disconnect, settings, theme, language, admin, sign in or out), the palette (⌘K) and the shortcuts (`?`). The 404 and errors render in the frame.
- **Connecting from any page:** `useConnectLichess` starts a Chaal-scoped guest when needed, then goes through the OAuth start route and back.
- **Preferences:** `ch_preference` (migration `0040_chaal_shell`, with `ch_settings.banner`), `getChaalPreferences`, `saveChaalPreferences`, `importChaalPreferences`; `localStorage` (`chaal:` keys) without a session, imported once when a session appears (a saved row wins); the guest claim moves them (the account's own win).
- **Pages:** the home (a hero with the server-drawn diagram in the player's board theme, one primary action, three entries), settings (board theme, notation, coordinates, moves, sound with "Try it", the Lichess connection with its permissions, Reconnect and Disconnect, and deleting this device's data), about (Lichess, what connecting shares, credits and licences, Stockfish's source), sign-in and sign-up copied from Parda's.
- **Kit:** `MiniBoard` (`src/features/chaal/board/`, with stories) and a FEN placement reader.
- **Shared:** the lab's connect and disconnect messages became Chaal-wide ones (`ch_connect`, `ch_disconnect`, …); `Slider` takes `thumbLabel` (Radix puts the slider role on the thumb, so a root label never named it, which axe caught).

**Deviations:**
- **The tab bar is Home and More for now:** Play, Analysis, Puzzles and Watch join with their routes (PLAN 13.3), and the home's entries grow the same way (0259).
- **`MiniBoard` is HTML squares, not SVG,** so the board theme's CSS hatching applies (0259).
- **The about page names Stockfish now,** as this task asks, though the engine ships in Task 75.
- **The account menu links to the site's `/account`** (Chaal has no account page of its own).
- **Design flow:** the comps (Task 72) were the reference, checked with Playwright screenshots at 390 and 1280, en/ne, light and dark, which found the mark vanishing in dark and a Nepali caption overflowing (both fixed). `ui-ux-pro-max` and impeccable's critique weren't run; the finish review is Task 85's.

**Numbers:** entry 286.3 kB (284.4 before) built as CI builds; budget raised to 290 kB (0260). Run: `pnpm test` (164 files, 1,737 tests; `chaal-access.test.ts` failed once at file level under full-suite load and passed on the next run and twice alone); `e2e/flows/chaal.spec.ts` (14 of 14, five new); the browser review of `/app/chaal` pages (108 of 108); Storybook for Chaal and the shared primitives and form fields in both projects (one context-menu story flaked once and passed on rerun); `typecheck`, `check`, `knip`, `i18n:check`, `build`, `build-storybook` and the bundle check.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0040_chaal_shell`).

### Task 74: The board kit and the game model (done)

**Done** (decisions 0261 and 0262; the guide's "The game model and the board kit").

**What changed:**
- **The game model** (`src/features/chaal/chess/`): chess.js 1.4.0 (BSD-2) behind FEN functions (`rules.ts`: play, legal targets, promotion, check, FEN checks with reasons, a game's state with FIDE's automatic draws and claims, material, premove targets); the flat game tree (`tree.ts`); our own PGN reader and writer (`pgn.ts`: variations, comments, NAGs and suffixes, `[%clk]` and `[%eval]`, the caps); figurines, the annotator's symbols and the move input's reader (`notation.ts`); spoken moves in en/ne (`speech.ts`); clock maths (`clock.ts`); win chance and score text (`eval.ts`).
- **The board** (`board/board.tsx`): controlled; click-click and drag with Pointer Events; the keyboard grid (one tab stop, `aria-activedescendant`, arrows, Enter/Space, Escape) and self-naming squares; one polite live region; promotion picker and auto-queen; last move, selection, check, targets (dots and capture rings with a paper halo), premoves, arrows and circles (right-drag draws); the 150 ms slide with stable piece keys; move sounds after the first interaction. `MiniBoard` now shares the plate (`plate.tsx`).
- **The kit:** `MoveList` (table, strip, tree), `MoveInput` (`/`), `Clock`, `PlayerStrip`, `Material`, `EvalBar`, `EvalGraph`, `GameControls` with `useBoardKeys`, `ResultBanner`, `PromotionPicker`; the board's keys in the shortcuts dialog; the settings page's "Try it" uses the shared sound player.
- **Messages:** 60 new keys in en and ne (pieces, sides, spoken moves, the board, the kit), and the glossary's board words.
- **Stories:** "Chaal/Board" (playing, captures, check, promotion, shapes, premove, keyboard, themes) and "Chaal/Kit" (the move list's three layouts and the empty list, players and clocks, the eval, results, and the comps' game screen put together from the kit).
- **Tests:** `tests/unit/chaal-chess.test.ts` (50 known positions: mates, stalemates, dead material, repetition along a game, the 50- and 75-move rules; rules, notation, speech in both languages, clocks, evals, the tree), `tests/unit/chaal-pgn.test.ts` (reading, refusals, writing, round trips with nested variations), `tests/components/chaal/board.test.tsx` (click, drag, keyboard, promotion, an illegal move, premoves, announcements, shapes, flipping, sliding) and `kit.test.tsx`.

**Deviations:**
- **Our own pointer handling instead of `@dnd-kit/react`,** HTML squares instead of SVG, and `EvalGraph` as our own SVG instead of Recharts (0262; 13.5 updated).
- **Our own PGN,** not `@mliebelt/pgn-parser` (checked: about 600 KB unpacked, its own tree, no writer; 0261).
- **Move buttons are named by what they show** (♘f3), not in words: axe's label-in-name rule; the board speaks moves in words.
- **`OpeningName` moves to Task 75** (it needs the explorer's names), and the board needs no skeleton (it renders on the server at its final size).
- **No page uses the kit yet,** so there's no e2e run; the first page is Task 75's analysis board.
- **The Nepali chess words** were written without a Nepali speaker's check.

**Numbers:**
- **Size** (esbuild, minified / gzipped): chess.js 36.2 / 12.8 kB, the game model 14.1 / 6.3 kB, the board kit 26.6 / 9.7 kB; the board with the model and chess.js 50.6 / 18.4 kB; everything 75.6 / 27.3 kB. The entry is 286.3 kB, unchanged (budget 290 kB, built as CI builds): no page loads the kit yet.
- **Tests:** 101 new (`chaal-chess` 68, `chaal-pgn` 9, `board` 13, `kit` 11). `pnpm test`: 168 files, 1,849 tests; on the second full run `tests/i18n/message-usage.test.ts` timed out at 15 s under load (Storybook and a browser were running) and passed alone in 7 s.
- **Storybook:** the Chaal stories in both passes, 44 of 44 (axe included).
- **e2e:** `e2e/flows/chaal.spec.ts` 14 of 14 (the shortcuts dialog and settings changed); the review of `/app/chaal/settings` 35 passed, 1 flaky (the sign-in fixture, passed on retry).
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.
- **Design check:** Playwright screenshots of the stories at 390 and 1280, light and dark, en and ne, against the comps; they found the capture and check rings sized from the board instead of the square (fixed).

**Left for the owner:** have a Nepali speaker read the board's words (the guide's glossary, `ch_piece_*`, `ch_say_*`, `ch_board_*`); no migration.

### Task 75: Analysis board and the engine (done)

**Done** (decisions 0263 and 0264; the guide's "The engine" and "The analysis board").

**What changed:**
- **The engine:** `stockfish` 19.0.1 as a devDependency; `pnpm engine:copy` (`scripts/engine-copy.ts`) copies the lite single-threaded `.js` and `.wasm`, unmodified, with `COPYING.txt`, into `public/chaal/engine/` (gitignored) under names hashed over both files, refusing a package whose hash isn't `ENGINE_HASH`; the `chaalEngine()` Vite plugin runs it before dev and build. The files are served immutable with their own CSP; Chaal's pages get `worker-src 'self'` (`buildCsp`'s `workerOrigins`). The worker client (`createEngine`: UCI over postMessage, multi-PV lines with scores from White's side, levels 1–8 for Task 76, one search at a time, download progress) and the page hook (`useEngine`: on demand, paused when hidden, held back by a cloud answer or fair play, ended on leave). Limits in `ch_settings.engine`, sent with the status.
- **Lichess's data** (`src/server/chaal/analysis/lichess.ts`, public `src/functions/chaal/analysis.ts`): cloud eval, the explorer (masters, Lichess by speed and rating, a player's ndjson stream), the tablebase and importing a finished game, through the client and the cache with PLAN 13.5's TTLs (the shared LRU's TTL may depend on the answer now). The explorer uses the connected user's token, else `LICHESS_APP_TOKEN`, else asks the visitor to connect.
- **`/app/chaal/analysis`** (indexable, in the sitemap and the route-SEO test): the board with the eval bar, controls, the move input, the opening's name (`OpeningName`, the kit's last piece), the engine's lines with the best move as a vermilion arrow, and tabs for the move tree (with the move tools and the eval graph), the explorer and the tablebase. The URL holds `fen`, `moves`, `ply` and `orientation` (or a saved analysis's `id`) and is drawn on the server. Import (PGN, FEN, a Lichess game), export (PGN, FEN, a share link), Save and "My analyses" in the board's menu.
- **Tree editing:** move and position symbols, comments, arrows and circles per move (read from and written to PGN's `[%cal]` and `[%csl]`), promote a variation (one step, or to the main line), delete with Undo.
- **"My analyses":** `ch_analysis` (migration `0041_chaal_analysis`, with `ch_settings.engine`), `src/functions/chaal/analyses.ts` (list, open, save, delete), saving as a visitor starts a Chaal guest, the server checks the tree's shape and every move, 200 per player, the guest claim moves them.
- **Fair play:** `useFairPlay()` and `setLiveGames()` (`live/fair-play.ts`), and `FairPlayBanner` in the frame; locked, the engine waits and Lichess's data isn't asked. Task 77 feeds it.
- **The frame and pages:** Analysis in the top bar, the tab bar, the palette and the home's entries; the about page links the licence shipped with the engine.
- **Fixtures:** `pnpm lichess:record` now records cloud evals of the start and of 1. e4, the explorer (masters and Lichess at both, a player's stream) and the daily puzzle's game export, recorded with the owner's `LICHESS_APP_TOKEN`; the fake Lichess serves `.ndjson` recordings as streams, and e2e's server has an app token.
- **Messages:** 141 new keys in en and ne, the glossary's analysis words.
- **Stories:** "Chaal/Analysis" (the engine's states, the explorer, the tablebase, the move tools, fair play) and "Chaal/Kit" → Opening.
- **Tests:** `tests/unit/chaal-engine.test.ts` (the client against a fake worker), `tests/unit/chaal-analysis.test.ts` (tree editing, PGN shapes, the URL, import, lines, limits, Lichess's answers from the recordings), `tests/components/chaal/analysis.test.tsx` (the engine hook, fair play, the panels), `tests/server/chaal-analysis.test.ts` (the data service and its token, saving, the cap, another player's rows, the claim), the access matrix's analyses rows, the CSP's `worker-src`, and the e2e flows (the board and the URL, import and export, a Lichess game, the explorer, the tablebase, saving as a guest, and Stockfish running in the browser under the production CSP).

**Deviations:**
- **Fair play is enforced in the browser for now:** the store, the banner and the lock on the board are built; the event stream that knows a real-time game is running, and any check on the server, arrive with Task 77. Importing refuses a game still being played.
- **The URL also takes `id`** (a saved analysis), and variations aren't in it (0264).
- **`ch_analysis` has more than the plan's columns:** the PGN tags, the orientation and the move count, for the list and the export.
- **`[%cal]` and `[%csl]` are read into the tree now** (Task 74 kept them as comment text); their four colours become Chaal's two brushes (red the vermilion mark, the others ink).
- **The opening's name comes from the explorer only** (no bundled openings list), so a position the explorer isn't asked about keeps the last named one on its path.
- **Cloud eval is asked only while the engine is on and for the first 40 plies**, and a player's explorer stream is read for 5 s at most ("still counting" otherwise).
- **No admin controls yet:** the engine's limits are a column with defaults; their form is Task 79's (PLAN 13.6).
- **The phone's engine speed wasn't measured:** there's no real phone here (CDP throttling doesn't slow workers, 0257).
- **Design flow:** Playwright screenshots against the approved comps (Analysis at 390 and 1280, light and dark, en and ne); `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73 and 74 (the finish review is Task 85's).

**Numbers:**
- **Size:** the entry is 286.9 kB (286.3 before; budget 290 kB), built by the e2e harness as CI builds (no Sentry or PostHog keys). The analysis route's chunk is 155.5 / 51.2 kB gzipped (chess.js, the board kit and the panels); the engine client is its own lazy chunk, 3.5 / 1.6 kB; the worker's files are outside the bundle (28 KB and 1.85 MB, once).
- **Tests:** 60 new (`chaal-engine` 14, `chaal-analysis` 20, the components' `analysis` 8, the server's `chaal-analysis` 13, 4 access-matrix rows, 1 CSP). `pnpm test`: 172 files, 1,911 tests, of which 2 failed (copied English in Nepali for names and abbreviations, and forms without `method`); both were fixed and their files, the i18n tests and every Chaal test pass again. The full suite's rerun after the fixes was stopped by the session for low memory, so it wasn't repeated whole.
- **Storybook:** the Chaal stories in both passes, 58 of 58 after fixing the engine panel's landmark name (axe `landmark-unique` with six panels in one story); `pnpm build-storybook`.
- **e2e:** `e2e/flows/chaal.spec.ts` 21 of 21 (7 new, the real engine included); with the browser review of every `/app/chaal` page, 177 of 177 on the final build.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.
- **Design check:** Playwright screenshots of the board at 1280 and 390, light and dark, en and ne, against the comps; they found the engine's lines wrapping under their score and a phone's typed-move field pushing the engine down (both fixed: a score column, the best line only on a phone, the field from 640 px).

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0041_chaal_analysis`).
- Set `LICHESS_APP_TOKEN` in Vercel too, so visitors who haven't connected get the explorer.
- Open the analysis board on a mid-range phone, turn Stockfish on, and note how long depth 18 takes; lower `ch_settings.engine.maxDepth` if it's slow.
- Have a Nepali speaker read the analysis words (the glossary's Task 75 rows, `ch_analysis_*`, `ch_engine_*`, `ch_explorer_*`, `ch_tablebase_*`, `ch_nag_*`).

### Task 76: Play offline: the computer and over the board (done)

**Done** (decision 0265; the guide's "Local games").

**What changed:**
- **The model** (`src/features/chaal/local/game.ts`, types in `types.ts`): a `LocalGame` (mode, level and side or layout, the time control, the moves with each mover's clock, the clocks left, result and reason), moves that end the game on the board, takebacks (one ply over the board, back to the player's turn against the computer, clocks put back from the moves), resigning, agreed and claimed draws, flags with FIDE 6.9's "can't mate" draw, the record with its PGN (`toRecord`, `fromRecord`, `localGamePgn`) and the analysis line. `GameEndReason` in `chess/rules.ts`; `ResultBanner` says resignation, time, agreement and the claims.
- **Playing** (`use-local-game.ts`): two clocks on `performance.now()` from the first move with the increment, Pause and Continue (a reopened game with a clock starts paused), the flag checked every 100 ms; the computer is Stockfish through Task 75's client, loaded with the page, asked for `bestMove` at the level whenever it's its turn (350 ms at least), held while paused or while fair play locks the engine, never showing a score.
- **Saving:** without a session, to this browser at once (`browser.ts`, `chaal:game:<id>`, inside "Delete this device's data"); with one, to `ch_local_game` (migration `0042_chaal_local_game`) 700 ms after the moves settle and at once on the end or when the page is hidden, falling back to the browser. The frame imports the browser's games when a session appears (`useImportLocalGames`); the guest claim moves a guest's games; 100 kept per player.
- **Server** (`src/server/chaal/local/service.ts`, `src/functions/chaal/local-games.ts`: list, get, save, delete, import): the Zod shape, then the PGN move by move; the upsert writes only the caller's own unfinished row (another's id is NOT_FOUND, a finished game stays as it ended); imports skip what doesn't read. A new feature switch, `local`, separate from online `play`.
- **`/app/chaal/play`** (indexable, in the sitemap and the route-SEO test): "Against the computer" (level 1–8, White, Random or Black, no clock or six time controls) and "Over the board" (a clock with increment, Flip or Face to face), as ruled radio rows (`Choice`), then "Your games" (the account's, read by the loader, or this browser's), each opening the game, with a bin.
- **`/app/chaal/local/$id`** (noindex): the board between the two players' strips (material, clocks; face to face, the far strip upside down; flipping, the board turns with the move), the step buttons with Take back, a draw (agree over the board, claim when allowed), Pause or Continue, Resign (confirmed); looking back through the moves; when it ends, the result, Analyse (the analysis board with `?moves=`), Export (PGN, FEN, a link) and Play again. A session's game is drawn on the server; a browser's holds a board-sized place until read, and a missing one is said in that place.
- **The frame:** Play in the top bar, the tab bar, the palette and the home's entries.
- **Messages:** 68 new keys in en and ne (the glossary's Task 76 rows).
- **Stories:** "Chaal/Play" (the hub, a game against the computer, face to face with clocks, a finished game).
- **Tests:** `tests/unit/chaal-local.test.ts` (7: starting, endings, takebacks and clocks, resigning and claims, flags, the record and PGN, what's refused), `tests/server/chaal-local.test.ts` (8: saving, a finished game, another player's id, the PGN check, the cap, importing, the switch, the claim), `tests/components/chaal/local-game.test.tsx` (5: the computer's reply and the browser's copy, fair play, clocks and a flag, paused on reopening, endings), the access matrix's 5 local-game rows, the guard test, and e2e (Stockfish at level 1 in the browser with a reload and Analyse, over the board with the turning board, the clock and a takeback, and a browser's game moving to a member's account).

**Deviations:**
- **A feature switch of its own** (`local`), not `play`: online play's switch (Lichess scopes) shouldn't take away the computer.
- **`ch_local_game` has more than the plan's columns:** the layout, the clocks left, the reason and the move count; "times" are `started_at` and `played_at` as the browser saw them.
- **A reopened game with a clock starts paused,** and clocks can be paused: offline there's nobody to be unfair to (0265).
- **No premoves and no names to type:** the strips say You and Stockfish, or White and Black; premoves arrive with online play.
- **Stored games carry no names;** an export writes them in the reader's language.
- **Design flow:** Playwright screenshots of the hub at 1280 and the game at 1280 (light, en), 390 (dark, ne) and face to face at 768; they found the top strip touching the top bar below `lg` (fixed) and one Nepali phrase (reworded). `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–75 (the finish review is Task 85's).

**Numbers:**
- **Size:** the entry is 287.7 kB (286.9 before; budget 290 kB), built by the e2e harness as CI builds. The hub's chunk is 18.5 / 7.0 kB gzipped; the game page's 32.3 / 12.0 kB, beside the board kit and chess.js it shares with the analysis board; Stockfish stays outside the bundle.
- **Tests:** 25 new (`chaal-local` 7 and 8, the components' `local-game` 5, 5 access-matrix rows) plus 3 e2e flows; the targeted run (every Chaal test, the guard, route-SEO, CSP, i18n, form-method and strip-marker tests) is 23 files and 370 tests, all passing.
- **Storybook:** "Chaal/Play" and "Chaal/Kit" in both passes, 26 of 26; `pnpm build-storybook`.
- **e2e:** `e2e/flows/chaal.spec.ts` 24 of 24 (3 new, the real engine included); the browser review of every `/app/chaal` page, 180 of 180.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0042_chaal_local_game`).
- Have a Nepali speaker read the play words (the glossary's Task 76 rows, `ch_play_*`, `ch_local_*`, `ch_history_*`, the new `ch_reason_*`).
- `pnpm dev:offline` fails here before this task's code: its `OFF` list blanks `SENTRY_AUTH_TOKEN` but not `SENTRY_ORG` and `SENTRY_PROJECT`, which the env check wants together. `pnpm dev:local` works.

### Task 77: Play online I: streams, challenges, the Lichess AI and the live game (done)

**Done** (decision 0266; the guide's "Online play" and "Streams").

**What changed:**
- **Streams** (`src/server/chaal/stream.ts`, `src/server/routes/chaal-stream.ts`): one relay for the event stream, `GET /api/chaal/stream/game/{id}` (a Board API game) and `POST /api/chaal/stream/challenge` (a real-time challenge kept open with `keepAliveStream`, same-origin only). Lines mapped (`mapGameLine`, `mapChallengeLine`), the chat dropped while it's off, `reconnect` before 270 s (or `expired` and a cancel for a challenge). In the browser, `live/reader.ts` (`readStream`, `keepStreaming`: reconnects, a backoff from 1 s to 30 s, a minute after a 429, 20 s of silence counts as a drop).
- **The tab leader** (`live/events-client.ts`): the Web Lock `chaal-events` and a BroadcastChannel; the event store (`live/store.ts`: challenges, games, finished games, declined reasons; stale until restated); loaded by the frame (`useLiveEvents`) only for a session connected for play; it feeds fair play's lock with real-time games.
- **Challenges and the AI** (`src/server/chaal/play/service.ts`, `src/functions/chaal/challenges.ts`): the list, a correspondence challenge, an open link (joined at once as the player's side), accept, decline with a reason, cancel, the Lichess AI (levels up to the admin's limit). Board-legal paces only (`play/controls.ts`: blitz or slower on Lichess's clock values, or days).
- **`/app/chaal/game/$id`** (noindex; `game/`, `src/functions/chaal/live-game.ts`): the first paint from the stream's first line; the model (`live-game.ts`: replay, the pending move and its rollback, clocks from the second move, offers, endings with three new reasons); the hook (premove, the stream stopped at the end); the page (strips with clocks, takeback, draw, abort or resign; the opponent's offers; "left the game" with its countdown and the claims; the first move's countdown; the reconnect dot and banner; the game over with the result, the rating change, Analyse and Play again; the chat).
- **The play hub:** "On Lichess" first (the AI, a player, a link; the games in progress, challenges to answer and waiting), then "Offline"; its URL fills in a challenge (`playSearch`).
- **Switches:** `play` (functions, streams and pages), a new `chat` feature, `ch_settings.play` (`{ aiMaxLevel, rated }`).
- **`ch_activity`** (migration `0043_chaal_play`, with `ch_settings.play`): connections, games by mode (counted once by `ref`), local games and analyses; `/api/cron/chaal` (02:45 UTC) prunes after 90 days (`vercel.json`, `SPECS.chaal.crons`).
- **The fake Lichess** (`e2e/harness/lichess-play.ts`): restated events, challenges (kept open, open links, the AI), Board API games with clocks, a scripted AI and the rival's controls.
- **Messages:** 104 new keys in en and ne, and the play page's description (the glossary's Task 77 rows).
- **Stories:** "Chaal/Online" (the hub's online part connected, a link, not connected, off; a game: your move, offers and leaving, against the AI, over).
- **Tests:** `tests/unit/chaal-live.test.ts` (18: mapping, the model, controls, the store, the reader and its backoff, two tabs), `tests/server/chaal-play.test.ts` (15: challenges and the AI with the limits, the first paint, moves and actions, chat, the three streams, a challenge expiring, activity once, the prune), `tests/components/chaal/live-game.test.tsx` (4: the pending move and its rollback, the premove, a reconnect and the end, actions), 24 access-matrix rows, the guard test, and e2e (the AI to mate and Analyse; a challenge with offers, chat, a reconnect mid-game and a claimed win; a real-time challenge declined then accepted; an open link; two tabs and one event stream).

**Deviations:**
- **No fair-play check on the server:** the data is public at Lichess, so the lock stays in the browser, now fed by the event stream (0266).
- **A challenge route of its own:** Lichess drops a real-time challenge after 20 s unless its request stays open, so it's a stream, not a function; one unanswered for 270 s ends as expired.
- **`ch_activity` has `mode` and `ref`** (not only a kind): a game the event stream restates is counted once.
- **A `chat` feature switch** rather than a column, and `ch_settings.play` holds the AI's max level and rated play (the plan's "AI max level, rated allowed, chat"; their forms are Task 79's).
- **Play again with a player** opens the hub's challenge form filled in (the Board API has no rematch).
- **Not checked on Lichess itself** (no live account here): the kept-open challenge's first line, joining one's own open link with `color`, chat and the claims. The lab got no play tools: playing on the deployment checks them.
- **Zen mode (`z`)** isn't built yet; it joins the phone play layout in Task 78.
- **Design flow:** Playwright screenshots of the "Chaal/Online" stories at 390 and 1280, en/ne, light and dark; they found the opponent's offers and the claim below the fold on a phone (moved under the controls); `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–76 (the finish review is Task 85's).

**Numbers:**
- **Size:** the entry is 288.5 kB (287.7 before; budget 290 kB), built by the e2e harness as CI builds. The play hub's chunk is 47.9 / 14.9 kB gzipped (18.5 / 7.0 before: the online part); the game page's 34.9 / 12.8 kB beside the board kit and chess.js; the tab leader is its own lazy chunk, 2.0 / 1.0 kB.
- **Tests:** 61 new (`chaal-live` 18, `chaal-play` 15, the components' `live-game` 4, 24 access-matrix rows) plus 5 e2e flows. `pnpm test`: 178 files, 2,000 tests, all passing.
- **Storybook:** the Chaal stories in both passes, 82 of 82 (axe included); `pnpm build-storybook`.
- **e2e:** `e2e/flows/chaal.spec.ts` 29 of 29 (5 new; the lab's and the settings' flows changed with the restated stream); the browser review of every `/app/chaal` page, 192 of 192 (the game page new). After the design check moved the offers under the controls, the flows ran again on a fresh build: 29 of 29.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0043_chaal_play`; `0039`–`0042` are still pending there too, `pnpm diagnose` says 4).
- On the deployment, connected with your Lichess account: play the Lichess AI, challenge a friend (with a clock, and by days), make a link, offer a draw, chat, and let an opponent leave to claim the win; tell me if anything differs from the fake.
- Have a Nepali speaker read the online words (the glossary's Task 77 rows, `ch_online_*`, `ch_challenge*`, `ch_decline_*`, `ch_live_*`, `ch_game_*`).

### Task 78: Play online II: quick pairing, correspondence and notifications (done)

**Done** (decision 0267; the guide's "Quick pairing, correspondence and notifications").

**What changed:**
- **Quick pairing** (`play/quick-pair.tsx`, `play/use-seek.ts`, first in the hub's "On Lichess"): tiles for Rapid 10+0, 10+5, 15+10, Classical 30+0, 30+20 and 1, 3, 7 or 14 days, and Custom (whole minutes 0–180, increment 0–180 s, rapid or slower: `seekLegal`); rated or casual (when the admin allows rated play); the opponent's rating (any, ±100, ±200, ±400 around the player's rating at that speed, read from `/api/account`). A seek on a clock goes through the new `POST /api/chaal/stream/seek` (kept open while it waits; Cancel or leaving cancels it; a new seek after each window); the game opens when it arrives on the event stream. A correspondence seek is `seekChaalCorrespondence` and waits in Lichess's lobby.
- **Correspondence:** `getChaalPlaying` (`/api/account/playing`), read by the tab leader once the stream settles, after a game starts or ends, and every minute while a correspondence game is on, and shared with the other tabs; "My games" on the hub, the player's move first and then the least time left, with a small diagram and the time left.
- **Notifications:** the bell in the top bar (challenges to answer, games on the player's move), the count on Play (top bar and tab bar), and toasts with the notify sound for a new challenge, the player's move in a correspondence game and a correspondence game that started; nothing during a restatement, nothing in a hidden tab, nothing stored.
- **Also:** berserk in arena games (before the player's first move); zen (`z`, "Leave zen", the `zen` preference; on a game's page the frame and the page keep only the board and the strips); the phone's play layout on its side (`land:` variant: the board beside the strips and controls, sized by the height; the tab bar gives way to the top bar's sections), shared by the game and local game pages (`shell/play-layout.tsx`).
- **The fake Lichess:** seeks (a clock's held open, cancelled on close; a correspondence one answered with its id), `/api/account/playing`, ratings on `/api/account`, arena games and berserk; controls `POST /e2e/lichess/seek-accept`, `GET /e2e/lichess/seeks`, `POST /e2e/lichess/arena`.
- **Messages:** 35 new keys in en and ne (the glossary's Task 78 rows).
- **Stories:** "Chaal/Online" gains QuickPairing, MyGamesAndTheBell and Berserk.
- **Tests:** `tests/unit/chaal-quick.test.ts` (11: seekable paces and the rating range, the games in progress in the store, notices, the leader's reads, berserk, zen's pages), `tests/server/chaal-play.test.ts` (6 more: the seek stream, its window and cancel, the rating range, refusals, the games in progress, berserk), `tests/components/chaal/quick-pair.test.tsx` (2), 2 access-matrix rows, the guard test, and e2e (4: quick pairing with Cancel and an accepted seek; a correspondence seek's game, its toast, then the bell, Play's count and My games after the rival's move; berserk and zen; the phone on its side).

**Deviations:**
- **"Your move" isn't from the event stream:** Lichess's event stream has no move events, so the leader reads the games in progress (0267). A turn toast comes within a minute of the move.
- **No unread marks on the bell:** it shows what waits now; nothing is stored.
- **A correspondence seek can't be cancelled from Chaal:** Lichess has no call for it; the hub says it waits on Lichess.
- **No colour choice for a seek:** Lichess balances colours and advises leaving it empty.
- **Zen keeps what asks for an answer** (offers, the opponent leaving) and gives the page back when the game ends; the step buttons and actions come back with `z`.
- **No admin controls:** Task 79 adds them (quick pairing follows the `play` switch and the rated limit).
- **Design flow:** the e2e run's screenshot of a game on a phone on its side found the fair-play banner pushing the board off the screen (fixed: the notices give their height back there), and the review found the bell overflowing the phone's top bar (fixed: on a phone the theme lives in the account menu). No separate Playwright MCP pass; `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–77 (the finish review is Task 85's).
- **The online-play flows run as `member`** (Tasks 77 and 78): Lichess allows one event stream per token, and the review opens Chaal's pages as the viewer at the same time, knocking the flows' stream off. They clean up after themselves.

**Numbers:**
- **Size:** the entry is 288.6 kB (288.5 before; budget 290 kB), built by the e2e harness as CI builds. The play hub's chunk is 65.2 / 20.1 kB gzipped (47.9 / 14.9 before: quick pairing and My games); the game page's 36.9 / 13.6 kB; the tab leader's 2.6 / 1.2 kB; the frame's section chunk (with the bell) 44.8 / 15.2 kB.
- **Tests:** 21 new (`chaal-quick` 11, `chaal-play` 6, the components' `quick-pair` 2, 2 access-matrix rows) plus 4 e2e flows. `pnpm test`: 180 files, 2,023 tests, all passing.
- **Storybook:** both passes, 637 of 640 before the bell's name was fixed; then the Online stories pass in both. The one other failure, `UI/Primitives` → Overlays (light), fails on `main` too (3 of 3 runs here): not this task's.
- **e2e:** every Chaal flow and the browser review of every `/app/chaal` page, 237 of 237 (2 workers). The full suite runs when Part 7 ends (Task 85), not per task; a full run started here by mistake was stopped at 1,627 of 2,853 when the machine ran out of memory, and its two failures outside Chaal (the Test CRUD conflict flow, `/admin/portfolio/journal`'s layout shift at dark 768) pass when run alone (37 of 37).
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039`–`0043` are still pending there; this task adds no migration).
- On the deployment, connected with your Lichess account: quick pair at 10+5 and by days (with a rating range), play a correspondence move from another device and see the bell and the toast here, and try berserk in an arena; tell me if anything differs from the fake.
- Have a Nepali speaker read the new words (the glossary's Task 78 rows, `ch_quick_*`, `ch_notices_*`, `ch_time_*`, `ch_zen_exit`, `ch_live_berserk`).

### Task 79: Admin I: settings, connections and blocks, API health (done)

**Done** (decision 0268; the guide's "The admin").

**What changed:**
- **Settings** (`/admin/chaal/settings`; `chaal:read` sees it, `chaal:configure` changes it): one form saved from the row's `version`: every feature switch with what it does and the scopes it adds (only the ones off are stored), guests may connect, extra scopes, quick pairing's paces (new `play.quickPair`: all, clocks, correspondence or off; the hub's tiles and `seekForm` follow it), the Lichess AI's highest level, rated play, players' defaults (new `defaults`: board, pieces, sound; a player who hasn't chosen starts from them), the engine's limits, the banner and the maintenance message in both languages. **Maintenance** (new `maintenance`, `maintenance_message`) is its own switch, asked first: nothing uses a player's token (`withToken` refuses first), nobody connects, `play` and `chat` read as off, and every page shows the message (or a default one) above the banner; public pages, analysis, the engine and local games go on. **Purge** bumps the cache epoch. Every write audited.
- **Connections** (`/admin/chaal/connections`, the CRUD standard): site user (a guest's made-up email hidden), Lichess account (linked), state (active, revoked, expired, plus blocked and waiting badges), scopes and dates; filters by state and by members or guests, a search, CSV. **Revoke** (one or many, `chaal:moderate`) ends each token at Lichess (best effort) and marks it revoked: the player sees Reconnect.
- **Blocks** (`/admin/chaal/blocks`, a tab beside connections): by Lichess username or site user's email, with a reason, in a dialog loaded on demand (also a connection's "Block this account", filled in). Blocking revokes the connection it names; a second block or an unknown email is a field error; deleting a block lets them connect again.
- **Health** (`/admin/chaal/health`): calls, errors and 429s by hour (24 hours or 7 days, a stacked bar chart) and by endpoint class, the cooldowns running now, the last 50 failed calls, and "Test Lichess" (`chaal:configure`: the daily puzzle through the public lane, past the cache, timed). New tables `ch_api_stat` (hourly counts per endpoint class) and `ch_api_error` (the last 500 failures: endpoint, status, time, lane kind; never a user, token or URL), filled after each call by a coalescing flush under `waitUntil` (`src/server/chaal/stats.ts`); the daily job prunes hours older than 30 days.
- **Wiring:** sections Settings, Connections and API health in the admin's Chaal group (the lab stays: connecting and timing the stream on a deployment); `/admin/chaal` redirects to the settings until the overview; audit actions `chaal.settings.update`, `chaal.maintenance`, `chaal.cache.purge`, `chaal.connection.revoke`, `chaal.block.create`, `chaal.block.delete` and their targets; four functions files (`settings`, `connections`, `blocks`, `health`) with guard-test entries and Storybook mocks. Migration `0044_chaal_admin`.
- **Shared:** `SegmentNav` moved from Parda's admin to `src/components/navigation/segment-nav.tsx` (now used twice); the feature and board names moved to `src/features/chaal/labels.ts`.
- **Also fixed:** `tests/unit/chaal-quick.test.ts` (Task 78) was missing from `SPECS.chaal`, so stripping Chaal would have left it broken.
- **Messages:** 195 new keys in en and ne (`ch_admin_*`, `ch_maintenance_*`, `admin_nav_chaal_*`, `admin_keywords_chaal_*`, `audit_*_chaal_*`).
- **Stories:** "Chaal/Admin": the settings page, the block dialog filled in, the health page with a day of calls.
- **Tests:** `tests/server/chaal-admin.test.ts` (12: settings saved from their version and audited, a stale save refused, maintenance refusing the token and connecting, the purge; the connections list and its filters with no token in it, revoking at Lichess and here; blocks by username and email, refused twice, unblocking; the stats' flush, coalescing and the 500 kept, the health figures, the prune, the ping), quick pairing's limit in `chaal-live`, the guard test, and e2e (3: play off makes the play page say so and the event stream refuse; revoking on the list leaves the lab "Reconnect needed"; a blocked account's connecting refused, then allowed once unblocked).

**Deviations:**
- **"Quick-pair controls"** became one choice of paces (all, clocks, correspondence, off); the rating ranges stay the player's.
- **Maintenance pauses what uses a player's token,** not the whole of Chaal (decision 0268): what runs without Lichess keeps working.
- **No route for the block form and no palette command:** Task 79's five route definitions took the entry to 290.1 kB, over the budget; the form became a dialog and the blocks list lost its layout route (289.9 kB).
- **Settings reach the Nitro routes (the streams, OAuth) within 5 s:** they're their own bundle with their own controls; the admin's write clears only the server functions'. e2e waits past it.
- **The lab stays,** its counters showing this instance; the health page shows every instance's.
- **Design flow:** the browser review's three widths in both languages and themes found the health page's tables needing focusable scroll regions and its sections repeating the regions' names (fixed). No separate Playwright MCP pass; `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–78 (the finish review is Task 85's). The health chart uses the kit's `BarChart` (its validated palette, legend, tooltip and screen-reader table).

**Numbers:**
- **Size:** the entry is 289.9 kB (288.6 before; budget 290 kB), built as CI builds. Chunks: settings 21.9 / 7.7 kB gzipped, connections 15.5 / 6.2, health 14.0 / 5.0 (Recharts loads with the kit's chart), blocks 5.9 / 2.6, the block dialog 4.3 / 2.0.
- **Tests:** 12 new server tests plus 3 e2e flows. `pnpm test`: 181 files, 2,039 tests, all passing.
- **Storybook:** both passes, 643 of 643 (the "Chaal/Admin" stories with axe); one Taskline file failed to load its setup once (a Vite reload) and passed when run again.
- **e2e:** every Chaal flow and the browser review of every `/app/chaal` and `/admin/chaal` page, 288 of 288 (2 workers).
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, `build-storybook`.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039`–`0044` are pending there).
- On the deployment: turn a feature off and on, try maintenance, revoke your own connection (you should see Reconnect), and look at the health page after some play; tell me if anything differs.
- Have a Nepali speaker read the admin's words (`ch_admin_*`, `ch_maintenance_*`).

### Task 80: Puzzles (done)

**Done** (decisions 0269 and 0270; the guide's "Puzzles").

**What changed:**
- **`/app/chaal/puzzles`** (indexable, in the sitemap, a Puzzles section in the top bar and tab bar, two palette entries): the daily puzzle, drawn on the server; `?mode=train` with a theme, a difficulty and a side; `?mode=streak`; `?mode=replay&theme=` (Lichess's misses). **`/app/chaal/puzzles/$id`** (noindex): one puzzle by its Lichess id. Board first, the panel beside it (under it on a phone), then the modes, training's choices and the progress panel.
- **The trainer** (`puzzles/trainer.ts`, `use-trainer.ts`): the opponent's move plays, right moves bring the replies, a wrong move shows and goes back for another try, any mate solves it, a hint rings the piece to move, the solution plays a move at a time, Next. Afterwards the puzzle's rating, plays and themes, its game (linked to lichess.org), Analyse and "Open on Lichess". The first miss, hint or solution makes the attempt a loss.
- **Choosing:** 72 Lichess themes in seven groups with our own names in en and ne (`angles.ts` keys, `themes.ts` names), five difficulties, a side; each choice a URL.
- **Prefetching** (`use-queue.ts`): the first batch with the page (the admin's `ahead`, 15), the next when fewer than five are left ahead. Visitors' batches are anyone's, cached by round; a player connected with `puzzle:read`/`puzzle:write` gets unseen puzzles at their rating and sees their Lichess puzzle rating.
- **The streak** (our own): anyone's mixed puzzles, harder every five solved, no hints, one miss ends it, the best kept.
- **Attempts** (`ch_puzzle_attempt`, migration `0045_chaal_puzzles`): on the account with a session, in this browser without one (imported into a new session, moved by the guest claim). A connected player's (not the streak's) are posted to Lichess in batches (with the next batch, at five waiting, or before the dashboard), each with its rating change. Each puzzle counts once in `ch_activity`.
- **Progress:** a local dashboard (30 days: solved, first-try share, best streak, themes to work on, the latest five) and, connected, Lichess's dashboard with "Replay misses" per theme.
- **Admin:** `ch_settings.puzzles` (`ahead` 5–30, `streak` on or off) in a Puzzles section of /admin/chaal/settings, audited; the `puzzles` switch refuses every function.
- **Server and client:** `src/server/chaal/puzzles/service.ts`; `puzzleAnswer` and friends in `lichess/schemas.ts` (the PGN replayed to the puzzle's position); the client takes a JSON body (`json`); the lab's daily-puzzle check now uses the same schema as the page (they share a cache key). Functions `src/functions/chaal/puzzles.ts` (public) and `puzzle-attempts.ts` (personal), with Storybook mocks, guard-test entries and access-matrix rows.
- **The fake Lichess** (`e2e/harness/lichess-puzzles.ts`): puzzles by id, batches from a recorded pool (`pnpm lichess:record puzzles` records only that), unseen ones for a token, posted solutions with rating changes, the dashboard and replays; `GET /e2e/lichess/puzzle-solutions?account=`.
- **Shared:** Chaal's four identical page heads became one (`src/features/chaal/head.ts`), and the puzzles' loaders live in their queries module, to keep the entry small.
- **Messages:** 164 new keys in en and ne (`ch_puzzle_*`, `ch_puzzles_*`, `ch_theme_*`, `ch_nav_puzzles`, `ch_admin_settings_puzzles*`; the glossary's Task 80 rows).
- **Stories:** "Chaal/Puzzles": the daily puzzle played, the progress panel connected, loading, nothing left.
- **Tests:** `tests/unit/chaal-puzzles.test.ts` (12: the mapping and a batch's bad puzzle, the trainer's moves, misses, any mate, hints and the solution, the streak's difficulties, progress, themes, limits), `tests/server/chaal-puzzles.test.ts` (13: the cache, the switch, visitors' rounds and sides, a player's own batch with results posted in one call, a refused token, the streak, posting at five by theme, idempotent records and activity, imports, the cap, progress with Lichess's dashboard, replays, the guest claim), 4 access-matrix rows, and e2e (4: the daily puzzle solved; training with a miss, a hint, the solution, Next and a new difficulty; the streak; a connected player's results posted at five, the dashboard and a replay).

**Deviations:**
- **The entry budget rises to 295 kB** (0270): the two routes took the entry to 290.9 kB; sharing the heads and moving the loaders brought it to 290.5, still over 290.
- **A hint counts as a miss** (0269): it shows which piece moves.
- **The streak's results don't go to Lichess,** and its puzzles are anyone's (rated at 1500), not the player's.
- **A visitor's attempts stay in the browser** (no guest is started for them), like local games.
- **"Results posted in batches"** happen with the next batch, at five waiting, or before Lichess's dashboard is read; nothing posts them when a player leaves with fewer than five waiting until they come back.
- **Design flow:** the browser review at three widths in both languages and themes (60 views of the puzzle pages) and the stories' axe passes found the board's place unreadable in dark mode (text on the paper; fixed: a plate). No separate Playwright MCP pass; `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–79 (the finish review is Task 85's).

**Numbers:**
- **Size:** the entry is 290.5 kB (289.9 before; budget now 295 kB), built by the e2e harness as CI builds. The puzzles page's chunk is 63.5 / 20.8 kB gzipped (with the themes' names).
- **Tests:** 25 new unit and server tests, 4 access-matrix rows, 4 e2e flows. Related suites (`tests/unit/chaal-*`, `tests/server/chaal-*`, the guard, route-SEO, e2e-pages, strip-markers, i18n, sitemap, `tests/components/chaal`): 33 files, 512 tests, all passing (the message-usage test once timed out while e2e ran beside it; it passes alone). The full `pnpm test` runs in Task 85.
- **Storybook:** every Chaal story in both passes, 102 of 102.
- **e2e:** every Chaal flow and the browser review of every `/app/chaal` and `/admin/chaal` page, 352 of 352 (2 workers).
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, the bundle check, `build-storybook`.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039`–`0045` are pending there).
- On the deployment, connected with your Lichess account: train a few puzzles, check that the results and your puzzle rating reach Lichess, and open the dashboard and a replay; tell me if anything differs from the fake.
- Have a Nepali speaker read the puzzle words (the glossary's Task 80 rows, `ch_puzzle_*`, `ch_theme_*`).

### Task 81: Players and games (done)

**Done** (decision 0271; the guide's "Players and games").

**What changed:**
- **`/app/chaal/players`** (indexable, in the sitemap, under More and the footer, a palette entry): Lichess's leaderboards, a tab per rating (`?perf=`: bullet, blitz, rapid, classical, UltraBullet; Lichess keeps none for correspondence), 50 players each; beside them, whom a connected viewer follows.
- **`/app/chaal/players/$username`** (noindex; an unknown name is Chaal's 404): the header (title, name, flag, online or playing, real name, location, FIDE, bio and links as text, games and record, member since; Follow, Challenge, lichess.org), then the overview: rating cards (the one with the most games opens, `?perf=` picks another), its history (the kit's `LineChart`, lazy), its details (rank, percentile, highest and lowest, record, streak, best wins), the score with a connected viewer, the game in progress, the latest games and the activity. The profile renders on the server; the rest streams in under sized, error-bounded places.
- **`?tab=games`:** the kit's FilterBar over the rating, side, rated or casual, result, opponent and dates, all in the URL; pages by `before` (Lichess's `until`) over the ndjson export; a result filter reads three pages' worth (Lichess can't filter by result).
- **`/app/chaal/game/$id`:** the player's own game while it's played (Task 77); every other game is its replay for anyone: the board between the players with each side's clock after every move, the moves with Lichess's judgements as ?!, ? and ??, Lichess's eval graph and each side's summary (accuracy, inaccuracies, mistakes, blunders, ACPL) when analysed, the result, PGN (copy, download), Analyse and lichess.org. A game still being played that isn't the player's, a variant, or a game Lichess doesn't have is said where the board would be.
- **The palette** finds players by name (three letters or more, loaded with the first search) and opens a typed name.
- **Following** (`social`, `follow:read`/`follow:write`): Follow and Unfollow on a player's page (shown at once, put back on a refusal) and the list of whom you follow, with the player's own token, never cached.
- **Admin:** the `players` switch (every players function refuses, the pages say so) and the `social` switch (Follow and the list go), already on /admin/chaal/settings, get their server checks; the cache purge reaches every read here.
- **Server and client:** `src/server/chaal/players/service.ts`; the players' schemas in `lichess/schemas.ts`; `gameExportAnswer` now gives the replay's shape too and the export is one read (`exportedGame`) shared with importing into analysis (a game in progress is kept 30 s, a finished one a day); the client's `lines()` reads a finite ndjson answer inside its lane. Functions `src/functions/chaal/players.ts` (public) and `follows.ts` (personal), with Storybook mocks, guard-test entries and access-matrix rows.
- **Fixtures and the fake Lichess:** `pnpm lichess:record players` records a player (`nihalsarin2004`: the leaderboards, profile and status, history, main rating's details, activity, first page of games, a search); `e2e/harness/lichess-players.ts` follows and unfollows, lists the follows, says `following` on a profile read with a token and answers a crosstable; `GET /e2e/lichess/following?account=`.
- **Messages:** 98 new keys in en and ne (`ch_players_*`, `ch_player_*`, `ch_games_*`, `ch_activity_*`, `ch_replay_*`, `ch_palette_*`, `ch_nav_players`, `ch_speed_ultra_bullet`; the glossary's Task 81 rows); five keys whose UI went with the old game page removed.
- **Stories:** "Chaal/Players": a leaderboard, game rows, a replay with and without Lichess's analysis.
- **Tests:** `tests/unit/chaal-players.test.ts` (15: every recorded answer as Chaal maps it, a closed account, links and bios, the games page's parameters, results and URL, the replay's line, clocks, scores and ending), `tests/server/chaal-players.test.ts` (10: the cache, a viewer's follow state with their token and score, missing scopes and social off, a refused token, NOT_FOUND and the players switch, the details, the cursor and the result filter, the replay, following and its checks), 4 access-matrix rows, and e2e (7: a leaderboard to a player's page and Challenge; the games tab's filters; an unknown player's 404; the palette's search; a replay stepped through to Analyse; a game Lichess doesn't have; following and unfollowing while connected, with the list).

**Numbers:**
- **Size:** the entry is 291.4 kB (290.5 before; budget 295 kB), built by the e2e harness as CI builds.
- **Tests:** related suites (`tests/unit/chaal-*`, `tests/server/chaal-*`, the guard, route-SEO, e2e-pages, strip-markers, sitemap, i18n, `tests/components/chaal`): 35 files, 543 tests, all passing. The full `pnpm test` runs in Task 85.
- **Storybook:** every Chaal story in both passes, 110 of 110.
- **e2e:** every Chaal flow and the browser review of every `/app/chaal` and `/admin/chaal` page: 425 passed in the full run; its one failure (the Challenge check's own regex, which stopped the 5 flows after it) was fixed and the Task 81 flows rerun, 7 of 7.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, the bundle check, `build-storybook`.

**Deviations:**
- **Players are under More, not in the top bar:** the contract's top bar has four sections (Play, Puzzles, Analysis, Watch).
- **One rating's details at a time** (the chosen one), not all six: a call each on the public lane.
- **The current game is the first page's game in progress** (its last position as Lichess exports it, a little behind), not `/api/user/{name}/current-game`; spectating it live is Task 82's.
- **A missing game is an answer (`null`), not an error,** so the browser doesn't ask again (0271).
- **Design flow:** the browser review at three widths in both languages and themes and the stories' axe passes; no separate Playwright MCP pass, `ui-ux-pro-max` or impeccable critique, as in Tasks 73–80 (the finish review is Task 85's).

**Left for the owner:**
- On the deployment, connected with your Lichess account: follow and unfollow a player, check the list beside the leaderboards, and open one of your finished games; tell me if anything differs from the fake.
- Have a Nepali speaker read the players' words (the glossary's Task 81 rows, `ch_player_*`, `ch_players_*`, `ch_replay_*`).

### Task 82: Watch: TV, live games and broadcasts (done)

**Done** (decision 0272; the guide's "Watch").

**What changed:**
- **`/app/chaal/watch`** (indexable; Watch is the frame's fourth section, current on the broadcasts' pages too; two palette entries with Broadcasts): Lichess's standard TV channels (top rated, bullet, blitz, rapid, classical, UltraBullet, bots, the Lichess AI) as a grid of diagrams drawn on the server from `/api/tv/channels` and **one** export of their games by id (`lastFen`), both 5 s; then each card follows its channel's feed **from the browser**, only while it's on screen and the tab is shown. Beside it, what's broadcast now and the streamers live (links out, `nofollow ugc noopener`).
- **`/app/chaal/watch/$channel`** (noindex; a variant's channel is the 404): the big board with both clocks, live from the feed, moving on with the channel; "Follow this game", lichess.org, the other channels.
- **Spectating** on `/app/chaal/game/$id`: someone else's game still being played is followed live (the replay's export first, then `/api/stream/game/{id}` from the browser, three moves behind as Lichess shows spectators): the moves so far, each new one, stepping back while moves come in, the result, then the replay once Lichess's export has the ending.
- **`/app/chaal/broadcasts`** (indexable): live now, coming up and the past a page at a time (`/api/broadcast/top`), the official ones (`?view=official`), a search (`?q=`). **`/app/chaal/broadcasts/$id`** (noindex; one Lichess doesn't know is the 404): the tournament (info, days, website and standings as links), its rounds as tabs, a round's boards as diagrams, and one board followed (`?board=`: the big board, clocks and Lichess's evals from the PGN, the moves, the result, Analyse, the PGN, lichess.org). While a round is played the browser reads its PGN stream, which keeps the grid and the followed board current; a finished round's boards are replays.
- **The browser's side:** the status carries `live` (LICHESS_API_BASE) and Chaal's pages allow its origin in `connect-src`; `usePublicStream` keeps a public stream open (`keepStreaming` with new `split`/`parse` options for a PGN stream, minutes of silence allowed: Lichess's public streams send no keepalives, and a `closed` state).
- **Admin:** `ch_settings.watch` (`{ channels, streamers }`, migration `0046_chaal_watch`) in a Watch section of /admin/chaal/settings, audited; the `watch` switch refuses every watch function and the pages say so.
- **Server and client:** `src/server/chaal/watch/service.ts`; the watch answers in `lichess/schemas.ts`; the client sends `accept-language: en` (Lichess names rounds in the language it's asked in) and gains `pgn()`. Functions `src/functions/chaal/watch.ts` (public), with a Storybook mock, guard-test entries and access-matrix rows.
- **Fixtures and the fake Lichess:** `pnpm lichess:record watch` (the TV's channels and their games' export, the streamers, the broadcasts' top, official and a search, the tournament `9NE16qcS` with two rounds and a board's PGN each; `.pgn` fixtures); `e2e/harness/lichess-watch.ts`: the TV's feeds, a game it plays itself (`e2eWatch`, the rapid channel's) with its export and spectators' stream, the recorded tournament's first round played live on its PGN stream, and controls to move, end, push a board and count the browser's streams.
- **The review:** a page that keeps a stream open (`live: true`) waits for the load and a moment, since the network never goes idle.
- **Messages:** 72 new keys in en and ne (`ch_watch_*`, `ch_tv_*`, `ch_spectate_*`, `ch_broadcast_*`, `ch_broadcasts_*`, `ch_nav_watch`, `ch_admin_settings_watch*`; the glossary's Task 82 rows).
- **Stories:** "Chaal/Watch": the TV's channels, the streamers, the broadcasts' lists, a round's boards, a board followed, a game being played.
- **Tests:** `tests/unit/chaal-watch.test.ts` (18: every recorded answer as Chaal maps it, an unsafe stream address dropped, the TV's feed lines, following a game (restated moves passed over, a different line, a lost thread, the ending), a round's PGN stream split across chunks, boards named, updated and added, the reader with a PGN splitter, the admin's controls, the URLs), `tests/server/chaal-watch.test.ts` (8: one export for the TV and its 5 s cache, the admin's channels, a failed export, the streamers' switch, the lists' cache and search, a tournament, round and board with their TTLs and the size limit, the watch switch, the status's live base), 8 access-matrix rows, the admin's settings test with watch, and e2e (5: the TV live and a channel on the big board; a variant's channel's 404; following a game to its end; the broadcasts' lists, a tournament and a finished board replayed; a round played live on its PGN stream).

**Numbers:**
- **Size:** the entry is 292.9 kB (291.4 before; budget 295 kB), built by the e2e harness as CI builds; the four routes and Watch in the frame added 1.5 kB.
- **Tests:** 27 new unit and server tests (18 + 8, and the admin's settings test with watch), 8 access-matrix rows. Related suites (`tests/unit/chaal-*`, `tests/server/chaal-*`, the guard, route-SEO, e2e-pages, strip-markers, sitemap, CSP, env, `tests/i18n`, `tests/components/chaal`): 39 files, 607 tests, all passing. The full `pnpm test` runs in Task 85.
- **Storybook:** every Chaal story in both passes, 122 of 122.
- **e2e:** every Chaal flow and the browser review of every `/app/chaal` and `/admin/chaal` page, 556 of 556 (2 workers, 11.8 min). The first runs found layout shifts on the channel page and a game being played (the clocks and the live dot's words arriving after the first paint); fixed by drawing the clocks' places on the server and giving the dot a line of its own.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, the bundle check, `build-storybook`.
- **Design flow:** the browser review's 120 views of the new pages, plus screenshots of the TV, a channel, a game followed, the broadcasts, a tournament and a board at 390 and 1280 in both languages and themes; they led to the TV cards' steady headings, larger thumbnails of the other channels, the current round scrolled into view, and a short tournament heading over a followed board. `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–81 (the finish review is Task 85's).

**Deviations:**
- **TV feeds open only for cards on screen** (and close in a hidden tab): Lichess allows at most eight game streams per IP, and a phone shows one or two channels.
- **Broadcasts' data for the first paint goes through our server and the cache;** only what's live is read by the browser (the plan's "public live data").
- **The channel page has no move list:** the TV feed gives positions only; "Follow this game" opens the game's page, which has them.
- **Watch's top bar section is the fourth** (Home, Play, Puzzles, Analysis, Watch), so a phone's tab bar has six places.

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039`–`0046` are pending there).
- On the deployment, while a broadcast round is being played: open it and follow a board, and check the boards move with Lichess's; tell me if anything differs from the fake (no round was live while recording).
- Have a Nepali speaker read the watch words (the glossary's Task 82 rows, `ch_watch_*`, `ch_tv_*`, `ch_broadcast*`, `ch_spectate_*`).

### Task 83: Community: tournaments, teams and studies (done)

**Done** (decision 0273; the guide's "Community").

**What changed:**
- **`/app/chaal/tournaments`** (indexable; under More and in the palette): Lichess's arenas of standard chess, coming up, being played (`?view=started`) and finished (`?view=finished`). **`/app/chaal/tournaments/$id`** (noindex): an arena (what and when, the organiser's words as text, its conditions with Lichess's verdicts, the top game while it's played, the podium and numbers once over, the standings ten a page with `?page=`), read again every 10 s while it's played; joining (a password, a team for a team battle, "pair me ASAP"), pausing, the player's rank and game. **Swiss through teams:** `?kind=swiss` is a Swiss tournament with its first hundred players, joined and withdrawn from with a password.
- **`/app/chaal/teams`** (noindex): popular teams, a search (`?q=`), "My teams" (`?view=mine`, with the player's token). **`/app/chaal/teams/$id`** (noindex): the description as text, leaders, the newest thirty members, its arenas and Swiss tournaments, joining (a message for a closed team, a password for a private one), asking, leaving.
- **`/app/chaal/studies`** (noindex): an account's public studies (`?by=`, else the admin's account, Lichess's own), the player's own with private ones (`?view=mine`), opening any study by its address. **`/app/chaal/studies/$id`** (noindex): the chapters and the one shown (`?chapter=`) in the analysis viewer (the board with the author's arrows, the moves with variations and comments, the keys, "Analyse", the PGN). **"Save to study"** on the analysis board's menu (`study:write`): a chapter in one of the player's studies, opened from the toast.
- **Server:** `src/server/chaal/events/`, `teams/`, `studies/` and `viewer.ts` (the viewer's token reads, never cached, falling back to the public read; players' `usable` became its `canUse`); the client's `lines(request, schema, max)` stops reading after `max` lines; the answers in `lichess/schemas.ts`. Functions `src/functions/chaal/tournaments.ts`, `teams.ts`, `studies.ts` (public) and `tournament-entry.ts`, `team-membership.ts`, `my-studies.ts` (personal), each with a Storybook mock, guard-test entries and access-matrix rows.
- **Admin:** the `tournaments`, `teams` and `studies` switches turn an area off (the pages say so); `ch_settings.community` (`{ joinTournaments, joinTeams, saveToStudy, studiesBy }`, migration `0047_chaal_community`) in a Community section of /admin/chaal/settings, audited.
- **Fixtures and the fake Lichess:** `pnpm lichess:record community` (the arenas' list and an arena of each state, the team `lichess-swiss` with its members, Swiss and arenas, a finished Swiss and its results, popular teams and a search, Lichess's studies and one study's PGN); `e2e/harness/lichess-community.ts`: joining and withdrawing, `me` for a joined account, `e2eArena` (the finished recording restated as being played), other standings pages, a coming Swiss from the team's list, joining and leaving teams, each account's own study to save to; `GET /e2e/lichess/community?account=`.
- **Messages:** 156 new keys in en and ne (`ch_tournament*`, `ch_swiss_*`, `ch_team*`, `ch_stud*`, `ch_community_*`, `ch_palette_arena`, `ch_admin_settings_*` for community; the glossary's Task 83 rows).
- **Stories:** "Chaal/Community": the arenas, an arena being played and finished, a Swiss tournament, a team, a study's chapter.
- **Tests:** `tests/unit/chaal-community.test.ts` (17: every recorded answer as Chaal maps it, a token's `me` and a team battle's teams, a study read into chapters (each one `readPgn` reads), tags and chapter ids, a study's address, the chapter shown, the admin's controls, the inputs and URL contracts, the capped ndjson read), `tests/server/chaal-community.test.ts` (12: the list's minute, an arena's TTL by state, a viewer's arena with their token and uncached, a Swiss tournament and the viewer's place, joining's forms, a team with its members and tournaments, tournaments off, the player's teams, joining and leaving, an account's studies, a study's chapters from one read and a missing chapter's 404, a viewer's study kept apart, saving), 23 access-matrix tests (9 public functions; 7 personal ones, each refused without the area's scopes, its switch or the admin's control, and with the caller's token only), the admin's settings test with community, and e2e (6: an arena's podium and standings' pages, a team found and a Swiss tournament, a study's chapter and Analyse, joining an arena with "pair me ASAP" and pausing, joining and leaving a team, saving the analysis board to a study).

**Numbers:**
- **Size:** the entry is 294.0 kB (292.9 before; budget 295 kB), built by the e2e harness as CI builds; six routes and three More entries added 1.1 kB.
- **Tests:** 29 new unit and server tests (17 + 12), 23 access-matrix tests. Related suites (`tests/unit/chaal-*`, `tests/server/chaal-*`, the guard, route-SEO, e2e-pages, strip-markers, CSP, env, `tests/i18n`, `tests/components/chaal`): 40 files, 660 tests, all passing. The full `pnpm test` runs in Task 85.
- **Storybook:** every Chaal story in both passes, 134 of 134.
- **e2e:** the community flows and the browser review of the new pages and /admin/chaal/settings (2 workers): 256 passed in the second run, then the community flows 6 of 6. The first run found a visitor sent to sign in (the connection asked for without a session), standings' page 2 and an arena being played missing from the fake; the second, a flow waiting for an idle network beside the open event stream.
- **Gates:** `typecheck`, `check`, `knip`, `i18n:check`, the bundle check, `build-storybook`.
- **Design flow:** the browser review at three widths in both languages and themes and the stories' axe passes; `ui-ux-pro-max` and impeccable's critique weren't run, as in Tasks 73–82 (the finish review is Task 85's).

**Deviations:**
- **"Public" studies are an account's** (Lichess's own by default, an admin's choice): Lichess's API lists no public studies; Task 84's curation can feature some.
- **The arenas' list is standard chess only,** as the TV's channels (Chaal's boards don't play variants); a variant's arena still opens, without joining or its top game.
- **A Swiss tournament's joined state is a guess past its first hundred players:** Lichess doesn't tell a token; Join stays offered then.
- **Studies are made on Lichess** (no API to create one); "Save to study" sends a player without one there.
- **Community is under More, not in the top bar** (the contract's four sections).

**Left for the owner:**
- Run `pnpm db:migrate` on Neon (`0039`–`0047` are pending there).
- On the deployment, connected with your Lichess account: join an arena and pause, join and leave a team, save an analysis to one of your studies, and open one of your private studies; tell me if anything differs from the fake (an arena's `me` for a token was built from the website's JSON). Check too whether a joined blitz or bullet arena's games play here or only on lichess.org (the Board API's speeds).
- Have a Nepali speaker read the community words (the glossary's Task 83 rows, `ch_tournament*`, `ch_swiss_*`, `ch_team*`, `ch_stud*`).

### Task 84: Admin II: overview and curation (done)

**Done** (decision 0274; the guide's "The overview and curation").

**What changed:**
- **Tables** (migration `0048_chaal_curation`): `ch_featured`, `ch_home_section`, `ch_daily_stat`, and `ch_settings.announcement`.
- **Daily job:** `src/server/chaal/daily.ts` rolls `ch_activity` (and the solved puzzles of `ch_puzzle_attempt`) per UTC day into `ch_daily_stat` before the prunes; a missed run fills in.
- **Overview** `/admin/chaal` (`?range=today|7d|30d`; it was a redirect): connections in use, active players over 7 and 30 days, the range's games, puzzles solved of played, analyses and new connections, players a day and games a day (online and local) over 30 days, games by mode, and the API's last 24 hours.
- **Curation** `/admin/chaal/curation` (`?tab=`): featured broadcasts, tournaments (arena or Swiss), studies and puzzle themes (an id or Lichess address, en/ne title, dates, order by dragging), and the Home tab: the sections' order and switches (dnd-kit) and the announcement.
- **The home** reads them (`getChaalHome`, public): its sections under the hero in the admin's order, each featured section's items showing today, the announcement.
- **Functions:** `src/functions/chaal-admin/overview.ts` and `curation.ts` (`chaal:read`, `chaal:curate`), `src/functions/chaal/home.ts` (`CHAAL_PUBLIC_FUNCTIONS`), each with its Storybook mock. Six audit actions, two targets, two sections.
- **Tests:** `tests/server/chaal-curation.test.ts` (addresses, inputs, featured items, the home on a day, the rollup, the job's order, the overview), four stories, two e2e flows and the overview flow, the review of the two new pages and of the curated home.

**Deviations (0274):**
- **Curation is one page** with tabs and a dialog, not a route per list: the entry had 1 kB left.
- **Titles are typed, not read from Lichess,** and ids aren't checked against Lichess on save.
- **No commands** for the palette: Chaal's admin has none yet.

**Numbers:** entry 294.6 of 295 kB (294.0 before), built by the e2e harness as CI builds. Run: typecheck, check, knip, i18n:check, db:check, `pnpm test` (190 files, 2,210 tests), the `Chaal/Admin` stories in en/light and ne/dark (14 of 14), build-storybook, the bundle check, and e2e for this task's flows and pages with `--workers=2` (38: the overview flow, two curation flows, the review of `/admin/chaal`, `/admin/chaal/curation` and `/app/chaal` in every language, theme and width, and of the curated home). `pnpm test` also caught Task 83's forms without `method` and its three GET search forms missing from `form-method.test.ts`'s list: fixed here. No screenshots taken and the `dataviz` validator not run (the charts use the shared kit's palette, 0242). The full suites wait for Task 85.

**Left for the owner:** run `pnpm db:migrate` on Neon (`0048_chaal_curation`). Until the first daily run after that, the overview's past days are empty; that run fills in the last 90 days from the activity.

### Task 85: Wrap-up (done)

The reviews with their fixes, the design record, the measurements and the template matrix (decisions 0275, 0276).

- **Security review** over `72fac89..HEAD` (Tasks 71–84) with the `/security-review` brief, in the main session: an Agent call couldn't be approved in auto mode while a plugin's hook rewrote it. No findings; what was found sound is in 0275.
- **Accessibility:** "Chaal by keyboard only" e2e flows: a whole game to mate over the board, a puzzle, and an analysis with the engine, every control reached with Tab. They found typed moves only on the analysis board, so a local game, a game on Lichess and the puzzle trainer gained `MoveInput` (from `sm` up, enabled on the player's turn). NVDA is left for the owner.
- **Finish review** (`impeccable-finish-reviewer`, 84 screenshots against the contract and the comps): "fix". The plate was kept as it is.
  - **Fixed:** raw `[%anno …]` in study comments; the home's stale "on their way" copy; the tournament page's eyebrow; vermilion used beyond annotation; Devanagari stats beside Latin standings (chess figures are Latin, 0275); empty cells in the play hub's choices and a player's ratings; coordinates crushed on game thumbnails.
  - **Left for the owner:** the desktop game page (board at full height, strips and clocks in the right column, a dense move list) with labelled actions; the home, the play hub and the puzzle page as the comps draw them; one button style.
- **Design record:** `docs/design/chaal.md` (`impeccable-documenter`), stripped with the layer.
- **Numbers (0276):**
  - **Lighthouse mobile** (HTTP/2 + brotli proxy): home 98–99, puzzles 97–99, accessibility 100, CLS 0. **≥ 95 met.**
  - **JavaScript:** every page 294.6 of 295 kB, not trimmed (Chaal's share is its route definitions); `check-bundle.ts --routes=chaal` lists each page (analysis 109.6 kB, a game 104.1, a local game 84.0, puzzles 80.6; the layout 73.1).
  - **The engine:** ready in 138 ms; depth 18 in 0.27–1.6 s on a desktop.
  - **Tests:** `pnpm test:e2e` 3,443 passed and 1 flaky (fixed), 65.7 min; after every fix, Chaal's flows 63/63 and the review of the changed pages 252/252. `pnpm test` 190 files, 2,210 tests (4 workers). Storybook 693 of 694 (a core primitive's menu under load; passes alone), then Chaal's stories 142/142 after the last fixes.
- **Template matrix:** all layers, each `--keep-…`, and every layer kept, in scratch clones of the working tree with CI's env. Stripping Chaal left Task 84's `tests/server/chaal-curation.test.ts`, and `segment-nav.tsx` was unused without Parda and Chaal; both are in `strip-demo.ts` now, then every row passed.
- **Flakes fixed:** three community flows clicked before hydration (they wait for the event stream now); `message-usage.test.ts` took 15.6 s (one pass now, under a second); the arena story had no session.
- **Deviations:**
  - `/security-review` ran in the main session (above).
  - `pnpm test` runs with `--maxWorkers=4` on this machine: the default ran it out of memory, twice, with nothing else open.
  - The entry wasn't trimmed: 0.4 kB is left for Part 8's first routes, which will need the budget raised or the route definitions split.
  - No migration.
- **For the owner:**
  - Decide on the redesigns the finish review left (0275).
  - Check the board's spoken moves with NVDA, and the engine on a mid-range phone.
  - Run `pnpm db:migrate` on Neon (Task 84's `0048_chaal_curation` and any before it: `pnpm diagnose`).
  - Push, or run the template job, before Part 8.

**Out of scope for Part 7:**
- variants (Chess960, Crazyhouse…);
- the Bot API;
- hosting games or ratings of our own;
- our own websockets;
- puzzle races;
- private messages (`msg:write`);
- creating tournaments or broadcasts;
- native apps;
- AI commentary.

---

## 14. Part 8: Kharcha, a personal expense tracker and bill splitter (Tasks 86–97, done)

Part 8 grows the Expenses showcase app into **Kharcha** (खर्च, "spending"), a personal expense tracker and bill splitter with its own URL, shell and brand. It is built as a layer the way Taskline is (0208).
- **Track:** your own spending, with receipts, categories, tags, payment methods, budgets, recurring expenses, search and insights.
- **Split:** bills with friends and groups (a trip, a flat), in any split, with balances per currency, and settling up recorded.
- **UX reference:** New Expensify (`https://new.expensify.com`):
  - conversations with expense cards;
  - the expense in a side panel;
  - search with typed filters and saved searches;
  - a to-do Home;
  - one primary action per screen.

  We copy its patterns, never its look, name, art or copy.
- **Visitors** try it as a guest with sample data and placeholder friends, claimed on sign-up. The admin runs limits and defaults from `/admin/kharcha`.

Like sections 10–13, **each task can be done in a fresh session that has read nothing else** but CLAUDE.md, section 10.1 and this section. Where a task says "check", check the code, because it moves.

**Part 8 starts after Part 5 (Tasks 54–58), when the owner says so.**
- It doesn't depend on Parts 6 or 7.
- Where they have already added a core piece Kharcha can use (`guest_scope`, the `.impeccable` path narrowing), Kharcha uses it. Otherwise it does without or adds it as 12.5 describes.

### 14.1 How to run a Part 8 task

As 12.1, with these differences:
- **Read:** CLAUDE.md, 10.1, then this whole section 14.
- **e2e:** only for what the task changed, e.g. `pnpm test:e2e e2e/flows/kharcha.spec.ts` or the review of `/app/kharcha`. Use PowerShell for `--grep /app/...`, because Git Bash rewrites the path. The full `pnpm test:e2e` runs once, in Task 97.
- **Commit:** `feat: Part 8 Task N, <name>`, one commit on `main`, not pushed.
- **"Done" summary:** mark the task in 14.3 and replace its section with a summary (what changed, numbers, deviations, left for the owner).
- **Decisions:** numbered from the next free one when the task is written, nothing reserved. The first Part 8 decision records:
  - Kharcha as a layer at `/app/kharcha`;
  - people as the identity;
  - the ledger;
  - money per currency (14.5).

### 14.2 Owner's choices (2026-11-03)

| Topic | Choice |
| --- | --- |
| What it is | A **personal expense tracker and bill splitter**, with UX on the level of New Expensify |
| Not in it | No AI: no receipt reading, auto-categorizing or assistant. No bank, card or wallet connections. No accounting exports or app integrations. No company or office expenses: workspaces, approvals, expense reports, reimbursement, per diem, mileage, invoices, travel, company cards. No real money movement: settling up records a payment made elsewhere |
| Where | **A layer of its own like Taskline**, at **`/app/kharcha`**, admin at `/admin/kharcha`, removable with `pnpm strip-demo` |
| Name | **Kharcha**, a working name (the base path lives in `features/kharcha/links.ts`) |
| The Expenses app | **Replaced**, as Kanban was (0210). Each owner's categories, expenses, budgets and import keys move into Kharcha with the same ids, guests included. `/apps/expenses/*` redirects, and its code is removed (Task 95, once Kharcha does everything it did) |
| Visitors | Try it as a guest: seeded personal spending, placeholder friends and two groups, claimed on sign-up (0186) |
| Money | Integer minor units per currency. Totals and balances are per currency and never converted on their own. A payment in another currency uses a rate the user types |
| Look | Our own brand on Graphite, dark and light, from a comp the owner picks in Task 87. Never imitates Expensify |
| Git | As Part 5 |

### 14.3 Status

| Task | Name | Effort | Status |
| --- | --- | --- | --- |
| 86 | Foundation: the `kharcha` layer, people, the money core (splits, ledger, balances), access, activity, guests | xhigh | Done |
| 87 | Design direction: UX notes, comps (the owner picks), tokens, brand, the kit | high | Done |
| 88 | Shell, brand, landing, auth pages, Home, onboarding, the create menu | high | Done |
| 89 | Expenses and receipts: add and edit, the expense panel, categories, tags, methods, rules, a first Spend list | xhigh | Done |
| 90 | Friends, groups and splitting: people, invites and joining, groups, the split editor, threads, freshness | xhigh | Done |
| 91 | Balances and settling up: balances everywhere, settle up, simplify, remind | high | Done |
| 92 | Conversations, notifications and email: comments, mentions, reactions, unread, digests, the daily job | high | Done |
| 93 | Spend: the search language, filters, saved searches, views and charts, bulk actions, CSV import and export | xhigh | Done |
| 94 | Budgets, recurring expenses and insights | high | Done |
| 95 | Expenses moved in: migration, redirects, the old app removed | high | Done |
| 96 | Admin: overview, settings, default categories, abuse controls | medium | Done |
| 97 | Wrap-up: full e2e, accessibility pass, template matrix, finish review | medium | Done |

- **Order is fixed.**
  - 86–89 make a working personal tracker.
  - 90–92 add splitting and the conversations.
  - 93–94 add finding and planning.
  - 95 replaces Expenses once Kharcha covers everything it did.
  - 96 adds the admin.
- **Nav links and to-dos arrive with their routes and data,** never before.

### 14.4 What exists today (facts the tasks rely on)

Checked 2026-11-03, after Task 53; check again.

**The Expenses app (0192, Task 43), replaced in Task 95:**
- **Tables** (`src/server/db/schema/apps/expenses.ts`, migration `0014_expenses_habits`; every `owner_id` cascades):
  - `expense_category`: name unique per owner in any case, colour from `APP_COLORS`, one of 12 icons;
  - `expense_transaction`:
    - `amount_minor` bigint > 0;
    - currency as text, NPR or USD in code;
    - `occurred_on` date;
    - note up to 200 characters;
    - category set null;
    - `import_key`.
  - `expense_budget`: category (cascade), `month` as its first day, currency, amount; unique (category, month, currency);
  - `expense_import`: key, fingerprint, result.
- **Code:**
  - `src/features/apps/expenses/`:
    - `types.ts`: `MINOR_UNITS = 100` hard-coded, `toMinor` and `toMajor`;
    - `schema.ts`, `search.ts`;
    - `queries.ts`: Query only, no DB collections;
    - `format.ts`;
    - `import.ts`: `previewImport`, `guessMapping`;
    - `icons.ts`;
    - components: `expenses-home.tsx`, the dialogs, `categories-page.tsx`, `import-page.tsx`.
  - `src/server/apps/expenses/{repository,service}.ts`: `ownedBy`, `seedExpenses`, `claimExpenses` (merges same-name categories), `expensesUsage`.
  - `src/functions/apps/expenses.ts`: 11 functions, `requireAppUser` → `withAppServices`.
  - Routes `src/routes/_apps/apps/expenses/{index,categories,import}.tsx`.
- **Quotas:** 5,000 expenses, 30 categories; imports of 1,000 rows, 10 an hour.
- **Lists that name it** (Task 95 removes it from each):
  - `APP_SLUGS` and `APPS` (`src/features/apps/registry.ts`), `APP_SERVERS` (`src/server/apps/registry.ts`, spread into `GUEST_DATA`);
  - the guard test's `APP_FUNCTIONS`;
  - `SPECS.apps` in strip-demo (paths and schema);
  - `e2e/support/pages.ts`, `e2e/harness/inbox.ts` (`reviewExpenses`), `e2e/support/fixtures.ts`, `tests/unit/route-seo.test.ts`;
  - `e2e/flows/expenses-habits.spec.ts` (Habits stays);
  - 131 `expenses_*` messages;
  - `docs/guides/apps.md` ("Expenses (0192)");
  - portfolio projects' `app_slug`.
- **Not in it:** receipts, tags, merchants, payment methods, recurring expenses, splits, search, and filters beyond month and currency.

**How Kanban moved into Taskline (0210), the pattern to copy:**
- **Migration:** `drizzle/0017_kanban_to_taskline.sql` (`drizzle-kit generate --custom`, PL/pgSQL) copied the rows with the same ids, guests included, wrote activity and rewrote `app_slug`. `0018_drop_kanban.sql` dropped the old tables. Tested by `tests/server/taskline-kanban-migration.test.ts`.
- **Redirects** live inside the new layer (`src/routes/_taskline/apps/kanban/`), so they survive without the apps layer.

**Taskline, the layer to copy from** (copied as patterns, never imported, because `--keep-kharcha` must build alone, 0215):
- **Routes:** the section route `src/routes/_taskline/route.tsx` (`staticData: { brand }`, title, `NOINDEX`, font preloads, its own 404), then the public pages, then `_shell/route.tsx`:
  - signed in only: `beforeLoad` redirects to sign-in;
  - the nav query is imported lazily.
- **Feature:**
  - `brand.ts`: a `SectionBrand` with accent, icons and manifest;
  - `links.ts`: `linkOptions` helpers;
  - `shell/`: public frame, auth frame, shell layout, sidebar, palette, shortcuts dialog, user menu, mark.
  - The manifest is a Nitro route (`src/server/routes/taskline-manifest.ts`), registered in `vite.config.ts` with `// @taskline`.
- **Middleware** `src/middleware/taskline.ts`: `requireTasklineUser` (a session, guests included; sets `{ id, isGuest, permissions }`) → `withTasklineServices` (`db`, `imageStore`, `deliver`).
- **Server:**
  - `access.ts` (the resolver, `assertCan`), `activity.ts`;
  - `rev.ts`: `saveVersioned`, `staleError`;
  - `notify/{produce,deliver,inbox}.ts`:
    - `produce` runs in the transaction;
    - `deliverInstant` runs after the commit with `waitUntil`, coalescing within 5 minutes;
    - `sendDigests` runs from the daily job.
  - `cron.ts` + `src/server/routes/cron-taskline.ts`: bearer `CRON_SECRET` with `timingSafeEqual`, `vercel.json` at `15 1 * * *`;
  - `sandbox.ts`: `seedSandbox`, `claimSandbox`, `TASKLINE_GUEST_DATA`;
  - invitations accepted in `databaseHooks.session.create.after` (`src/server/auth/auth.ts`, inside markers);
  - comments and files in `collab/service.ts`: rate limits through `enforceRateLimit`, attachments with an `entity_type`, the upload scope in `src/features/attachments/constants.ts`.
- **Email:** templates in `src/server/email/templates/emails.tsx` and `index.ts`, in markers, with preview fixtures.
- **Tests:**
  - `tests/server/taskline-access.test.ts`: callers × operations, expecting ok, NOT_FOUND or FORBIDDEN;
  - `tests/server/guarded-functions.test.ts`: `TASKLINE_FUNCTIONS` with the middleware regex. Every functions file must be listed.
- **Storybook:** `@/functions/*` is aliased to `.storybook/mocks/functions/*`, so each functions file needs a mock.
- **strip-demo:**
  - `LAYERS` in `scripts/lib/strip-markers.ts`;
  - `SPECS.taskline` in `scripts/strip-demo.ts`: sentinel, paths, `packageScripts`, `crons`, schema. List every schema file: Taskline's list misses three;
  - the matrix in `.github/workflows/ci.yml`.

**Core to reuse:**
- **Money:**
  - `formatCurrency`, `parseLocaleNumber`, `currencySymbol`, `DEFAULT_CURRENCY = "NPR"`, `APP_TIME_ZONE` (`src/lib/i18n/intl.ts`);
  - `NE_CURRENCY_SYMBOLS` (`intl-ne.ts`: NPR, USD, INR);
  - `currency()` (`src/lib/validation.ts`, two decimals at most);
  - `CurrencyField` (reads Devanagari input).
- **Dates:**
  - `src/lib/i18n/date-only.ts`: `todayInZone`, `addDays`, `addMonths`, `monthDays`, `weekdayOf`, `dayRangeInZone`;
  - `formatMonthShort` and `formatDayMonth` are still inside apps markers in `intl.ts`.
- **CSV:** `src/lib/csv.ts` (`parseCsv`, `parseCsvDay`, `toCsv`, `downloadCsv`) and `CsvSourcePicker`.
- **Server:** `lockQuota` (`src/server/db/quota.ts`), `enforceRateLimit`, `withAudit`, `requirePermission`, `zodInput`, `loadDetailOr404`, `waitUntil`.
- **Attachments:**
  - the flow: sign, upload direct, `confirmUpload`, `syncEntityAttachments`, then the cron cleans up;
  - scopes are in `UPLOAD_RULES`;
  - guests lack `attachments:upload`, so an app passes its own `UploadTransport`, as Notes and Taskline do.
- **Kit:**
  - `DataTable` (bulk actions, CSV, saved views), `FilterBar`, `Sheet`, `ScrollRegion`, `StatCard`, `EmptyState`, `useConfirm`, `FormDialog`, `useHotkeys`, `StaleVersionAlert`;
  - charts (`AreaChart`, `BarChart`, `LineChart`, `DonutChart` with `colors`, `Sparkline`), lazy in `ChartFrame`;
  - accents on `data-accent`: indigo, violet, emerald (Taskline's), amber, rose. A new one goes in `ACCENTS`, `app.css` and `design-tokens.test.ts`.
- **Guests:**
  - `GUEST_DATA` (`src/server/guests/data.ts`);
  - `seedGuest` and `claimGuest`, each in one transaction; the claim moves attachments;
  - 30 anonymous sign-ins per IP per hour; guests are deleted after 7 days.

**Bundle:**
- The entry was 267.5 of 275 KB after Task 53, and each route definition adds about 0.3 KB to every page (0217).
- Kharcha plans about 16 route files (≈ 4–5 KB) and removes Expenses' 3.
- If Parts 6 or 7 ran first, measure the headroom in Task 86, and settle it as a decision before Task 88.

### 14.5 Architecture (every task follows it)

**Paths:**

| Part | Path |
| --- | --- |
| Routes | `src/routes/_kharcha/route.tsx` (pathless: `staticData: { brand: KHARCHA_BRAND }`, `kharchaHead`, its own 404), `src/routes/_kharcha/app/kharcha/**` (public pages, then `_shell/**`), the old addresses in `src/routes/_kharcha/apps/expenses/$.tsx`; admin at `src/routes/_admin/admin/kharcha/**` |
| Feature | `src/features/kharcha/`: `brand.ts`, `links.ts` (`kharchaLinks`), `types.ts`, `schema.ts`, `search.ts`, `queries.ts`, `money/` (isomorphic: `split.ts`, `ledger.ts`, `simplify.ts`), `kit/` (`Money`, `PersonAvatar`, `ExpenseCard`, `PaymentCard`, `ReceiptViewer`…), `shell/`, `home/`, `expenses/`, `people/`, `groups/`, `threads/`, `settle/`, `spend/` (with `query/`, the search language), `insights/`, `budgets/`, `recurring/`, `settings/`, `admin/` |
| Server | `src/server/kharcha/`: `access.ts`, `people.ts` (`ensurePerson`, `mergePerson`), `ledger.ts`, `activity.ts`, `rev.ts`, `notify/`, `<module>/{repository,service}.ts`, `guest-data.ts`, `cron.ts`, `manifest.ts`, `admin/` |
| Functions | `src/functions/kharcha/*.ts` (`requireKharchaUser` → `withKharchaServices`), `src/functions/kharcha-admin/*.ts` (`requirePermission` → `withServices`), and the public invite lookup `src/functions/kharcha/join.ts` (rate limited) |
| Middleware | `src/middleware/kharcha.ts` |
| Schema | `src/server/db/schema/kharcha/*.ts`, tables `kh_*`, exported with `// @kharcha` |
| Nitro | `src/server/routes/{kharcha-manifest,cron-kharcha}.ts`; `vite.config.ts` and `vercel.json` with `// @kharcha`; `knip.json` entries |
| Storybook | `.storybook/mocks/functions/kharcha*/…`, one per functions file; fixtures in `.storybook/mocks/kharcha.ts` |
| Layer | `"kharcha"` in `LAYERS`; `SPECS.kharcha`: sentinel `src/server/kharcha`, paths, every schema file, `crons: ["/api/cron/kharcha"]`, `packageScripts: ["db:seed-kharcha"]`; `--keep-kharcha` in the CI matrix |
| Docs | `docs/guides/kharcha.md` (a section per module), its row in CLAUDE.md's guide table |

**Shared changes (core, unmarked):**
- **Currencies:** `src/lib/i18n/currency.ts`.
  - `CURRENCIES`: the ISO codes Kharcha can offer (NPR, INR, USD, EUR, GBP, AUD, CAD, JPY, CNY, AED, QAR, SAR, MYR, KRW, SGD, THB…).
  - `minorDigits(code)`, from `Intl.NumberFormat(…).resolvedOptions().maximumFractionDigits`: JPY 0, NPR 2, KWD 3.
  - `toMinor` and `toMajor` by those digits, and a `money(code)` Zod helper for amounts with the currency's own digits.
  - `NE_CURRENCY_SYMBOLS` extended to the offered list.
- **Dates:** `formatMonthShort` and `formatDayMonth` leave the apps markers (0215).

**People (the identity everywhere):**
- **`kh_person`** is anyone money can be owed to or by:
  - a user: `user_id` unique, set null on account delete, `display_name` kept;
  - or a contact someone added: a name, an optional email and `created_by`.
- **Email is unique among people** (lowercase). Two users who add the same friend's address share one person, so when that friend signs up, both see their balances.
- **A name-only contact is private to its creator.** Adding an email to it later merges it into the person who already has that address.
- **`mergePerson(tx, from, to)`** remaps every reference, then deletes `from`, in one transaction:
  - payers, shares, ledger, payments, members, friends, comments, reactions, activity.
  - It's used by the guest claim, by adding an email to a contact, and by joining, and is tested reference by reference.
- **Joining:**
  - a person with an email is linked to the user who signs in with that **verified** address (`databaseHooks.session.create.after`, in markers, as Taskline's invitations);
  - an invite link's token (single use, 14 days) can instead link it to a signed-in account with another address, after a confirm.
- **A user's own person** is created on first use (`ensurePerson`, `on conflict do nothing`), together with their `kh_profile`.

**Money core** (`features/kharcha/money/`, isomorphic and pure, with unit and property tests):
- **An expense** has:
  - an amount: minor units > 0. A refund is its own kind and counts as negative spending;
  - a currency;
  - payers: each a person and an amount, together the amount;
  - shares: each a person and what they owe, together the amount.
- **Split methods**, each giving exact shares:
  - equal; exact amounts; percentages (in basis points, so integers); shares (weights); adjustments (equal, plus or minus per person);
  - **itemized:** lines assigned to people and split equally among them, with tax and service charge spread in proportion (presets: VAT 13%, service charge 10%);
  - "they owe the full amount" and "I owe the full amount".
- **Rounding:** largest remainder in minor units, ties broken by the order shares were entered, so the same input always gives the same shares.
- **The ledger** (`kh_ledger`):
  - each expense and payment writes who owes whom, in its own transaction, and rewrites those rows on edit, delete and restore;
  - debtors and creditors are matched greedily in entry order, which is exact in integers. With one payer it is simply "each person owes the payer their share";
  - a payment from X to Y writes "Y owes X" for its amount.
- **Balances** are sums over the ledger: per pair, per group and overall, each per currency.
  - **Invariants,** tested on every write path:
    - each expense's rows add up to its debts;
    - the nets of every group, and of everyone, sum to zero.
- **Simplify** (a group setting, per currency):
  - nets matched largest debtor to largest creditor, at most n − 1 suggestions;
  - suggestions only: records never change.
- **Across currencies:** a payment settles a debt in that debt's currency. It may note what was paid in another currency at a typed rate (`paid_currency`, `paid_amount`, `rate`). Nothing is converted on its own.
- **Spending** (what search, budgets and insights total) is **your share** of each expense, not what you paid. Payments are never spending.

**Access** (`src/server/kharcha/access.ts`):
- What the caller can't see is a 404. What they can see but not change is FORBIDDEN, with a reason (0187, 0204).

| Caller | Personal expense | Shared expense, no group | A group and its expenses |
| --- | --- | --- | --- |
| Its owner or a participant | everything | view, edit, delete, restore, comment | — |
| A current group member | — | — | view, add, edit, delete, restore, comment, settle |
| A former member (left or removed) | — | still a participant of their own | the history, read only |
| Anyone else, guests included | 404 | 404 | 404 |
| `kharcha:read` | the admin's counts only, never the data (0186) | same | same |

- **Resolvers first:** `resolveExpense`, `resolveGroup`, `resolveFriend` and `resolvePayment` run before anything else in every service.
- **Private lists:** categories, tags, payment methods and rules belong to one person.
  - On a shared expense, each participant's share carries **their own** category and tags.
  - These default from the creator's built-in key: the creator's Food becomes the participant's Food.
- **Leaving or removing:** leaving a group, or removing a member, needs a zero balance in that group. Otherwise it's FORBIDDEN, with the amounts.

**Data model** (`kh_` tables; each task adds its own; a column that points at a later table arrives with that table):

| Table | Holds | Task |
| --- | --- | --- |
| `kh_settings` (one row, `version`) | the admin's quotas, offered currencies, default categories (en/ne names, icon, colour, order), invites and reminders on or off, receipt limits, digest hour | 86 |
| `kh_person` | user_id? (unique, set null), email? (unique, lowercase), display_name, color, created_by?, created_at | 86 |
| `kh_profile` | user_id (key, cascade), person_id, home_currency, time_zone (default `APP_TIME_ZONE`), locale (for email), default_split, `notify` jsonb, focus, onboarded_at, pay_note (shown to friends: how to pay you), invites_blocked_at, rev | 86 |
| `kh_friend` | owner person, friend person, nickname, hidden; made both ways by adding or by the first shared expense | 86 |
| `kh_group`, `kh_group_member` | group: name, kind (trip / home / couple / event / other), color, icon, default currency, `settings` jsonb (default split, simplify), start_on, end_on, created_by, archived_at, version. Member: group, person, role (owner / member), joined_at, left_at | 86 |
| `kh_expense` | group_id?, created_by, kind (expense / refund), title, merchant, notes, amount_minor, currency, spent_on, `split` jsonb (method, inputs, itemized lines), version, deleted_at (trash); later: recurring_id (94), import_key (93), a `simple` tsvector over title, merchant and notes (93) | 86 |
| `kh_expense_payer`, `kh_expense_share` | payer: expense, person, amount, method_id? (theirs, 89). Share: expense, person, owed, category_id? (theirs, 89) | 86 |
| `kh_payment` | group_id?, from_person, to_person, amount_minor, currency, paid_currency?, paid_amount?, rate?, method (a label), note, paid_on, created_by, version, deleted_at | 86 |
| `kh_ledger` | source (an expense or a payment), group_id?, debtor, creditor, amount_minor, currency; indexes per pair and per group | 86 |
| `kh_activity` | group_id?, pair (person_lo, person_hi)?, expense_id?, payment_id?, actor, kind, data jsonb (from / to), at | 86 |
| `kh_category`, `kh_tag`, `kh_share_tag`, `kh_method` | personal. Category: owner, key? (the built-ins'), name (unique in any case), color, icon, position, archived_at. Tag: owner, name. A share's tags. Payment methods: Cash, eSewa, Khalti, a card, as labels only | 89 |
| `kh_receipt_draft`; receipts as `attachment` rows (`entity_type` `kh_expense` or `kh_receipt_draft`) | a receipt uploaded before its details: owner, created_at; it becomes an expense | 89 |
| `kh_merchant_rule` | owner, match (contains / equals), pattern, then a category, tags, a method | 89 |
| `kh_invite` | person, email, invited_by, group_id?, token hash, expires_at, sent_at, accepted_at | 90 |
| `kh_comment`, `kh_reaction`, `kh_read`, `kh_notification` | comment: thread (a group, a pair or an expense), author, body text, mentions, edited_at, deleted_at. Reaction: comment, person, emoji (a fixed set). Read: person, thread, last_read_at. Notification: Taskline's shape | 92 |
| `kh_saved_search`, `kh_import` | saved search: owner, name, query, position. Import: idempotency key, owner, fingerprint, result | 93 |
| `kh_budget`, `kh_budget_month`, `kh_budget_alert` | budget: owner, category? (null = everything), currency, period (week / month / year), amount, starts_on. Month: one month's own amount. Alert: budget, period start, threshold (80 / 100), sent once | 94 |
| `kh_recurring` | owner, template jsonb (an expense with its payers, shares, split and group), cadence (weekly / monthly / yearly, every n), next_on, ends_on?, paused, last_made_on; each occurrence made once (unique) | 94 |
| `kh_daily_stat` | day, counts for the admin's overview | 96 |

**Server patterns:**
- **Every write is one transaction:**
  1. resolve access;
  2. make the change;
  3. `writeLedger`;
  4. `recordActivity`;
  5. bump the `rev` of everyone the change touches;
  6. `produce` the notifications;
  7. `deliver` after the commit.
- **Text fields save with `version`** (`saveVersioned`, `StaleVersionAlert`), as in Taskline (0205).
- **Trash:** a deleted expense or payment can be restored for 30 days by anyone who could edit it. Its ledger rows go and come back with it.
- **Quotas** under `lockQuota` per person, with defaults in `kh_settings` and smaller ones for guests:
  - 10,000 expenses;
  - 50 groups, 50 members per group;
  - 500 friends;
  - 100 categories, 200 tags;
  - 30 recurring expenses, 30 budgets;
  - 10 receipts per expense.
- **Rate limits:**
  - uploads: 60 an hour;
  - comments: 60 per 10 minutes;
  - invites: 20 a day, none for guests;
  - reminders: one per friend per day;
  - imports: 10 an hour.

**Freshness:**
- One `rev` per person (`kh_profile.rev`), bumped for everyone a change touches.
- Open pages poll `getMyRev` every 15 s while visible, and on focus; a change refetches the page's queries.
- Unread counts are polled every 60 s.
- No websockets (0209).

**Client state:**
- TanStack Query only, so TanStack DB never loads on Kharcha's pages.
- Edits, comments and payments patch the cached pages optimistically.
- Loaders `await import()` their queries (0194).

**UX** (patterns from New Expensify, in our own look):
- **Desktop:**
  - a nav rail: Home, Spend, People, Insights, and Account at the bottom;
  - a list pane: conversations or results;
  - the content;
  - the expense in a right-hand panel: a masked sheet with `unmaskOnReload: true`, so a reload opens the expense page.
- **Phones:**
  - bottom tabs and a floating **+**: Add expense, Split a bill, Settle up, Add a receipt, Add a friend, New group;
  - every panel is full screen.
- **Conversations:** each friend and each group is a thread holding:
  - expense and payment cards: amount, who paid, your part, the receipt thumbnail, settled or not;
  - comments;
  - system lines ("Asha changed the amount from … to …");
  - a composer whose **+** adds an expense right there.
- **One primary action per screen,** changing with the state (Settle up, Remind, Add expense). Everything else goes in a More menu.
- **Search:**
  - a bar with chips and a typed language (`category:food amount>500 date:this-month with:asha`);
  - saved searches in the nav;
  - results as a list, a table or a chart.
- **Home is a to-do list:**
  - receipts that need details, debts to settle, budgets near their limit, recurring expenses due, possible duplicates;
  - then the totals ("you owe" and "you're owed", per currency) and this month against last.
- **Fix badges** on expenses: uncategorized, a possible duplicate, a receipt without details.
- **Receipts:**
  - drop a file anywhere to start an expense;
  - a viewer with zoom, rotation and pages (a PDF opens in a new tab);
  - camera capture on phones.
- **Focus mode** shows only unread and unsettled conversations.
- **Keyboard:** the ⌘K palette and shortcuts (`useHotkeys`, the shortcuts dialog).
- **Money** is drawn by one `Money` component:
  - tabular figures;
  - the direction in words and an icon as well as colour ("you're owed", "you owe");
  - Devanagari digits in Nepali.

**Notifications and email** (Task 92, Taskline's `produce`, `deliver` and digest pattern):
- **Kinds:**
  - added you to a group;
  - an expense involving you was added, edited or deleted;
  - a payment to you;
  - a mention, or a comment in your thread;
  - a reminder;
  - a budget at 80% or 100%;
  - a recurring expense was made.
- **Instant email** by default only for "added you", payments and reminders. The rest go in the daily digest. Each kind can be changed in settings.
- **People without an account** get email only for an invite or a reminder, never more than one a day, with a one-click unsubscribe (`List-Unsubscribe`) that stops all of it.
- **Templates:** `kharcha-invite`, `kharcha-notification`, `kharcha-reminder` and `kharcha-digest`.
  - In the recipient's language, or the inviter's for people without an account.
  - Branded Kharcha.
  - Guests, and contacts without an email, get none.
- **`GET /api/cron/kharcha`** runs daily at 01:30 UTC (07:15 Kathmandu). Each step is idempotent:
  - recurring expenses due (with catch-up, 94);
  - budget alerts not yet sent (94);
  - digests;
  - purging trash older than 30 days;
  - expiring invites;
  - pruning read notifications older than 90 days;
  - the admin's daily counts (96).

**Routes** (under `/app/kharcha`; few, for the bundle):
- **Public:**
  - `/`, the landing: `seo()`, sitemap, JSON-LD `SoftwareApplication`; signed-in visitors go to `/home`;
  - `/sign-in` and `/sign-up`;
  - `/join/$token` (noindex).
- **Shell:**
  - `/home`;
  - `/spend`: the list contract plus `q`, `view` and `groupBy`;
  - `/insights/$tab`: overview, budgets, trends, statement;
  - `/people`: friends and groups;
  - `/g/$groupId`: the group's thread, with `?tab=` for balances, totals and settings;
  - `/f/$personId`: the friend's thread;
  - `/e/$expenseId`: the expense page, also a masked panel from anywhere;
  - `/import`;
  - `/settings/$tab`: profile, preferences, categories, tags, methods, rules, recurring, notifications;
  - `/account`.
- **Old addresses:** `/apps/expenses/$` → a 301 to the matching page.
- **Admin:** `/admin/kharcha` (overview) and `/admin/kharcha/settings` (default categories as a tab), in a `kharcha` group in `ADMIN_GROUPS`.

**SEO:** only the landing is indexable (`INDEXABLE`, the sitemap). Everything else is `noindex`, through the shell layout and `privateHead()`.

**Admin:**
- Permissions `kharcha: ["read", "configure"]`, with labels, audit actions and targets, `ADMIN_SECTIONS` and commands.
- `assertRoutePermission` on each admin route; every write `withAudit`.
- The admin sees counts, never anyone's expenses (0186).

**Guard tests:**
- `KHARCHA_FUNCTIONS` with the middleware regex;
- the public `join.ts` in its own list;
- admin files in `GUARDED_FUNCTIONS`;
- `tests/server/kharcha-access.test.ts` runs every operation as each of these callers: the owner, a friend on the expense, a group member, a former member, a stranger, a guest, an admin.

### 14.6 Rules for every Part 8 task

- **Design flow** (Task 87 sets it, every UI task follows it):
  - build with `ui-ux-pro-max:ui-styling` on shadcn;
  - finish with `impeccable` critique and polish, plus Playwright MCP screenshots at 390/768/1280 in en/ne, dark and light, fixing what they show;
  - charts and stat tiles use `dataviz`.
  - Expensify is a reference for flows only: never its colours, logo, illustrations or copy.
- **Layer independence:** nothing is imported from the portfolio, apps, Taskline, Parda or Chaal layers. Shared code is core and unmarked (0215).
- **Money:**
  - integers in minor units end to end, and no floating point anywhere;
  - every write path keeps the ledger's invariants, and a test proves it.
- **Every new page:** in `e2e/support/pages.ts` (a `kharcha:start/end` block) and `tests/unit/route-seo.test.ts`.
- **Every new functions file:** its Storybook mock and its guard-test entry. **Every app function:** its rows in the access matrix.
- **The guest seed and the claim** grow with each module, in both languages, and the guest flow in e2e keeps passing.
- **Strings:** both message files, prefix `kharcha_`; Nepali digits through `formatCurrency`.
- **Dates:** days are `YYYY-MM-DD`. "Today" and month edges are in the profile's time zone (`todayInZone`).
- **Keyboard first:** every action works from the keyboard, the split editor included; shortcuts are listed in the shortcuts dialog.
- **Bundle:** no page grows the entry beyond the budget. Charts, the receipt viewer and the split editor are lazy. Measure after each task.
- **Docs:** `docs/guides/kharcha.md`, decisions, CLAUDE.md.

### Task 86: Foundation (done)

Kharcha's data, money core, access and server, tested on PGlite, with no UI; Expenses untouched. Decisions 0277 (the layer, people, access, guests), 0278 (money and the ledger), 0279 (the bundle budget); the guide is `docs/guides/kharcha.md`.

- **Layer:** `kharcha` in `LAYERS`, `SPECS.kharcha` (its paths, `db:seed-kharcha`, the temporary knip entry `src/functions/kharcha/*.ts`), `--keep-kharcha` in CI's matrix; `src/server/db/quota.ts` is shared with `apps` and `taskline`.
- **Core:** `src/lib/i18n/currency.ts` (`CURRENCIES`: 25 codes, `minorDigits` from Intl, `toMinor`, `toMajor`, `formatMoney`, `money(code)`), `NE_CURRENCY_SYMBOLS` for every offered currency CLDR `ne` has a symbol for (checked against Node's ICU). `formatMonthShort` and `formatDayMonth` were already outside the apps markers.
- **Tables** (migration `0049_kharcha_foundation`): the twelve planned, with two changes from 14.5: `kh_expense_share` keeps everyone a split names, even at zero, and `kh_activity` has `subject_id` (who it was done to) so merging people is an indexed update.
- **Money core** (`src/features/kharcha/money/`): seven split methods with largest-remainder rounding through BigInt, the itemized presets (10% service, then 13% VAT), each expense's and payment's debts, balances, simplify, and the split's problem in words.
- **Server** (`src/server/kharcha/`): `people.ts` (`ensurePerson`, which hands a verified account the person waiting under its address; `mergePerson`), `access.ts` (the resolvers and refusals with reasons), `ledger.ts` (`writeLedger` and the balance sums), `activity.ts`, `rev.ts`, `rules.ts`, `settings.ts` (quotas under `lockQuota`, smaller for guests; offered currencies), `forget.ts` (an account or an expired guest going: what was theirs alone goes, what they shared stays without the account), and services for the caller, expenses, payments, groups and members, and friends. Five functions files (25 functions) behind `requireKharchaUser` → `withKharchaServices`, with Storybook mocks and sample data.
- **Core changes outside the layer:** `GuestData.forget` (an owner whose rows don't cascade from the user), called by `deleteExpiredGuests`; `forgetUser` in Better Auth's `beforeDelete` (in markers); `kharcha:read` and `kharcha:configure`, their labels, and `kharcha.settings.update` with its target for Task 96.
- **Guests:** `KHARCHA_GUEST_DATA`, scoped to `kharcha` (0236): 49 expenses (three months of spending with a refund, a coffee with Asha, the trip's four with an itemized dinner and a split by shares, the flat's rent, internet and electricity by percent), one payment, in the guest's language, written in bulk from the money core; the claim is `mergePerson`.
- **Dev data:** `pnpm db:seed-kharcha` (`scripts/lib/kharcha-seed.ts`): asha@, bikash@ and sita@kharcha.example.com share "Pokhara trip". The e2e harness's `prepareDatabase` seeds it, so a fresh `dev:local` database has it too.
- **Bundle:** the entry is 295.0 kB (294.6 after Part 7); the budget rises to 300 kB for Kharcha's routes (0279), and `check-bundle.ts` no longer counts Sentry's per-chunk release snippet, which a `.env` with `SENTRY_*` adds (309.9 kB for the same build).
- **Tests:** 71 new: `tests/unit/kharcha-money.test.ts` (21: each method, rounding, debts, balances, simplify, properties over 2,000 random expenses and 200 random ledgers), `tests/unit/currency.test.ts` (6), `tests/server/kharcha.test.ts` (12: the services, `expectLedgerConsistent` after every kind of change, versions, the trash, quotas, currencies), `kharcha-access.test.ts` (25 operations × 7 callers), `kharcha-people.test.ts` (3: `ensurePerson`, `mergePerson` checked against every foreign key to `kh_person` from the catalogue, an account going), `kharcha-seed.test.ts` (4: the guest's sample, the claim, expiry, the demo accounts); the guard test's `KHARCHA_FUNCTIONS`.
- **Gates:** typecheck, check, knip, `pnpm test` (196 files, 2,287 tests, `--maxWorkers=4`), build and the bundle check, `build-storybook`, `i18n:check` green. e2e: the harness (now seeding Kharcha's demo accounts) with the guest and health flows, 4 of 4; the task has no pages. `test:storybook` was stopped by Claude Code's low-memory reaper (run in the background); no story or story-imported code changed.
- **For the owner:**
  - run `pnpm db:migrate` on Neon (`0049_kharcha_foundation`);
  - rerun `pnpm test:storybook --maxWorkers=4` if you want that gate confirmed before Task 87.

### Task 87: Design direction (done)

**Done** (decision 0281; the guide's "The look"; the contract is [.impeccable/surfaces/kharcha.md](../.impeccable/surfaces/kharcha.md), the record [docs/design/kharcha.md](design/kharcha.md)).

**What changed:**
- **Direction:** impeccable's round (code-led, Operate) put one screen, the Pokhara trip's thread with the expense panel open, in three worlds: the udharo slate (the roll), the bahi khata (the pick) and a seamed console (a challenger), with five declined challengers and the category standard. **The owner picked Bahi Khata:** every friend and group is a page in the red cloth-bound shop ledger. The owner then approved comps of Home, the thread with the panel, and the split editor at 390 and 1280, light and dark (`.impeccable/mocks/kharcha/board.html`, gitignored).
- **UX notes** in the contract: what we take from New Expensify (14.5's patterns) and what we never take.
- **`src/styles/kharcha.css`:** both themes under `html[data-section="kharcha"]`, redefining Graphite's tokens so the shared kit follows; `--radius` 0.375rem; the `kh-*` colours, `--kh-c-<name>` for `KHARCHA_COLORS`, and the utilities `kh-display`, `kh-figures`, `kh-ruled`, `kh-margin`, `kh-double`, `kh-struck`, `kh-hatch`, `kh-ease`. Imported by `app.css` between `kharcha:start`/`end`.
- **Type:** Laila 700 (`@fontsource/laila`) as "Kharcha Display", with metric overrides and fallbacks measured in Chrome; `kharchaFontPreloads` (two files per locale) for Task 88's head.
- **The kit** (`src/features/kharcha/kit`): `Money`, `BalancePill`, `PersonAvatar` (`personInitials` by grapheme), `CategoryIcon` (`CATEGORY_ICONS`), `FixBadge` (`FIX_KINDS`), `ExpenseCard`, `PaymentCard`, `LedgerPage`/`LedgerLine`/`SystemLine`, `KharchaEmpty`, `KharchaWordmark` and `KharchaMark`; 30 `kharcha_kit_*`/`kharcha_empty_*` messages in both languages. The "Kharcha/Kit" stories (7) use `withKharcha` (`.storybook/mocks/kharcha-section.tsx`).
- **Tests:** `tests/unit/kharcha-tokens.test.ts` (6): 27 text pairs at 4.5:1 in both themes, the thread and the margin at 3:1, white initials on every person's colour, red never for money, the motion rule, the preloads.
- **strip-demo:** the new files are in `SPECS.kharcha`. The portfolio's `.impeccable` paths were already narrowed in Part 6.

**Deviations (0281):**
- **No study of New Expensify's help pages:** the owner said to design our own, Expensify only as a reference.
- **Three directions on one screen, then full comps of the chosen one,** as in Parts 6 and 7, not three full sets.
- **No new accent preset:** the section's tokens outrank the visitor's accent, as Chaal's do.
- **Built with impeccable alone;** `ui-ux-pro-max` wasn't needed for a kit this size.
- **The icon files** (favicon, manifest) are drawn from `KharchaMark` with the section in Task 88. Owe is a burnt ochre, not a red, so the brand's red never means debt.
- **The finish review** runs at the Part's wrap-up (Task 97), as in Parts 6 and 7.

**Numbers:** entry 295.0 of 300 kB, unchanged: the look adds CSS and fonts, and the kit is in no page yet. Laila: Latin 18.9 kB, Latin extended 3.8 kB, Devanagari 92.5 kB. Run, per the changed-files rule: `kharcha-tokens`, `strip-markers`, `message-usage`, `kharcha-money`, `currency` and `design-tokens` (40 tests); the Kharcha stories in en/light and ne/dark (14 of 14, axe included); `typecheck`, `check`, `knip`, `i18n:check`, `build` and the bundle check, the full `build-storybook`. No page changed, so no e2e run.

**Left for the owner:** nothing.

### Task 88: Shell, brand and Home (done)

**Done** (decision 0282; the guide's "The section and the shell" and "Home and onboarding").

**What changed:**
- **The section:** `src/routes/_kharcha/route.tsx` (pathless: `KHARCHA_BRAND` on `<html>`, `kharchaFontPreloads`, noindex, its 404), `brand.ts`, `links.ts` (`kharchaLinks`, `KHARCHA_PATHS`, `KHARCHA_SITEMAP`), the title suffix `· Kharcha`, the manifest (`src/server/kharcha/manifest.ts`, a Nitro route per locale in `vite.config.ts`), the icons in `public/kharcha/` (ख from Laila 700 as an SVG path on the cloth with the thread, PNGs rendered with Playwright).
- **Public pages:** the landing (`seo()`, `SoftwareApplication`, the sitemap; "Try it" starts a guest scoped to `kharcha`), sign-in and sign-up in a Kharcha auth frame, `/account` in the shell (a guest goes to sign-up).
- **The shell:** the red rail on a laptop (the mark, Home, Search, the caller's plate and menu), the red top bar, bottom tabs and the floating + on a phone; the guest banner, `ConfirmProvider`, the palette (⌘K) and the shortcuts dialog (`?`); the user menu (account or sign-up, language, theme, Admin when allowed, sign out). Only Home is in the nav: pages join with their routes.
- **Freshness:** the shell polls `getKharchaRev` every 15 s while visible and on focus; a moved `rev` refetches `kharchaKeys.user`.
- **Home** (`getKharchaHome`): to-dos (none yet), owed and owe per currency, this month against last (the caller's share), recent activity the caller may see, edits folded to one line.
- **Onboarding:** a card at the top of Home, not a dialog (a modal on load takes the first tab stop from the skip link): `kh_profile.start` (`track`/`split`, migration `0050_kharcha_onboarding`), the home currency, the time zone (the device's suggested). Skip saves what is set.
- **The + menu:** Add a friend and New group (Task 86's functions) as small dialogs; Add expense arrives in 89.
- **`/apps`:** a featured Kharcha card, in `kharcha` markers (it shows the icon file: the kit's colours exist only in the section).
- **Core:** `currencyLabel(code)` in `src/lib/i18n/currency.ts`; `setGuestScope` now also used by Kharcha.
- **Tests:** two Home and onboarding cases in `kharcha-access.test.ts` (what each caller's Home shows; onboarding is the caller's own); the guard test's `kharcha/me.ts` row (`getKharchaHome`, `completeKharchaOnboarding`); the route-SEO `INDEXABLE` entry; the "Kharcha/Shell" stories (4); `e2e/flows/kharcha.spec.ts` (2 flows); six reviewed pages in `e2e/support/pages.ts` and the e2e user `kharcha` (asha@kharcha.example.com); 115 `kharcha_*` messages in both languages.
- **Bundle:** the entry is 296.8 kB of 300 (295.0 before: six route files).

**Deviations:**
- `getMyRev` is Task 86's `getKharchaRev`.
- Onboarding's choice is a new column `start`: the planned `focus` is focus mode (Task 92).
- The + menu holds Add a friend and New group, since their functions exist; their pages and invites stay in Task 90.

**Gates:** typecheck, check, knip, `i18n:check`, build and the bundle check green. Tests on what changed: the unit, server and i18n files touched (198 + 11 tests), the Kharcha and apps stories in both Storybook projects (29 each), and e2e for Kharcha (the flows and the review of its six pages × 12, with `/apps`: 98 passed).

**For the owner:** run `pnpm db:migrate` on Neon (`0050_kharcha_onboarding`).

### Task 89: Expenses and receipts (done)

**Done** (decision 0283; the guide's "Lists" and "Expenses, receipts and Spend").

**What changed:**
- **Tables** (migration `0051_kharcha_expenses`): `kh_category`, `kh_tag`, `kh_method`, `kh_merchant_rule`, `kh_receipt_draft`, `kh_share_tag`; `kh_expense_share.category_id` and `duplicate_ok`, `kh_expense_payer.method_id`, `kh_profile.lists_at`. `kh_settings.categories` holds the default categories (`DEFAULT_CATEGORIES`, en and ne); `DEFAULT_METHODS` are Cash, Card, eSewa, Khalti. New quotas: categories, tags, methods, rules, receipts per expense, drafts (smaller for guests).
- **Server:** `lists/` (made once per person in the visit's language, CRUD and order for each list, merchants from history, `mergeLists` for `mergePerson`), `receipts/` (the `kharcha` upload scope through Kharcha's own functions, drafts, `linkReceipts`, `takeDraft`), `spend/` (`listSpend`, `spendRows`); the expenses service takes the caller's category, tags, method, receipts and a draft, applies the merchant rule or the last category when they're left out, keeps each person's part through a change of split, flags possible duplicates, and returns the expense with its receipts, fixes and history. Home's to-dos: receipt drafts and possible duplicates. `forgetUsers` removes a leaving account's lists, drafts and the receipts of what it deletes. Two functions files (`lists.ts`: 16, `receipts.ts`: 6) and three more expense functions.
- **Pages:** `/spend` (this month by default, newest first, search, category, order, pages; the panel over it is `?expense=`, masked as `/e/$expenseId`), `/e/$expenseId`, `/settings/$tab` (categories, tags, methods, rules). Spend joins the rail and tabs; Settings is in the user menu and the palette.
- **The expense dialog** (lazy; the + menu, `N`, Edit, a draft, files dropped anywhere): full screen on a phone; merchant completion; the rule or last category fills what wasn't chosen; tags typed (new ones made); receipts with progress, camera capture on phones. **The receipt viewer** (lazy): zoom, turn, pages; a PDF opens in a new tab. **Add a receipt** keeps uploads as a draft listed on Home.
- **Guests:** their lists, a merchant rule and categorized sample spending (one tea left uncategorized); the claim merges lists.
- **Core:** `TextField` takes `list` (a datalist); `ExpenseCard` takes a `link` title and an `aside`; the e2e harness serves a stand-in for Cloudinary (`e2e/harness/cloudinary.ts`) and the server under test uses it.
- **Tests:** `tests/server/kharcha-spending.test.ts` (9), 26 new rows in the access matrix (51 operations), the merge test reaching every new foreign key and merging lists, the guard test's two new files; "Kharcha/Expenses" stories (7); e2e: a guest adds an expense with a receipt, finds it on Spend and opens its panel and page; seven new reviewed pages (Spend, an expense, four Settings tabs); 195 `kharcha_*` messages in both languages.
- **Bundle:** the entry is 297.9 kB of 300 (296.8 before: three route files).

**Deviations:**
- Built-in categories are stored with the name of the first visit's language, not looked up by key at render time (0283).
- Private-field history (category, tags, method) is kept only on an expense that is the caller's alone.
- The receipt's fix badge marks a draft on Home; an expense's badges are "uncategorized" and "duplicate".
- Spend and Settings render through `SpendView` and `SettingsView` (props), so stories can show them without the route tree.
- The design pass was the e2e review (axe, overflow, CLS at 3 widths × 2 languages × 2 themes) and four Playwright screenshots (Spend and the panel at 1280, the dialog in Nepali dark at 390, Settings at 768), not a full impeccable critique.

**Gates:** typecheck, check, knip, `i18n:check`, build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server and unit files, the guard, route-SEO, strip-marker, attachments, i18n and form-field tests (12 + 4 files, 253 tests); the Kharcha stories in both Storybook projects (18 each); e2e for Kharcha (the review and flows: 146 passed, then the flows again after a fix: 3 of 3).

**For the owner:** run `pnpm db:migrate` on Neon (`0051_kharcha_expenses`).

### Task 90: Friends, groups and splitting (done)

**Done** (decision 0284; the guide's "Invites and joining", "People and threads" and "The split editor").

**What changed:**
- **Table** (migration `0052_kharcha_invites`): `kh_invite` (person, address, sender, group, the token's SHA-256, expiry, sent, taken by); `mergePerson` moves invites and drops one between the two.
- **Invites and joining** (`src/server/kharcha/invites/service.ts`): a single-use link for 14 days (32 characters, only its hash stored), from a group or not; guests send none, 20 a day per sender, one invite email a day per address, `kh_settings.invites` and `invites_blocked_at` honoured; the `kharcha-invite` email in the sender's language, after the commit. The public lookup (`join.ts`, 30 per visitor in 10 minutes) shows the sender, the group and the state only. Joining by the link after a confirm, or on any verified sign-in (`joinOnSignIn` in Better Auth's `session.create.after`, now a list `ON_SIGN_IN` with Taskline's), merges the invited person into the account's and writes "joined" lines.
- **Friends:** an address for a name-only contact (merging into whoever has it, the caller's name kept as a nickname), "Email them an invite" when adding, `canInvite`, `canAddEmail` and the open invite on `FriendView`; nickname and hide on the friend's page.
- **Groups:** someone new as a member (`addNewMember`); the new-group dialog takes kind, currency, a trip's dates, colour, icon and friends; the settings tab edits the details, default split and simplify at their version, the members (add, invite, remove), archive and leave.
- **Each person's own category** on a shared expense: their category of the creator's built-in key, on creating and for people an edit adds.
- **Pages:** `/people` (groups and friends with balances, `?q=`, hidden on asking), `/g/$groupId` (the thread, `?tab=settings`), `/f/$personId` (the thread, the balance in each shared group with links), `/join/$token`; People joins the rail, the tabs and the palette; Split a bill joins the + menu.
- **Threads** (`src/server/kharcha/threads/service.ts`): cards and system lines from existing rows (`activityLines`, now shared with Home), the newest 200, oldest first, a former member's up to leaving; expenses open in the panel over the thread.
- **The split editor** (lazy, `expenses/split-editor.tsx` on the pure `split-model.ts`): one payer or several; equal, amounts, percent, shares, adjust, itemized with the service-charge and VAT presets, or one owes all; each share live, the remainder or the sentence in a live region; native controls throughout. "Split with" (nobody, friends, a group) in the expense dialog.
- **Demo data:** Maya Tamang, a member of the trip without an account, invited by Asha (`KHARCHA_DEMO_INVITE_TOKEN`).
- **Tests:** `tests/server/kharcha-social.test.ts` (12), nine new access-matrix rows (56 operations), the merge test reaching `kh_invite`, the seed and spending tests updated, the guard test's `threads.ts`, `invites.ts` and the public `join.ts`; "Kharcha/People" stories (6); e2e: a guest splits a bill in their trip (equally, then exact amounts from the keyboard), six new reviewed pages (People, a group's thread and settings, a friend's thread, the invite as a visitor and signed in); 187 `kharcha_*` and `email_kharcha_*` messages in both languages.
- **Bundle:** the entry is 299.3 kB of 300 (297.9 before: four route files).

**Deviations:**
- `/g/$groupId` has two tabs, the thread and settings (members are in settings); balances and totals arrive with Tasks 91 and 94.
- The unsubscribe link and "never more than one a day" across invites and reminders are Task 92's; Task 90 limits invite emails to one a day per address.
- Invites past their date are refused when used; the daily job's clean-up is Task 92's.
- The design pass was the e2e review (axe, overflow, CLS at 3 widths × 2 languages × 2 themes) and the stories in both projects, not an impeccable critique with screenshots.

**Gates:** typecheck, check, knip, `i18n:check`, the build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server files, the guard, route-SEO, strip-marker, i18n and email tests (16 files, 299 tests); the Kharcha stories in both Storybook projects (24 each); e2e for Kharcha (the review and flows: 211 passed, then the invite pages again after resetting the lookup's limit in the review: 24 of 24).

**For the owner:**
- run `pnpm db:migrate` on Neon (`0052_kharcha_invites`);
- the entry budget has 0.7 kB left: Tasks 91–94 add routes, so it needs a decision before then.

### Task 91: Balances and settling up (done)

**Done** (decision 0285; the guide's "Balances and settling up").

**What changed:**
- **Money core:** `money/convert.ts` (`convertAt`: an amount at a typed rate in the other currency's minor units, BigInt, half up). The payments service refuses a paid amount the rate doesn't give, or the same currency (`assertPaidAtRate`).
- **Balances:** `groupPairs` in the ledger (who owes whom in a group, netted per pair); a group's `nets[].suggested` is the fewest payments with simplify on, the pairs with it off. Home's to-dos add "debts to settle" (each friend the caller owes, up to 5).
- **Settle up** (`src/server/kharcha/settle/service.ts`, `src/functions/kharcha/settle.ts`): `getKharchaSettleUp` gives the open debts as choices (a group's suggestions; a friend's balance outside groups and in each open group both are in; or every balance of the caller's), who can be picked, and pay notes. The lazy dialog (`settle/settle-dialog.tsx`): a choice or "someone else", a partial amount said in words, another currency at a typed rate with what was handed over shown live, a method (the caller's methods suggested), a note and a date, the recipient's pay note; a payment card opens it to edit, delete sends it to the trash with an Undo. Settle up joins the + menu and the palette.
- **Remind** (`remindKharchaFriend`): the `kharcha-reminder` email (amounts, the sender's pay note, a link) to an account's or a contact's address, in the recipient's saved language else the sender's; once a day per friend through a `friend.reminded` activity line (shown in the thread); refused for guests, with reminders off, for a blocked sender, with nothing owed or no address.
- **Pages:** a group's **Balances** (`?tab=balances`: members' nets in words, the suggestions with a Settle button each, the archive offer once all are settled) and **Totals** (`?tab=totals`, `getKharchaGroupTotals`, lazy, prefetched by the loader: spent, each member's share and what they paid, the caller's share by their own category); **Settings → Profile** (`/settings/profile`, `updateKharchaProfile`: the pay note, the home currency, the time zone; it also saves the email language, as onboarding now does). The headers' one primary action follows the state: Settle up while the caller owes, Remind while a friend owes them, else Add expense; the rest in the friend's More menu.
- **Tests:** `tests/server/kharcha-settle.test.ts` (9), `convertAt` in `kharcha-money.test.ts`, six new access-matrix rows (62 operations), the guard test's `settle.ts` and two new functions; "Kharcha/Settle" stories (5); e2e: a guest settles up in their trip (a suggestion, partly), then edits and deletes the payment; three new reviewed pages (Balances, Totals, Profile); 79 `kharcha_*` and `email_kharcha_*` messages in both languages.
- **Bundle:** the entry is 299.5 kB of 300 (299.3 before: no route file was added).

**Deviations:**
- Reminders need no table: the activity line is the record and the limit (0285). The cross-kind "one email a day" for people without an account, and unsubscribing, stay Task 92's.
- A group's totals by category are the caller's own share by their own categories, since categories are private (0285).
- Simplify off now suggests who owes whom pair by pair, where it suggested nothing.
- The design pass was the e2e review (axe, overflow, CLS, hydration at 3 widths × 2 languages × 2 themes) and the stories in both projects, not an impeccable critique with screenshots. It found and fixed a Nepali hydration mismatch (currency names differ between Node and Chrome) and two unnamed scroll regions.
- The guest's sample didn't grow: it already holds a payment, and its friends have no addresses to remind.

**Gates:** typecheck, check, knip, `i18n:check`, the build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server and unit files, the guard, route-SEO, strip-marker, email and i18n tests (15 files, 306 tests); the Kharcha stories in both Storybook projects (29 each); e2e for Kharcha (the review and flows: 242 passed and 15 failed, then those 15 again after fixes: 13 passed, then the totals page's 12 after naming its scroll regions: 12 passed).

**For the owner:**
- no migration this task;
- the entry budget has 0.5 kB left: Tasks 92–94 add routes, so it needs a decision before then.

### Task 92: Conversations, notifications and email (done)

**Done** (decision 0286; the guide's "Conversations and notifications").

**What changed:**
- **Tables** (migration `0053_kharcha_conversations`): `kh_comment` (the group, the pair or the expense; author, body, mentions, edited, deleted), `kh_reaction`, `kh_read` (person, thread key, time), `kh_notification` (Taskline's shape with a `thread` key, `group_id` and `expense_id` to cascade); `kh_person.mailed_at` and `unsubscribed_at`. `mergePerson` moves comments, mentions, reactions, read marks and notifications, and drops the thread of the two.
- **Thread keys** (`src/features/kharcha/notifications.ts`): `g:<group>`, `f:<the other person>`, `e:<expense>`, from the reader's side; with the reactions, the kinds and their defaults, the sentences, and `commentParts`/`mentionAt`.
- **Server:** `conversations/service.ts` (`resolveThread`, comments, edits, deletes, reactions, `talkOf`, `threadStates`, `markThreadRead`), `notify/` (`produce`, `deliver`: instant with five-minute coalescing and the digest; `inbox`: Updates, the count, mark read, settings, focus, pruning; `contact-mail`: one email a day and the unsubscribe HMAC), `cron.ts`. Expenses (added, changed, deleted), payments (to you), groups (added you: creating, adding a friend or someone new) and reminders produce; the middleware's `deliver` sends instant rows after the commit. An account's reminder is a notification whose instant email is `kharcha-reminder`. Invites and reminders to people without an account claim the day's one email and carry `List-Unsubscribe` (RFC 8058). `getKharchaRev` answers `{ rev, unread }`. One functions file (`conversations.ts`: 8).
- **Routes outside the app:** `/api/cron/kharcha` (01:30 UTC, in `vercel.json`) and `/api/kharcha/unsubscribe` (POST stops, GET asks), Nitro routes in `vite.config.ts`.
- **Email:** `kharcha-notification` and `kharcha-digest`; the invite and the reminder get an unsubscribe footer for people without an account; `EmailMessage.headers` (Resend passes them, the console prints them).
- **Pages:** comments and the composer (`@` suggestions, the + for an expense, ⌘/Ctrl+Enter) in a group's and a friend's thread and on the expense page and panel; each thread marked read once seen; People by latest activity with unread badges and the Focus button; Home's **Updates** (the newest 20, Mark all read) and the bell in the rail and the phone's bar; **Settings → Notifications** (`/settings/notifications`, how each kind is emailed).
- **Tests:** `tests/server/kharcha-talk.test.ts` (11), `tests/unit/kharcha-talk.test.ts` (6), twelve new access-matrix rows (74 operations; the world gains a comment), the merge test reaching the new references, the guard test's `conversations.ts`; "Kharcha/Talk" stories (4); e2e: a mention by Asha notifies Bikash, who opens it from Updates; one new reviewed page (Settings → Notifications); 82 `kharcha_*` and `email_kharcha_*` messages in both languages.
- **Bundle:** the entry is 299.8 kB of 300 (299.5 before: no route file).

**Deviations:**
- The bell's count rides on the 15 s `rev` poll instead of a poll of its own every 60 s (0286).
- The bell opens Home's Updates (`/home#updates`) rather than a list of its own: no new route.
- Notification settings choose how each kind is **emailed**; every notification is on Home either way. Budgets and recurring expenses add their kinds with Task 94.
- Unsubscribing is a Nitro route with its own small page, not an app route (the entry budget, and the visitor has no session).
- Mentions show the person's own name (their handle), not the reader's nickname for them.
- Restoring an expense tells nobody; reactions notify nobody.
- The design pass was the e2e review (axe, overflow, CLS, hydration at 3 widths × 2 languages × 2 themes) and the stories in both projects, not an impeccable critique with screenshots.

**Gates:** typecheck, check, knip, `i18n:check`, the build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server and unit files, the guard, route-SEO, strip-marker, email and i18n tests (18 files, 346 tests); the Kharcha stories in both Storybook projects (33 each); e2e for Kharcha (the review and flows: 270 passed; the flows again after the guest's sample gained a comment: 6 of 6).

**For the owner:**
- run `pnpm db:migrate` on Neon (`0053_kharcha_conversations`);
- `CRON_SECRET` must be set in Vercel for `/api/cron/kharcha` (it is, if the other jobs run);
- the entry budget has 0.2 kB left: Tasks 93 and 94 add routes (`/import`, `/insights/$tab`), so it needs a decision before them.

### Task 93: Spend: search, views and bulk actions (done)

**Done** (decision 0287; the guide's "Spend's search").

**What changed:**
- **Tables** (migration `0054_kharcha_spend`): `kh_saved_search` (owner, name, query, position), `kh_import` (key, owner, fingerprint, result); `kh_expense` gains `import_key` and a stored `simple` tsvector over the title, merchant and notes, with a GIN index.
- **The search language** (`src/features/kharcha/spend/query/`): the fields and their words (`ast.ts`), a parser that never fails and its printer (`parse.ts`, `print.ts`), the checks shared by the bar and the server (`check.ts`: amounts, currencies, dates, `termProblem`), the bar's edits (`edit.ts`) and the suggestions (`suggest.ts`).
- **Server:** `spend/compile.ts` (a switch over the fields: the caller's share of an expense and a payment, bound parameters only), `spend/service.ts` (`listSpend` with payments through `UNION ALL` when `type:payment` asks, `spendChart`, `exportSpend`; `paymentCards` moved here from the threads), `bulk.ts`, `saved.ts`, `import.ts`; `trashInTx` from the expense service for the bulk delete; `duplicatesOf` can look among all of the caller's; `me.searches`; `mergePerson` moves saved searches and imports.
- **Functions:** `src/functions/kharcha/spend.ts` (eight, in the guard test and the access matrix).
- **Pages:** Spend rewritten (the bar with chips, the search box's suggestions, the type, category and date controls writing `q`, the order; the list, the table with bulk actions and the chart; saved searches as Spend's own nav; Save search, Export, Import and the saved searches' dialog), `/import` (`_shell/import.tsx`); `FilterBar` gains `transform`.
- **Tests:** `tests/unit/kharcha-query.test.ts` (63: the parser and printer both ways with seeded random queries, the checks, the edits, suggestions, the CSV's mapping and preview), `tests/server/kharcha-search.test.ts` (13: every field, injection, payments, unsettled, the chart's groupings, the export, bulk actions, saved searches, the import), nine access-matrix rows (the world gains a saved search), the merge test reaching the two new references; e2e: a guest's saved search; the review adds Spend's search, table, chart and donut, and `/import`; "Kharcha/Spend" stories (9).
- **Bundle:** the entry is 300.0 kB of 300 (299.8 before: the import's route file and Spend's wider URL contract).

**Deviations:**
- The period is in `q` (`date:this-month`), not a `month` param: Spend without a query lists everything, "This month" is the first built-in search, and the header steps months when the query names one (0287).
- Saved searches are Spend's own nav (a column beside the results, a row on a phone), not the rail's: the rail is 64 px of icons.
- The built-in searches are constants, not rows: they can't be renamed, reordered or deleted.
- `amount` compares the expense's amount (the bill), in major units; the order and the totals stay on the caller's share.
- Bulk actions are in the table view only (its selection); the list keeps its cards.
- Payments in Spend never count as spending, and the chart and the CSV hold expenses and refunds only.
- The design pass was the e2e review and the stories in both projects, as Task 92's.

**Gates:** typecheck, check, knip, `i18n:check`, the build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server and unit files, the guard, route-guard, route-SEO and strip-marker tests (16 files, 384 tests); the Kharcha stories in both Storybook projects (42 each; People's Group Settings timed out once under parallel load in each and passes alone); e2e for Kharcha (the review and flows: 331 passed).

**For the owner:**
- run `pnpm db:migrate` on Neon (`0054_kharcha_spend`);
- the entry budget is now full (300.0 of 300 kB) and Task 94 adds `/insights/$tab`: it needs your decision first (raise it mid-part and trim at Task 97 as 0279 did, or split route definitions out of the entry now).

### Task 94: Budgets, recurring expenses and insights (done)

**Done** (decision 0288; the guide's "Budgets", "Recurring expenses" and "Insights").

**What changed:**
- **Tables** (migration `0055_kharcha_planning`, `schema/kharcha/plan.ts`): `kh_budget` (owner, a category or none, currency, week / month / year, amount, first day, version; one per category, currency and period), `kh_budget_month` (a monthly budget's own amount for a month), `kh_budget_alert` (budget, period, threshold: the claim that sends each alert once), `kh_recurring` (owner, group, template, unit and every, the day it counts from, the next occurrence and its day, `seq`, end, pause and its reason, the last made); `kh_expense` gains `recurring_id` and `recurring_n`, unique together. `mergePerson` and `mergeLists` move budgets (the stayer's wins on a clash) and templates (people, categories, methods, tags); an account going deletes its own.
- **Pure core:** `budgets/period.ts` (periods from Sunday, the calendar's months and years, thresholds in integers, a month's own amount), `recurring/cadence.ts` (occurrence n counted from the first day: month ends and leap days; the first on or after a day; catch-up up to 60).
- **Server:** `budgets/service.ts` (views from one read of the owner's spending per day, create, update at its version, a month's amount, delete, `sendBudgetAlerts`), `recurring/service.ts` ("Repeat", update, pause and resume, skip, delete, `makeDueRecurring`, pausing with the reason), `insights/service.ts` (overview, trends, statement); `addCheckedExpense` is `createExpense`'s checks and write, shared with the job; the daily job runs recurring expenses and budget alerts before the digests and emails their instant rows. Notifications gain `budget.alert` (target `b:<budget>`, `NotifyTarget`) and `recurring.made`; quotas gain `budgets` and `recurring` (30, a guest 10). Home adds budgets (progress and to-dos at 80% and over) and recurring expenses made tomorrow.
- **Functions:** `budgets.ts` (5), `recurring.ts` (6), `insights.ts` (3), in the guard test, the access matrix and Storybook's mocks.
- **Pages:** `/insights/$tab` (`_shell/insights.$tab.tsx`): the overview (the month against the one before, by category, top merchants, every day, a calendar), budgets (meters, earlier periods, the dialog with a month's own amount), trends (twelve months: totals, by category, by tag, shared by group and friend), a statement (any days, per currency, every expense, Print or save as PDF with `print:hidden` on the shell); Settings → Recurring; "Repeat" on the expense page and panel; Insights in the rail, the tabs and the palette; Home's budgets and two new to-dos.
- **Guests:** the sample's latest rent repeats monthly and a monthly Food budget is set.
- **Tests:** `tests/unit/kharcha-plan.test.ts` (13), `tests/server/kharcha-plan.test.ts` (12), 15 access-matrix rows, the merge test reaching both new owners; "Kharcha/Insights" stories (9); e2e: the daily job makes a guest's rent once and alerts a budget once, whose alert opens Insights; the review adds Insights' four tabs and Settings → Recurring; 128 `kharcha_*` messages in both languages.
- **Bundle:** the entry is 301.3 kB against a budget raised to 305 (the owner's choice: 300.0 before; Insights' route). The Insights page adds 61.3 kB on top of the root, its charts lazy.

**Deviations:**
- Budget alerts come only from the daily job, not from each save of an expense (0288).
- A recurring expense is its owner's alone: the others on a group's rent see what it makes, not it.
- Resuming a paused one makes nothing missed while paused; "Repeat" never makes up past occurrences either.
- Trends keep four lines and Other (the kit's five colours); the overview's categories eight and Other.
- `scripts/strip-demo.ts`' shared `scroll-region.tsx` now names Kharcha too (it already used it).
- The design pass was the e2e review and the stories in both projects, as Task 93's.

**Gates:** typecheck, check, knip, `i18n:check`, the build and the bundle check, `build-storybook` (Kharcha's stories) green. Tests on what changed: the Kharcha server and unit files, the guard, route-SEO, route-guard, strip-marker and i18n tests (18 files, 423 tests); the Kharcha stories in both Storybook projects (51 each; People's Group Settings and Settle's Totals timed out once under parallel load in the dark/ne project and pass alone); e2e for Kharcha (the review and flows: 392 passed).

**For the owner:**
- run `pnpm db:migrate` on Neon (`0055_kharcha_planning`);
- the entry budget is 305 kB now; Task 97 trims it.

### Task 95: Expenses moved in (done, decision 0289)

- **A custom migration** (`drizzle-kit generate --custom`). For each owner, guests included:
  - a person and a profile;
  - categories, with the same ids (colours mapped to Kharcha's palette, icons kept or mapped);
  - expenses, with the same ids: one payer and one share, the note as the title;
  - budgets: each category and currency's latest month becomes a monthly budget from its first month, and earlier different amounts become one-month amounts;
  - import keys.

  Then a second migration drops the four tables. Tested on fixture rows, like `taskline-kanban-migration.test.ts`.
- **Portfolio:** projects with `app_slug` `expenses` become `kharcha`.
- **Redirects** (`src/routes/_kharcha/apps/expenses/$.tsx`):
  - `/apps/expenses` → `/app/kharcha` (301);
  - `/categories` → Settings → Categories;
  - `/import` → `/import`;
  - `?month=` → a Spend search.
- **Removed:**
  - Expenses' code, its registry and `APP_SERVERS` entries, the 131 `expenses_*` messages;
  - its tests and stories, its strip-demo paths and schema, the harness helper, its review pages;
  - the "Expenses" section of apps.md.

  `expenses-habits.spec.ts` becomes `habits.spec.ts`.
- **Tests;** e2e: the redirects, and a migrated user's data in Kharcha.
- **Left for the owner:** `pnpm db:migrate` against Neon.

### Task 96: Admin (done, decision 0290)

- **Overview** `/admin/kharcha` (`kharcha:read`): counts only (0186). People with data, active at 7 and 30 days (from `kh_activity`), guests trying it; the last 30 days' expenses (with receipts), payments, groups and invites (with those taken); four charts a day from the kit. `kh_daily_stat` (migration `0058_kharcha_admin`) is filled by `rollupDaily`, the daily job's first step (`stats`), before its purges; today is counted live.
- **Settings** `/admin/kharcha/settings` (saved with `kharcha:configure`, from `kh_settings.version`, audited flat): limits for people and guests; receipts (per expense, drafts, and `uploadsPerHour`, which the receipts' rate limit now reads); offered currencies; the invite and reminder switches; `digestHour` (kept as Taskline's: the job's schedule is the hour); the default categories (unique keys, at least one).
- **Abuse** `/admin/kharcha/senders`: the 20 accounts with the most invites in 30 days (24 hours, 30 days, taken; never whom), and everyone suspended; Suspend and "Let them send" set and clear `kh_profile.invites_blocked_at`, audited (`kharcha.sender.suspend`, `kharcha.sender.restore`).
- **Tests:** `tests/server/kharcha-admin.test.ts` (5) and the guard test's three files; the e2e flow "Kharcha's admin" and the three pages in the review.
- **Deviations (0290):** no Storybook stories for the three admin pages (the plan asks for tests and review pages); icons and colours are selects on the admin's form, since Kharcha's pickers need its section's tokens.
- **Gates** (the changed-files rule): typecheck, check, knip, `i18n:check`, build and the bundle check (entry 301.2 of 305 kB), `build-storybook`; Kharcha's server and unit tests with the guard, rbac, seed, strip-markers, message-usage and route-SEO tests; the Kharcha expense stories in en/light and ne/dark (14 of 14); e2e: `kharcha.spec.ts` 10 of 10, the review of `/admin/kharcha` 36 of 36 (it caught Intl's Nepali currency names differing between Node and Chrome: the checkboxes show codes, a pitfall in the guide).
- **Left for the owner:** `pnpm db:migrate` against Neon (`0058_kharcha_admin`).

### Task 97: Wrap-up (done, decisions 0291 and 0292)

**Done:**
- **The entry back under 300 kB** (296.5): lazy imports' preload lists leave out what the entry already loads (`vite/entry-preloads.ts`); the budget is 300 again.
- **Full e2e:** 3,832 passed in ten shards, none flaky. **Keyboard only:** four new flows (an expense, a split, settling up, a search), all passing; NVDA is the owner's.
- **Measurements (0292):** Lighthouse mobile Home 97, Spend 97–98, the landing 93–99 (median 96.5, Lantern's LCP flips on the same text paint); `EXPLAIN ANALYZE` on 10,000 expenses: Spend 22–28 ms, balances 12 ms, Home 45 ms once analyzed.
- **Template matrix:** stripped, `--keep-kharcha` and all kept green after two fixes: the thread's forms had no `method`, and `currencyLabel` is marked Kharcha's.
- **Reviews (0291):** security, no findings; the finish review's wrap-up fixes (Home's hero amounts, outline to-dos, no landing eyebrow); the design record rewritten.
- **Left for the owner:** the redesigns in 0291 (the desktop thread with its list and third column, the expense panel's content, the split editor as its own step, the phone thread's header), the demo seed's categories, NVDA.

**As planned:**

- **Full e2e:** `pnpm test:e2e`.
- **Accessibility:** adding an expense, splitting a bill, settling up and searching, by keyboard only and with NVDA.
- **Measurements:** Lighthouse (mobile ≥ 95 on the landing, Home and Spend), the bundle per page, `EXPLAIN ANALYZE` of Spend and balances on a 10,000-expense seed.
- **Template matrix:** `--keep-kharcha` alone and with the other layers.
- **Docs:**
  - `docs/guides/kharcha.md` complete;
  - CLAUDE.md: the guide table, "Where things are", the layout, commands, pitfalls.
- **Review:**
  - the `impeccable-finish-reviewer` agent against the contract, then fixes;
  - `impeccable-documenter` (`docs/design/kharcha.md`);
  - `/security-review`, with fixes;
  - the measurements as a decision.

**Out of scope for Part 8:**
- AI of any kind: receipt reading, categorizing, an assistant;
- bank, card or wallet connections, and real payments (eSewa and Khalti are labels);
- accounting exports and other app integrations;
- company features: workspaces, approvals, expense reports, reimbursement, per diem, mileage, invoices, travel, cards;
- automatic currency conversion and rate feeds;
- income and account balances (it's a spending tracker);
- chat rooms and direct messages beyond the friend and group threads;
- offline-first sync, and native apps;
- the Bikram Sambat calendar (a later option).

---

## 15. Part 9: one standard everywhere, a new portfolio, and the reviews (Tasks 98–127, planned)

Part 9 adds no product. It makes what exists **uniform, fast and easy to learn**, redesigns the portfolio for its real owner, and ends with reviews of the whole app. The owner's request (2026-11-14), in short:
- **Uniform:** one folder structure, one naming scheme and one way to do each thing (read, write, list, validate, handle an error, bind a shortcut), in every layer, so learning one feature teaches them all.
- **Good to work in:** fast gates, a Learn page that tells a developer everything, docs that make every AI session follow the conventions, generators, maintained packages in place of hand-written code (TanStack Pacer and TanStack Hotkeys by name).
- **Good to use:** snappy pages, optimistic writes, keyboard shortcuts everywhere, full-width app and admin pages, proper error, not-found and other generic pages, and a UX pass on every product.
- **Server side best in class:** requests, errors, auth, logging, migrations and seeds, each done one way.
- **The portfolio redesigned wholly**, for Amrit Kuikel, showing Taskline, Parda, Chaal and Kharcha.
- **Proved:** every gate green, coverage with floors, a security review and a code review of the whole app.

Like sections 10–14, **each task can be done in a fresh session that has read nothing else** but CLAUDE.md, section 10.1 and this section. Where a task says "check", check the code, because it moves.

> **Since 2026-11-29 Parda is Marquee** (decision 0345): read every "Parda", `parda` path or `/app/parda` in the tasks below as Marquee, `marquee`, `/app/marquee`. The production deploy is a Docker image on Coolify (decision 0344), not Vercel.

### 15.1 How to run a Part 9 task

As 10.1 (with 14.1's differences), and:
- **Read:** CLAUDE.md, 10.1, then 15.1–15.7 and the task's own section, not the other tasks. Once Task 98 is done, read `docs/history/part9-audit.md` for the parts the task names: its numbers replace 15.4's.
- **Effort:** before starting, ask the owner to confirm the session's effort against 15.3's column, and wait.
- **Plugins:** 15.3 names what each task needs. Turn them on at the start and off at the end (`enabledPlugins` in the user settings file; a restart applies it), and say so in the report. Turn context-mode off for a phase that uses agents. Use subagents only when the owner's prompt for the task allows them.
- **Gates:** by the changed-files rule (0280) until Task 127, which runs every suite in full. Since Task 99 the configs take their worker counts from the free memory (0296), so no flag is needed: use `pnpm gates`.
- **Ratchets (from Task 100):** the standard's tests carry lists of known deviations (`tests/unit/standard/known-deviations.json`, 0297). A task that fixes one removes it from the list in the same commit (`pnpm standard --prune`). Nothing is added to a list without a decision. `pnpm standard --list <rule>` prints a rule's deviations with their lines.
- **Refactors keep behaviour.** Before moving or rewriting code that has no test, write the test.
- **Too big for one session?** Split the task in 15.3 (as 65a and 69a were) before starting it. Never drop a part silently.
- **Commit:** `feat: Part 9 Task N, <name>`, one commit on `main`, not pushed.
- **"Done" summary:** mark the task in 15.3 and replace its section with a summary (what changed, numbers before and after, deviations, left for the owner).
- **Decisions:** numbered from the next free one when the task is written (0295 at the time of planning), nothing reserved.

### 15.2 Owner's choices (2026-11-14)

| Topic | Choice |
| --- | --- |
| Goal | A template that can be called best in class, with each claim backed by a test or a number in Task 127's scorecard |
| Uniformity | One standard (15.5), written down, enforced by tests, applied to every layer. Where two ways exist today, one goes |
| Packages | A maintained package replaces hand-written code where it is equal or better. **TanStack Pacer** for debouncing, throttling, rate limiting, queuing and batching; **TanStack Hotkeys** for every shortcut. Each replacement is shown in `/dev/examples` and on the Learn page |
| Optimistic writes | Everywhere it is safe. The owner asked for it "if you agree". The plan agrees, with the rules and the three exceptions of 15.6. The server stays the authority |
| Portfolio | Redesigned wholly; the owner does not like "Himal". It is **Amrit Kuikel's** portfolio and shows Taskline, Parda, Chaal and Kharcha. The owner picks the direction from comps (Task 120). **Revised 2026-11-28 (0339):** the owner turned the comps down and keeps Himal, "just make it better"; the hero was what they disliked |
| Portfolio content | Only true facts about a real person. The owner supplies the bio, links, photo and CV. Whatever is missing stays a marked placeholder or the section is hidden. No invented employers, numbers or testimonials (confirmed by the owner) |
| The apps list | `/apps` lists Taskline and Kharcha as apps, beside Notes, Links, Habits and Forms. Parda and Chaal are listed too, the products keep their `/app/<name>` addresses, and the old `/apps/kanban` and `/apps/expenses` redirect routes are removed ("no need to do routing like now"; this reading confirmed by the owner) |
| Layout | Pages of the apps and the admin use the full width of their content area. No centred column with empty space on both sides |
| Learn page | `/dev/learn`, dev only like the rest of `/dev` (confirmed by the owner), generated from the source so it cannot go stale |
| SSR | Every page is server-rendered with its data. The first load asks the server for nothing more |
| Old plan | Sections 1–10 (before Taskline) are revisited: every item there is brought to today's standard (Task 98 lists the gaps, 15.3's tasks fix them) |
| Tests | Faster suites, coverage with floors per area, and new kinds of tests where they find bugs |
| Reviews | A security review and a code review of the whole app, asked for by the owner |
| Plugins | Claude turns plugins on and off and installs new ones as tasks need them |
| Git | As Part 5 |

### 15.3 Status

| Task | Name | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 98 | Baseline and audit: every gate timed, coverage, every deviation counted, package verdicts, the old plan's gaps | xhigh | context7, playwright | Done (decision 0295) |
| 99 | Fast gates: find why the suites are slow, fix it, `pnpm gates` | high | context7 | Done (decision 0296) |
| 100 | The standard: rules written, enforced by tests, AI rules, the generator | xhigh | context7, claude-code-setup | Done (decision 0297) |
| 101 | Structure and names everywhere: one codemod, no behaviour change | high | typescript-lsp, serena | Done (decision 0298) |
| 102 | Packages: upgrades, Pacer, Hotkeys, replacements | high | context7 | Done (decision 0299) |
| 103 | Server core: requests, errors, auth, logs | xhigh | context7 | Done (decision 0300) |
| 104 | Data core: repositories, the client, migrations | high | context7 | Done (decision 0302) |
| 104a | Data core: seeds, the volume seed, `db:explain` and indexes (split from 104) | high | context7 | Done (decision 0303) |
| 105 | Writes: the optimistic engine | xhigh | context7 | Done (decision 0304) |
| 105a | Writes on the products' hardest cases: a Kharcha expense, fast Taskline edits, each write's 15.6 class (split from 105) | xhigh | none | Done (decision 0305) |
| 106 | Reads: the first load, SSR, the caches' defaults | xhigh | context7, playwright | Done (decision 0306) |
| 106a | Reads: lists under two contracts, Pacer search, virtualized rows (split from 106) | xhigh | context7, playwright | Done (decision 0307) |
| 106b | Generic pages: one component per failure, static 404 and 500 (split from 106) | high | playwright | Done (decision 0308) |
| 107 | The kit: full-width layout and page anatomy | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0309) |
| 107a | The kit's components: the table, chips, pagination, dialogs, toasts, skeletons, empty states, every state in Storybook (split from 107) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0310) |
| 107b | The keyboard and accessibility: one global map in every shell, the single-key preference, WCAG 2.2 AA for the kit (split from 107) | high | playwright | Done (decision 0311) |
| 108 | Shared patterns of the products move to the core: the server's pieces and the tests' helpers | xhigh | typescript-lsp, serena | Done (decision 0312) |
| 108b | Shared patterns of the products' pages move to the core: the auth pages, the shells' menus, palettes and shortcuts dialogs, the admin's overview and settings pages, `rev` freshness (split from 108) | high | typescript-lsp | Done (decision 0313) |
| 108a | The generator's module for a product: `pnpm new:feature --in <product>` (split from 100, 0297) | high | none | Done (decision 0314) |
| 108c | The template matrix green again: what fails in a stripped project (found by 108a's row) | high | none | Done (decision 0315) |
| 109 | The Learn page: `/dev/learn`, its path, the reference generated from the source, search, deep links and copy, every shared export documented | high | ui-ux-pro-max, context7 | Done (decision 0316) |
| 109a | The examples and "This page": `/dev/examples` complete (a test checks it against the shared folders), the devtools' panel for the current route (split from 109) | high | ui-ux-pro-max, context7 | Done (decision 0317) |
| 110 | Core features and the admin to the standard: the ratchets, 15.7's checklist, the old plan's gaps | xhigh | typescript-lsp | Done (decision 0318) |
| 110a | Test CRUD and the generator's output, line for line (split from 110) | high | typescript-lsp | Done (decision 0319) |
| 110b | The admin's UX: the sidebar's order and names, a useful dashboard, one list, detail and form pattern (split from 110) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0320) |
| 111 | The showcase apps to the standard: 15.7's checklist for Notes, Links, Habits and Forms | high | typescript-lsp | Done (decision 0321) |
| 111a | The apps gallery with the four products, the redirect routes gone, the apps layout at full width, the landings (split from 111) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0322) |
| 112 | Taskline to the standard: the server's errors, transactions and lists, the reads, keys and timers, freshness paced, the core's pieces | xhigh | typescript-lsp | Done (decision 0323) |
| 112a | Taskline's task writes: the board's and the admin's collections under one rule (the four views server-rendered), the 29 raw writes of a task (the views, the list, the panel, the conversation, time, sprints, milestones, the import) through the write hook, a refusal and an unknown failure tested (split from 112; the project's writes are 112b) | xhigh | typescript-lsp | Done (decision 0324) |
| 112b | Taskline's project writes: the 28 raw writes of a project, a workspace and a person (the settings panels, projects and their updates, the inbox, saved views, the sandbox) through the write hook (split from 112a) | xhigh | typescript-lsp | Done (decision 0325) |
| 113 | Taskline's UX pass | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0326) |
| 114 | Kharcha to the standard: the server's transactions, errors and casts, the lists, the reads, keys and timers, freshness paced, `useKharchaActions` on Hotkeys | xhigh | typescript-lsp | Done (decision 0327) |
| 114a | Kharcha's money and conversation writes: the 21 raw writes of expenses, payments, Spend and threads (the expense panel, settling up, Spend's table, saved searches and import, comments, a friend's thread and dialog, reading) through the write hook, balances shown at once by the money core in a group's and a friend's thread, a refusal and an unknown failure tested (split from 114; the rest is 114b) | xhigh | typescript-lsp | Done (decision 0328) |
| 114b | Kharcha's other writes: the 21 raw writes of groups, Home, settings, joining and the + menu's dialogs (a group's settings and members, onboarding, to-dos and updates, People's focus, budgets, recurring, the profile, notifications, the lists, a draft, a friend, a group) through the write hook (split from 114a) | xhigh | typescript-lsp | Done (decision 0329) |
| 115 | Kharcha's UX pass, with 0291's redesigns: the thread (the desktop list of pages beside the page, the page running to its composer, the expense as a third column), the expense panel's content, the phone thread's header and the header balance (split; the rest is 115a) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0330) |
| 115a | Kharcha's UX pass, the rest: the split editor as its own step, the walkthrough of the ten jobs by mouse, keyboard and phone, the finish review and the design record (split from 115) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0331) |
| 116 | Parda to the standard: the server, reads, lists, timers, keys and the first load (split; the writes are 116a) | high | typescript-lsp | Done (decision 0332) |
| 116a | Parda's writes: the library, profiles, alerts, the party and reports on the write hook (split from 116) | high | typescript-lsp | Done (decision 0333) |
| 117 | Parda's UX pass, with 0244's watch page | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0334) |
| 118 | Chaal to the standard: the server, reads, first loads, timers, keys and effects (split; the writes are 118a, the widths 119) | xhigh | typescript-lsp | Done (decision 0335) |
| 118a | Chaal's writes: the 11 raw writes and the calls components make themselves on the write hook, the modules' mutations objects shaped (split from 118) | xhigh | typescript-lsp | Done (decision 0336) |
| 119 | Chaal's UX pass, with 0275's redesigns: the 32 `page-width` entries (from 118), the desktop game page (strips and clocks in the side column, the board at the viewport's height, labelled actions, the dense move list) and the home (paces, the daily puzzle's plate, a TV row) (split; the rest is 119a) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0337) |
| 119a | Chaal's UX pass, the rest: the play hub (one tap to start, the options behind a disclosure), the puzzle page (status line, annotated strip, Hint / Solution / Next), the smaller items of 0275, the walkthrough of the ten jobs by mouse, keyboard and phone, the finish review and the design record (split from 119) | high | ui-ux-pro-max, impeccable, playwright | Done (decision 0338) |
| 120 | Portfolio: the owner's facts and choice (Himal kept), the hero with the work beside the name, the range as ridgelines | high | impeccable, ui-ux-pro-max, frontend-design, playwright | Done (decision 0339) |
| 121 | Portfolio: Himal refined on every page (revised by 0339: no new design system) | high | impeccable, ui-ux-pro-max, playwright | Done (decision 0341) |
| 122 | Portfolio: the products' screens by a script, richer case studies, the admin's screen field (split; SEO and the finish are 122a) | high | impeccable, playwright | Done (decision 0342) |
| 122a | Portfolio: SEO (structured data, the sitemap, an OG image per page), the contact form, the finish review and the documenter (split from 122) | high | impeccable, playwright | Done (decision 0343) |
| 123 | Tests: coverage floors, the gaps, property tests, coverage in CI (split; the other new kinds are 123a) | high | none | Done (decision 0351) |
| 123a | Tests: mutation testing, keyboard-only flows, a load test, visual snapshots (split from 123) | high | playwright | Done (decision 0352) |
| 124 | Performance: measured and tuned | high | playwright | Done (decision 0353) |
| 125 | Security: the open findings of the earlier review, each fixed with a test (split; the fresh review is 125a) | xhigh | none | Done (decision 0354) |
| 125a | Security: the fresh review area by area, dependencies and secrets in CI, the threat model and `SECURITY.md` (split from 125) | xhigh | none | Done (decision 0355) |
| 126 | Code review: the core (`src/lib`, `src/hooks`, `src/components`, the core's server, functions, routes and features; split, the other layers are 126a–126e) | xhigh | none | Done (decision 0357) |
| 126a | Code review: the apps, the portfolio, `scripts/` and the tests' shared code (split from 126) | xhigh | none | Done (decision 0358) |
| 126b | Code review: Taskline, its admin included (split from 126) | xhigh | none | Done (decision 0359) |
| 126c | Code review: Kharcha, its admin included (split from 126) | xhigh | none | Done (decision 0360) |
| 126d | Code review: Marquee, its admin included (split from 126) | xhigh | none | Done (decision 0361) |
| 126e | Code review: Chaal, its admin included (split from 126) | xhigh | none | Done (decision 0362) |
| 127 | Wrap-up: every suite in full, the template matrix, the ratchets emptied and removed (split; the measures, the docs and the scorecard are 127a) | high | none | Done (decision 0363) |
| 127a | Wrap-up: measured again against Task 98, the docs, the decisions index, the scorecard (split from 127) | high | impeccable | Done (decisions 0364, 0365) |

- **Order.**
  - 98–101 are fixed: measure, make the gates fast (every later task runs them), write the rules, then move the files once.
  - 102–109 build the core's one way for each thing, in order.
  - 110–119 apply it layer by layer. The layers can go in any order, but a product's UX pass follows its standard task.
  - 120–122 come after the products' UX passes, because the case studies show their screens. If the owner wants the portfolio sooner, 120 and 121 can run any time after 107.
  - 123–127 prove it, in order. The reviews come last so they read the final code.
- **A layer task is done** when the layer's lists in the ratchets are empty and 15.7's checklist holds.

### 15.4 What exists today (measured 2026-11-14; check, because it moves)

Task 98 measured these again and corrected the lines below where its counts differed. The full numbers are in `docs/history/part9-audit.md`.

- **Size:** 1,873 source files and 206,000 lines in `src`; 262 routes; 582 server functions in 113 files; 59 migrations; 7,227 messages; 207 test files, 77 story files with 394 stories, 302 reviewed page entries in e2e (3,624 checks); 293 decisions before Part 9.
- **State:** the tree is clean on `main` and `pnpm typecheck` is green. The last commit (`ac15bf9`, "optimistic trying still") is 0294's work: admin lists write through TanStack DB.
- **Gate times (0295, 2 e2e workers, 4 Vitest workers):** typecheck 1 min 45 s with no cache and 58 s with nothing changed; `pnpm test` 207 files and 2,534 tests in 3 min 26 s; Storybook 394 stories twice, 55 s and 53 s at 7.3 GB; `pnpm test:e2e` 3,832 tests in 73 min 26 s, in ten shards to fit the tool's 10-minute limit; build 1 min 34 s; `build-storybook` 1 min 16 s. Everything but e2e takes 11 min 17 s. The owner's machine has 11.7 GB of memory, which caps the workers. **Since Task 99 (0296):** typecheck 1 min 13 s and 2 s, `pnpm test` 1 min 44 s (2,538 tests), Storybook 2 min 49 s on one page or 1 min 49 s on two, `pnpm test:e2e` 61 min 31 s for the same 3,832 tests; everything but e2e 9 min 13 s.
- **Two folder conventions:** core features keep components in `components/` (Test CRUD, rbac, portfolio, auth: 140 `.tsx` files). The four products keep them beside the data files in module folders (taskline 111, chaal 93, kharcha 81, parda 74).
- **Since Task 101 (0298), one folder convention and one set of names:** every feature folder, the products' modules included, holds the standard's files with `components/`, `hooks/` and `lib/`; every collection file is `collection.ts`, every server module a folder with `repository.ts` and `service.ts`, every server function starts with a standard or a domain verb, and the guards are the vocabulary's. The two lines around this one say what was there before.
- **Names that differ:** `collection.ts` (10 files) and `collections.ts` (3); `repository.ts` and `service.ts` in a folder (core), `posts-repository.ts` style (portfolio), and many other file kinds in the products' server folders; function verbs outside the usual set (`save` 10, `find`, `locate`, `patch`, `toggle`, `add`/`remove` next to `create`/`delete`).
- **Two write paths:** `useCrudMutation` (71 calls, the admin's, 0294) and raw `useMutation` (151 calls), in 122 files together. 36 of the 222 call sites are optimistic today. Collections: `crudCollection` descriptors for admin lists, and `queryCollectionOptions` collections in Notes, Habits and Taskline's board.
- **Two read paths:** `useSuspenseQuery` (180) after a loader's `ensureQuery` (185), and `useQuery` (197, of which chaal 107), each of which needs a reason: 135 give none in the code.
- **Server functions are already uniform in shape:** every one is `createServerFn(…).middleware([…]).validator(zodInput(…)).handler(…)`. The guards differ in name per product (`withPardaCatalog`, `withChaalPublic`, `requireKharchaUser`, …).
- **Hand-written code that packages cover:** `src/hooks/use-hotkeys.ts` (97 lines, 13 call sites, plus 26 `onKeyDown` props and 2 raw listeners), `src/hooks/use-debounced-value.ts` (8 call sites) and timers in `filter-bar.tsx`, `async-combobox-field.tsx`, `slug-field.tsx` and `async-validators.ts`, `src/lib/fractional-index.ts` (178 lines), `src/lib/csv.ts`'s parser, an LRU cache, `src/server/http/rate-limit.ts`, Chaal's request lanes.
- **Behind on versions (npm, 2026-11-14):** TypeScript 6.0.3 (7.0.2 is out), `@tanstack/react-db` 0.5.4 (1.0.0-rc.1.5), Vitest 5.0.3 (5.1.0), Start 1.168 (1.169), Query 5.104 (5.107). Not installed: `@tanstack/react-pacer` (0.24.1), `@tanstack/react-hotkeys` (0.25.0).
- **Widths:** `Page width="admin"` is already fluid. Centred columns come from `wide`, `default` and `narrow` (`max-w-6xl`, `5xl`, `3xl`), the apps layout (`max-w-6xl`), Chaal's frame (`max-w-7xl`, 32 uses) and Parda (10).
- **Error pieces exist:** `AppError` and its codes (`src/lib/errors.ts`), `errorNormalizationMiddleware`, `ErrorPage`, `NotFoundPage`, `PendingPage` as the router's defaults, `log()` with the request id. Sixteen Nitro routes and four `/api` routes each do their own method, secret and error handling.
- **Seeds and migrations:** five `db:seed-*` scripts with `scripts/lib/*-seed.ts`, each its own shape; migrations are `NNNN_name.sql`, checked against the schema in CI, with no lint and no upgrade test.
- **Coverage:** `pnpm test:coverage` prints a table per area; there is no floor. The unit project covers 57.5% of lines: `src/server` 92.2%, `src/lib` 87.0%, `src/features` 37.1%.
- **Portfolio:** a demo persona ("Aarav Shrestha"), seven invented projects and six posts in `scripts/lib/portfolio-data`, the "Himal" system in `src/styles/himal.css` and `src/features/portfolio` (104 files). None of the four products is in it.
- **The apps gallery** (`src/features/apps/registry.ts`) lists Notes, Links, Habits and Forms only; `/apps/kanban` and `/apps/expenses` are redirect routes in the taskline and kharcha layers.
- **Redesigns the finish reviews left for the owner:** Chaal's desktop game page, home, play hub and puzzle page (0275); Kharcha's desktop thread, expense panel, split editor and phone thread header (0291); Parda's watch page chrome (0244).
- **Security:** an earlier whole-app review's open findings are in `security-review.local/` (gitignored). Task 125 starts there. Their details never go into a commit, a doc or this plan before the fix ships.
- **AI rules:** CLAUDE.md and the guides are in the repo. The working rules (confirm the effort, targeted gates, worker caps, commit on `main`, plugin toggling) lived only in Claude's memory on the owner's machine. **Since Task 100 (0297)** they are in the repo: `.claude/rules/`, `.claude/skills/` (`plan-task`, `gates`), a hook, and `AGENTS.md`.

### 15.5 The standard (what "uniform" means)

Task 100 settled this text (decision 0297). The full statement, with Test CRUD's example for each rule and the test that checks it, is `docs/guides/conventions.md`, "The standard". The lists of words are in `scripts/standard/vocabulary.ts`. This section is the summary the later tasks work from.

**A feature folder** has one shape, at any depth. A core feature is one; a product is a folder of them.

```
src/features/<feature>/            a core feature; a product's module is src/features/<product>/<module>/
  schema.ts                        Zod schemas and the DTO types (forms, function inputs)
  search.ts                        the URL contract (the only file a route imports statically)
  keys.ts                          query keys
  queries.ts                       queryOptions for reads, one object of mutationOptions for writes
  collection.ts                    TanStack DB collections (always singular)
  columns.tsx  filters.tsx         a list's columns and filters
  labels.ts  constants.ts  types.ts  links.ts  commands.ts
  load.ts  head.ts  store.ts       the routes' loaders and head builders; a TanStack Store
  components/                      every component, its stories beside it
  hooks/                           use-<thing>.ts
  lib/                             everything else, with no React
src/server/<feature>/              repository.ts (SQL only), service.ts (rules, transactions, audit)
src/server/<product>/<module>/     the same pair, plus the product's access.ts, settings.ts, cron.ts
src/functions/<feature>.ts         or src/functions/<product>/<module>.ts and <product>-admin/<module>.ts
tests/{unit,server,components}/    <subject>[-<topic>].test.ts, the subject a feature, a module or a file of the source
```

A product adds `shell/`, `kit/` and `admin/`, each a feature folder.

**Names.**
- Files are kebab-case. A feature's component file is `<thing>-<role>.tsx`, with a role from one list of 49 (`COMPONENT_ROLES`: screens, regions, collections, items, controls, overlays). An exported hook lives in a `use-<thing>` file.
- Exports: `<feature>Keys`; `<thing>QueryOptions` functions and one `<feature>Mutations` object; `<feature>Rows` (a collection); `<thing>Schema` for every schema, with the type `<Thing>` (`testCrudInputSchema` and `TestCrudInput`).
- Guards: `require<Who>` refuses, `with<What>` provides, in that order, with the same words in every layer: `requirePermission`, `requireUser`, `requireAccountOwner`, `requireAdminAccess`, `requireDev`, `withServices`, `withPublic`, `withSession`, and `require<Layer>User`, `with<Layer>Services`, `with<Layer>Public`.
- Tables carry their layer's prefix (`tl_`, `pd_`, `ch_`, `kh_`, `portfolio_`, an app's name; the core's have none), columns are snake_case, a migration is `NNNN_<layer>_<what>.sql` from 0059 on. Messages are `<feature>_<part>_<name>`, the feature's name spelled out (`chaal_`, not `ch_`). Permissions are `<resource>:<action>`.

**Server function verbs.** One word per meaning:

| Verb | Means |
| --- | --- |
| `list` | many rows under the list or cursor contract |
| `get` | one row, or one computed read |
| `search` | free text across kinds |
| `create`, `update`, `delete` | a row made from a form, its fields changed (versioned), rows gone (ids, bulk) |
| `set<Field>` | one field or switch (replaces `toggle`, `mark`, `patch`) |
| `add`, `remove` | a link between two rows that exist (a member, a tag) |
| `trash`, `restore`, `purge` | soft delete, its undo, and the final delete |
| `reorder`, `is<Check>`, `import`, `export` | as named |
| a domain verb | allowed when none of the above says it; the 42 in use are `DOMAIN_VERBS` |

`save`, `find`, `locate`, `fetch`, `patch` and 26 more words (`FOLDED_VERBS`) are folded into the verbs above. A layer task may move a word to the domain list with a line in its decision.

**One way for each thing.**

| Need | The one way |
| --- | --- |
| Data on a page | the loader awaits `ensureQuery`, the component calls `useSuspenseQuery`. `useQuery` only with `enabled` (asked for after an interaction) or a `// useQuery: <reason>` comment (live data over a server-rendered first paint) |
| A list | the list contract (`listSchema`, `listLoader`, `useListPage`, `CrudListPage`), or the cursor contract for feeds (Task 106 adds its rule) |
| A write | the one write hook over a collection (Task 105; `useCrudMutation` until then), optimistic per 15.6. A form uses `useCrudForm` |
| A server function | literal `createServerFn`, `.middleware([require…, with…])`, `.validator(zodInput(schema))` when it takes data, one call into a service |
| A route | search, loader, head and a component that renders one feature component; `queries.ts` imported inside the loader. The `/dev` examples are one file each on purpose |
| A server route | `defineApiRoute` or `defineCron` (Task 103) |
| A refusal | throw an `AppError` (`ruleError`, `notFound`, …), never a bare `Error`. The UI shows it through the write hook, the form's fields or `ErrorPage` |
| A shortcut | TanStack Hotkeys, registered with a name so the shortcuts dialog lists it. A widget's own key handler says so in `// keys: <reason>` |
| Debounce, throttle, rate limit, queue, batch | TanStack Pacer. Another timer says why in `// timer: <reason>` |
| A log line | `log()` |
| Dates, numbers, money | `src/lib/i18n` |
| Shared code | `src/lib`, `src/hooks` and `src/components` import no feature, function, route or server code, and every export there has a comment |

**The ratchet** (0297). `tests/unit/standard/standard.test.ts` runs 27 rules against `tests/unit/standard/known-deviations.json`; `pnpm standard` is the same check (`--list <rule>`, `--summary`, `--prune`). What was listed when the rules were written, and the task that empties each list:

| Rule | Listed | Emptied by |
| --- | ---: | --- |
| `feature-file`, `feature-component`, `feature-lib` | 171, 324, 1 | 101 |
| `server-file`, `test-place`, `test-name`, `file-name` | 11, 4, 13, 1 | 101 |
| `component-role`, `hook-file`, `export-name`, `message-name` | 172, 39, 361, 2 (2,234 keys) | 101 |
| `function-verb`, `function-guards` | 51, 89 | 101 |
| `timer`, `key-handler` | 56, 28 | 102, then the layers |
| `bare-error`, `function-handler` | 63, 49 | 103, then the layers |
| `write-path` | 149 | 105, then the layers |
| `read-path`, `route-thin`, `route-import` | 137, 24, 20 | 106, then the layers |
| `import-boundary` | 25 | 108 and 110 |
| `documented-export` | 137 | 109 and 110 |
| `table-name`, `migration-name`, `function-literal`, `function-validator` | 0 | hold today |
| `transaction` (added by Task 104, 0302) | 149 | the layers |

Task 101 emptied its thirteen lists (0298): 687 known deviations are left under 10 rules, from `timer` down.

### 15.6 Optimistic writes: the position

The owner asked whether every operation can be optimistic, and said to do it if the planner agrees. **The plan agrees, with rules.**

- **It does not weaken the server.** An optimistic write is a prediction: the page shows the result while the server decides. The server still validates and authorizes everything (golden rule 4). Client validation only makes a refusal rare; it never replaces a check.
- **Optimistic is the default.** Before sending, the client runs the same Zod schema and checks what it can know: the permission (`useCan`), quotas and counts from the loader's data, uniqueness through the async validators.
- **What makes it safe:**
  1. **Client ids.** A create sends an id made on the client (UUIDv7), so the optimistic row is the final row, and sending the same create twice makes one row.
  2. **Two kinds of failure.** *Refused* (an `AppError`: validation, forbidden, conflict, quota): roll back at once, say why, and give the input back (the form reopens with its field errors). *Unknown* (network, timeout, a 5xx): keep the change, mark it "saving", and retry with backoff, which is safe because of the ids and the versions. After the last try, mark it failed with Retry and Discard.
  3. **One write at a time per row** (a Pacer queue keyed by the row's id), so versions chain and two fast edits never conflict with each other.
  4. **What only the server knows shows as pending:** totals, page counts, generated keys and slugs, until the refetch. Where the rule is shared code the client computes it (Kharcha's money core).
  5. **A delete is optimistic with Undo.**
- **Not optimistic** (wait for the server, show progress):
  - **credentials and sessions:** signing in and up, passwords, two-factor, OAuth, revoking sessions;
  - **what can't be undone or leaves the app:** a purge, deleting an account, sending an email or an invite, imports and exports, calls made to Lichess, TMDB or Cloudinary for the user (a move on the board is shown at once, as today);
  - **access changes** (roles, permissions, bans, blocks, suspensions): shown at once but marked pending until the server confirms, because an admin must not believe a ban that didn't land.
- **Reads stay Query's and server-rendered** (0294): the loader, the URL and the totals don't change. Local-first sync and offline use stay out of scope.
- Task 105 proves this on the hardest cases and may change a rule by decision.

### 15.7 Rules for every Part 9 task

- **Measured, not claimed.** "Faster", "smaller" or "better" needs a number before and after, from Task 98's baseline.
- **Research first:** the current docs (context7) for every library API a task adopts or upgrades.
- **Records keep their words** (0163): PLAN.md's done sections, old decisions and `docs/history` are not rewritten when files move.
- **Layer independence** (0215): shared code is core and unmarked. Strip markers stay balanced, and a task that touches them runs its row of the template matrix.
- **Strings:** both message files. **Bundle:** the entry stays under 300 kB and a route under 360 kB, and the aim is down.
- **Design flow for UI tasks:** as 14.6 (build with `ui-ux-pro-max:ui-styling` on shadcn; `impeccable` critique and polish; Playwright screenshots at 390, 768 and 1280 in en/ne, dark and light), plus 1920 for app and admin pages.
- **The layer checklist** (Tasks 110–119):
  1. the layer's ratchet lists are empty;
  2. every write goes through the write hook, optimistic per 15.6, with tests for a refusal and an unknown failure;
  3. every page passes "the first load asks for nothing", every list is under a contract, every `useQuery` has its reason;
  4. functions follow the chain and the verbs, services resolve access first, refusals are `AppError`s, the lists' queries are within the count and time budgets;
  5. shortcuts are registered with names, and every action works from the keyboard;
  6. no hand-written timers for debouncing or throttling;
  7. pages use the full width, and the empty, loading, error, not-found and forbidden states come from the kit;
  8. coverage is at or above the layer's floor, stories and e2e flows pass;
  9. the layer's guide and its Learn section say what the code does;
  10. the bundle and Task 98's timings did not get worse.

### Task 98: Baseline and audit (done)

**Done** (2026-11-14, decision 0295). No app code changed. The report is `docs/history/part9-audit.md`; its 19 data files are in `docs/history/part9-audit/`.

- **What was added:**
  - `scripts/audit/`: 19 scripts and the `lib.ts` they share. `measure.ts` times a command and samples its process tree's memory. `all.ts` runs the ten audits that only read the source (`structure`, `functions`, `names`, `writes`, `reads`, `errors`, `code`, `docs`, `modules`, `old-plan`). The others each need something: `times` (the reporters' JSON), `coverage`, `deprecated` (a full type check), `libraries` and `copies` (the network), `lighthouse` (the e2e server), `ux` (an audit run of the review).
  - `e2e/support/audit.ts`: with `AUDIT_DIR` set, the browser review also saves a screenshot, the layout's numbers and the server functions each page called while it loaded; `AUDIT_WIDTHS` adds 1920. Unset, the review is as before.
- **The baseline** (4 Vitest workers, 2 Playwright workers):

  | Gate | Time | Peak memory |
  | --- | ---: | ---: |
  | typecheck, no cache | 1 min 45 s | 3.5 GB |
  | typecheck, nothing changed | 58 s | 1.9 GB |
  | check, knip, i18n:check | 15 s, 7 s, 6 s | under 1 GB |
  | test (2,534 tests) | 3 min 26 s | 4.5 GB |
  | test:storybook (394 stories, twice) | 55 s and 53 s | 7.3 GB |
  | build, build-storybook | 1 min 34 s, 1 min 16 s | 4.7 GB, 2.9 GB |
  | test:e2e (3,832 tests, ten shards) | 73 min 26 s | 4.6 GB |

  Everything but e2e: 11 min 17 s. Coverage: 57.5% of lines (`src/server` 92.2%, `src/features` 37.1%). The entry bundle: 297.1 kB of 300. Lighthouse: the home 95, Taskline 100, Parda 78, Chaal 99, Kharcha 99.
- **What it found, by the task that uses it:**
  - **99:** the review is 3,624 checks at 2.2 s on two workers; `kharcha-access.test.ts` is 42% of `pnpm test`; Storybook needs 7.3 GB and left 39 MB free; a no-change typecheck takes 58 s; the builds take twice what the docs said; a stuck Playwright runner never ends (no `globalTimeout`).
  - **100, 101:** 9 of 129 feature folders have 15.5's shape (355 product components sit beside their data files); 176 of 467 components end in a listed role; 24 folded verbs; the guard words differ per product. 15.5 has the list.
  - **102:** 7 dependencies a major version behind (TypeScript 7, TanStack DB 1.0 RC, Paraglide 3, lucide 1); 138 uses of deprecated APIs (React's `FormEvent` 77, Store's `useStore` 51). Verdicts: replace `use-hotkeys.ts`, `use-debounced-value.ts`, the hand-written timers, Chaal's lane queue, the LRU cache and the fractional index (each with a parity test); keep the Postgres rate limiter, the CSV writer and the `Intl` wrappers.
  - **103:** 63 bare `Error`s among 666 server throws, 42 silent catches without a comment, 20 server routes with 8 `json()` helpers and 6 secret checks of their own.
  - **105:** 222 write call sites, 36 optimistic today; 158 of the 184 that 15.6 wants optimistic are not (Taskline 81, Kharcha 39).
  - **106:** 135 of 197 `useQuery` calls give no reason (Chaal 76); 79 of 302 pages call a server function during their first load, 100 of the 118 calls being three polls (`getTasklineUnread`, `getTasklineProjectRev`, `getKharchaRev`); 16 of 64 `list…` functions take the list contract's input.
  - **107, 111 to 119:** at 1920 wide, 179 of 302 pages use under three quarters of the width (Chaal 51 of 57, Taskline 41 of 46, the apps 15 of 15, the admin's forms). Every page has one `<main>` and one `<h1>`.
  - **108:** 46 exact copies (0.43% of the lines), and 27 files that three or four products each have under the same path (the sign-in pages, the user menu, the palette, the admin's overview and settings, `cron.ts`, `manifest.ts`).
  - **123:** the server can take a coverage floor now (86% or more in every layer); `src/features` cannot until component or Storybook runs count.
  - **124:** Parda's home (LCP 3.85 s, 427 ms of blocking time).
- **Deviations:**
  - **The 604 screenshots are not committed** (34 MB): they are in `.data/audit/ux/screens` on the owner's machine, with their numbers in `ux.json`.
  - **Library docs:** four libraries were read against their current docs (Start, DB, Pacer, Hotkeys); the rest were checked by version and by the deprecated-API scan.
  - **"A missing state"** is not something a script finds. The router's defaults cover every route; states inside a page are for the UX passes.
  - **The first day's measurements were thrown away** (a runaway Windows service, then a locked, overheating laptop) and everything was measured again after a restart.
  - **e2e ran in ten shards,** so its time is their sum plus 68 s for the server.
  - **`biome.json` leaves `docs/history/part9-audit` out:** generated data, written again by each run.
- **Stale docs fixed:** the decisions index's count, the testing guide's e2e and Storybook build times, 15.4's counts and times.
- **Left for the owner:** whether the screenshots should be kept somewhere shared; keeping the laptop unlocked, cool and idle for timing runs (`measure.ts` warns about a busy processor, not a throttled one).

### Task 99: Fast gates

**Done** (2026-11-15, decision 0296). No check was removed: the same tests, stories and review checks run, and four tests were added. The times and what is left of them are in `docs/guides/testing.md` ("How long the gates take").

- **Before and after** (the owner's machine, 12 threads, 11.7 GB, measured with `scripts/audit/measure.ts`):

  | Gate | Task 98 | Now | Tests before | Tests now |
  | --- | ---: | ---: | --- | --- |
  | typecheck, no cache | 1 min 45 s | 1 min 13 s | | |
  | typecheck, nothing changed | 58 s | 2 s | | |
  | test | 3 min 26 s | 1 min 44 s | 207 files, 2,534 | 208 files, 2,538 |
  | test:storybook, both passes | 1 min 48 s with 39 MB free | 2 min 49 s on one page with 1.6 GB free; 1 min 49 s on two | 2 × 394 stories | 2 × 394 |
  | test:e2e, two workers | 73 min 26 s | 61 min 31 s | 3,832 (3,624 review checks, 208 flows), 1 flaky | 3,832 (3,624 and 208), none flaky |
  | everything but e2e | 11 min 17 s | 9 min 13 s | | |

  `check`, `knip`, `i18n:check`, `build`, the bundle budget and `build-storybook` were not changed (8 s, 5 s, 6 s, 1 min 46 s, 2 s, 1 min 18 s).
- **The aims:** `pnpm test` under 2 minutes: met. Both Storybook passes under 3: met, by 11 s when memory allows one page. The full e2e under 30 at two workers: **missed, 61 min 31 s.**
  - **Where e2e's time goes:** 3,624 review checks at 1.83 s (2.2 s before) are 55 minutes on two workers, the flows 6. A check is a warm-up load (0.26 s), the measured load (0.4 s), Playwright's wait for the network to be idle (0.5 s), axe (0.4 s, was 0.8 s) and a new context with its sign-in (0.17 s). Thirty minutes needs a check under 0.9 s: no part can go without weakening the check. Four workers might (about 31 minutes if the time halves; not measured) and need 6.6 GB free; the machine had 5.3 GB.
- **What the profile showed, and the fix:**
  - **unit.** `kharcha-access` built its world of thirty service calls about 400 times: 173 s of 206. It now builds once and restores a snapshot (`snapshot()`/`restore()` in `tests/utils/test-db.ts`): 7 s. `reset()` truncated 123 tables in 80 to 100 ms a test: it now deletes as a replica in 4 to 5 ms. Every file loaded 10 MB of compiled messages through Vite in 0.8 s: Node loads them now (0.15 s). One project became three (`unit` with no isolation, `components`, `server`), on worker threads.
  - **Cleared:** the DOM setup file (it loads Testing Library only in jsdom files already); the guard tests' walks (the slowest is one test of 5 s, the server-only import boundary); the PGlite data directory per file (0.4 s to load a migrated one; starting an empty one is 1.5 s).
  - **typecheck.** `i18n:compile` ran every time: 44 s of the 58. It now compiles only when the messages changed (`scripts/i18n-compile.ts`). TypeScript 7's native `tsc` checks the project in 14 s where TypeScript 6 took a minute.
  - **Storybook.** One project with two browser instances, so one Vite config and one dependency cache; each pass in its own process (`scripts/test-storybook.ts`), because both in one held 8.9 GB. Its speed before came from four pages in 7.3 GB with 39 MB of memory left. A pass holds 3.6 GB on one page and 4.5 GB on two, so the count now follows the free memory.
  - **e2e.** axe's default mode opens a blank page for every run: `setLegacyMode(true)` halves axe's time with the same rules and results. The harness builds only when a hash of the build's inputs changed (its start: 79 s with a build, 8 s without). `globalTimeout` ends a stuck run after two hours, and the ten slowest tests are listed after every run. **Cleared:** retries hid nothing (no test was retried in the full run); the one PGlite connection behind the server is not the limit at two workers (a page's warm-up load, server and database included, is 0.26 s).
  - **Hangs.** `pnpm gates:clean` stops runners, workers, the harness, its server and Playwright's Chromes. Worker counts come from free memory (`scripts/lib/workers.ts`), so nothing starts 57 Chromes again.
- **Tried and rejected, with the numbers** (testing.md's pitfalls): no isolation for `server` and `components` (a file of each failed when shuffled); Chrome's headless shell (four stories failed; e2e was 11% slower); one browser context per e2e worker (8 of 604 checks failed on CLS); both story passes in one process (8.9 GB); collecting garbage after each story file (a pass 24 s slower).
- **TypeScript 7** is installed beside TypeScript 6 as `typescript7` and runs only `pnpm typecheck`. knip, Storybook's docgen, the audit scripts and the editor use the compiler's JavaScript API, and the 7.0 package ships only `tsc`, so they keep 6. Both compilers pass the tree. Task 102 moves the rest when the API is there.
- **`pnpm gates`** (`scripts/gates.ts`): every gate in order, narrowed by the changed-files rule, `--full`, `--list`, `--only`, `--skip`, `--base`, `--e2e`, `--keep-going`, and a table of scopes and times. It restarts an e2e server whose build is stale.
- **CI:** caches for the compiled messages, `tsc`'s incremental file, the PGlite data directory, Vitest's modules, Storybook's dependencies and the e2e build (the pnpm store was cached already, and a new push already cancelled a running one). Playwright's workers there now come from the runner's memory and processors, not a fixed four. The e2e shards stay five: the suite is 16% shorter, not half.
- **Docs:** `docs/guides/testing.md` (the projects, `snapshot()`, "pnpm gates", the times, the pitfalls), `i18n.md`, `architecture.md`, `new-project.md`, README, CLAUDE.md.
- **Deviations:**
  - **The e2e aim is missed** (above). "A lighter browser" and "contexts reused per locale and theme" were tried and failed their checks.
  - **Storybook's two passes are two processes,** not one run: one run needed more memory than the machine has.
  - **Storybook is slower than Task 98 measured when memory allows only one page:** that run was one sample away from running out of memory.
  - **CI was not run:** nothing was pushed. The new cache steps and the shard count are unproven until the next push.
- **Left for the owner:**
  - The editor's TypeScript server held 1.8 GB while these ran. Closed, the machine would have about 7 GB free, and the rule would give Storybook three pages and e2e four workers by itself.
  - Whether the review should keep all twelve variants of every page. It is the only lever left on e2e's hour, and it is a decision about coverage, not speed.
  - The `build` gate empties `.output`, so a full `pnpm gates` builds twice (the production build for the bundle budget, then the e2e build with the `/dev` pages).

### Task 100: The standard: rules, enforcement, AI rules, the generator (done)

**Done** (2026-11-15, decision 0297). 15.5 holds the settled text.

- **Written:** `docs/guides/conventions.md` has "The standard": each rule with Test CRUD's example and the id of the test that checks it. `crud.md` points at it and its examples follow it. Decision 0297 records each choice Task 98's counts settled.
- **Enforced:**
  - `scripts/standard/`: the words (`vocabulary.ts`), the tree of files the rules read (`tree.ts`), 27 rules (`rules/structure.ts`, `names.ts`, `functions.ts`, `code.ts`), the ratchet (`ratchet.ts`). `pnpm standard` (`scripts/standard.ts`) runs them in two seconds.
  - `tests/unit/standard/`: `standard.test.ts` (each rule against `known-deviations.json`), `rules.test.ts` (the rules and the ratchet on a tree in memory with one of each deviation), `generator.test.ts` (the generator's templates, and `biome.json` against the vocabulary). 70 tests in 4 s.
  - Biome: import boundaries per folder, `noConsole` in server code, two GritQL plugins (`scripts/standard/lint/`).
- **The list:** 1,927 known deviations under 22 rules (15.5 has the table). Five rules hold with none.
- **AI rules in the repo:** CLAUDE.md rewritten (a checklist, 12 MUST and 10 NEVER lines; the products' file maps stay in their guides), `AGENTS.md`, seven files in `.claude/rules/`, five skills in `.claude/skills/` (`new-feature`, `server-function`, `migration`, `gates`, `plan-task`), and a PostToolUse hook (`.claude/settings.json`, `scripts/standard/hook.ts`) that formats an edited file with Biome and hands back what Biome and the standard still find.
- **The generator:** `pnpm new:feature` emits the standard. Its templates are rendered by `scripts/lib/feature-templates.ts` for the script and for the test, which found four gaps (static imports of `queries.ts` in four routes, DTO schemas without `Schema`, `withPublicServices`, a `-public` component). Its migration is `NNNN_core_<name>.sql`. `pnpm strip-demo` names its migration `core_strip_<layers>` and prunes the list. One run end to end here (`ci-sample --public --localized`, 29 files) passed typecheck, Biome, knip, the standard, `i18n:check`, its tests and `db:check`, and was discarded.
- **Code that changed** (no behaviour change): the core's guards renamed to the vocabulary (`withPublic`, `requireDev`, `requireUser`, `requireAccountOwner`, `requireAdminAccess`, `withSession`); Test CRUD's four DTO schemas and two component files renamed, so the reference has no deviation; Chaal's tournament figures use `formatNumber`; two suppressions with their reasons (the console email provider, a type import in `src/lib/session.ts`).
- **Deviations from the task as planned:**
  - **`--in <product>` moved to Task 108a.** Task 101 renames the products' guards and moves their files, and Task 108 moves their shared patterns to the core; a module template written before them would be four templates for four shapes. CI's template job is unchanged: it already runs the generator both ways, and the standard's tests now run in it.
  - **No rule for "a list under a contract":** the cursor contract is not a schema yet (Task 106).
  - **The hook formats** as well as checks.
- **Left for the owner:**
  - The hook runs in every Claude Code session in this repo from now on. `/hooks` shows it.
  - The working rules that lived only in Claude's memory on this machine (the effort question, targeted gates, workers, one commit on `main`) are now the `plan-task` and `gates` skills. The memory entries can stay or go.
  - Nothing is pushed, so CI has not run the template job with the standard's tests.

### Task 101: Structure and names everywhere (done)

**Done** (2026-11-15, decision 0298). Behaviour did not change: no test, story or flow was changed for what it checks, only for the names it uses.

- **The codemod:** `scripts/codemods/part9-structure.ts` with its data in `part9-structure/plan.ts` (what was renamed to what), `workspace.ts` (TypeScript's language service over the files in memory), `names-in-text.ts` (old names in mocks, test lists, comments and guides) and `paths-in-guides.ts` (the guides' short paths). Kept for reference, not to run again.
- **What moved:**

  | | Count |
  | --- | ---: |
  | Files moved or renamed | 607 (components into `components/`, 172 of them given a role; other files into `lib/` and `hooks/`; 3 `collections.ts`; 11 server files into a folder per module; 15 tests) |
  | Names changed by meaning | 352 (285 schemas to `<thing>Schema`, 51 server functions, 4 guards, 12 other exports) |
  | Moves of declarations to another file | 56 (12 sets of query keys to `keys.ts`, Chaal's loaders to `load.ts`, hooks, helpers to `lib/` and `constants.ts`) |
  | Exported hooks now in `use-<thing>` files | 39 (17 moved out of their file, 18 by renaming the file, 4 split by hand) |
  | Single writes folded into a `<feature>Mutations` object | 14 |
  | Imports rewritten, paths written as text | 3,338 and 106, then 118 short paths in the guides |
  | Message keys spelled out (`ch_`, `pd_`) | 2,234, in 2,877 uses |
  | Files in the diff | 1,506 |

- **Numbers before and after:** known deviations 1,927 to 687. The thirteen lists of 15.5's first four rows are empty (1,239), and `route-import` lost one. Feature folders in the standard's shape: 9 of 129 before, all now. `pnpm test` 211 files and 2,608 tests, Storybook 394 stories twice, the entry bundle 297.1 kB: all as before.
- **Renamed server functions and open tabs:** Start names a function by its file and its name (`sha256("<file>--<name>_createServerFn_handler")`). No functions file moved, so 531 ids stay; the 51 renamed functions have new ones. A page opened before the deploy that calls one of those gets "not found" until it is reloaded. `VERB_RENAMES` in `plan.ts` lists them.
- **Database names did not change** (Task 104 decides each).
- **Gates:** typecheck, Biome, knip, `pnpm standard`, `i18n:check`, the full `pnpm test` and Storybook, the build with the bundle budget, `build-storybook`, and every e2e flow (208 tests, more than the one per layer asked for). The template matrix: one row of seven ran whole (every layer stripped, the generator twice, then typecheck, Biome, knip, its 748 tests and the schema check) and passed after the three fixes below. The `--keep-apps` row got through the strip and the generator; the machine then ran out of memory and the run was stopped. The other five rows did not run.
- **Deviations from the task as planned:**
  - **Not everything was the codemod's.** Four hooks were split by hand before it ran (TypeScript's "Move to file" fails on two of them, one was an index file), and what its run left broken was fixed by hand: destructured dynamic imports, sixteen route loaders, three relative paths, a strip marker, four comments. `plan.ts` lists each, and decision 0298 says why.
  - **The template row found three things no gate of the full tree shows:** the generator's templates (`.tpl`) still imported `@/features/rbac/route-guard`; `SectionHome` alone in its file was unused once no product was left (its context stays with it now); and two gaps from Task 100: `form-method.test.ts` was named after a file only Taskline has (now `forms-method.test.ts`), and the `landing_` messages of the page `pnpm strip-demo` writes had no word, so `landing` joined `SHARED_MESSAGE_WORDS`.
  - **A second pass** renamed three collection exports and moved five declarations that the first pass turned into deviations (a moved declaration makes what it used an export).
  - **`pnpm standard --rewrite` was run as planned,** and its diff was checked by counts, not by keys: every rule outside the thirteen has the count it had, except `route-import`, one lower.
  - **Component exports keep their names** (`chaal-about-page.tsx` exports `ChaalAbout`): only file names carry a role. **Services keep their method names** (`forms.saveForm` behind `updateForm`).
  - **Chaal's `chaal<Module>Mutations` objects hold plain calls,** not `mutationOptions`: named now, shaped in Task 105 and Task 118.
  - **The guides were updated by script, not rewritten:** full paths and 118 short ones follow the moves. A short name that could mean two files (`settings.ts`) was left as it was; the layer tasks rewrite their guides (checklist line 9).
- **Left for the owner:**
  - Nothing is pushed, so CI has not run. Its template job is the full matrix: six of its seven rows have not run whole here (`--keep-apps`, `--keep-portfolio`, `--keep-taskline`, `--keep-parda`, `--keep-chaal`, `--keep-kharcha`). Each takes about six minutes and wants memory the machine did not have beside this session.
  - The production build, `build-storybook` and the e2e flows ran before the last three fixes (the section-home context, a test's name, a vocabulary word); typecheck, Biome, knip, the standard and the tests those fixes touch ran after them.
  - The 51 new function ids on the next deploy, as above.

### Task 102: Packages: upgrades, Pacer, Hotkeys, replacements (done)

Done in decision 0299. Current versions everywhere a release is safe to ship, TanStack Pacer and Hotkeys as the one way, and one hand-written algorithm replaced by its package.

- **Upgrades:** every dependency is at the registry's latest but four held back with their reasons: TanStack DB (0.5.12, the last line before the 1.0 candidate, whose notes do not say it is safe to ship), TypeScript 6 for the tools (7 runs `pnpm typecheck`, 0296), `@babel/core` 7 (the React Compiler's plugin is built on Babel 7's types) and `@types/node` 22 (the oldest Node the app runs on). Three majors went in: Paraglide 3, lucide-react 1, jsdom 31.
- **Pacer:** `PacingProvider` at the root; `useDebouncedValue` and `useDebouncer` replace `use-debounced-value.ts` and the filter bar's timer; `Rail` throttles its scroll handler; `usePacedRefresh` is the "loader throttling" (a burst of events reloads at once and once at its end) in Taskline's and Kharcha's freshness; `createJobQueue` queues uploads three at a time and is Chaal's lanes (their test unchanged). A form's own `asyncDebounceMs` stays (the slug field, the validators).
- **Hotkeys:** `ShortcutsProvider` at the root; `use-hotkeys.ts` is gone; `useShortcuts` registers every shortcut with a name and a group, and `ShortcutsList` renders what is bound in the three products' shortcuts dialogs. Sequences work (`["G", "C"]` on the example page). The server-rendered label and its fixed-width `Kbd` are kept by `useShortcutLabel`.
- **Replacements:** `fractional-indexing` 4.0.0 is the algorithm of `src/lib/fractional-index.ts` (177 lines to 79); 681 recorded answers of the old code match the package's, key for key. No eval and no worker came with any package (the browser review's CSP check is the proof).
- **Shown:** `/dev/examples/pacing`, `/dev/examples/shortcuts`, `/dev/examples/order-keys`; TanStack Pacer and Hotkeys on `/dev/stack`.
- **Numbers:**
  - Known deviations 687 to 652: `timer` 56 to 31, `key-handler` 28 to 22, `route-thin` 24 to 23, `route-import` 20 to 18. The core has none left under `timer` and `key-handler`; the rest is the products' and the portfolio's.
  - The entry is 294.1 kB gzip in 4 files (297.1 kB in 70 before); the heaviest route adds 351.6 kB (355.3 before).
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard`, the full `pnpm test` (213 files, 2,621 tests) and Storybook (394 stories, twice), the build with the bundle budget, `build-storybook`, and e2e by the changed-files rule: 3,305 tests of the changed layers' pages and flows in eight shards, and every page once (305). None failed, none flaky.
- **Deviations from the task as planned:**
  - **The task was done in two sessions.** The first left the upgrades, Hotkeys and the debounces uncommitted with two failing tests; the second finished it.
  - **TanStack DB 1.0 was not taken:** it is a release candidate with five patch releases in thirteen days and removed APIs. Task 105 decides again.
  - **`lru-cache` does not replace `src/server/cache/lru.ts`:** measured, its stale-while-revalidate has no end and a failed refresh removes the entry. The rate limiter and the CSV parser stay by Task 98's verdicts. TMDB's pacing stays a loop with an injected sleep.
  - **Throttling covers what the core and the two `rev` watchers do.** Chaal's and Parda's own timers (29 of the 31 left) and drag handlers are their layers' tasks, as 15.5's table says ("102, then the layers").
  - **Chaal's move controls are a `group`, not a `toolbar`:** Hotkeys leaves arrow keys to a focused toolbar, and the bar never moved focus with them.
  - **`createJobQueue` works around Pacer 0.23.1,** which fills a free slot only when a job finishes.
- **Left for the owner:**
  - Nothing is pushed, so CI has not run.
  - When TanStack DB 1.0 is final (or before Task 105): the upgrade, with `transaction.isPersisted.promise` becoming `transaction.when("settled")` at five call sites and a query collection's handlers refetching themselves.

### Task 103: Server core: requests, errors, auth, logs (done)

**Done** (2026-11-17, decision 0300). Server functions and server routes share one request scope, one error envelope, one mapping of what others throw, one way to call out and one log writer.

- **Errors:** the envelope is `code`, `reason`, `message`, `fieldErrors`, `requestId`, an `AppError` from a function and problem JSON from a route. New codes `VALIDATION` (422; `zodInput` threw `BAD_REQUEST`), `METHOD_NOT_ALLOWED` (405) and `TIMEOUT` (504), new reason `retry`, and `isRefusal` (below 500) for Task 105. `toAppError` (`src/server/http/errors.ts`) maps Zod, Postgres' SQLSTATE in the cause chain, a failed call out and Better Auth's `APIError`; a 5xx message is generic. A broken invariant is `internalError(message)`.
- **Server routes:** `defineApiRoute` (secret, method, origin, session, rate limit in Postgres, body limit, deadline, problem JSON, one `api-route` line) and `defineCron` (the secret, a lease so one run at a time, named and timed steps, a failing step logged, sent to Sentry and answered 500). All 16 Nitro routes and the 4 `/api` routes use them, and a fifth, `POST /api/client-errors`. Eight `json()` helpers, six secret checks and three method checks are gone. The products' jobs export their steps.
- **Request scope:** the id, the user, the locale, the start time and the timed parts; `Server-Timing` on every response; a `slow request` line past `SLOW_REQUEST_MS` (2 s); `TIMEOUT` past `REQUEST_TIMEOUT_MS` (30 s) for functions and routes.
- **Calls out:** `createOutbound` for TMDB, Lichess (hosts and size cap; its lanes stay), Cloudinary, Turnstile and PostHog, `outboundCall` for Resend's SDK: the service's hosts only and no redirect, a timeout, retries with backoff for a GET after a 429 or a 5xx, the caller's signal, a size cap, one `outbound` line without headers or query strings.
- **Auth:** checked against Better Auth 1.7.25: cookies (`HttpOnly`, `Lax`, `Secure` on https), the session policy written down (7 days, refreshed daily, `freshAge` 1 day), cookie cache off on purpose, `BETTER_AUTH_SECRETS` rotation documented. **Bug fixed:** the account page's session list and device revoking failed for sessions over a day old (Better Auth's `/list-sessions` wants a fresh session); they read the table now (`liveSessions`). A session that ends while a page is open lands on the login page with "Your session ended".
- **Logs:** `log()` is the one writer (`log-line.ts` is gone): `time`, `level`, `msg`, `requestId`, `userId` first, secrets and email addresses redacted, the cause chain kept (`errorFields`). A Nitro plugin logs unhandled rejections and uncaught exceptions. With Sentry off the browser's errors reach the log through `POST /api/client-errors` (same origin, 8 kB, 10 a minute per client).
- **Tests:** `functions-contract.test.ts` calls every server function's real middleware chain without its handler (anonymous `UNAUTHORIZED`, a guest `UNAUTHORIZED` where an account is needed, no permission `FORBIDDEN`, bad input `VALIDATION` with field errors, in the envelope with the request's id); `routes.test.ts` every route (method, secret, errors); `api-route`, `cron`, `outbound`, `log`, `errors`, `client-errors` and `auth-sessions` the pieces. The contract test reads the functions from the source as the guard test does (its lists can't be imported from a test file), recorded in 0300.
- **The standard:** a 28th rule, `server-route` (0 deviations). `bare-error` 63 to 51 and `function-handler` 49 to 27: the core's are fixed (22 handlers moved into `src/server`), the rest are the layers'.
- **Gates** (narrowed from Task 102's commit, `pnpm gates --base=c1a750e`): typecheck, Biome, knip, `i18n:check` and `pnpm standard` (28 rules); `pnpm test` whole (220 files, 2,802 tests; 2,621 at Task 102); Storybook whole (394 stories twice; one en/light run of test-crud's "Quick View" found its dialog title not yet visible and passed on the file's rerun); the build and the budget (entry 294.4 kB of 300, 294.1 before; heaviest route 351.8 kB of 360, 351.6 before); `build-storybook`; e2e: 3,257 flow and layer-page tests in eight shards on one worker (99.8 min) and every page once (305, 8.9 min), none failed, none flaky. The first run was stopped by Claude Code for low memory; it ran again after the editor's language server, Serena and Phone Link were closed.
- **Deviations:** the four commits `swtest`, `ads`, `selocchange` and `ads` the owner made during the task hold part of this work and are pushed, so the task is more than one commit. The ad tag and its service worker they added were paused in `e7cffb8` at the owner's choice (blocked by the CSP, and a remote service worker at `/`).
- **Left for the layers:** Chaal's stream routes answer their refusals as `{ error, reason }` (`src/server/chaal/stream.ts`), not the envelope; the 51 bare errors (Taskline 32, Kharcha 8, the apps 6, Parda 4, the portfolio 1) and 27 block handlers (Parda).
- **Left for the owner:** the ads, if wanted, as their own change: public pages only, a CSP nonce, after consent, no service worker at `/`.

### Task 104: Data core: repositories, the client, migrations (done)

**Done** (2026-11-17, decision 0302). Split before it started: the seeds, `db:explain` and the indexes are Task 104a, below. The guide is the new `docs/guides/database.md`.

- **Transactions:** `inTransaction(db, work, options?)` is the one way. It runs a serialization failure or a deadlock again (three runs, jittered backoff) and is a savepoint inside another transaction. `withAudit` and the core's four `db.transaction` calls use it. A 29th rule, `transaction`, lists the 149 calls in the products and the apps for their layer tasks, which check that the work touches only the database first.
- **Repositories:** the three copies of `saveVersioned` (Taskline, Kharcha, Parda's admin; integer `version`) are one helper in `crud.ts`. Where a layer does not use a helper, the guide and 0302 say why: resolvers that check access in the same read, `ownedBy` in the apps, locks in rbac and media, Taskline's joined task page, the apps' unpaged lists, Kharcha's feeds (Tasks 106 and 114).
- **Query budgets:** `expectQueries(testDb, budget, work)` and `countQueries` on the test database (Drizzle's logger, only while counting). `tests/server/db-budgets.test.ts` holds 15 lists from every layer with budgets of 1 to 7 queries, each the same for a page of 10 and of 50.
- **The client:** a connection is opened again when Neon is waking (refused, reset, `57P03`, `53300`; three tries); a query is never sent twice. A 15 s statement and 30 s idle-transaction timeout on a direct connection; Neon's pooler refuses them, so the role carries them there and `pnpm diagnose` warns when it doesn't.
- **Migrations:** `pnpm db:lint` with our own rules under squawk's names (squawk's advice needs migrations outside a transaction; Drizzle runs them in one), from 0059 on, `-- lint-allow <rule>: <reason>` for a meant statement. `drizzle/shipped.json` records the 59 shipped files' hashes (`--ship` adds new ones); a unit test fails on an edited one. An upgrade test runs the newest migration on seeded data and compares every table's rows (shown to catch a rewritten column). `migrationsUntil(tag)` is shared with the e2e harness. A destructive-change checklist is in the guide. No rename is needed: `table-name` holds.
- **Numbers:** known deviations 614 → 763 (`transaction` +149, the rest unchanged). `pnpm test` 227 files and 2,842 tests (2,802 at Task 103). Entry 295.2 kB of 300 (294.4 before), heaviest route 352.1 kB of 360 (351.8).
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard` (29 rules), `pnpm test` whole (1 min 58 s), Storybook whole (394 stories twice), the build and the budget, `build-storybook`, e2e by the changed-files rule: 1,929 flow and layer-page tests in ten shards (30.6 min) and every page once (305, 4.6 min). None failed and none was flaky, except in Storybook: in three runs a different dialog story ("User Menu Open" and "Edit Expense" in a run Claude Code stopped for low memory, then "Profile Form") was not yet visible in its open animation, and passed on its file's rerun. No UI changed in this task.
- **Left for the owner:** once, on Neon's direct connection: `alter role current_user set statement_timeout = '15s'; alter role current_user set idle_in_transaction_session_timeout = '30s';`. Nothing is pushed.

### Task 104a: Data core: seeds, the volume seed, `db:explain` and indexes (done)

**Done** (2026-11-17, decision 0303). The guide is `docs/guides/database.md` ("Seeds", "Plans and indexes").

- **Seeds:** `pnpm db:seed <name|all>` (`--password`, `--reset`, `--volume [--size]`, `--production`) replaces the five `db:seed-*` scripts. The seeds are in `scripts/seed/` (`core.ts` with `admin` and `demo`, `portfolio`, `taskline`, `parda`, `chaal`, `kharcha`, listed in `index.ts`), each a `Seed` of the kit (`kit.ts`: `stableId`, `sqlStableId`, `ensureAccount`, `day`, the production refusal, `runSeed`). One transaction a run. The e2e harness, the upgrade test and the budgets run the seeds through the list.
- **Proved:** `tests/server/seed-kit.test.ts` runs each seed twice, its volume twice, `--reset` and `reset`, comparing every table's rows (`tests/utils/table-state.ts`, shared with the upgrade test). The CLI was run on a served PGlite: volume, a second run, `--reset`, admin, and each refusal.
- **Fixed on the way:** Taskline's seed run again after its projects were gone put no admin in them; its days were UTC's and Kharcha's the database's `current_date`, now the app's zone (`day`, the guests' generator; `APP_TIME_ZONE` moved to `date-only.ts`).
- **`pnpm db:explain`** (`tests/server/db-explain.test.ts`, 2,000 rows and plans only in `pnpm test`): each list, each list searched, Taskline's task search and Kharcha's Spend, through EXPLAIN ANALYZE on 20,000 rows a list; fails over 100 ms or on a page that reads a big table whole without a reason. Slowest query now 40 ms (a contains-search's count).
- **Indexes:** nine, in six migrations (`0059`–`0064`, `…_list_indexes`, one a layer, recorded in `drizzle/shipped.json`). The pages they serve went from 6.4–43.6 ms to 0.1–1.0 ms (decision 0303 has each). Two old ones (`audit_event_created_idx`, `tl_activity_workspace_idx`) were never used: Drizzle's `.desc()` is NULLS LAST, a query's `desc()` NULLS FIRST.
- **Budgets:** every list has more than a page of rows (volume 60); media 5, audit, the contact inbox and Chaal's blocks 2 (were a placeholder 3), the rest unchanged.
- **Numbers:** `pnpm test` 229 files and 2,852 tests (227 and 2,842 at Task 104). Entry 295.0 kB of 300 (295.2), heaviest route 351.9 kB of 360 (352.1). Known deviations unchanged (763).
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard`, `pnpm test` whole, Storybook whole (394 stories twice), the build and the budget, `build-storybook`, e2e by the changed-files rule: 1,389 admin and portfolio flow and page tests (18.6 min) and every page once (305, 3.6 min), none failed or flaky. In Storybook, "Quick View" (en/light) and "Profile Form" (ne/dark) were not yet visible in their open animation, as in Tasks 103 and 104, and passed on their files' rerun. Two earlier runs were stopped by Claude Code for low memory; the editor's language servers and idle apps were closed.
- **Deviations:**
  - **Stable ids** for the rows others find (accounts, roles, items, projects, groups, people, volume rows), not for the rows below them; `--reset` writes the same counts again, not the same ids.
  - **Both languages** where a column is localized (the portfolio, media's alt text, the volume's posts); the products' demo rows are what one person typed, in one language.
  - **The guests' seeds share the kit's day generator,** not their data: their samples are localized messages written through the services.
  - **No trigram index** for the contains-searches (40 ms at 20,000 rows); four more `.desc()` indexes are left for Tasks 112 and 114 to measure.
- **Left for the owner:** `pnpm db:migrate` on Neon applies the six migrations (the tables are small, so nothing needs building by hand first). `pnpm db:seed admin` from CI or Vercel now needs `--production`. Nothing is pushed.

### Task 105: Writes: the optimistic engine

**Done** (decision 0304, 2026-11-17). Split before it started: the products' cases and the ratchet's 15.6 classes are Task 105a.

- **The engine:** `src/lib/crud/write.ts` and `write-marks.ts`, run by `useCrudMutation` (the name kept: it was already the one hook, 73 calls). A change opens in a pending DB transaction until the server answers; *refused* (an AppError under 500) rolls back at once, *unknown* keeps the change and tries again (Pacer's `AsyncRetryer`, 4 tries, waiting while offline), then marks the row "Not saved" with Retry and Discard; one write at a time per row, an edit queued behind another sending its version; client ids (`newId()`, UUIDv7, `uuid` added); Undo for deletes (no confirm); a created row at the top of the page, "saving", its `serverOnly` columns "…", until the refetch places it. `useCrudForm` gained `optimistic`: the form closes at once and a refusal reopens it with the input and the field errors.
- **The server's half:** `insertOnce` (a repeat by the creator returns the row and audits nothing, another's id is a CONFLICT), `clientIdSchema()`, and `updateVersioned`/`saveVersioned` return the row for a repeat of an edit that landed when the caller passes `repeat` (how its child rows compare).
- **Proved on Test CRUD:** create, edit (page and dialog), publish, delete and bulk delete with Undo; the server-only refusal is the stale edit (e2e) and a taken slug (component test). Test CRUD has no quota.
- **Tests:** 19 unit, 11 hook and 2 form tests, 3 server repeats, the create's id; three stories (`Data/Write mark`); `e2e/flows/optimistic.spec.ts` drops the network mid-write and undoes a delete; the Test CRUD and conflict flows follow the optimistic saves.
- **Deviations:** the queue per row is a lock per row, not a Pacer queue (a bulk write waits on several rows); only optimistic writes are tried again; the generator's form still waits; no prompt before leaving while a write is out (0304, "Not done"). `read-path` lost one entry (the example now reads with `useSuspenseQuery`).
- **Numbers:** the entry 295.3 kB gzip (295.1 before; budget 300); the heaviest route, the portfolio's projects, 358.7 kB (352.1; budget 360), Test CRUD's list 347.2 (341.3): the engine adds about 6 kB to the admin's routes. `pnpm test` 232 files green; Storybook 397 stories in both passes; e2e 62 flow and Test CRUD tests, the example in its 12 variants and every page once (305).
- **Left for the owner:** nothing to run; no migration.

### Task 105a: Writes on the products' hardest cases (split from 105)

**Done** (decision 0305, 2026-11-18). Split from 105 before it started.

- **A Kharcha expense:** the dialog saves through the engine and closes at once. A create sends `newId()`; `createExpense` finds a create sent again (`repeatOf`: the ledger, history, notices and quota once; another person's id is a CONFLICT), and two copies at once make one (`insertExpense`: `on conflict do nothing`, the loser a CONFLICT with reason `retry`). In a group's thread the line shows at once, marked "saving" (`groupThreadRows`, `predictedLine`), and the group's nets, the caller's balance and the suggested payments move with it (`predictGroup`, the money core's arithmetic; simplified or pair by pair); the refetch replaces both. A refusal opens the dialog again with what was typed (`ReturnedExpense`). Thread and Spend rows carry `shares`.
- **Fast Taskline edits:** the task's panel reads its task through `taskDetailRows` and writes through `useTaskWrites` and `useTaskSave`: the fields, the status, the checklist and the title each show at once and go one at a time through the task's queue. `updateTask` takes a save sent again as a repeat.
- **The engine:** a row's lock is held until the lists are read again (an edit made between the answer and the refetch was refused as stale by its own predecessor), and a row keeps the last version through an answer that has none (`carried`: a status change answers with the task's summary).
- **The ratchet:** the `write-class` rule; every raw `useMutation` says its 15.6 class in `// write: <class> (<why>)`. `write-path` 149 to 140: 100 optimistic, 24 irreversible, 12 access, 4 credentials. `bare-error` one fewer.
- **Tests:** the engine (2), the task panel's fast edits, a Taskline repeat, Kharcha's repeat and its predictions held to the server's numbers (simplify on and off, a create and an edit), 7 unit tests of the predictions; e2e flows for each case. Gates: Vitest's related set (81 files, 1,308 tests), Storybook whole (397 stories twice; three menus not yet open in their animation and the "Matrix Rollback" story passed on their files' rerun, the story fixed: it now fails with a refusal), the build and the budget, `build-storybook`, e2e in twelve shards (3,450 flow and page tests and every page once, 305; one Chaal flow passed on its retry).
- **Numbers:** the entry 295.3 kB (295.2); the heaviest route 359.0 (358.6; budget 360); Kharcha's shell 53.8 (53.3), a group's page 147.4 (55.2: TanStack DB there only, and in the lazy dialog).
- **Deviations:** "Expense added" is said when the server has it (the dialog opens over pages that show no line); an expense outside a group shows when it lands (friends' threads and Spend are Task 114's). Claude Code stopped the first gates run for low memory; the gates were run again in parts.
- **Left for the owner:** nothing to run; no migration.

### Task 106: Reads: the first load, SSR, the caches' defaults (done)

**Done** (2026-11-18, decision 0306). Split before it started: the lists are Task 106a, the generic pages Task 106b.

- **"The first load asks for nothing", checked:** the browser review fails a page that calls a server function between the navigation and idle, naming each call (a production build's hashed ids are named from the build). **Server HTML, checked:** `no-js.spec.ts` grew from 2 tests to one per reviewed page (305): the status, an `<h1>`, no skeleton or pending screen. The pages the layers still owe are listed with their reason and task in `FIRST_LOAD_ASKS` and `SERVER_HTML_PLACEHOLDERS` (`e2e/support/pages.ts`); a unit test refuses a name that is no page.
- **Fixed for the first load:** the three polls spread `poll(every)` and their layouts load the first answer (Taskline's project `rev` and unread count, Kharcha's `rev`); Taskline's list, board and calendar load their saved views, a task's page its upload setting; Kharcha's group settings load the friends; Test CRUD's form and a note's editor load the upload setting (`loadUploadSettings`); the core's session readers go through `useSession()`.
- **Query's defaults:** `FRESH` (a page 60 s, settings once per tab), `poll()`, no retry on a refusal and two on an unknown failure, the caches' `onError` (a bug reported, a failed refresh behind shown data said once), the tab's focus throttled through Pacer. **Router's:** pending thresholds written out (1 s, 0.5 s), a view transition for a new path only (150 ms, none for reduced motion). The next page of a list loads on intent (a flow shows the click then asks for nothing); the previous page's rows stay while the next loads (`loadList`, as before).
- **The ratchet:** `route-import` 18 → 0 (`src/features/auth/load.ts`), `route-thin` 23 → 0 (six auth pages to `src/features/auth/components`), `read-path` 136 → 126 (the core's 9 and Taskline's task conversation).
- **Numbers:** first-load calls: 79 pages of 302 at Task 98's audit, 4 pages of 305 now, all listed (a watch party's join and pulse, Chaal's opening explorer on 3). Server HTML: 31 pages showed a placeholder when the check was new; 12 were only a chart's drawing (the admin's dashboards, Taskline's reports and sprints, a link's clicks, a form's results), 19 are listed (Taskline's views 9, Parda's rails 5, Chaal 3, the apps 2).
- **Fixed on the way** (failing on the commit before too): a refused optimistic save's notice was lost when the refusal beat the close's navigation (`router.latestLocation`); "Reload" kept the notice when the newest version was already shown; auth's refresh threw "Missing queryFn" on queries no component read; two specs reloaded the page before their write landed.
- **Deviations:** the layers' pages are listed, not fixed (their tasks: 111, 112, 116, 118). A chart's drawing is not a placeholder: its numbers are server-rendered as a table (`data-drawing`).
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard`; Vitest's related set (41 files, 637 tests); Storybook whole (397 stories twice; "User Menu Open" in ne/dark not yet open in its animation once, passed on its file's rerun, as in Tasks 103–105a); the build and the budget (the entry 296.8 kB of 300, 295.3 before; the heaviest route 357.6 of 360, 359.0 before); `build-storybook`; e2e by hand, since the gates' pattern held `f` (the `f/$slug` route) and matched 4,082 of 4,178 tests: the flows this task touched, the 305 "server HTML" tests and the touched auth pages in the full matrix (474 in three shards, one flaky: the conflict flow), then every page once (305, all passing the first-load check). Claude Code stopped one gates run for low memory; the editor's language server was closed.
- **Left for the owner:** nothing to run; no migration.

### Task 106a: Reads: lists under two contracts, Pacer search, virtualized rows (done)

**Done** (2026-11-21, decision 0307).

- **The cursor contract,** beside the list contract: `feedSchema` (the URL `q`, filters, `after`; the input; `limit`), `cursorParam`, `CursorPage` in `src/lib/list/paging.ts`, `feedQueryOptions` and `loadFeed` over Query's `infiniteQuery()`, `useFeed`, and `<FeedList>` in the kit; `cursorPaginate` is its server side. `/dev/examples/feed` reads a thousand events by cursor.
- **Virtualized rows:** `<FeedList>` draws only the rows near the screen (`@tanstack/react-virtual` 3.14, the window virtualizer, rows in the flow between two spacers, `"use no memo"` for the React Compiler). The first page is whole in the server's HTML; "More" is a link to `?after=` without JavaScript and adds the page below with it. 200 rows read: under 80 in the document (a flow). Tables stay whole (at most 100 rows, every one needed without JavaScript).
- **The rule:** `list-contract` (`// list: <reason>` for a set small by nature); the standard has 31 rules. The core's lists moved under the list contract (the examples' tasks, `/dev/stack`, Test CRUD's public list, their contracts in `search.ts`; the generator's `--public` templates with them; `listSchema` takes `pageSizes`); five bounded core lists give their reason.
- **Search:** typing is debounced into the URL by Pacer's `useDebouncer` in `FilterBar` (Task 102). Without JavaScript, everywhere: the "server HTML" test of every reviewed page fails a search box that is not a named field of a GET form, and a `<search>` landmark without one.
- **Numbers:** `list…` functions at Task 98's audit: 64, 16 under the list contract. Now 66: 20 under a contract (one a feed), 5 bounded with their reason, 41 listed for the layers (Taskline 20, Kharcha 7, the portfolio 5, Parda 4, the apps 3, Chaal 2). Bundle: the entry 297.1 kB gzip (296.8 at Task 106: the new route's options; a feed's reader is imported by its loader), the heaviest route 357.4 kB (357.6), `/dev/examples/feed` 51.2 kB.
- **Deviations:** the layers' lists are listed, not moved (their tasks, 110–122); the products' own search forms stay submit-only GET forms (their tasks). The examples' page size is 10 (was 6): the contract takes `PAGE_SIZES`.
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard`; Vitest whole (236 files, 2,924 tests); Storybook whole (397 stories twice; "User Menu Open" not yet open in its animation once, passed on its file's rerun, as in Tasks 103–106); the build and the budget; `build-storybook`; e2e narrowed: 740 flow and page tests (the dev, examples, Test CRUD and stack pages, the frontend and no-JavaScript specs whole, so every reviewed page's server HTML with the search-form check) and every page once (306). Parda's watch page (series, 1280, en) failed the first-load check twice in the run and passed on its rerun alone: its placeholder source can fail before idle, and the failure is recorded (`recordPardaPlay`); left for Task 116.
- **Left for the owner:** nothing to run; no migration.

### Task 106b: Generic pages: one component per failure, static 404 and 500 (done)

**Done** (2026-11-21, decision 0308).

- **One component:** `StatusPage` (`src/components/errors/status-page.tsx`) with ten variants: sign in (401), session ended, forbidden (403), not found (404), conflict (409), slow down (429), something broke (500), offline, maintenance, feature turned off. Each has its title, text, request id and way forward; `ErrorPage` picks the variant (`statusVariantOf`: reason, then code; offline when a request fails with the browser offline), `NotFoundPage` is "not-found". Themed by the section: inside a layout's `<main>` it is a section with an `<h2>`, and `SectionHome` gives the home link and the heading face (Parda's and Chaal's display faces now on their error pages too).
- **New reasons:** `session-ended` (`requireUser` saw a session cookie that names no session), `maintenance` and `feature-off` (Chaal's maintenance and its seven switched-off refusals carry them).
- **The request id** on every server-rendered status page: the root's `beforeLoad` reads the page request (`readPageRequest`) and the router dehydrates it; a flow checks it equals `x-request-id` after hydration.
- **Maintenance:** `MAINTENANCE_MODE=true` answers every page with the maintenance page (503) and refuses every server function; server routes keep working.
- **Static 404 and 500:** `public/404.html` and `public/500.html`, both languages, an inline stylesheet (light and dark), no script, their own CSP; generated from the messages by `staticErrorPage` and kept in step by `tests/unit/static-pages.test.ts`. Nitro's error handler (`src/server/plugins/error-page.ts`) serves them to a browser when the server itself fails or Nitro has no route.
- **In the review:** `/dev/examples/errors?case=<variant>` for all ten (offline as a preview), 10 more reviewed pages (120 review checks and 10 server-HTML checks); `e2e/flows/errors.spec.ts` (the request id, a real offline navigation and its recovery, signing in again, the static pages in two themes × three widths); a story per variant.
- **Fixed on the way:** `src/client.tsx` logged a server 5xx that React caught on hydration, which the server had already logged and reported; the browser now logs only its own errors.
- **Numbers:** the entry 298.3 kB gzip (297.1 at Task 106a: the status page and its messages ride with the router's default error page; budget 300), the heaviest route 358.4 kB (357.4; budget 360). Messages 7,332 (+19 in each language).
- **Deviations:** the portfolio keeps its own 404 until its redesign (120–122). Kharcha's and Taskline's switched-off refusals keep their own sentences. Parda's watch pages (movie, series) are listed in `FIRST_LOAD_ASKS` for Task 116: their `recordPardaPlay` before idle (0307) failed 3 of their 12 checks in this run. Maintenance is unit-tested, not run end to end (the harness has one env).
- **Gates:** typecheck, Biome, knip, `i18n:check`, `pnpm standard`; Vitest's related set (152 files, 2,039 tests; the contract test's session mock and a Chaal test's pinned reason updated); Storybook whole (407 stories; Parda's "Profile Form" in ne/dark not yet open in its animation once, passed on its file's rerun, as in Tasks 103–106a); the build and the budget; `build-storybook`; e2e narrowed (2,149 passed; 28 failed: the crash and maintenance pages' console log, fixed above, the Chaal flow's pinned problem JSON, Parda's watch pages, and Parda's curation flow, whose confirm's delete didn't land once on a 33-minute run), then the one rerun of every failed test after the fixes: 173 of 173 passed.
- **Left for the owner:** nothing to run; no migration. `MAINTENANCE_MODE` is a new optional env var (off by default).

### Task 107: The kit: full-width layout and page anatomy (done, decision 0309)

Split before starting (2026-11-22): the kit's components went to 107a, the keyboard and accessibility to 107b.

- **The width policy:** `Page width="admin"` became `full`, for app and admin pages alike; `wide` and `default` are for public pages, `narrow` for signing in and long reading. design-system.md has a new "Page anatomy" section: the parts of a page, which layout each kind of page uses, and the reading measure for text blocks.
- **Forms:** `FormLayout` and `FormRail` are new. `CrudForm` takes `rail`, and its `max-w-3xl` is gone. `FormSection` lays itself out by a container query, so it fits in a dialog and beside a rail. Test CRUD's form is three sections with `TestCrudRail` (help and the item's dates).
- **The frames:** the apps' header and guest banner fill the window. The apps' signed-in pages and Taskline's narrow and `wide` pages are `full`.
- **The rule `page-width`** (the standard's 32nd): a narrower `Page` or a centred column of 36rem and up needs `// width: <public|reading|auth|dev|board>, …`. Twenty places say why. 37 known deviations in 30 files are accepted by 0309: Chaal 32 (Tasks 118–119), Parda 3 (116–117), the account pages 2 (110).
- **Numbers:** at 1920, on the same 124 pages, pages using under three quarters of the width fell from 72 to 17 (Taskline's projects 0.67 to 0.96, the admin's forms 0.46 to 0.96, the apps' lists 0.58 to 0.97). Twelve of the 17 are narrow on purpose. All 248 audit checks passed at 1280 and 1920.
- **Left:** Chaal's frame and pages, Parda's account and profiles, and the account pages (the `page-width` list). `CrudListPage`, `DetailLayout`, `SettingsLayout` and `FormLayout` being the only layouts is the layer tasks' checklist item 7.

### Task 107a: The kit's components (done, decision 0310)

- **The table:** the Columns menu became "View", with the rows' density (kept per table in the preferences cookie, server-rendered; unset follows the site's preset) and the columns. Up and Down move between rows from a control in a row, Home and End to the first and last; fields and menu buttons keep their keys. Selection, the sticky header and the pinned column were already there.
- **Skeletons:** `DataTableSkeleton` is a table with the real header and row heights in the table's density (`CrudListPage`, `CrudListPending` and 11 lists pass `tableId`); `Skeleton` stops pulsing under reduced motion.
- **Pagination:** First and Last (three pages and up, from `sm`), `rel` on the neighbours only, a unique id for the page-size picker.
- **Toasts:** one `undoToast` (`src/components/crud/undo-toast.ts`) for `useCrudMutation`, Kharcha, Chaal and the `/dev` example; three duplicate "Undo" messages deleted. The `Toaster`'s description now passes contrast in dark (it was 1.66:1).
- **Rules written down** (design-system.md): which overlay for which job, what a toast says, empty states with the next step, skeletons as the layout. Filter chips and the confirm were already one way; no change.
- **Storybook:** 7 new `Data/DataTable` stories and `Feedback/Toasts` (3); all 21 stories of the two files pass in en/light and ne/dark.
- **Numbers:** a pending list's rows were 56px against the real 49px (comfortable) and 43px (compact): 8 rows moved the page by 56px and 104px. Now equal, measured by `SkeletonMatchesRows`.
- **Gates at task end** (the owner's rule of 2026-11-23: only what the task needs, the rest at the Part's end): typecheck, Biome and `pnpm standard` on the changed files, the preferences and write-hook tests, the two story files in both passes. Deferred to Task 127: `test:e2e`, `build`, `build-storybook`, the bundle budget, `knip`, the whole `test` and `test:storybook`.
- **Left:** the products' own tables, dialogs and empty states moving onto the kit (the layers' item 7); the keyboard map and WCAG 2.2 AA (107b).

### Task 107b: The keyboard and accessibility (done, decision 0311)

- **One key map** (`SHORTCUT_KEYS`, `src/lib/shortcuts.ts`): Ctrl/⌘ K palette, / search, ? and Ctrl/⌘ / the shortcuts dialog, G H home, C create, E edit, Ctrl/⌘ Backspace delete, Ctrl/⌘ S save, Ctrl/⌘ Enter submit, Esc close, J and K next and previous. `useActionShortcuts` binds a job by name.
- **Every shell** (admin, apps, account, Taskline, Parda, Chaal, Kharcha) calls `useShellShortcuts` and shows the kit's `ShortcutsDialog`; four shells had no dialog before. "Go to" additions: Taskline G I, Kharcha G S and G P, Chaal G P and G W. Kharcha's new expense moved from N to C. 9 product messages gone, 18 shared ones added.
- **The kit's jobs:** `CrudListPage` binds C, J, K, E and Ctrl/⌘ Backspace; `CrudForm` binds Ctrl/⌘ S.
- **Single-key shortcuts can be turned off** (WCAG 2.1.4): a switch in every shortcuts dialog, the `single-keys` cookie, server-rendered.
- **WCAG 2.2 AA for the kit:** overlays give the focus back where it was (`useReturnFocus`; a shortcut-opened dialog left it on `<body>`); a forced-colours block in `app.css` (focus outline, highlighted items, control states); Storybook's axe runs `target-size` like the review, which fixed the form's error summary links (17px) and Chaal's engine moves (20px). Reduced motion was already global (0137).
- **Numbers:** Storybook 418 stories in both passes with `target-size` on: 5 failures before the fixes, 0 after; `Dialogs/Kit/Shortcuts` is new (419). Related Vitest: 210 files, 1,729 tests. New: `tests/unit/shortcuts.test.ts`, 6 tests in `shortcuts-provider.test.tsx`, `e2e/flows/keyboard.spec.ts` (3 flows, passed on a production build).
- **Deviations:** the admin's "go to" is home only (permissions can't be read in shared code); Chaal keeps / for typing a move; the portfolio's frame waits for its redesign (120–122).
- **Gates at task end** (the owner's rule of 2026-11-23): typecheck, Biome, `pnpm standard`, Vitest's related set, the whole Storybook (its config changed), the new e2e flow. Deferred to Task 127: the full `test:e2e` review, `build-storybook`, the bundle budget, `knip`.
- **Left for the owner:** nothing to run; no migration.

### Task 108: Shared patterns of the products move to the core (done)

**Done** (2026-11-23, decision 0312). Split before starting: the survey found the pages' shared patterns as large as the server's, so they are Task 108b.

- **What moved to the core** (each with two or more users; the products' tests ran green before and after each move):
  - notification email: `createDelivery` (`src/server/notify/deliver.ts`) under Taskline's and Kharcha's `deliver.ts`, and `deliverAfter` (`deliver-after.ts`) in place of Taskline's four copies and Kharcha's own;
  - the admin overviews' daily counts: `utcDayOf`, `rollupDays`, `storedDays` (`src/server/db/daily.ts`) under Parda, Chaal and Kharcha;
  - the settings row: `singletonRow` (`crud.ts`) for Parda, Chaal and Kharcha, whose Chaal and Kharcha saves now use `saveVersioned`;
  - cached reads: `cachedRead` (`src/server/cache/cached-read.ts`) under Parda's and Chaal's controls;
  - manifests: `productManifest` (`src/server/seo/manifest.ts`) under all four, the eight outputs byte for byte the same;
  - activity diffs: `changedFields` (`src/lib/changed-fields.ts`) under Taskline's and Kharcha's `fieldChanges`;
  - the caller: `SessionCaller` and `sessionCaller` (`src/lib/session.ts`) for Taskline's and Kharcha's gates;
  - the tests' `code` and `reason` (`tests/utils/outcome.ts`) in place of seventeen copies and Kharcha's helpers' pair.
- **Numbers:** the products' server code -789 and +226 lines; the core +466 lines, each piece tested on its own table so it needs no product (`notify-deliver`, `db-daily`, `db-crud` with `saveVersioned`, `cached-read`, `changed-fields`, `session`, `sitemap`'s product manifest). The tests related to the changed files: 91 files, 1,254 tests, green. `pnpm standard`: no new deviation, none fixed.
- **Already one piece:** guest data (`GuestData`) and the sections (`SectionHome`).
- **Not moved (one user, or too different; 0312 says why):** Chaal's activity counts, Parda's notifications, the access resolvers, invites, the CSV imports' idempotency (left to Tasks 112 and 114), the access-matrix runners.
- **Found on the way:** `tests/server/env-boundary.test.ts` had failed since Task 106b: `src/lib/start/page-request.ts` reaches the server only inside `createIsomorphicFn().server`, as the allowed `http-status.ts` does, and was not on the test's list. It is now.
- **Gates run:** typecheck, Biome on the changed files, `pnpm standard`, knip, and Vitest on every test related to a changed file. Deferred to Task 127 (the owner's rule for task ends): Storybook, e2e, the builds, the bundle, the full suites, and the template matrix's rows.

### Task 108b: Shared patterns of the products' pages move to the core (done)

**Done** (2026-11-23, decision 0313). Task 108's rule: each piece has two or more users, layers import only the core, and the core's tests were written before the products moved onto it.

- **What moved to the core:**
  - sign-in and sign-up: `ProductSignInPage` and `ProductSignUpPage` (`src/features/auth/components/`) under all four products' pages, one `<main>` shape, every text link with a focus ring;
  - the user menus' items: `UserMenuLabel`, `AccountMenuItem`, `LanguageMenuItems`, `AdminMenuItem`, `ThemeMenuItems`, `SignOutMenuItem` (`src/components/navigation/user-menu-items.tsx`) in the four products' menus and the admin's `UserMenu`;
  - the palettes: `CommandPalette`, `ShortcutsCommand`, `PreferenceCommands` (`src/components/navigation/command-palette.tsx`) under Taskline's, Kharcha's, Chaal's and the admin's;
  - the shortcuts dialogs, folded into the kit's: it titles itself and lists the lists' and palettes' arrows and Enter; the products pass a description and their widgets' rows (twelve messages gone, one added; Taskline's is `TasklineShortcutsDialog`);
  - the admin overviews: `PageSection` and `StatGrid` (`src/components/page/page-section.tsx`) in place of 18 hand-written sections, Kharcha's `ChartPanel` and Parda's unnamed search panels;
  - the settings cards: `SwitchCard` (Parda's playback, Chaal's maintenance) and `ActionCard` (both cache purges) in `src/components/page/setting-cards.tsx`;
  - `rev` freshness: `useRevRefresh` (`src/hooks/use-rev-refresh.ts`) under Taskline's `useProjectFreshness` and Kharcha's shell.
- **Numbers:** the products' changed files -1,286 and +682 lines (the palettes' groups moved one level in); the core +640 and -133; 434 lines of new tests in six files, with `tests/utils/render-in-router.tsx`. The tests related to the changed files: 49 files, 277 tests, green. `pnpm standard`: no new deviation, none fixed.
- **Changes a user can see:** Chaal's menu says "Switch to नेपाली" with the icon, as the others did; Taskline's and Kharcha's sign-in links gain the focus ring; every shortcuts dialog (the admin's, the apps' and the account pages' too) lists "Move through a list and pick"; Parda's two search panels are named regions.
- **Not moved:** the shells' frames and triggers, the palettes' pages and actions, the settings forms (already the kit's `CrudForm`).
- **Gates run:** typecheck, Biome on the changed files, `pnpm standard`, knip, `i18n:check`, the message and standard unit tests, and Vitest on every test related to a changed file. Deferred to Task 127 (the owner's rule for task ends): Storybook, e2e, the builds, the bundle, the full suites, and the template matrix's rows.

### Task 108a: The generator's module for a product (done)

**Done** (2026-11-23, decision 0314). `pnpm new:feature <module> --in <product>` writes a module of Taskline, Parda, Chaal or Kharcha in the standard's shape.

- **What it writes:** `src/features/<product>/<module>/` (schema, search, keys, queries, collection, the page and its story), `src/server/<product>/<module>/` (repository and service: every call on the caller's own rows, another user's row NOT_FOUND, writes in `inTransaction`, creates through `insertOnce`), `src/functions/<product>/<module>.ts` (`list`, `create`, `update`, `delete` on the product's guards), the table `<prefix>_<module>` and its migration `NNNN_<product>_<module>.sql`, the page `/app/<product>/<module>` (search and paging in the URL, an add form and a delete with Undo, both optimistic), messages in both languages, the functions' Storybook mock, and `tests/server/<product>-<module>.test.ts`. Rows at `// @new-feature` lines: the schema's index, the guard test's product list, the browser review's pages, strip-demo's paths of the product.
- **One set of templates** in `scripts/templates/module/`, rendered by `scripts/lib/feature-templates.ts` (`moduleNames`); the products' five differences are one table, `PRODUCT_HOSTS`, its rows between the products' strip markers.
- **Tests:** `tests/unit/standard/generator.test.ts` renders the module for every product in the checkout: no deviation, no token left over, every file but the test inside the product's folders, the slots present (3 cases before, 8 now with the four products). CI's template job runs `--in <product>` in the row that keeps the product.
- **Proved by running it** in each of the four products: typecheck, Biome, `pnpm standard`, knip, i18n, the module's test (4 cases) with the guard, route-SEO, message and strip-marker tests (136 tests), its two stories in Chrome, and the browser review of its page (13 checks), all green; then the tree was put back. The template matrix's `--keep-kharcha` row ran CI's steps with the new one: the module's step, its test, the guard test, the generator's test and the migration check pass there.
- **Deviation:** the plan asked for rows in each product's access matrix. Those matrices are built around each product's own fixtures (roles, groups, profiles, tokens), so a generated module gets its own matrix in `tests/server/<product>-<module>.test.ts` (owner, another user, a repeated create, a stale edit); the guard test still lists its functions under the product. `.claude/rules/tests.md` says so (0314).
- **Gates at the task's end:** typecheck, Biome, `pnpm standard` and the touched tests (10 files, 234 tests) on the tree; the generated modules' checks above. Deferred to the Part's end: the full suites, `build`, the bundle budget.
- **Docs:** `crud.md`, the four products' guides ("Adding to …"; Parda's and Kharcha's are new), the `new-feature` skill, `CLAUDE.md`'s commands.
- **The template row found older breakages** (Tasks 102 to 108b, none from this task). Fixed here, since they stopped the row before the module's step: `e2e/review.spec.ts`'s `E2E` import is Parda's (`// @parda`); `src/lib/fractional-index.ts` and its test stay when Taskline goes (`/dev/examples/order-keys` uses it); `tests/unit/parda-ads.test.ts` leaves with Parda; the media list in `tests/utils/db-lists.ts` is Portfolio's; the sign-in page's and the session's tests use core routes and a core permission; `project.inlang/cache/` is in `.gitignore` (a fresh clone has no inlang `.gitignore`, so Biome read Paraglide's cache after the generator compiled the messages). **Not fixed:** 11 tests in 5 files still fail in a stripped project; Task 108c lists them.
- **Left for the owner:** nothing to run. A generated module is not linked from its product's navigation and a guest's rows don't move on sign-up; the generator's last lines say both.

### Task 108c: The template matrix green again (done)

**Done** (2026-11-23, decision 0315). Every row of CI's template job passes locally: all layers stripped, and `--keep-apps`, `--keep-portfolio`, `--keep-taskline`, `--keep-parda`, `--keep-chaal`, `--keep-kharcha`, each with CI's steps (strip-demo, the three `new:feature` runs, typecheck, Biome, knip, `pnpm test`, the migration check), one at a time in its own worktree and install.

- **The four failures 108a listed:** `strip-demo` allows its migration's drops with a reason (`allowFindings`) and records the file; `new:feature` records its own migration (`recordShipped`'s new filter); the landing template says `// width: public`; `functions-contract.test.ts` checks that it called every `createServerFn(` it finds (equal counts, in place of Task 103's floors); the products' cases in `routes.test.ts` and `middleware.test.ts` carry their layers' markers.
- **Found by running all seven rows:** an import only Kharcha's block used (`e2e/harness/database.ts`), `tests/unit/kharcha-predict.test.ts` not in Kharcha's paths, a Kharcha message kept alive by a doc comment in `undo-toast.ts`, the sign-up page's test on Kharcha's routes, the generator typed `never` with no product left, a generator test reading `strip-demo.ts` after it removed itself, and a generator bug: with Parda kept, Biome sorted the admin section's `FolderIcon` into the `// @parda` comment before it (`withIcon` now puts it on its own line).
- **Caught on the full tree from now on** (`tests/unit/strip-markers.test.ts`): an import left unused once any layer goes, or all, or all but one; a layer's message in shared code outside its markers; a test named after a layer missing from its paths; the icon after every cut. Each new test was seen to fail on the old code.
- **Numbers:** the rows' `pnpm test`: 1,029 tests (all layers), 1,120 (portfolio), 1,173 (apps), 1,412 (Kharcha), 1,422 (Taskline), 1,493 (Parda), 1,626 (Chaal); before, the `--keep-kharcha` row had 11 failing tests in 5 files.
- **Docs:** `testing.md` (a core test in a stripped project), `database.md` and `new-project.md` (the scripts record their migrations), `crud.md` and the `new-feature` skill (your columns get their own migration).
- **Gates at the task's end:** `pnpm gates` (narrowed): typecheck, Biome, knip, i18n, the tests of the changed files and the 25 that read the source, Storybook for `src/components/crud`, and the build pass. **The bundle budget fails, older than this task** (whose only change under `src` is a doc comment, which the minifier drops): the entry is 300.7 kB (budget 300), and the portfolio admin's three project pages add 361.5 to 361.6 kB (budget 360). Tasks 102 to 108a deferred the build to the Part's end; Task 124 (performance) or the portfolio's tasks bring it back under. Deferred to the Part's end as before: `build-storybook`, e2e.
- **Left for the owner:** nothing to run. The scratch worktree `C:\t\nf` can be deleted (`git worktree remove --force C:/t/nf`, then the folder).

### Task 109: The Learn page (done, decision 0316)

Split before it started: the examples' completeness and the devtools' "This page" are Task 109a.

- **`/dev/learn`, the path:** `docs/learn.md` in 16 sections, in the order the task asked for (run it, the map, a request end to end, a feature in twelve steps, tables and filters, forms, writes, state, errors, i18n, auth and RBAC, tests and the gates, the packages, the layers, checklists, rules for AI sessions). Its 12 blocks of code come from the real files: `<!-- code: <file>#<name> -->` takes the lines between `learn:start`/`learn:end` markers (ten in Test CRUD's files, the permission catalog and the service test). A contents rail, an anchor and a copy button on every section and block.
- **`/dev/learn/reference`:** every export of `src/lib`, `src/hooks`, `src/components`, `src/middleware`, `src/server/db` (not its tables), `src/server/http`, `tests/utils` and `scripts`: 1,051 in 43 folders, each with its kind, import line (copy), signature, doc comment, source line, guide, the files that import it with the first use shown, and its `/dev/examples` pages (116 have one). By folder or by a GET search over the exports and the path.
- **Generated:** `scripts/learn/` builds it in 533 ms; `vite/learn-plugin.ts` serves it as `virtual:learn` to `src/server/learn/service.ts` (rebuilt after a change in dev, empty in a build without `/dev`); three `requireDev` functions, loaders and `useSuspenseQuery`, so both pages are server-rendered. 713 kB of data, none in the client's JavaScript.
- **Every shared export documented:** `documented-export` now covers what the reference lists; 248 exports got their comment (131 known plus 117 in the wider scope), and the rule went from 131 known deviations to 0. 15.5 had planned it for 109 and 110: 110 has none left.
- **Also:** `LanguageSwitcher` drops the hash (a deep link hydrated with different links); the two pages are in the browser review; README, CLAUDE.md, AGENTS.md, `conventions.md` ("The Learn page") and the area rules point at it.
- **Tests:** `tests/unit/learn.test.ts` (Markdown, excerpts, the reference on a tree in memory, every guide exists, the repository's path and reference build and every export is documented) and `tests/server/learn.test.ts` (the service over the real data, typed as the feature's `Learn`): 17 tests.
- **Left for the owner:** nothing. The `ui-ux-pro-max` and `context7` plugins were off for this session; the pages use the kit only and were checked with screenshots at 390 and 1280 in both languages.

### Task 109a: The examples and "This page" (done, decision 0317)

- **"This page" in the devtools:** a fourth panel beside Router, Query and Form (`src/features/learn/components/this-page-panel.tsx`): the route on screen and each layout around it, with its file (opens in the editor, copy), its feature folders, what its loader reads, what `beforeLoad` checks, the permissions and the guide. `scripts/learn/pages.ts` reads the 269 routes from `src/routeTree.gen.ts` and their files in 38 ms; `vite/learn-plugin.ts` serves the result as `virtual:learn-pages`; `@tanstack/devtools-vite` leaves the panel out of builds. Checked in the dev server on `/dev/examples/forms`: four routes, no console error.
- **`/dev/examples` complete:** `scripts/learn/examples.ts` lists the 60 modules of the shared client code and the pages that reach each one through imports of shared code. `tests/unit/dev-examples.test.ts` requires the modules with no page to match `NO_EXAMPLE` exactly, and each entry says where the module is seen instead. 40 modules had a page before, 42 after (the forms example takes a phone number, the SEO example the site's `websiteJsonLd`). The other 18 have a reason (shells, session, fonts, the `zod` alias, the products' hooks).
- **Docs:** `conventions.md` ("Live examples", "The Learn page"), `docs/learn.md` (run it, step 5). Tests: 5 new in `tests/unit/learn.test.ts` and `tests/unit/dev-examples.test.ts`.
- **Gates:** typecheck, Biome on the touched files, `pnpm standard`, knip, i18n, the touched unit tests and the messages and strip-marker tests are green. Storybook, e2e, builds and the bundle budget wait for the Part's last task (the owner's rule of 2026-11-23). Builds don't include the panel, and the two example pages changed only within their own chunks.
- **Left for the owner:** nothing. Nobody checked whether the `ui-ux-pro-max` and `context7` plugins were on. The panel uses the kit's tokens and was checked with a screenshot at 1280. The devtools' plugin types were read from the installed packages.

### Task 110: Core features and the admin to the standard (done, decision 0318)

- **Split (2026-11-23), before starting:** the admin's UX is Task 110b and the generator's output against Test CRUD is Task 110a. Rendered as `test-crud`, the templates differed from Test CRUD in every file but two (the repository by 250 and 66 lines, the form by 156 and 59, the test by 277 and 67), and the admin's UX needs the UI plugins and screenshots this task does not list.
- **Shared code knows no feature (`import-boundary` 25 to 0):** `useSession`, `useCan`/`usePermissions`/`<Can>` and a new `useSignOut` are in `src/hooks`; `SESSION_KEY`, `AUTH_KEY`, `refreshAuth`, `hasAll` and `canEnterAdmin` in `src/lib/session.ts`. The router gives the session's key its `queryFn` (`setQueryDefaults`), so the shared reader still reads it again on focus and after `refreshAuth`. The admin's frame (`AdminShell`, `AdminSidebar`, `AdminPalette`) moved to `features/admin/components`, `Topbar` and `UserMenu` to `components/navigation`; the impersonation banner to `features/auth`; the filter chips' helpers and the page size from a component and a hook into `src/lib`. 63 importers were rewritten by one codemod; every shell's menu and palette signs out through `useSignOut`.
- **Writes:** the seven `/dev` examples' raw `useMutation` calls go through `useCrudMutation` (their writes in `exampleMutations`); the list extras' hand-made Undo (a timer per row, an effect, a set of hidden rows) is the hook's `optimistic` with `undo`. The impersonation banner's Stop writes through the hook from a `lazy()` button, so the write engine stays out of every page's entry chunk.
- **Widths:** `/account` is full width with `PageHeader` and `SettingsLayout` (its sections in a side navigation by anchor); the deletion confirm is full width with its text in `max-w-prose`.
- **The portfolio's admin:** five ordered lists say why they take no list contract, the reorder dialog's `useQuery` says why, the contact repository's broken invariant is `internalError`.
- **The old plan's gaps:** the attachments purge logs a failed delete (it was a silent catch), `/dev/examples/attachments` loads its upload settings in a loader. Kept with their reasons (0318): the JSON-LD double cast, effects that talk to outside systems, the waiting reorder of projects.
- **Found and fixed:** the server-import scan (`tests/utils/import-boundary.ts`) backtracked through Paraglide's generated declarations: 10 s of a 15 s timeout, and it timed out under the full suite. Its regex now stops at a semicolon: 34 ms, the fixtures still caught.
- **Numbers:** known deviations 648 to 603 (`import-boundary` 25 to 0, `write-path` 140 to 129, `list-contract` 41 to 36, `page-width` 37 to 35, `read-path` 126 to 125, `bare-error` 50 to 49). The core and the portfolio's admin have none left; the portfolio's public side keeps 3 (Tasks 120–122). `/dev/examples`: 45 of 62 shared modules with a page (42 of 60). Tests: 4 new (`tests/components/auth/use-session.test.tsx`, a waiting write's refusal in `use-crud-mutation.test.tsx`); `pnpm test` 253 files, 3,050 tests, all green once the scan was fixed.
- **Gates:** typecheck, Biome, `pnpm standard`, knip, i18n and `pnpm test` are green. Storybook (four story files moved or changed), e2e (`/account`'s new frame, the banner), builds and the bundle budget wait for the Part's last task (the owner's rule of 2026-11-23). The machine ran slow (`pnpm test` 243 s, 104 s at Task 99).
- **Left for the owner:** nobody checked whether the `typescript-lsp` plugin was on (its tool was listed). `/account`'s new layout was not looked at in a browser: Task 110b's screenshots cover it.

### Task 110a: Test CRUD and the generator's output, line for line (done, decision 0319)

- **One code:** the templates rendered as `test-crud --public` against Test CRUD, file by file, each shared line written the same way on both sides. The generator took Test CRUD's ways: a create with the client's id (`<name>CreateSchema`, `insertOnce`), an edit safe to send again (`repeat`), the optimistic form with `lib/draft-row.ts`, a `FormSection`, `summary` for `notes`, "item" for "row", Test CRUD's names for the public card, the slug param, two messages and four stories, a `TableDemo` sorted from the URL, the public list on `listPage`, and a test of a create and an edit sent twice. Test CRUD took the template's place for `TEST_CRUD_TABLE_ID` (`search.ts`), lost two unused row types, and moved Test CRUD facts off shared comment lines.
- **The test:** `tests/unit/standard/generator-test-crud.test.ts` with `tests/utils/line-match.ts`: every template line is in Test CRUD's file in order, or in `generator-test-crud.json` with the file's reason. A drifted line fails, a listed line that matches again must leave the list. Not compared, with reasons in the test: the public page component and routes (Test CRUD's are `/dev`'s card grid), the service test and the stories' stand-ins.
- **Numbers:** template lines Test CRUD lacks in the compared files 313 to 162 (470 to 324 in every rendered file); 7 of 24 compared files match wholly. Tests: a new file of 26 cases, and 3 new cases in the generated service test.
- **Checked:** `gen-plain` and `gen-pub --public --localized` generated in a scratch worktree pass `typecheck`, `check`, `knip`, `pnpm standard`, `i18n:check`, the message tests and their server tests (found and fixed there: the admin section's description still named the old message). In the tree: typecheck, Biome, `pnpm standard`, the standard's and Test CRUD's tests. Storybook (the template's stories, Test CRUD's moved import), e2e and builds wait for the Part's last task (the owner's rule of 2026-11-23).
- **Size:** as labelled. **Left for the owner:** nothing. Nobody checked whether the `typescript-lsp` plugin was on; its tool was listed and not needed.

### Task 110b: The admin's UX (done, decision 0320)

- **The sidebar:** the Dashboard alone at the top, then Portfolio, Products, Apps, Content, Access and System. Each product is one entry of Products that links to its overview and opens to its other sections (by itself while one of its pages is current; collapsed to icons, the product's icon, marked while it is current). The "Overview" group, which held only Test CRUD, is "Content", where `pnpm new:feature` now puts new features. Taskline's sections are named as the other products' ("Overview", "Members", "Activity", "Settings"). Permissions is a tab of Roles (`tab: true`), in the palette and not the sidebar.
- **The palette:** pages under their sidebar groups, matching the group's name too.
- **The dashboard:** Needs attention first (unread messages, expired Taskline invitations, open Parda reports, failed Lichess calls in 24 hours), each a row linking to where it is dealt with, and "Nothing is waiting for you" when all are zero; then At a glance (users, roles, Test CRUD), then the recent audit events beside the quick actions. The Test CRUD donut is gone. A layer adds an item through `ADMIN_ATTENTION` and `ATTENTION_COUNTERS` on marked lines, its counter in its own server code.
- **List, detail and form patterns:** the 86 admin routes already use the kit's (`CrudListPage`, `CrudForm`, `Page width="full"` with `PageHeader`). What differs is inside the products (Taskline's Workflows page, settings with `FormSection` rails against the profile's `SettingsLayout`): left to Tasks 113, 115, 117 and 119.
- **Numbers:** sidebar entries for a full admin 47 to 21 (31 with Taskline open). Messages: 13 added, 4 removed, 5 changed per language. Tests: 3 new cases (the attention counts and their permissions, the two lists' ids, a product's entry closed, then opened); the Permissions link left the sidebar test.
- **Design flow:** Playwright screenshots at 390, 768, 1280 and 1920, en/light and ne/dark, before and after; an `impeccable` critique found the phone's four tall zero cards (now rows) and the unmarked product in icon mode (now marked). Keyboard: the chevron opens and closes a product with Enter; Ctrl B collapses to icons.
- **Gates:** typecheck, Biome on the touched files, `pnpm standard`, `i18n:check` and the touched tests (9 files, 83 tests) are green. Storybook (the dashboard's story and its mock), e2e (the dashboard and the sidebar on every admin page), builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Size:** as labelled. **Left for the owner:** nothing. The template matrix's rows were not run: the new layer markers are whole lines in `attention.ts`, `src/server/admin/attention.ts` and the sidebar's icons, checked by the strip-markers test; Task 127 runs the matrix.

### Task 111: The showcase apps to the standard

**Done** (2026-11-24, decision 0321). Split before starting: the gallery, the redirects, the layout and the landings are 111a, below.

- **What changed:**
  - **Every write through the write hook:** the 13 raw `useMutation` calls and the query collections' own handlers (Notes' pins, archiving and deletes, Habits' check-ins) go through `useCrudMutation`, over `crudCollection` descriptors in each app's `collection.ts`, one per user (`collectionPer`, new in `src/lib/crud/collection.ts`). Optimistic: check-ins, a new habit, every edit, archiving, pausing, pinning, opening and closing a form, every delete (Undo instead of a confirm). Waiting, each for a reason in apps.md: a new note, form or link, the editor's and the builder's saves, sharing a note.
  - **Safe to send again:** `createHabit` through `insertOnce`, its quota counted after the insert; `deletedAlready` (`src/lib/crud/write-endings.ts`) ends a delete sent again after it landed as done.
  - **Dialogs** (a habit, a link's edit) close when the change shows and open again with the input and the errors on a refusal (`RefusedSave`, `CrudFormReturned`). `WriteMark` takes an absent mark and renders nothing.
  - **The rest of the checklist:** `inTransaction` (22 calls), `internalError` (6), `// list:` on the three whole-set lists, `useSession()` and `useSuspenseQuery` in the apps' header, `// keys:` on the builder's drag handle.
- **Numbers:** known deviations 550 to 530 entries; the apps layer has none (it had 20). `write-path` 129 to 114 found, `transaction` 149 to 131, `bare-error` 49 to 43, `list-contract` 36 to 33, `read-path` 125 to 122, `key-handler` 22 to 21. Tests: 6 new (5 component, 1 server).
- **Deviations:** 15.7's items 5 to 10 that need the design flow or the browser (shortcuts per action, widths, states, coverage floor, bundle) move to 111a with the layout and the landings. No coverage floor exists before Task 123.
- **Gates:** typecheck, Biome on the touched files, `pnpm standard`, `i18n:check`, the touched and affected Vitest files (404 tests) and the apps' stories (both passes) ran green. Storybook beyond the apps, e2e, the builds, the bundle and knip wait for the Part's end, as the owner asked. `tests/unit/strip-markers.test.ts` fails on `src/features/admin/lib/attention.ts` (its `m` import is unused once portfolio, Taskline, Parda and Chaal go) since Task 110b; that file is not touched here.
- **Left for the owner:** nothing.

### Task 111a: The apps gallery, the redirects, the layout and the landings (split from 111, done)

**Done** (2026-11-24, decision 0322).

- **What changed:**
  - **The gallery:** `PRODUCTS` in `src/features/apps/lib/registry.ts`, one entry per product (brand, tagline, description, icon file, landing link, admin link and permission), each in its layer's markers. `/apps` shows Products and Small apps; the switcher lists both under headings; `/admin/apps` links to each product's admin the user may open. The hand-written Taskline and Kharcha cards are gone. The sitemap already listed each product's landing from its own layer, so it is unchanged.
  - **The redirects are gone:** `/apps/kanban`, `/apps/kanban/$boardId`, `/apps/expenses/$`, and what only they used (`getTasklineProjectLocation`, `locateProject`, `projectWithWorkspace`, `projectByIdInputSchema`, `ProjectLocation`, `oldExpensesLink`, `oldExpensesSearch`), with their test rows and e2e checks. The e2e check that a moved Expenses user finds their data stays, on Kharcha's own pages.
  - **Keys:** G then N, L, B or F opens an app; C starts a new note, link, habit or form, named in the shortcuts dialog.
  - **Layout and states:** every app page was already `Page width="full"` and on the kit's empty and error states (0309, 0321); the landings and the gallery stay `wide` with their `// width: public` reason. The design pass fixed the product cards on phones (icon beside the text), the switcher's width (a Nepali tagline ran past its edge) and the habit rows (their actions button had a row of its own at 768px and up).
- **Numbers:** routes 3 fewer, server functions 1 fewer; messages 12 added, 4 removed, 2 renamed, 1 changed per language. Known deviations unchanged (the apps layer had none left after 111).
- **Design flow:** Playwright screenshots of `/apps` at 390 (ne, dark) and 1280 (en, light), the switcher at 390, Notes at 1920, Habits' landing and a guest's first minute at 1280 and 768, Forms' at 390, `/admin/apps` at 1280; the keys tried by hand in a guest's browser.
- **Gates:** typecheck, Biome on the touched files, `pnpm standard`, `i18n:check`, the touched and affected Vitest files (15 files, 343 tests, and the message and shortcut tests) and the gallery's stories (both passes) are green but one: `tests/unit/strip-markers.test.ts` still fails on `src/features/admin/lib/attention.ts` (Task 110b's, not touched here). The new e2e flow (`e2e/flows/apps.spec.ts`, the gallery and the keys) was walked by hand on the dev server; e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Left for the owner:** nothing. The template matrix's rows wait for Task 127, as in 110b.

### Task 112: Taskline to the standard (done)

**Done** (2026-11-24, decision 0323). Split before starting: Taskline had 59 raw writes in 29 files, 68 `db.transaction`, 32 bare `Error`s, 20 lists without a contract, 10 `useQuery` without a reason, 11 key handlers and a timer; the writes, the board's collections and the views' server HTML are 112a, below.

- **What changed:**
  - **Server:** the 68 transactions are `inTransaction` (one AST codemod, which also found no callback writing outside itself), the 32 bare `Error`s `internalError` (all broken invariants).
  - **Lists:** 18 say `// list:` and why; the list view's input (the list contract extended with `ws` and `key`) now passes the `list-contract` rule, which accepts a contract's `.input.extend(…)` (a fixture case). **The inbox is a feed** (`inboxFeed`, `cursorPaginate`, `loadFeed`, `useFeed`, `<FeedList>`, `q` over the notice's title and excerpt), its count and time from the shell's unread query (`UnreadCount.readAt`), on a new index (migration `0065_taskline_inbox_feed`).
  - **Reads:** the shell's five session reads are `useSession()`; saved views are read when the Views menu is about to open (the kit's `SavedViewsStore.load`), so the list, board and calendar ask for nothing on their first load; four `useQuery` give their reason.
  - **Keys and timers:** 11 handlers say `// keys:`, the timer button's clock `// timer:`.
  - **Budgets:** the app's list view and the inbox are in the budget and explain tests (7 queries and 1); the volume seed fills Asha's inbox. Explain found the inbox sorting every row: the index's columns are `.desc().nullsFirst()` (database.md's pitfall of 0303).
  - **Checked, already done:** freshness paced (0313), notification email on the core's delivery (0312). 0312's open item, the CSV imports' idempotency, stays in each product (0323 says why).
- **Numbers:** known deviations found 557 to 415 (entries 334 to 261): `transaction` 131 to 63, `bare-error` 43 to 11, `list-contract` 33 to 13, `read-path` 122 to 112, `key-handler` 21 to 10, `timer` 31 to 30. Taskline's entries 102 to 29, all `write-path`. The inbox's page on 2,000 notices: planner cost 201 to 7. Messages: 1 removed per language (`taskline_inbox_more`). Tests: 1 new server case (the inbox by cursor and `q`), 1 fixture case, 2 rows in the lists' budgets and plans.
- **Deviations:** 15.7's item 2 (writes) is 112a's, with the board's collections and the server HTML of the board, calendar, timeline and backlog (`SERVER_HTML_PLACEHOLDERS` now names 112a). Items 5, 7 and 8 (keyboard per action, states, coverage) are Task 113's walkthrough and Task 123's floors; no width deviation was listed for Taskline.
- **Gates:** typecheck, Biome, `pnpm standard`, `db:check`, `db:lint`, `i18n:check` and the touched and affected Vitest files are green but one: `tests/unit/strip-markers.test.ts` still fails on `src/features/admin/lib/attention.ts` (Task 110b's, not touched here). Storybook (the inbox's story), e2e (the inbox flow, the saved views flow, the first-load review), builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Left for the owner:** migration `0065_taskline_inbox_feed` on Neon (an index; build it by hand first, concurrently, on a big table, as database.md says).

### Task 112a: Taskline's task writes (done)

**Done** (2026-11-24, decision 0324). Split before starting: Taskline had 59 raw writes in 29 files, four times Task 111's; the project's, the workspace's and the person's are 112b, below. The trash panel's 2 writes came here (its restore is the task panel's `restoreTask`), so 112a did 31 and 112b has 28.

- **What changed:**
  - **One rule for collections:** every collection is a `crudCollection` over cached queries, made once per key by `collectionPer` (which now takes several parts). The board's `queryCollectionOptions` collection is `projectTaskRows` over the project query, with `projectSprintRows`, `projectMilestoneRows`, `taskPageRows`, `timesheetRows` and `projectTrashRows`. The query-collection pattern went with its package and its unit test (`crud-collection.test.ts` covers the rule).
  - **The views render on the server:** the board, calendar, timeline and backlog read the project query and show its tasks through `useLiveRows`; their nine `SERVER_HTML_PLACEHOLDERS` entries are gone. Their writes go through `useProjectTaskWrites`.
  - **31 writes on the hook:** optimistic where the change can be shown (moves, fields, ranks, new tasks and subtasks, bulk changes, watching, time, timesheet cells, sprints, milestones, restoring), deletes with Undo instead of a confirm (a task to the trash, alone or in bulk, a comment, a time entry, a sprint, a milestone), a refused sprint or milestone dialog opened again with what was typed (`RefusedSave`, now core). Waiting with a reason: comments (`SafeHtml`), files, the timer, copying a week, adding a dependency, "New task", completing a sprint, purging, importing.
  - **Server:** `createTask`, `createSprint`, `createMilestone` and `logTime` take the browser's id and find a create sent again before their checks (`rowById`, `insertById` in `src/server/db/crud.ts`); a trash and a sprint's start sent again do nothing more.
- **Numbers:** `write-path` found 114 to 83 (known entries 62 files to 48; Taskline's 29 to 15); deviations found 415 to 384. Messages per language: 2 added, 18 removed. Tests: 5 component (`board-writes.test.tsx`), 4 server repeats, the active sprint's start now a repeat; `db-collection.test.ts` removed with its pattern.
- **Deviations:** none from the section. The views' server HTML (the no-JavaScript flow), Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23). `tests/unit/strip-markers.test.ts` still fails on `src/features/admin/lib/attention.ts` (Task 110b's, as in 112).
- **Left for the owner:** nothing to run (no migration).

### Task 112b: Taskline's project writes (split from 112a, done)

**Done** (2026-11-24, decision 0325). The 28 writes as listed, in 15 files; no further split.

- **What changed:**
  - **Collections over the queries the pages load:** a project's statuses, labels, fields and the project itself (one row) over the project query; its automations, members and updates; the directory's projects; the inbox's feed; each view kind's saved views. The project's frame reads the project through its collection, so a saved name or an archive shows there at once.
  - **28 writes on the hook:** optimistic where the change shows (statuses, labels, fields, automations, the project form, state, health, archive, a star, marking notices read, saving a view), deletes with Undo in place of a confirm (a status, a label, a field, an automation, an update, a view; archiving), a refused field or automation dialog opened again with what was typed (the shared editors take `shows` and `editing`/`onEditing`; the admin's waiting writes are unchanged). Access changes: a new member and a role show at once marked "Saving"; a removal waits. Waiting, each with its reason: "New project", "Post an update", joining, "My settings", starting the sandbox. Taskline has no raw `useMutation` left; its `write` helper and `refreshTaskline` are gone.
  - **Server:** `createStatus`, `createLabel`, `createField`, `createAutomation` and `saveView` take the browser's id and find a create sent again before their checks (`rowById`, `insertById`).
- **Numbers:** `write-path` found 83 to 55 (known entries 48 files to 33; Taskline's 15 to 0); deviations found 384 to 356. Messages per language: 1 added, 7 removed. Tests: 5 component (`settings-writes.test.tsx`), 4 server repeats.
- **Deviations:** none from the section. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); `tests/unit/strip-markers.test.ts` still fails on `src/features/admin/lib/attention.ts` (Task 110b's, as in 112 and 112a).
- **Left for the owner:** nothing to run (no migration).

### Task 113: Taskline's UX pass (done)

**Done** (2026-11-25, decision 0326). The section shared with 115, 117 and 119 (below) is the brief; this is Taskline's record. No split.

- **What changed:** a walkthrough of the ten jobs done most (my work, create, move on the board, change a field, comment, find, filter, inbox, time, go between pages) by mouse, keyboard and at 390, and a fix for each stumble. **Keys:** C (New task, in the project on screen, the title focused), G P and G T, J and K between the board's cards, Alt + arrows from a card's link too with the focus following the card, S, A and P on a task, Ctrl/⌘ Enter in every rich-text field (the kit's editor). **Layout:** the board's and list's less used filters under the kit's new `MoreFilters`; the task's fields first (on a phone, two to a row; from `lg` the second column); My work's titles readable on a phone; the task's tabs inside their frame when they wrap. **The palette:** "Search every task" shows again, Enter opens the first task found, an exact reference is the only answer (`CommandPalette` gained `selected`). **Times:** just saved reads "now". The design record `docs/design/taskline.md` is new (Graphite in emerald, the key map); the `impeccable-finish-reviewer` checked against it and its five items are fixed.
- **Numbers:** New task from a task page about 9 Tab presses and a wrong project, now C, the title, Enter; a status from the board's sheet 18 Tab presses, now S; Tab stops to the board's first card 22 to 17; the board's filters end at 380 px, now 329 at 1280, one row at 1920, 5 rows to 3 on a phone. Sweeps of 16 pages in en/light (390, 1280) and ne/dark (390, 768, 1920): no overflow, no console error. Messages: 8 added per language. Tests: 11 added (board 2, shell 2, task panel 1, filter bar 2, rich text 1, `RelativeTime` 3).
- **Deviations:** the inbox was walked only empty, and the backlog's planning by keyboard rests on its component test (Task 52). Putting the list's filters in the table's tool row was tried and reverted (it squeezed them). Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); `tests/unit/strip-markers.test.ts` still fails on Task 110b's `src/features/admin/lib/attention.ts`, as in 112.
- **Left for the owner:** nothing to run (no migration).

### Task 114: Kharcha to the standard (done)

**Done** (2026-11-26, decision 0327). Split before starting: Kharcha had 42 raw writes in 23 files, 52 `db.transaction`, 7 bare `Error`s, 7 lists without a contract, 19 `useQuery` without a reason, 5 key handlers and 11 casts; the writes are 114a.

- **What changed:**
  - **Server:** the 52 transactions are `inTransaction` (an AST codemod that also found no callback writing outside itself, and no work outside the database), the 7 bare `Error`s `internalError` (all broken invariants).
  - **Casts:** Insights' ten raw sums and Spend's chart are read through the core's new `sqlRows(db, query, rowSchema)` (`src/server/db/crud.ts`, its test in `db-crud.test.ts`): rows parsed by Zod, sums `z.coerce.number()`. The 11 `as unknown as` are gone.
  - **Lists:** Spend's input is the list contract's (`spendList`, extended with the search language's `q`); six bounded lists say `// list:` and why. Spend joins the query budgets (13 queries for a page of 10 and of 50) and its explain rows now come from `LISTS` (`KHARCHA_VOLUME_USER` in the seed).
  - **Reads:** six session reads are `useSession()`, four reads the loaders already ensure are `useSuspenseQuery`, nine dialogs' and the sheet's reads give their reason.
  - **Keys:** five handlers say `// keys:`.
  - **Checked, already done:** freshness paced (`poll` and `useRevRefresh`, 0313); the shell's shortcuts on TanStack Hotkeys with the kit's dialog (0311, 0313).
- **Numbers:** known deviations found 356 to 266 (entries 232 to 181): `transaction` 63 to 11, `bare-error` 11 to 4, `list-contract` 13 to 6, `read-path` 112 to 93, `key-handler` 10 to 5. Kharcha's entries 74 to 23, all `write-path`. Tests: 2 new server cases (`sqlRows`), 1 budget row; the explain test's 2 own Spend cases now come from `LISTS`. Messages: none changed.
- **Deviations:** 15.7's item 2 (writes) is 114a's. Items 5, 7 and 8 (keyboard per action, states, coverage) are Task 115's walkthrough and Task 123's floors; no width deviation was listed for Kharcha. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); `tests/unit/strip-markers.test.ts` still fails on Task 110b's `src/features/admin/lib/attention.ts`, as in 112.
- **Left for the owner:** nothing to run (no migration).

### Task 114a: Kharcha's money and conversation writes (split from 114, done)

**Done** (2026-11-27, decision 0328). Split before starting: 42 raw writes in 23 files were above Taskline's 31 and 28 a session; the 21 of groups, Home, settings, joining and the + menu's dialogs are 114b.

- **What changed:**
  - **21 writes on the hook:** the expense panel (to the trash with Undo in place of the confirm, restoring, "Not a duplicate"), settling up (a payment, its edit, its delete with Undo), Spend (the bulk category shown on its rows, the bulk delete with Undo, saved searches: a new one, a name, a move, a delete with Undo; the import waits), comments (a new one with the browser's id, an edit, a reaction, a delete with Undo in place of the confirm), a friend's page and dialog (a new name shows; hiding, a reminder, an address and an invite wait), reading a thread (waits, quiet).
  - **Collections** over the queries the pages load: every group's and friend's thread, the friend on their page, every expense page and panel, every page of Spend, the saved searches out of `me`. One module, `threads/lib/places.ts`, says where a change shows. TanStack DB is mounted in the shell's layout.
  - **The money core predicts** a payment's line and the group's balances with it (`predictGroup` counts payment lines), and a friend's balance after an expense or a payment outside groups (`predictFriend`); an expense from the dialog now shows in friends' threads, on Spend and on its open panel too (0305's open item).
  - **Refused dialogs open again** with what was typed: the settle dialog, a saved search's, a friend's name (`RefusedSave`, as the expense's); a refused comment gives its text back.
  - **Server:** `createPayment`, `createComment` and `saveSearch` take the browser's id and find a create sent again before their checks (`rowById`, `insertById`); `updatePayment` is a repeat when it already holds the edit; a trash or a restore of an expense or a payment sent again answers with the row (`trashRepeat`) instead of FORBIDDEN.
- **Numbers:** `write-path` found 55 to 34 (known entries 33 files to 23; Kharcha's 23 to 13, all 114b's); deviations found 266 to 245. Messages per language: 1 added, 11 removed. Tests: 5 component (`tests/components/kharcha/talk-writes.test.tsx`), 6 server (a payment predicted in a group, simplify on and off, and after its delete; a friend's balance; a payment, its trash, restore and edit sent again; a comment and a saved search sent again), 2 unit; 2 server cases now expect a repeat where they expected a refusal.
- **Deviations:** none from the section. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); DB's runtime is now on every page of Kharcha's shell (0305 kept it to the group page and the dialog), which the bundle check there measures. `tests/unit/strip-markers.test.ts` still fails on Task 110b's `src/features/admin/lib/attention.ts`, as in 112.
- **Left for the owner:** nothing to run (no migration).

### Task 114b: Kharcha's other writes (split from 114a, done)

**Done** (2026-11-27, decision 0329).

- **What changed:**
  - **The last 21 raw writes of Kharcha on the hook** (13 files): a group's settings (details, a friend or someone new added, a member removed, archiving, leaving) and its settled offer, budgets, recurring expenses from Settings and Home, Home's receipt to-do, updates and onboarding, People's focus, joining, Settings' notifications, profile and lists, and the + menu's receipt, friend and group. Every `kharchaMutations` entry is the engine's.
  - **Collections** over the queries the pages load: a group read and its members (the group's page reads the group through them), Home's to-dos, updates and the caller's profile, budgets, recurring expenses and the four lists.
  - **Optimistic:** a group's details (a refusal on the form), archiving with Undo, bringing back; budget, recurring, draft and list deletes with Undo in place of their confirms; a skip (`afterSkip`, the to-do leaves), a pause, a resume; updates read; onboarding; the lists' order; "Add a receipt" on Home with the browser's id (a refusal reopens it, `ReturnedReceipts`). A friend added to a group shows at once marked "Saving" (PLAN 15.6's access changes).
  - **Waiting, each with its reason in 0329:** someone new, New group, Add a friend, removing a member, leaving, joining, People's focus, the profile and notifications.
  - **Server:** a skip names the day it skips (`nextOn`); `createDraft` takes the browser's id; `addMember` answers a friend already in the group as a repeat.
- **Numbers:** `write-path` found 34 to 13 (known entries 23 files to 10; Kharcha's 13 to 0); deviations found 245 to 224. Messages per language: 2 added, 21 removed. Tests: 5 component (`tests/components/kharcha/settings-writes.test.tsx`), 2 server (a draft and a member sent again), a skip sent twice in `kharcha-plan.test.ts`.
- **Deviations:** none from the section. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); the e2e flow that reloads after onboarding now waits for the write's answer first. `tests/unit/strip-markers.test.ts` still fails on Task 110b's `src/features/admin/lib/attention.ts`, as in 112.
- **Found, outside the 21:** four dialogs write by calling their server functions themselves (the budget dialog, the repeat dialog, the lists' dialogs, the expense dialog's new tag). `write-path` sees only `useMutation`, so no list holds them, and 15.7's item 2 isn't met for them yet. For the owner to place: Task 115, a 114c, or Task 123.
- **Left for the owner:** nothing to run (no migration).

### Task 115: Kharcha's UX pass, the thread (split, done)

**Done** (2026-11-27, decision 0330). Split before starting: the split editor as its own step, the walkthrough of the ten jobs, the finish review and the design record's last pass are 115a. The section shared with 113, 117 and 119 (below) is the brief.

- **What changed:** three of 0291's four redesigns, as the comps drew them. **The desktop thread:** `ThreadFrame` puts the list of pages (300 px from `lg`: search, All / Unsettled / Groups, every group and friend latest first with its balance in words, the open one marked) between the rail and the page, which runs ruled to the foot of the screen with the composer at its foot (`LedgerTail`); an expense opened from it is a 380 px third column from 1280 px (focus to its title, Escape or Close back to the line, the line selected), the sheet below that. **The expense panel's content:** the date in full and the category, the amount in Laila sized to its container (`Money size="fit"`), chips (split method, refund, itemized extras), PAID BY, SPLIT with the caller's row in words, the Total ruled twice. **The phone thread's header:** its own cloth bar (back, the name, search, a friend's More), the shell's wordmark bar and + giving way to it by CSS (`:has([data-kh-own-bar])`), the balance in Laila ruled twice (`BalancePill size="xl" double`) beside the actions on both widths. The thread loaders ask for People's answer beside the thread (`THREADS_INPUT`), so the first load still asks for nothing.
- **Numbers:** another thread from a thread at 1280, People and a row (two clicks and a page) to one click; an expense from a thread no longer covers the page; the thread fills 800 px with the composer at its foot; no horizontal overflow at 390, 768, 1024 and 1280 (en/light, ne/dark). Messages: 8 added and 2 removed per language. Tests: 2 added (`tests/components/kharcha/threads-sidebar.test.tsx`); a story added (`SharedExpense`), one changed (`Expense`).
- **Deviations:** the list's rows show each page's members or invite note, not its last line as the comp does (People's answer has none). The list adds about ten Tab stops between the rail and a thread's actions (the skip link goes to the page); 115a's walkthrough measures it. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Left for the owner:** nothing to run (no migration).

### Task 115a: Kharcha's UX pass, the rest (done)

**Done** (2026-11-27, decision 0331). The section shared with 113, 117 and 119 (below) was the brief, with 115's "Left".

- **What changed:** **the split as its own step**, as 0291's comp drew it: the expense dialog keeps the split's method and sentence and Edit split (`split-field.tsx`); the step (`split-dialog.tsx`, lazy) stands in for the dialog with Paid by, the methods as a segmented row, a row per person (plate, name, the field with the currency inside, the part of the total or the share), the hatched remainder with Give it to, "Assigned X of Y" ruled twice, Save split and Cancel, the key hints, and its keys (↑ ↓, `=`, 1–7, Ctrl/⌘ Enter). The model gained `giveRest`, `restField` and `assignedOf`. **The walkthrough** of ten jobs by mouse, keyboard and phone fixed: Home's hero amounts running into each other at 1280, the expense dialog starting at Expense/Refund instead of the amount, C on a group's or friend's page splitting with nobody, the palette finding no expense (it now searches Spend), three Tab stops for the list's filters (one now), no keys for Insights and Updates (G I, G U), a phone thread's actions and Insights' budget rows running off a 390 screen.
- **Numbers:** the last amount of a split by hand to `=` or one click; C to typing the amount, 1 Tab to none; C on a friend's page, 3 steps to none; Tab stops to a group's Add expense 23 to 21; overflow at 390, 79 px and 5 px to none (eight pages at 390, 768, 1280 and 1920, en/light and ne/dark). Messages: 21 added per language. Tests: 7 added (unit 4, components 3), one changed; a story added (`SplitStep`), one changed; three e2e flows changed.
- **Deviations:** the finish review was done in the session against the record, the comp and screenshots, not by the `impeccable-finish-reviewer` agent (the owner's prompt allowed no subagents, 15.1); its five findings are fixed. Also fixed: the strip-markers test failed on the admin's `attention.ts` (since 0320), whose `m` went unused once every layer is stripped. Storybook, e2e, builds, knip and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Left for the owner:** nothing to run (no migration).

### Task 116: Parda to the standard (split, done)

**Done** (2026-11-27, decision 0332). Split before starting: 65 entries on the ratchet's lists, five pages whose rails reached the browser as skeletons, and about ten components that call their write functions themselves; the writes are 116a, below.

- **What changed:**
  - **Server:** the 27 handlers with statements of their own are one call into a service (`PardaPublic` for the public ones; `player/service.ts` for the watch functions; the profile's cookie in `profiles/service.ts`); functions that answered `{ ok: true }` answer nothing. The 6 transactions are `inTransaction` (the follow check's alert count no longer counted inside one), the 3 bare `Error`s and 3 `AppError("INTERNAL")` `internalError`. The admin's 4 lists say `// list:`.
  - **Reads:** 15 session reads are `useSession()`, two reads give their reason; the player lab's Load is a `useQuery` with `enabled` in place of a `useMutation` over a GET.
  - **Every rail in the server's HTML:** the home's and hubs' loader awaits every rail; `SERVER_HTML_PLACEHOLDERS` holds no Parda page (`/app/parda/c/$slug` never had a placeholder).
  - **Pacing:** the party's seeks and progress on the watch page and in a party are Pacer throttlers; seven clocks say `// timer:`. The watch page's stall clock restarted on every render, so a stutter was never offered while a title played; it runs once per page now.
  - **Keys and widths:** the gallery's viewer says `// keys:`, the profiles page `// width: auth`. The player's shortcuts were already on the registry with names.
  - **The watch pages' first load** stays in `FIRST_LOAD_ASKS`, with the real reason: the playback's row is written as the player first moves or fails (0236), a write, not a read.
- **Numbers:** deviations found 224 to 152 (entries 354 to 290): `function-handler` 27 to 0, `transaction` 11 to 3, `bare-error` 4 to 0, `list-contract` 6 to 2, `read-path` 93 to 76, `timer` 30 to 21, `write-path` 13 to 12, `key-handler` 5 to 4, `page-width` 35 to 34. Parda's entries 65 to 1 (its account page). Server HTML (the harness's build, medians of 6): skeletons home 225 to 0 and posters 20 to 200, movies and series 200 to 0 (posters 20 to 180), anime 175 to 0 (28 to 168); time to the first byte home 176 to 169 ms, movies 144 to 108, series 121 to 116, anime 124 to 88; home's HTML 734 to 689 kB. Messages: none changed. Tests: none new (the services' tests and the flows cover the moves).
- **Gates:** typecheck, Biome, knip, `pnpm standard`, Parda's 26 Vitest files (637 tests) and the standard's and strip-markers' tests are green. E2E narrowed: the no-JavaScript check on Parda's 34 pages with none listed, the review of the home, the hubs, the curated page and the watch pages (84 of 84), and Parda's flows (70 of 71; the curation flow failed at its delete in the file's run, leaving its row for the retry, and passed alone on a fresh database). Storybook, the builds' gates and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Also fixed:** `tests/unit/strip-markers.test.ts` failed on `tests/unit/kharcha-split-model.test.ts` (Task 115a's), missing from `scripts/strip-demo.ts`'s list.
- **Deviations:** Parda's account page keeps its 2 `page-width` entries for Task 117 (a layout to design). The strip markers changed only by taking out `SERVER_HTML_PLACEHOLDERS`' Parda block, so the template matrix's row wasn't run.
- **Left for the owner:** nothing to run (no migration).

### Task 116a: Parda's writes (split from 116, done)

**Done** (2026-11-27, decision 0333).

- **What changed:** every write of Parda's pages goes through the write hook, each module's `queries.ts` with its mutations object (library 9, profiles 6, the bell 1, the party 5, the player 1), over collections of the queries the pages load: what the profile saved, a title's progress, Continue, History, profiles and the bell. **Optimistic:** + My List, ♥, Like and Not for me; a mark (`markedProgress`: the episodes the server will tick); Continue's Remove, History's Remove and Clear, a profile's delete, each with Undo in place of a confirm; a new profile (the browser's id) and an edit, a refusal opening the form again; the bell's read. **Waiting, with their reasons:** Rewatch, the PIN and switching, the digest, the party's create, join, source, stop and claim, *Report a problem*, the browser's progress brought in. `<DbScope>` is in Parda's frame; the frame works the saved state out once for every button (`SavedContext`). Server: a profile's create takes the browser's id and finds its repeat before the limit.
- **Numbers:** direct calls of a write function from Parda's components 22 to 0 (`write-path` sees only `useMutation`: unchanged). Messages: 4 added and 4 removed per language. Tests: 5 component, 1 server, 4 unit; the History e2e flow changed (no confirm).
- **Deviations:** leaving a party stays a call sent as the page goes away, beside the playback's reports (no write hook outlives the page); the bell marks the alerts it showed, where it marked all. Storybook, e2e, the builds and the bundle wait for the Part's last task (the owner's rule of 2026-11-23); DB's runtime is now on every Parda page, which Task 127 measures.
- **Left for the owner:** nothing to run (no migration).

### Task 117: Parda's UX pass (done)

**Done** (2026-11-27, decision 0334). The section shared with 113, 115 and 119 (below) was the brief, with 0244's watch page chrome and 116's two `page-width` entries. No split.

- **What changed:** **the watch page's lower mask as the Masking comp draws it:** a progress line across the full width (`SeekLine`, `pd-seek`), the controls under it, then the title at the start and, at the end, the servers as plain buttons (one press, a radio group, in the server's HTML), one ad-blocker button with its × and *Report a problem*; the way back, the overview and the keys under the mask. *Don't show again* is a cookie read by the server (`pd_blocker`), so nothing in the mask moves after hydration. **The walkthrough** of ten jobs (a hub to a title, play, a server, seek, full screen and theater, a series' episodes, + My list and ♥, the library, search, the account) by mouse, keyboard and at 390 fixed: the title off the first screen, two presses for a server, a short seek bar, the phone bar's three ragged rows and its picture-in-picture, the hint at the page's foot, no G keys for the sections (now G M, G S, G A, G L), the account page's centred column (now the full width beside `SettingsLayout`'s navigation).
- **Numbers:** the title's top at 1280×800 808 px (off the screen) to 732; a server switch 2 presses to 1 (by keyboard, 27 Tab stops and a menu to 26 and the arrows); the line at 1280 about 180 px to 1201, at 390 about 50 to 343; G and a letter 0 to 4; `page-width` entries 2 to 0 (Parda's last). No overflow at 390, 768, 1280 and 1920 in en and ne. Messages: 1 removed per language. Tests: 1 unit added (the line's 3:1 in both themes); 4 e2e flows lost their menu step.
- **Gates:** typecheck, Biome, `pnpm standard`, i18n:check, the standard's, strip-markers', token and message tests are green. E2E narrowed: Parda's watch page, account, admin, frame and party flows (33 of 33), and the review of the watch pages and the account page (36 of 36). Storybook, knip, the builds' gates and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Deviations:** the line is in the action colour (ink in light), not the comp's yellow, which is under 3:1 on the light mask; the buttons carry the sources' names, not numbers. The finish review ran in the session against the record, the comp and screenshots, with `impeccable detect` on the live page, not by the `impeccable-finish-reviewer` agent (the owner's prompt allowed no subagents, 15.1); its two findings are fixed. The masks gliding between pages (0244) stays a known gap, outside the brief.
- **Left for the owner:** nothing to run (no migration).

### Task 118: Chaal to the standard (split, done)

**Done** (2026-11-27, decision 0335). Split before starting: 147 entries on the ratchet's lists, 51 effects, three pages whose first load asked the server and two whose HTML held a placeholder; the writes are 118a (below), the 32 `page-width` entries Task 119's (its redesigns set Chaal's layout; 0309 left them to "Tasks 118–119").

- **What changed:**
  - **Reads:** 21 session reads are `useSession()`, 29 status reads `useChaalStatus()` and 10 connection reads `useChaalConnection()` (`shell/hooks/`, each with the one reason); the 26 reads of a Lichess page the loader read with `.catch` say why they stay `useQuery` (a failure shows in place with Retry).
  - **First loads:** the analysis board's loader (`analysis/load.ts`) reads the explorer's masters for the position it opens on, as the page opens only, and the page shows no cached answer while fair play locks; a player's overview panels are awaited, not prefetched; a live game's chat is read by its loader. `FIRST_LOAD_ASKS` holds no Chaal page; the play hub keeps its placeholder with its true reason (a visitor's games are in the browser's storage), the player page loses it.
  - **Timers:** the analysis URL's write, a local game's save and the engine's lines are Pacer's (`useDebouncer`, `Debouncer`, `Throttler`); 17 clocks, deadlines, a poll and single delays say `// timer:`. The Lichess client's lanes were already Pacer queues (0299).
  - **Keys:** the board's grid, the evaluation graph and the promotion picker say `// keys:`; the shortcuts dialog lists the board's and the graph's keys (`extra`).
  - **Effects:** the 51 reviewed, none fetching first-paint data; the replay's next puzzle is the core's `prefetch` and opening a saved analysis `queryClient.query` (both had Query's deprecated calls).
  - **Server:** 3 transactions `inTransaction`, one `internalError`, the analyses' and local games' lists `// list:` (bounded, 200 and 100).
- **Numbers:** deviations found 150 to 46 (Chaal's 147 to 43: `write-path` 11 for 118a, `page-width` 32 for 119): `read-path` 76 to 0, `timer` 21 to 1, `key-handler` 4 to 1, `transaction` 3 to 0, `list-contract` 2 to 0. `FIRST_LOAD_ASKS` 6 entries to 3 (Parda's), `SERVER_HTML_PLACEHOLDERS` 5 to 4. Messages per language: 4 added. Tests: 5 unit (`tests/unit/chaal-first-load.test.ts`: the explorer's first read, none as the board moves or past the opening, a saved board's start, a failed read; a live game's chat).
- **Gates:** typecheck, Biome, `pnpm standard`, i18n:check, Chaal's 38 Vitest files with the standard's, strip-markers' and messages' tests (647 tests) and the new file are green. E2E narrowed: the no-JavaScript check of Chaal's pages and the review of the analysis and players pages (129 of 129, after the review's "a position" moved to 1. e4: the fake Lichess's explorer has no recording of 1. e4 c5 2. Nf3, so the server's read was refused and the browser asked again). Storybook, knip, the builds' gates and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Deviations:** the session, status and connection hooks are Chaal's, not the core's (the core has `useSession`; status and connection are Chaal's own). The player page's first byte now waits for four more Lichess reads on a cold cache; Task 124 measures it. The strip markers changed only by taking out `FIRST_LOAD_ASKS`' Chaal block, so the template matrix's row wasn't run.
- **Left for the owner:** nothing to run (no migration).

### Task 118a: Chaal's writes (split from 118, done)

**Done** (2026-11-28, decision 0336). No split.

- **What changed:** every write of Chaal's pages goes through the write hook, each module's `chaal<Module>Mutations` now `mutationOptions` factories (analysis, local, settings, puzzles, play, players, events, studies, teams; the root's disconnect and the admin's were already). **Optimistic, over collections:** an analysis's save (the browser's id; the board says Saved and "My analyses" has the row) and delete with Undo (`chaalAnalysisRows`); the history's delete with Undo (`chaalLocalGameRows`, a visitor's in the browser with Undo too); a session's preferences on every board at once (`chaalPreferenceRows`, one row, worked out once by the frame through `PreferencesContext`; `useSaveChaalPreferences` changes them). **A local game and an attempt** keep 0265's fallback: a game's page opens at once, its saves go one at a time (the mutation `scope`) and one the account refuses or never answers stays in this browser. **Waiting, with their reasons:** every call to Lichess (a move, still on the board at once; actions, chat, challenges, a seek, following, tournaments, teams, a study, the lab's check), disconnecting (credentials, asked first), the browser's data brought into a session (quiet). `<DbScope>` is in Chaal's frame. Server: an analysis's save takes the browser's id and finds its repeat before the limit. An analysis and a local game have keys of their own, outside their lists'.
- **Numbers:** `write-path` entries 12 to 1 (Chaal's 11 to 0; the portfolio's contact form is left); direct calls of a write function from Chaal's components and hooks 20 to 0. Messages: 5 removed per language. Tests: 7 component (analysis, settings and local writes: refusals, lost answers, Undo windows, the browser fallback), 1 server (a save sent again at the limit); the live game's hook test takes its calls as options.
- **Gates:** typecheck, Biome, `pnpm standard`, i18n:check, Chaal's 60 Vitest files (675 tests) with the standard's, strip-markers', guards' and messages' tests are green. E2E narrowed: the 13 Chaal flows the writes touch (preferences, connecting and disconnecting, saving an analysis, local games against the computer and over the board, a challenge's game with its offers and chat, a declined challenge, an open link, an arena's berserk and pause, following, a team, a study), 13 of 13; two flows now wait for a write before reloading, and the member's preferences flow matches its text exactly (it also found the device section's sentence). Storybook, knip, the builds' gates and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Deviations:** following waits for Lichess where it showed at once (15.6). A game's start doesn't roll back on a refused or lost save: the game stays in the browser (0265). DB's runtime is now on every Chaal page, which Task 127 measures.
- **Left for the owner:** nothing to run (no migration).

### Task 119: Chaal's UX pass, the layout and the home (split, done)

**Done** (2026-11-28, decision 0337). Split before starting: four redesigns, 32 `page-width` entries, the walkthrough and the finish review were more than one session; the play hub, the puzzle page, 0275's smaller items, the walkthrough, the finish review and the record's last pass are 119a. The section shared with 113, 115 and 117 (below) is the brief.

- **What changed:** two of 0275's four redesigns, as the comps drew them, and every page the full width. **The desktop game page:** one `PlayLayout` (`shell/components/play-layout.tsx`, its areas `.ch-play` in `chaal.css`) for the six play pages; from `lg` the board at the viewport's height and beside it the opponent's strip and clock, the facts and the moves (scrolling inside the board's height), the steps, your strip and clock and the labelled actions (`PlayAction`: an icon on a phone, Takeback, Offer draw and Resign in words from `lg`); a phone's, a turned phone's and zen's layouts as before, the same areas placed again. **The home:** the title, then Play (one tap on a pace seeks on Lichess when connected, `QuickPair compact`; else the line to connect; the computer and over the board open the hub's setups) beside the puzzle of the day's plate, then four channels of Lichess TV, still (no feed, the clocks stopped; the channel is live); the hero and the five cards gone, the admin's sections as ruled rows; `home/load.ts` reads the puzzle and the TV beside the sections. **Widths:** the frame's bar, footer and notices span the window; the lists, detail pages, the player, the broadcasts, the hub and settings (headings beside their settings) fill the content area; the about page is `// width: reading`; analysis and puzzles take the board's column at the height and centre from `lg`.
- **Numbers:** `page-width` entries 32 to 0 (the rule's list is empty; 3 known deviations are left in all, none of them Chaal's). The game board at 1280×800 560 to 688 px, at 1920×1080 968 px, both clocks, the steps and the actions on the first screen; at 390 unchanged. Messages per language: 12 added, 5 removed. Tests: two e2e flows follow the home (the Start section's first row is `chaal-entry-analysis`, the play entry gone; the board theme is checked on the puzzle of the day's plate, one of five boards now).
- **Gates:** typecheck, Biome, `pnpm standard`, i18n:check, Chaal's Vitest files with the standard's, messages', strip-markers' and route-SEO tests (68 files, 816 tests) are green. E2E narrowed: Chaal's 63 flows (50 on the first run; the 13 of the visitor's and online play's groups and the 8 of curation's and the players' after two fixes: the home's TV row opened live feeds, so `networkidle` never came, and an edit had broken the offers' test ids) and the review of every `/app/chaal` page, 684 of 684 (en/ne × light/dark × 390/768/1280, axe, overflow, console, CSP, CLS). Screens checked in the dev build at 390, 844×390, 1280 and 1920 (a local game, the home). Storybook, knip, the builds' gates and the bundle wait for the Part's last task (the owner's rule of 2026-11-23).
- **Deviations:** the home offers the paces the Board API can seek (rapid and slower), not the comp's bullet and blitz; a visitor sees no paces, only the line to connect. The home's first byte now waits for the daily puzzle's and the TV's reads on a cold cache (Task 124 measures it). The comp's narrow move table was not copied: the table keeps the column's width.
- **Left for the owner:** nothing to run (no migration).

### Task 119a: Chaal's UX pass, the rest (done)

**Done** (2026-11-28, decision 0338). The rest of 0275's redesigns and items, the walkthrough, the finish review and the record.

- **What changed:** **The play hub in one tap:** against the computer, over the board and the Lichess AI are each one row of their last choices (*Level 3 · Random side · No clock*) with Start beside it and Change folding the choices open (`ChoicesDisclosure`, a native `<details>`); the choices are remembered in this browser (`chaal:setup:*`, `useRememberedChoices`, read through their schemas). **The puzzle page as the comp has it** (`.ch-puzzle`): the status line (the side to move with its swatch, `ToMoveMark`, shared with the home; the rating and first theme), the annotated move strip (`lib/strip.ts`: numbered as in the game, the annotator's vermilion "!" and "?", the turn as "18…?" underlined), Hint and Solution outlined, Analyse and Next puzzle when it ends, level with the board's foot from `lg`. **0275's smaller items:** two button styles (filled ink, and an ink outline in place of the kit's hairline; seven text buttons that were ghost are outlined, ghost left to icons); the phone puzzle's frame centred (the ranks' margin kept on the right too); the annotator's marks on a default page (the strip). **The walkthrough** of ten jobs fixed: the hub's Start under the fold and its choices asked again each visit, the puzzle page's actions away from the board, no keys for Puzzles and Analysis (G T and G A), Devanagari ratings beside Latin ones in a puzzle's facts, three widowed lines on the hub.
- **Numbers:** the computer's Start at 1280×800 from y≈960 (under the fold) to y≈685 for a visitor; by keyboard on a phone the 10th Tab stop, over the board's the 14th; from the home, two clicks to a game against Stockfish with the last choices. The phone puzzle's frame 342 px, centred (was 366 against the right edge). Messages per language: 11 added, 1 renamed. Tests: four on the strip (`chaal-puzzles.test.ts`, 16 there); three e2e flows and the hub's story open the fold first.
- **Gates (the owner's rule of 2026-11-23):** typecheck, Biome on the touched paths, `pnpm standard` (no new deviation), i18n:check, and Chaal's unit and component tests with the messages' and the standard's (31 files, 445 tests) are green. The hub and the puzzle page were checked in the dev build at 390 and 1280 in English and Nepali, with the impeccable detector. Storybook, e2e (the three changed flows among them), knip, the builds and the bundle wait for the Part's last task.
- **Deviations:** Next puzzle shows when the puzzle ends (a skip would leave the attempt unrecorded); the comp's line under the heading isn't drawn (no source gives one); the reply reads "Their reply". Quick pairing and the Lichess AI were walked through their stories and flows, not live (no connected account in the dev build). The finish review ran in this session, not by the agent (no subagents in the owner's prompt).
- **Left for the owner:** nothing to run (no migration).

### Tasks 112, 114, 116, 118: a product to the standard

One task per product: **112 Taskline, 114 Kharcha, 116 Parda, 118 Chaal.** Each is 15.7's checklist for that layer. What is particular:

- **Taskline (112):** 66 raw writes to the engine; the board's `queryCollectionOptions` collections and the admin's `crudCollection` ones under one rule; realtime events paced; automations and notifications on Task 108's core pieces.
- **Kharcha (114):** 44 raw writes; balances and debts computed optimistically by the money core; `rev` polling paced; eleven `as unknown as` casts in its server code gone; `useKharchaActions` on the hotkey registry.
- **Parda (116):** the catalogue stays the only door to TMDB; the library's writes (lists, progress, ratings) optimistic; progress pulses throttled; the player's keys on the registry.
- **Chaal (118):** 107 `useQuery` calls each given its reason or moved to a loader; 51 effects reviewed; the Lichess client's pacing by Task 102's verdict; the board's own keys kept and listed in the dialog.

### Tasks 113, 115, 117, 119: a product's UX pass

One task per product, after its standard task. The design flow of 15.7. Each starts from a walkthrough: the product's ten most common jobs, done by mouse, by keyboard and on a phone, with the steps counted and every stumble fixed.

- **Taskline (113):** no redesign is on record (0226), so the walkthrough leads.
- **Kharcha (115):** 0291's redesigns: the desktop thread with its list and third column, the expense panel's content, the split editor as its own step, the phone thread's header.
- **Parda (117):** 0244's watch page chrome. The placeholder servers stay (0228).
- **Chaal (119):** 0275's redesigns: the desktop game page, the home, the play hub, the puzzle page.
- **Each ends** with the `impeccable-finish-reviewer` against the product's contract, and its design record updated.

### Task 120: Portfolio: the owner's facts, Himal kept, the hero (done)

**Done** (2026-11-28, decision 0339).

- **The owner's facts:** Amrit Kuikel, Patan Dhoka, Lalitpur. No photo on the site. Links, CV, bio and role stay marked placeholders until supplied.
- **Direction:** three comps (a Newari window front, Mangal Bazaar signboards, a letter built from planes) were built from impeccable's roll and turned down by the owner: "don't go for newari culture", "old UI is fine just make it better, I mainly didn't like hero section". **Himal stays**; 121 and 122 refine it. The comps were deleted unshipped.
- **The hero** (the owner's pick of three layouts, "work beside the name"):
  - A band of sky and range, its height following the width.
  - Under it, the name fitted to 7 of 12 columns, the sentence, the availability, the time and "Get in touch".
  - Beside them, the first four featured projects by name, with "All work".
  - Before, the range took up to 56% of the first screen, and neither the work nor (at 860 px tall) more than the top of "Get in touch" showed. Now both stand on the first screen at 1280 × 860 and 1920 × 1000.
- **The range as ridgelines** (the owner's pick, "redraw crisper"):
  - `lib/terrain/ridges.ts` draws five crests with sharp summits, shaded faces and snow, through Himal's bands, so the motion, the hour and the theme all work.
  - The pending page uses it too. The covers and the work index keep the contour relief.
  - Under 30 kB of markup, six unit tests.
- **Gates:** `pnpm standard`, typecheck, check and the related tests (29 files, 580 tests) green; the sections' stories in Storybook (10, both passes); the hero checked by screenshots at 390, 1280 and 1920 in en/ne, light/dark. Deferred to Task 127 (owner's rule): knip, build, the e2e review, `build-storybook`, the bundle.
- **The owner's content (0340):** the demo persona is gone. The seed writes Amrit Kuikel's profile (software engineer, Patan Dhoka, Lalitpur, marked placeholders for what's missing) and Taskline, Kharcha, Chaal and Parda as case studies with their measured numbers. The invented projects, articles, jobs, quotes and numbers are deleted, and their sections hide while empty. Tests, stories and the e2e review add labelled fixtures (`scripts/lib/portfolio-fixtures.ts`).
- **Left for the owner:** production (Neon) still holds the demo. Edit it in the admin, or run `pnpm db:seed portfolio --reset` once against Neon before any real edits there. Send the links, CV, bio, a headline, an intro, and the Nepali spelling check of the name. No migration.
- **Gates (0340):** typecheck, check, i18n and the related tests (36 files, 638 tests) green; the portfolio's stories (33, both passes); the home, a case study and the about page checked on the dev server. Deferred to Task 127: knip, build, the e2e review, the template matrix row for the strip-demo lists.
- **Left for 122:** the screenshots of the four products (their Screens blocks show plates), richer case studies, the template and the four small apps as shorter entries.

### Task 121: Portfolio: Himal refined on every page (done)

**Done** (2026-11-28, decision 0341).

- **The critique:** impeccable's, of the seven pages in en/ne × light/dark × 390/768/1280/1920 (112 screenshots). It scored 22/32, with heuristics 7 and 10 n/a. The detector found nothing, and no page overflowed. It ran in one context, because subagents were not allowed. The owner chose every recommended fix from screenshots.
- **One way to draw a mountain:** the covers, the case study's band and the work index's board are ridgelines like the hero's (`lib/terrain/ridges.ts`).
  - Each frame gets a drawing of its own shape (`RIDGE_LAYOUTS`).
  - A project's motif shapes its far crest (`LANDFORMS`), so the admin's field keeps its meaning with no migration.
  - The board raises one named summit per project.
  - The glyph is drawn above the picture: Taskline's was hidden.
  - The contour engine (six files, about 900 lines) had no user left and is removed. Its budgets moved to `terrain-ridges.test.ts` (6 tests before, 10 now).
- **Copy says only what is true:**
  - the work index's lead and a one-year title ("Selected work, 2026", was "2026–2026");
  - the journal's lead, and an empty journal that says so, with a link to the case studies;
  - the contact page's response time and fit list are marked placeholders.
- **Smaller fixes:**
  - The filters offer only disciplines that narrow the list; with four projects in the same three, the bar hides.
  - The toolbox flows into the columns the areas leave free: 5 columns at 1280, was one column of 15.
  - Archival frames keep their shape (`min-h-0`): the contact map was 1218 × 1015 and is 1218 × 508, the 12:5 it asked for.
- **Docs:** `portfolio.md` (the art, the tests, a pitfall), `DESIGN.md` (the ridgelines as the signature), the critique's snapshot in `.impeccable/critique/`.
- **Gates:** `pnpm standard`, typecheck, check, `i18n:check`, the related tests (9 files, 60 tests) and the portfolio's stories (33, both passes) are green. The pages were checked by screenshots (112 before, 112 after), with no overflow. Deferred to Task 127 (the owner's rule): the e2e review of every page, knip, build, `build-storybook`, the bundle. Lighthouse mobile on every page is deferred to Task 124 (performance) and 127.
- **Left:** a path outside every layer (`/nope`) still shows the shared `StatusPage` (0308), not Himal's 404, which shows under the portfolio's routes. Send the response time and what makes a good fit with the rest of the content.

### Task 122: Portfolio: the products' screens and richer case studies (done)

**Done** (2026-11-29, decision 0342). Split before starting: SEO, the OG images, the contact form and the finish review are 122a.

- **The screens, taken by a script:** `pnpm portfolio:screens [<id>…]` runs `e2e/screens/portfolio-screens.spec.ts` (a Playwright project only that script turns on) against the harness's production build. It takes 12 screens, three a product, at 1440 × 960 in en/ne × light/dark. The browser encodes them as WebP at 720 and 1440 wide in `public/portfolio/screens/`: 96 files, 4.5 MB, the largest 151 kB. One run takes 4.3 min. Kharcha's expense is the thread with the expense in its third column; Parda's pictures are stand-in gradients, and its captions say so.
- **A Screens block** (`{ type: "screens", shots: [{ screen, caption }] }`) beside the gallery block, which keeps uploads and is named "Gallery" in the admin. It shows the screen in the page's language and theme, and only one file loads. No migration: the blocks are JSON, and the release before never meets the new shape.
- **The admin** edits it: a screen from `PORTFOLIO_SCREENS` and a caption in both languages per shot, reordered by drag.
- **Richer case studies,** each claim from the product's guide or decisions:
  - each case study now has four chapters, where it had two;
  - Taskline and Kharcha show their own code;
  - Taskline, Kharcha and Chaal have a third measured number.
- **Tests:**
  - `portfolio-screens` (new, 3 tests): every file, each WebP's size from its header, the budgets, each screen shown once;
  - `portfolio-data`: four chapters and a Screens block in each case study;
  - `portfolio-admin`: a Screens block kept, an unknown screen refused;
  - the case study's story: a screen in its language and a gallery plate.
- **Gates:** `pnpm standard`, typecheck, check, `i18n:check`, the portfolio's unit and server tests and its stories are green. Deferred to Task 127 (the owner's rule): the e2e review, knip, the builds, the bundle and the template matrix's portfolio row.
- **Left for the owner:** production (Neon) still holds the content seeded before. Edit the case studies in the admin, or run `pnpm db:seed portfolio --reset` once against Neon before any real edits there (0340). Retake the screens after a product's pages change.

### Task 122a: Portfolio: SEO and the finish (done)

**Done** (2026-11-29, decision 0343).

- **Social cards:** every page has its own 1200 × 630 card per language: the five pages and the owner's four case studies.
  - Before: one `public/himal/og.png` on every page, drawn from the contour art that 0339 replaced, with no name.
  - After: 18 PNGs in `public/portfolio/og/`, 53 to 82 kB each.
  - `pnpm portfolio:og` renders `OgCard` in the harness's production build with the site's stylesheets. One run takes about 40 s once the build is up.
- **Structured data:**
  - The `Person` gains `homeLocation`, `knowsAbout` and the portrait (`personInput`).
  - The case study's `CreativeWork` gains its card.
- **The sitemap:** `/`, `/work`, `/about`, `/journal` and `/contact` now have a `lastmod`. Before, only the case studies and the articles had one.
- **The contact form:** it now works before its script runs. Before, a message sent then was lost. Now it posts to `submitContactForm` and comes back with `?sent=1` or `?error=<code>`.
- **The finish review**, run in this session:
  - **Fixed:** Nepali Eczar headings with a reph printed a visible virama on every page (`font-language-override: "HIN"`, a story that measures it). Two invented claims are gone ("ten years…", "a reply within two working days"). The admin's social-image note was wrong.
  - **The documenter's record:** `docs/design/portfolio.md`. `DESIGN.md` has the Devanagari rule and the Social Card.
- **Tests:**
  - new: `portfolio-og` (3 tests), the posted form in `portfolio-admin`, the pages' dates in `sitemap`, the `Person` and the card in `route-seo`;
  - e2e: the no-JavaScript contact flow. The existing contact flow now waits for its own email, since the harness keeps every email it was sent;
  - stories: `SocialCards` and `NepaliReph`.
- **Gates:** `pnpm standard`, typecheck, check, `i18n:check`, the touched unit, server and component tests, the portfolio's stories and the portfolio's e2e flows are green. Deferred to Task 127 (the owner's rule): the full e2e review, knip, the builds, the bundle and the template matrix's portfolio row.
- **Left for the owner:**
  - Run `pnpm portfolio:og` again after the case studies' titles or summaries change.
  - The placeholders (bio, intro, links, portrait, résumé) wait for the owner's text in the admin.
  - Browsers that ignore `font-language-override` still break the reph.

### Task 123: Tests: coverage floors, the gaps, property tests (done, decision 0351)

- **Split before it started:** mutation testing, keyboard-only flows, the load test and visual snapshots moved to Task 123a.
- **Floors:** 21 globs in `vitest.config.ts`'s `coverage.thresholds` (lines, branches, functions): the core's server and features without the layers' folders, `src/server/*.ts`, `src/lib`, `src/hooks`, `src/middleware`, `src/components`, `src/functions` (lines), `src/routes`, and each layer's server and features on a `strip-demo` line. Each is the measured value less at least half a point, rounded down. No floor on the whole (stripping a layer changes the mix).
- **In CI:** the test job runs `pnpm test:coverage`; `pnpm gates --full` too. A full coverage run took 2 min 50 s to 3 min 15 s (Task 98: 5 min 28 s).
- **Gaps closed:** 16 test files added and 3 extended, 274 files and 3,202 tests to 290 and 3,289: Chaal's cooldowns and lab, Taskline's admin automations and fields and three automation actions, Marquee's player limits, CSP and catalogue context, the portfolio's posts, the session's resolution, the account and invitations, the guest hooks, the client IP, Turnstile, the apps' usage, the CRUD route helpers, filter chips, keys, a feed, the list hooks. The write paths' failure kinds were already tested per layer (Tasks 105–119).
- **Numbers (unit, lines):** 57.5% at Task 98, 59.9% before, 60.5% after; `src/lib` 87.4% to 90.9%, `src/hooks` 68.1% to 89.9%; the layers' servers 95.8% to 97.9%.
- **Deliberately not unit-covered:** pages, routes and components (Storybook and e2e), browser-only code, Better Auth's configuration, the one-line server-route and cron wrappers, the `/dev` examples, the schema's relation callbacks.
- **Property tests (`fast-check`):** the list contract, order keys, Taskline's and Kharcha's access rules. The kind found a bug, so it stays: a single value of a multi-value filter (`?tags=1.50`) came back as `1.5`; `parseSearch` now keeps such numbers as text. Order keys and access found nothing.
- **Left for the owner:** `pnpm knip` reports three types exported since Task 119a (`ComputerChoices`, `BoardChoices`, `AiChoices`), for Task 127's full gates; CI's static job fails on it until then.

### Task 123a: Tests: the other new kinds (done, decision 0352)

- **Mutation testing, kept:** `pnpm test:mutation` (Stryker 10.1, `stryker.config.mjs`, the tests in `vitest.mutation.config.ts`, static mutants included). Scores went from before to after: money core 74.8% to 96.9%, list contract 84.7% to 92.0%, Taskline's access 83.1% to 91.6%, Kharcha's access 73.7% to 91.0%. The new tests are `kharcha-money-edges`, `list-edges`, `taskline-access-edges` (unit) and `kharcha-access-edges` (server), 41 tests; `load-test.test.ts` checks the percentile. Survivors were untested rules, not bugs. Those left are equivalent. A full run is about half an hour, so it is not in CI or the gates.
- **Keyboard-only flows:** Taskline and Marquee gained one each, in their spec files, through `e2e/support/keyboard.ts`. Kharcha (Task 97) and Chaal (Task 85) had one already. They found no bug. They are kept because nothing else proves the checklist's "every action from the keyboard", at 11 s for the two.
- **Load test, kept:** `pnpm test:load` (`scripts/load-test.ts`): nine public endpoints, 200 requests each, 10 at once, each with a p95 budget of about three times what was measured. It found that `/app/marquee` takes 403–423 ms at p95 against 18–82 ms for the rest. That page goes to Task 124.
- **Visual snapshots, opt-in:** `pnpm test:visual` (`e2e/visual/`): five first screens of the portfolio, log-in and the kit's list and form. Three runs in a row are stable once the home's clock (`data-live`) and the list's Updated column are masked. The images are Windows ones, so the project is not in CI.
- **Gates:** run: `pnpm standard`, typecheck, check, the new and touched unit and server tests, the two new keyboard flows, the visual project three times, the load test three times. Deferred to Task 127 (the owner's rule): full e2e, Storybook, knip, the builds, the bundle, the template matrix.
- **Left for the owner:**
  - Linux images for the visual snapshots, then three green CI runs, before the `visual` project joins the e2e job.
  - `pnpm test:mutation` after changing money, list or access code.

### Task 124: Performance: measured and tuned (done)

**Done** (2026-11-30, decision 0353). Records: `docs/history/part9-perf/lighthouse.json` (twelve pages) and `queries.json` (318 pages).

- **Measured** on the production build:
  - Lighthouse on every landing and the portfolio's pages (en and ne).
  - The load test.
  - Every page's queries, read from a new `db` line in `Server-Timing` (`countQuery`, counted by the Drizzle client's logger).
  - Route changes, from the click to the next page's content.
  - Server-function p95: 43 ms over 6,667 calls.
  - The bundle per route.
  - CPU profiles and Chrome traces to find causes.
- **Tuned:**
  - `PhoneField` in its own module, no longer registered on `useAppForm`, so form pages stop carrying libphonenumber-js. The portfolio's project pages went from 364.2 to 335.1 kB.
  - Paraglide's `lazyUrlPatternPolyfill`: the entry went from 301.1 to 297.2 kB. Both bundle budgets pass again.
  - One `CardTogglesProvider` for Marquee's posters: a home render went from about 250 to 75 ms, and its load p95 from 2,613 to 1,622 ms. Lighthouse went from 78 to 83.
  - `readMemo` for Taskline's access within a page render: a project list went from 55 to 35 queries, and pages over 30 queries from 43 to 30.
  - Brotli and gzip copies of every asset (`compressPublicAssets`).
  - A day's cache for the portfolio's pictures.
  - About's header picture is eager and first.
  - The region and compression notes in deployment.md.
- **Budgets in CI:**
  - The entry and the routes, as before.
  - `e2e/flows/performance.spec.ts`: six route changes, measured 81 to 121 ms, each with a budget of 400 ms.
  - The review's query check: `MAX_PAGE_QUERIES` 15, and `QUERY_BUDGETS` by name prefix for a product's signed-in pages.
- **Lighthouse medians against Task 98:** `/` 95 → 94, Taskline 100 → 100, Marquee 78 → 83, Chaal 99 → 91 (five runs gave 92 to 99), Kharcha 99 → 98. The portfolio's other pages scored 93 to 100. CLS is 0 everywhere.
- **Deviations:**
  - INP has no field data: the route changes and TBT stand in for it.
  - Kharcha's thread pages (55 to 64 queries, batched, not N+1) got a budget, not a rewrite.
  - Marquee's 711 kB home stays as 0332 made it.
  - The stylesheet stays one file.
  - Also fixed from earlier tasks: three `-edges` tests missing from their strip lists (Task 123a), and three unused exported types knip reported (Task 119a), and two stories that failed on main (the impersonation banner's race with its lazy button; the split step's Latin digits in Nepali).
  - Gates run (the owner's rule, the Part's last task runs the rest):
    - typecheck, Biome, knip and `pnpm standard`;
    - the Vitest tests of the changed files;
    - the changed stories;
    - the new and changed flows;
    - one review pass of all 318 pages (en, light, 1280);
    - `pnpm build` and the bundle budget.
- **Left for the owner:**
  - Keep Coolify's gzip compression on, so pages leave the server compressed.
  - Keep the VPS in Neon's region, and check it with `pnpm diagnose` on the VPS.

### Task 125: Security: the earlier review's findings (done)

**Done** (2026-11-30, decision 0354). The seven open findings of the review of 2026-11-06 are fixed, each with a test that failed before its fix; `security-review.local/` (gitignored) has its status table updated. All seven were still there on Better Auth 1.7.25 and Paraglide 3.2.2.

- **What changed:**
  - **Redirects:** `sameSitePath` (`src/lib/http/redirect.ts`) resolves a return path and refuses another origin, a path starting with `//`, control characters and backslashes; `safeRedirectPath` returns the normalized path. The auth hook `refuseUnsafeCallbacks` holds Better Auth's `callbackURL`, `redirectTo`, `errorCallbackURL` and `newUserCallbackURL` to it. `collapseLeadingSlashes` (`src/server/http/leading-slashes.ts`) answers a request path starting with `//` before Paraglide's middleware reads it.
  - **Email codes:** seven unused email-code endpoints off (`DISABLED_EMAIL_CODE_PATHS`), only sign-in codes sent, and the two-factor guard covers every email-code endpoint.
  - **The verification link** signs in only the browser that proved the password for the address (`src/server/auth/verify-browser.ts`); `autoSignInAfterVerification` is off. Elsewhere it verifies, and the page says "Your email is verified. Log in to continue."
  - **Taskline's history** hides the other task of a dependency in a project the reader can't see (`hideUnseenTasks`, on the task's page and the project's feed); new entries keep the project's id.
  - **Sentry and PostHog** get URLs without their query (`src/lib/observability/scrub.ts`).
  - **Links:** an owner can't delete a link a moderator blocked.
  - Three messages in en and ne; `security.md`, `taskline.md` and `apps.md` say what the code does.
- **Numbers:** 5 new test files or blocks of tests (`auth-verify-browser`, `leading-slashes`, the callbacks and email codes in `auth-hardening`, the email-code endpoints in `auth-disabled-paths`, the vendor URLs in `observability`), and the history, redirect and links tests extended: 27 files, 446 tests passed.
- **Gates:** typecheck, `pnpm check` on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the changed and affected test files (the auth, guest, Taskline timeline and access, query budget, links, Learn, contract and message tests). Deferred to Task 127 by the owner's rule: Storybook, e2e (the sign-up flow checks the same-browser sign-in in a real browser), the builds, knip, the bundle and the full suites.
- **Deviations:** the review's lower-severity notes (none verified) go to 125a. Better Auth's `/get-session` and `/list-sessions` still answer a raw session token over HTTP (0354 says why that is accepted).
- **Left for the owner:** nothing to run: no migration, no new setting.

### Task 125a: Security: the fresh review (done)

**Done** (2026-11-30, decision 0355). A review area by area (sessions, authorization, input, uploads, rich text, CSRF, redirects, calls out, tokens and invites, rate limits, cron secrets, headers, cookies, logs, impersonation, privacy), the earlier review's lower-severity notes one by one, and scanners in CI. Each fix has a test that failed before it.

- **What changed:**
  - **Kharcha's invites:** a copied link is taken only by the invited address's verified account; the email's link carries a proof (`emailedToken`) and works for whoever opens it. Before, anyone who knew an address could take that person, with everything others shared with them.
  - **Better Auth:** twelve unused endpoints off (`DISABLED_UNUSED_PATHS`), `/get-session` without the token, tokens hashed and codes and Google's tokens encrypted at rest, 10 auth emails an hour per address (`limitMailPerAddress`), names and pictures cleaned (`cleanProfile`).
  - **Requests:** a 4.5 MB body cap on the Node server (`serverEntry`), declared sizes refused before reading; rate limits keyed by an IPv6 /64 and stored hashed, unused counters pruned daily; `Server-Timing` off in production unless `SERVER_TIMING=true`.
  - **Pages:** Chaal's return path resolved before it is checked; a banned account's forms, notes and links not found (`mayPublish`); publishing by a save needs the publish permission (Test CRUD, testimonials); Marquee's adult titles and people not found, a kids' profile can't change the digest; Taskline's rich text sanitized on read; clicks recorded per visitor up to a limit; the account export refused while impersonating; query parameters out of logs and Sentry; report fields cut; the CSP's report address under the site's scheme; an http `BETTER_AUTH_URL` refused in production.
  - **CI:** `.github/workflows/security.yml` (`pnpm audit`, dependency review, gitleaks over the history, CodeQL), every action pinned to a commit, no checkout keeps its token; four overrides in `pnpm-workspace.yaml`.
  - **Docs:** a threat model and the scanners in `security.md`, `SECURITY.md`, and the guides of every area touched.
- **Numbers:** advisories 8 moderate → 1 (Stryker's `minimatch`, accepted in 0355); 20 new or extended tests that fail on the old source; the changed and affected test files: 48 files, 952 tests passed. The history's secret scan: no value of `.env` in any commit, no key-shaped string but `.env.example`'s placeholder.
- **Gates:** typecheck, `pnpm check`, `pnpm standard` (no new deviation), `i18n:check`, knip, the changed and affected tests, and one production build (the body cap measured on it: a 20 MB chunked body is answered 413). Deferred to Task 127 by the owner's rule: Storybook, e2e, the bundle and the full suites. Gitleaks wasn't run locally (its binary wasn't allowed here); its first run is CI's.
- **Deviations:** none.
- **Left for the owner:**
  - Links sent before the deploy (password resets, email verification, invitations, account deletion) stop working once it is live: tokens are now stored hashed. Ask for a new one.
  - If the first Security workflow run finds a secret in the history, rotate it first.
  - In GitHub: turn on private vulnerability reporting (Settings → Code security) so `SECURITY.md`'s link works; in Cloudinary, forbid unsigned and raw uploads for the account.
  - No migration and no new setting to set (`SERVER_TIMING` stays unset in production).

### Task 126: Code review: the core (done)

**Done** (2026-11-30, decision 0357). The `code-review` skill at high effort over the core in five passes (`src/lib` and `src/hooks`; `src/components`; the server's `db`, `http`, `auth`, `email` and top files; the rest of the core's server and its functions; the core's features and routes). Every finding was checked against the code first.

- **What changed:**
  - **Lists and URLs:** `?q=2026` from a form without JavaScript is kept, a day that doesn't exist is dropped, a list's only value comes back as it was written, the browser's saved views leave out the page.
  - **Sessions and privacy:** signing out and signing in drop every cached read nothing on screen uses (`forgetUnusedReads`); consent withdrawn while PostHog downloads stops it; Sentry gets no query in Node's lowercase `referer` or a transaction's spans; database errors name no constraint to the browser.
  - **Writes and jobs:** a cron run gives back only its own lease; the daily backfill starts at a UTC midnight; a call out keeps its retries inside its timeout; an upload confirmed twice at once is recorded once; a pending upload claimed by two saves is locked; assets that keep failing to delete wait behind the rest; a ban decides on the locked target; an invitation that fails takes its account back.
  - **Auth email:** 0355's limit is now 10 an hour per client network and address and 100 per address, so one client can't shut an owner out of resets.
  - **The kit:** the phone field keeps a 0 that is part of the number (Italy) and shows a stored number of no country; a saved slug starts unlinked; an input method's Enter adds no tag; a drop with no files keeps the choice; disabled options are disabled; two options of one name are two rows; a dialog opened from another page closes onto the page beneath (`rememberOverlayOrigins`).
  - **The core's features:** a single image's Replace works; the dashboard survives an action a strip removed (`auditActionLabel`) and shows an event's id when it has no label; sign-up keeps `?redirect=`; a cancel while signing stops an upload; the picker refuses a file of the other kind; two-factor's form does nothing for a submit that names no button; the sidebar offers a product's page only with the product's read permission; `attachments`, `admin` and `guests` functions on `withServices`.
- **Numbers:** 46 findings: 41 fixed, 5 kept with their reasons (the isomorphic server imports, a rate limit refusing an optimistic write, `holds()` skipping dates, the alt-text dialog off `useCrudForm`, the `/dev` examples' imports). 29 new tests in 23 files (6 of them new); every one that tests a fix and was checked fails on the old code. 6 existing tests changed with the behaviour they held (the daily cut, the error message, the capped retry in outbound and in TMDB, the mail limit's keys, `?q=42` in Stack). `as unknown as` in the core: 5 → 4, each with its reason (TypeScript can't relate a generic or a correlated union; TanStack's head type lists only <meta>). No `biome-ignore` without its reason.
- **Gates:** typecheck, `pnpm check`, `pnpm standard` (no new deviation), `i18n:check`, and the tests narrowed to what changed: 209 files, 2,498 tests. One run of that set failed `chaal-first-load.test.ts` three times; it passes alone, in the whole unit project (122 files, 1,417 tests) and in the set run again, so it is load, not this task. Deferred to Task 127 by the owner's rule: Storybook, e2e (the sign-up flow checks F3 in a real browser), the builds, knip, the bundle and the full suites.
- **Deviations:** R1 and R3's row locks have no test (PGlite has one connection, so no two transactions overlap); F3, F5, F6 and a few labels are fixed without one, each said in 0357's table. `as unknown as` is not gone from the core: four casts remain, each with its reason.
- **Left for the owner:** nothing to run: no migration, no new setting.

### Task 126a: Code review: the apps, the portfolio, scripts and the tests' shared code (done)

**Done** (2026-12-01, decision 0358). The `code-review` skill at high effort in six passes (the apps; the portfolio; `scripts/` in three: the gates, the standard, `new:feature`, `strip-demo` and their lib; the seeds and the other tools; the audits and the codemod; and `tests/utils`, `tests/setup`, `e2e/harness`, `e2e/support`). Every finding was checked against the code first.

- **What changed:**
  - **The apps:** pinning or sharing a note keeps its version (an open editor keeps its text); a check-in refreshes the habit's page; a published form keeps a question; a banned account's links show as "Owner banned" in moderation, never Live, and Unblock shows the right state at once (`linkState`, shared); an edit refuses a past expiry; `/admin/apps` counts each account once and no row twice (`parts`); the CSV keeps numbers.
  - **The portfolio:** the clock follows the profile's time zone, now an IANA zone the form checks (an older label stays Kathmandu's); deleting what is published needs `portfolio:publish` (`server/portfolio/publish.ts`, one guard for saves and deletes); a draft previewed alone has no Next link to a 404; positions taken under a lock; a reorder takes each id once; three loaders return nothing `head` doesn't read; `lang="en"` only on the profile's own text; the contact form without its script says Turnstile needs JavaScript.
  - **Scripts:** the probe and the recorders run with no `.env`; the TMDB recorder swaps its fixtures in only when every request answered, the Lichess one keeps a fixture its stream didn't fill; seeds reset by stable ids (an owner's look-alikes stay), Kharcha's keeps a demo person others' expenses name and reruns on the trip's id; `dev:local` stops once and seeds again after a killed first start; `new:feature` finds a product's taken table, rolls back on any throw and keeps your own migrations; the gates' e2e words and the test gate's long lists; the standard's `function-validator`, `function-handler`, `bare-error` and `read-path` tightened (no new deviation), and the editor hook checks `scripts/` and `e2e/`; the audits' layer, decision, catch and log fixes; `scripts/codemods/` removed (Task 101's move, which can't run again on this history).
  - **The tests' code:** the PGlite socket server never hands the database to a closed connection; the fake Lichess's reset, takeback and drawn mate; the build hash reads every `.env*` Vite reads; the review counts only the measured load's calls; the PGlite snapshot is written atomically; the harness's made-on-first-ask routes run one at a time; the party relay survives a frame that isn't JSON; `pressTo` looks after its last press.
- **Numbers:** 60 findings: 58 fixed, 2 kept with their reasons (the public form's submit off the write hook, the posted contact form under Turnstile). 13 new tests and 6 extended, in 15 files (one new: `links-state.test.ts`); 3 changed with the behaviour they held (the usage shapes, the article's `next`). Every new server test was run against the old code and failed there. Known deviations: 3 → 1 (`write-path`, the contact form). `scripts/`: 1,388 lines of spent codemod gone.
- **Gates:** typecheck, Biome on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the touched and affected test files and the docs' tests: 25 files, 361 tests. Deferred to Task 127 by the owner's rule: Storybook, e2e (the harness and review changes run there first), the builds, knip, the bundle and the full suites.
- **Deviations:** the harness and script fixes have no test of their own (the tools' and the tests' code, read and run by Task 127 and CI); P5's lock has none (PGlite has one connection).
- **Left for the owner:** set the profile's time zone to an IANA zone (`/admin/portfolio/profile`, "Asia/Kathmandu") the next time you save it: the old "NPT · UTC+5:45" label is refused there, and the clock reads Kathmandu's time until then. No migration, no new setting.

### Task 126b: Code review: Taskline (done)

**Done** (2026-12-01, decision 0359). The `code-review` skill at high effort in five passes (the app's server and functions; the server's automations, fields, templates, time, sprints, timeline and admin, with the admin's functions; the admin's pages; the views and the feature's shared files; the other modules and the routes). Every finding was checked against the code first.

- **What changed:**
  - **Access and notices:** someone taken off a private project no longer reads its titles in the inbox or its count; an email links to the task's ref under the project's key now (a claim's WEB2); a demoted or deactivated lead hands the project to another lead, or to none, and a deactivated member's timer stops.
  - **Rules the server keeps:** a restore takes quota; a task made in Done, or imported there, needs its required fields; a sprint's length is checked on the dates saved, and completing into a new sprint keeps the planned limit; the admin moves no entry past today and deletes no running timer; the settings count the quota's tasks (not the trash); a rule's switch moves its version, so a builder opened before it is stale.
  - **Races:** the daily job's timer stop, trash purge and recurrence catch-up write only what still holds; the lock date, the settings and the workflows lock the team's row (`lockedTeam`).
  - **Lists and views:** comments and history show the newest; an impossible `?date=` is dropped, not a crash; a calendar move keeps a task's start before its due; a column's count matches its WIP warning; a task still being created can't be moved or opened on the calendar and timeline; the board's `q` reads `OLD-12` as the list does; a resize that changes nothing saves nothing.
  - **Forms:** the new-project form can't be stuck by a hidden date, and a template's start defaults to the team's today on the server; "Built-in statuses" shows them; quotas checked against the server's ceilings; the template dialogs on `useCrudForm`; a date field saves when left; an estimate of 0 survives a Tab; emptied or refused names and numbers put the saved value back; the sandbox's start opens it; a timesheet's picked row stays in its week; the import says when pasted rows pass the body cap, and reads Nepali digits in every column.
  - **Copies:** one `latinDigits` (`lib/i18n/intl.ts`) for three, the shared `isTimeZone` in the admin's settings.
- **Numbers:** 46 findings: 45 fixed, 1 in part (the board's `q` still doesn't read descriptions, which its summaries don't carry). 16 new tests and 8 extended, in 16 files (none new); 1 changed with the behaviour it held (a rule's switch and its version). Every new or extended server test (14) and both component tests were run against the old code and failed there.
- **Gates:** typecheck, Biome on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the touched and affected test files: server 18 files, 261 tests; unit and components 24 files, 176 tests. Deferred to Task 127 by the owner's rule: Storybook, e2e, the builds, knip, the bundle and the full suites.
- **Deviations:** the three races (S5, S11, S12) have no test (PGlite has one connection); most UI fixes have none of their own (Task 127's e2e and Storybook run them).
- **Left for the owner:** nothing to run: no migration, no new setting.

### Task 126c: Code review: Kharcha (done)

**Done** (2026-12-01, decision 0360). The `code-review` skill at high effort in five passes (the server's core with the functions; the server's other modules with the admin's functions, the routes and the emails; the money core, kit, shell, expenses and shared files; Spend, threads, settling, groups and People; Home, Insights, budgets, recurring expenses, Settings, the admin and the public pages with the routes). Every finding was checked against the code first.

- **What changed:**
  - **Money and groups:** an expense edit or a group's settings sent again after a lost answer is a repeat, not stale (the core's `holds()` compares jsonb with its keys sorted); with simplify off nobody leaves while a pair debt names them, and simplify can't be turned off over one; a leave and a group's money writes lock the group's row; editing an old group expense offers the members who joined since and never charges them (`outside`); a refund's card and panel say the right direction; the panel's own SPLIT row shows the effect's own amount.
  - **People:** a deleted account's person keeps no address; whoever added someone by address keeps their name for them once they join; a merge moves its people's `rev`; an existing friend is added again at the quota.
  - **Reads and the daily job:** reading the lists no longer moves `rev` (every page that reads them refetched each poll); a deleted category, tag or method leaves recurring templates; one owner the job can't work for leaves everyone else's alerts and recurring expenses; the admin's trend counts the latest stored day live.
  - **Spend:** `-group:` and other negated empty fields keep their rows; a chart by tag or friend counts its total once; "Rs. 500" imports as 500; a suggestion inside a comma list keeps the rest; without JavaScript the typed term wins over a stale select (`shown`); bulk actions leave payments out; a saved searches' order takes each once.
  - **Forms and dialogs:** the budget, repeat and lists' dialogs on `useCrudForm` and the new tag on the write hook (0329's "Left" closed); a budget's amount and this month's own amount are one save (`setKharchaBudgetMonth` removed); a month's 0 refused; a default currency the admin offers; the settle dialog's two currencies never the same; a refused save waits for the open dialog; two receipts finishing together both kept; whole-name mentions; the invite's last day in the reader's zone; "Try it" never stuck; Mark all read on its own write.
- **Numbers:** 43 findings: 40 fixed, 1 in part (bulk delete still shows an expense the caller may only read gone until the refetch), 2 kept with their reasons ("Not a duplicate" on a read-only expense, the invite limit counting attempts). 22 new tests and 1 extended, in 12 files (one new: `kharcha-card.test.ts`); 2 changed with the behaviour they held (a group's same save twice, the simplify switch shown at once). Every new or extended test that holds a fix (22) was run against the old code and failed there.
- **Gates:** typecheck, Biome on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the touched and affected test files: server 17 files, 383 tests; unit 16 files, 220 tests; components 4 files, 15 tests. Deferred to Task 127 by the owner's rule: Storybook, e2e, the builds, knip, the bundle and the full suites.
- **Deviations:** S3's locks have no test (PGlite has one connection); most UI fixes have none of their own (Task 127's e2e and Storybook run them).
- **Left for the owner:** nothing to run: no migration, no new setting.

### Task 126d: Code review: Marquee (done)

**Done** (2026-12-01, decision 0361). The `code-review` skill at high effort in five passes (the catalogue, TMDB and the functions; the server's other modules with the admin's services and the Nitro routes; the player, the party, the library, the profiles, the schedule and the ads; the title's pages, the home, the kit, search, Discover, the shell and the routes; the admin), and a reading of the same code beside them. Every finding was checked against the code first.

- **What changed:**
  - **Series:** one TMDB numbers through (One Piece) plays its latest episodes, which were 404s from every alert, and is marked, continued and paged by its own numbers; a special as the last one aired no longer stops Continue watching, nor announces a whole season; an announced episode with no date isn't offered.
  - **Kids and takedowns:** a movie's strictest US certificate counts; a collection with nothing to show is a 404; My List shows what a kids' profile just added and counts what it shows; the overlay's memory is each profile's; no ads until a session's profile is known; what an admin chooses can't be taken down, and what already holds such a title can still be edited.
  - **Playing:** a page reopened within a minute resumes where the viewer is now; a visitor's finished episode starts over; a server's own frame (late messages, Back); the offer to switch works whenever it's pressed; Up next waits while paused and leaves on a rewind; a short isn't finished at its first second; seldom-reporting players count what was watched.
  - **Parties:** a server changed in the lobby loads nobody's player; Ready pressed while connecting counts; the film can be played again after its end; a newcomer counts down with the rest; never explores; an ended one stays ended; one person in two tabs is one member.
  - **Sessions and profiles:** two presses start one guest; a refused import isn't retried forever; profiles' number and locks change under a lock, also on a guest's claim; the right PIN gives its tries back; picking a profile keeps the language.
  - **Catalogue:** searches limited per user too, guests' calls as visitors'; a curated page shows what TMDB can answer; Nepali pages take English names over TMDB's placeholders; "newest" stops at today; a series' key crew is every season's.
  - **Admin:** the overview's latest stored day is counted as it stands and made-up plays can't break it; a server's switch makes an open form stale; layouts are saved over what was read; the settings form keeps what's typed; Nepali-only text is kept; audit names.
- **Numbers:** 84 findings: 80 fixed, 2 in part (Discover's network and studio without JavaScript; pages a kids' cap empties), 2 kept with their reasons (Continue watching reads the latest 40 titles; a viewer whose every profile is locked). 47 new tests and 3 extended, in 19 files (two new: `watch-player.test.tsx`, `viewer-session.test.tsx`); 5 changed with the behaviour they held (the PIN's tries, the source's switch, the search limit, six genres, the series' runtimes). Every new test that holds a fix was run against the old code and failed there (one, the refused import, never stopped).
- **Gates:** typecheck, Biome on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the touched and affected test files: server 21 files, 430 tests; unit 20 files, 354 tests (the standard's, Learn's and the strip markers' among them); components 4 files, 18 tests. Deferred to Task 127 by the owner's rule: Storybook, e2e, the builds, knip, the bundle and the full suites.
- **Deviations:** the locks (S8, A3's advisory lock) have no test of their race (PGlite has one connection); the party hook's two fixes (P3, P4) and most page fixes have none of their own (Task 127's e2e and Storybook run them). `strip-demo`'s list of Kharcha's tests lacked 126c's `kharcha-card.test.ts` (its test failed on `main`): added.
- **Left for the owner:** nothing to run: no migration, no new setting.

### Task 126e: Code review: Chaal (done)

**Done** (2026-12-01, decision 0362). The `code-review` skill at high effort in five passes (the server and functions with the stream and OAuth routes; the chess core, board, engine, analysis, local games and settings; live play, online play, puzzles and connecting; watch, players, tournaments, teams, studies and the home; the shell, the admin and the routes). Every finding was checked against the code first. The task ran over two sessions; the review ran once.

- **What changed:**
  - **Connections and tokens:** a 401 on an old token, a disconnect or an admin's revoke touches only the connection it read; `withToken` refuses a blocked user or Lichess account; a failed save revokes its new token and the callback says "failed"; an admin viewing as someone connects nothing; a claim keeps the connection that works; revoking and blocking mark the rows first, in one transaction, and end the tokens after.
  - **The Lichess client and the cache:** 15 s at most in a lane; a cooldown per host (the explorer's 429 no longer stops moves); a viewer falls back to the public read when Lichess asks to wait; personal cache entries are the Lichess account's; the cache bounded by characters, the daily puzzle never stale, a study forgotten once written to; a private study is a 404; a games page isn't the last because a line didn't read; "players you follow" read up to its cap.
  - **Streams:** checked every 5 s while open, 16 per account; a game's first line has a deadline; a broadcast round's grid follows every read of it and reopens after a clean end.
  - **Puzzles:** waiting results posted once, kept for the account they were solved on, not blocking training when Lichess won't take them; the streak's tier moves on Next; solved puzzles don't come back this visit; a failed puzzle or progress read says so with Retry.
  - **Local games and analysis:** an older copy never takes a game back, nor deletes a newer one in the browser; a closed tab keeps the last move; the clocks keep a pause's time, wait while the computer can't move and for a first move after a takeback; the engine restarts after a failure or a cancel, and a crashed worker says so; a mate on the board is the right side's; undo of a delete puts back only what was deleted; a refused save marks only its own board; imports fit what an analysis can hold; FENs without the rooks for their castling rights, or with too many men, are refused; PGN with a bad tag reads.
  - **Live play:** premoves wait for the opponent; a late failure takes back only its own move; replays never reuse another line's positions; castling as the king's two squares; chat kept on return and read again after a drop; a refused leader hands the stream on; seeks: one at a time, only a clock game of their own, a 429 said at once; variants are Lichess's; a link Lichess cancelled clears.
  - **Pages:** team ids with `_`; a player's games by one key whatever the case; tournaments read again at their start; the pagers stop at their caps; Watch's panels in the server's HTML; zen gives the bars back on a page with no game being played; the footer links Players, Tournaments, Teams, Studies and Settings from `md`; the admin's writes refresh what players read; `?q=2024` and impossible days in Chaal's URLs.
- **Numbers:** 162 findings (S37, B43, L33, W28, A22; A3 is S11, A22 found beside the review): 160 fixed, 1 in part (an opponent back from a drop is known when they move), 1 kept with its reason (the join and save forms off `useCrudForm`). 79 new tests and 6 extended, in 27 files (two new: `chaal-review.test.ts`, `puzzle-queue.test.tsx`); 6 changed with the behaviour they held (the TV's failed export, the rollup's puzzles, the overview's figures, the games' key, the lab's and Test Lichess's services, `saveAnalysis`'s deps). Every new test was run against the old code and failed there. One `as unknown as` in the layer, now with its reason (the DOM's `Worker` as the engine's worker); every `biome-ignore` has its reason.
- **Gates:** typecheck, Biome on the changed files, `pnpm standard` (no new deviation), `i18n:check`, and the touched and affected test files: 55 files, 948 tests (Chaal's unit, components and server sets, the LRU, the list, Learn, route SEO, the standard's, the strip markers', the messages', the function and route guards). `list-properties.test.ts` failed once on a random case and passes on the old and new `params.ts` alike. Deferred to Task 127 by the owner's rule: Storybook, e2e, the builds, knip, the bundle and the full suites.
- **Deviations:** S2, S10, S36 and A12 have no test of their own (PGlite has one connection and can't fail one statement; the rate limit needs a request); most page and hook fixes have none of their own (Task 127's e2e and Storybook run them).
- **Left for the owner:** nothing to run: no migration, no new setting.
- **Split (2026-11-30) by size, in six:** measured without stories, the core is about 50,000 lines (`src/lib` 4,700, `src/hooks` 600, `src/components` 15,000, the core's server 13,000, functions 1,000, routes 5,000, features 10,700), the apps 9,000, the portfolio 9,500, `scripts/` 14,700, Taskline 41,500, Kharcha 30,700, Marquee 28,400 and Chaal 37,500; the tests are 58,800 and e2e 11,800. Two sessions can't read that. **126** is the core (the features `admin`, `auth`, `rbac`, `audit`, `attachments`, `media`, `test-crud`, `dev`, `learn`, `flags`, `stack`, the core's `/admin` and `/dev` routes); **126a** the apps, the portfolio, `scripts/` and the tests' shared code (`tests/utils`, `tests/setup`, `e2e/harness`, `e2e/support`); **126b–126e** one product each, its `kit`, `shell`, `admin`, server, functions and routes. A layer's tests are read where a finding needs them. Each part has its own decision with its table.

### Task 127: Wrap-up, every suite and the matrix (Done, decision 0363)

- **What changed:** every suite ran whole (typecheck, Biome, knip, i18n, `pnpm test` with coverage, Storybook in both passes, the build and the bundle, `build-storybook`, e2e in twelve shards) and every row of the template matrix ran in its own worktree. They found 19 things, each fixed (0363's table). Six were bugs a user meets: a refused optimistic save that never reopened its form (`useCrudForm`'s unsaved-changes guard blocked the way back), the Forms builder showing a published form as a draft after Results, `SettingsLayout` scrolling sideways beside a shell's sidebar at 768 px (now a container query), a crafted `?tags=` value that threw past the list contract's `.catch`, a portfolio-only project that couldn't build (`quota.ts`'s shared list), and the portfolio's seed writing the apps layer's column. The rest were tests and fixtures behind the code (Taskline's flows before 0325/0326, Chaal's fake round, Test CRUD's stories before 0355) and what a stripped project lost or kept wrongly (paths, markers, `@public`).
- **The ratchet:** its last entry (the contact form's raw `useMutation`) fixed; `known-deviations.json`, `ratchet.ts`, `--prune` and `--rewrite` removed; any deviation fails (0363). CLAUDE.md, AGENTS.md, the rules, the skills, conventions.md, testing.md and learn.md say so.
- **New tests:** `strip-markers.test.ts` checks that every layer importing a shared file is on its list (it fails on the old list); `list-properties.test.ts` the object whose `String()` throws; `seed-kit.test.ts` the case study's link to its product; `learn.test.ts` every route of the route tree in place of "over 200".
- **Numbers:** `pnpm test` 3,616 tests before the fixes, 3,619 after (312 files); Storybook 423 tests a pass; e2e 4,379 tests, 121 min in twelve shards; the matrix 1,258 / 1,420 / 1,374 / 1,711 / 1,813 / 1,961 / 1,723 tests (all layers stripped, apps, portfolio, Taskline, Marquee, Chaal, Kharcha). `pnpm standard`: 0 deviations, 32 rules.
- **Deviations:** the e2e times are a sharded run's, with fixes between shards, not a clean measure: 127a measures again. Kharcha's receipt flow failed once and passed on its retry and in its shard's rerun (127a watches it). Fixes made after a shard had passed were checked by the flows and pages they touch (the conflict, Forms, Taskline and Chaal flows, every `SettingsLayout` page, the portfolio's `/work` pages, Test CRUD), by shard 1 run whole again, and by the full Vitest run, not by a second whole e2e run.
- **Left for the owner:** delete the matrix's leftover folders `C:\m1` to `C:\m17` (and the older `C:\t`, `C:\t101`, `C:\t32`, `C:\tb`, `C:\te`, `C:\tm`); Claude can't remove a folder at the drive's root. No migration, no new setting.

### Task 127a: Wrap-up, the measures, the docs and the scorecard (Done, decisions 0364 and 0365)

- **CI first (0364):** the pushes after Task 127 failed CI on `pnpm audit --prod`, the middleware's coverage floor and e2e in four of five shards. Reproduced here on Postgres 17 (Docker) and Linux Chrome (Playwright's server image) and fixed: overrides for cross-spawn, engine.io and ws; tests for the robots, Sentry and short-link middleware and the CSP's configured origins; the account pages' reads fresh as a page's (`FRESH.page`); Kharcha's split step hiding the expense dialog only once it is in the page; Marquee's curation flow waiting for its save and picking its own row; Chaal's puzzle actions without a fade; the review's overflow naming what widens the page; a transaction's queries one after another (pg 9 refuses them together); every outside service's key off in the tests (a Kharcha test had sent email through the developer's Resend account). 149 of CI's failing and flaky tests passed on Linux and Postgres.
- **Measured again (0365):** every gate whole and Task 98's audits, into `docs/history/part9-after/` beside Task 98's files; the testing guide's table has a column for 127a. Typecheck 1 min 45 s → 25 s (58 s → 3 s warm), `pnpm test` 3 min 26 s → 2 min 13 s with 3,627 tests (2,534), coverage 5 min 28 s → 2 min 50 s, `build-storybook` 76 s → 39 s, e2e 73 min 26 s → 64 min 35 s with 4,379 tests (3,832); `pnpm build` 94 s → 139 s and Storybook 108 s → 190 s (one page when memory is short). Coverage 57.5% → 62.1% of lines; entry JavaScript 297.1 → 298.5 kB; Lighthouse 95, 100, 78, 99, 99 → 99, 100, 76, 98, 99 (`/`, Taskline, Marquee, Chaal, Kharcha); queries of 318 server renders 2,943 → 2,907; raw `useMutation` 151 → 0, `useQuery` without a reason 135 → 0, pages calling the server while loading 79 → 0.
- **Found by the measuring and fixed:** Kharcha's split step still lost the focus now and then (the Button's `transition-all` keeps an inherited `visibility: hidden` for an instant, so the dialog is transparent now, not hidden); the receipt flow's Escape came before the viewer held the focus; the middleware's floor raised to 99, 92, 99.
- **Docs:** the decisions index generated by `pnpm docs:index` and held by `decisions-index.test.ts` (it said 309 entries by hand); the architecture guide and the README on Coolify, not Vercel; the README's missing commands; the Kharcha guide's moved folders; the testing and database guides' new pitfalls; the Learn page and CLAUDE.md.
- **The scorecard** (`docs/history/part9-scorecard.md`): uniform, fast, server-rendered, safe, tested, documented and easy to learn, each with the check that holds it or the number that measured it, and where it holds only in part.
- **Deviations:** e2e ran as one run, not in Task 98's ten shards, and began with the machine 31% busy; Claude Code ended the shell that ran the script when memory ran short, but the measured command finished and wrote its record. The impeccable plugin wasn't used: no page was redesigned.
- **Left for the owner:** push and watch CI (the fixes were reproduced, not yet seen there); Marquee's home at 76 on Lighthouse, its largest paint the billboard's first picture; Task 127's leftover folders (`C:\m1` to `C:\m17`, `C:\t`, `C:\t101`, `C:\t32`, `C:\tb`, `C:\te`, `C:\tm`). No migration, no new setting.

**Out of scope for Part 9:**
- new products, and features beyond those named here;
- local-first sync, offline use and native apps;
- real video sources for Parda (0228);
- a change of framework, ORM, auth library or host;
- a new design system for the admin and the apps (Graphite stays; the portfolio's is the only new one);
- AI features;
- renaming a product or changing its address.
