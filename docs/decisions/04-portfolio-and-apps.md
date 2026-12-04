# Decisions 0160–0202: Part 4: the portfolio and the showcase apps (Tasks 34–45)

Part of the record of decisions; the index of every file is [README.md](README.md).

## 0160: Postgres image storage from Part 1 is dropped

- **What:** migration `0009_drop_legacy_test_crud_image` drops `test_crud.image` and the `test_crud_image` table, and `pnpm attachments:import-legacy` is removed. The migration is hand-ordered (foreign key, column, table): drizzle-kit generated `DROP TABLE … CASCADE` first, which removes the foreign key, so its own next statement would have failed.
- **Why:** nothing in the app has read them since attachments moved to Cloudinary (0098), and every new project inherited a `bytea` table it would never use.
- **Before migrating a database that may still hold Part 1 images:** run `attachments:import-legacy` from the commit before this one first.
- **Alternatives considered:** keeping them until each project drops them (every project would have to know to).

## 0161: The portfolio is the site at `/`; each layout renders its own header; sections can skip the session

- **What:**
  - **Routes:** the portfolio moved from `/portfolio` to a pathless `_site` layout (`/`, `/work`, `/about`, `/journal`, `/contact`). The old demo home, `/stack`, the public Test CRUD pages, `/dev/forms` and `/dev/examples` moved under `src/routes/dev/` (0162). `_public` keeps health, verify-email and reset-password, and is where new public pages go.
  - **Headers:** the root renders no header, only the skip link, the impersonation banner, the consent banner and toasts. `SiteHeader` takes `links`. `_public`, `_auth`, `_authed` and `_admin` render it with none (the brand to `/`, Admin when permitted, account or sign-in, language, theme); `dev` passes the demo's four links and adds `SiteFooter`; the portfolio renders its own. `src/lib/chrome.ts` (`chrome: "bare"`) is gone. Supersedes 0105.
  - **One skip link:** the root's `SkipLink` is the only one. The portfolio's `<main>` spreads `MAIN_CONTENT` instead of having its own link to `#pf-main`.
  - **Session opt-out:** `staticData: { session: "skip" }` (`src/lib/session-scope.ts`). The root `beforeLoad` returns `{ session: null }` without a lookup when any match sets it (router-core 1.171 passes `matches` to `beforeLoad`). `ImpersonationBanner` and `ObservabilitySync` read the session with `enabled: !useSessionSkipped()`; otherwise the browser would fetch it after hydration. Only `_site` sets it; navigating to any other section runs the root `beforeLoad` again and looks it up.
  - **Impersonation (0134):** the portfolio shows no impersonation banner (it never knows the session), so "View as this user" now lands on `/account` instead of `/`. Every other section still shows the banner.
  - **Types:** reading `matches` in the root `beforeLoad` made the route tree's types circular (`match.routeId` became `unknown` in `session-expiry.ts`). An explicit return type, `Promise<{ session: Session | null }>`, breaks the cycle.
  - **JSON-LD:** the portfolio home emits `WebSite` (its publisher is the owner's `Person`, whose `@id` is now `/#person`) with the `Person`. The old home's `Organization` and Test CRUD's `Product` (0102) went private with their pages, so `organizationJsonLd` and `productJsonLd` were removed; `websiteJsonLd` takes an optional publisher.
- **Why:**
  - It is the finished product's URL layout: the owner's portfolio is the site, and the demo is a developer reference.
  - Once most sections have their own frame (Task 36 turns these headers into shells), a header per layout is simpler than a global header with opt-outs.
  - The portfolio reads no user state. A session lookup on each of its pages was a database round trip (about 300 ms against Neon from Kathmandu, section 10.4) for nothing, and fetching it in the browser instead would only move the cost.
- **0046 restated:** `verify-email` and `reset-password` stay under `_public`, not `_auth`: `_auth` sends signed-in users away, and `autoSignInAfterVerification` arrives signed in.
- **Alternatives considered:** keeping 0105's opt-out with the portfolio at `/` (every new section would have to opt out); a path check for the session (breaks with the `/ne` prefix and spreads section knowledge into the root; `matches` exists, so it isn't needed); fetching the session lazily in the browser on the portfolio (moves the cost, doesn't remove it).

## 0162: `/dev` pages exist in dev and in e2e builds (`DEV_ROUTES`); a production deploy refuses the flag

- **What:**
  - **The flag:** `src/lib/dev-routes.ts` exports `DEV_ROUTES = import.meta.env.DEV || import.meta.env.VITE_DEV_ROUTES === "true"`. It reads `import.meta.env` directly, so Vite inlines both values and a plain build folds it to `false` (checked: the `/dev` layout's `beforeLoad` compiles to an unconditional `throw notFound()`).
  - **Every dev check uses it:** the `/dev` layout, `devOnlyMiddleware` and `assertDev`, `/dev/forms`'s component, and `functions/dev.ts` (which now uses the middleware instead of its own check). Supersedes the `import.meta.env.DEV` guard of 0061 and 0103.
  - **Env and guards:** `VITE_DEV_ROUTES` (`"true" | "false"`, optional) is in the client env schema. `vite.config.ts` throws at build, and `src/server/plugins/validate-env.ts` at boot, when it is `"true"` and `VERCEL_ENV` is `"production"` (Nitro inlines the flag in the plugin too).
  - **Reviewed:** the e2e harness builds with it, so the browser review covers every `/dev` page (`/dev/forms`, `/dev/examples` and its 21 pages are new to it, 12 combinations each). CI's e2e job runs on 5 shards instead of 3.
  - **Public Test CRUD is a dev reference:** `/dev/test-crud` and its detail pages use `privateHead()`, and `test-crud-public.ts` and `stack.ts` run `devOnlyMiddleware`. The old home (`/dev`) and `/dev/stack` are private too.
  - **Sitemap (updates 0101):** only the home page and the portfolio's pages. The `/stack` and `/test-crud` entries and their published-items query are gone. `robots.txt` is unchanged, since `/dev` is a 404 in production.
  - **`listSeo()`** has no caller now. It stays as the list-page recipe's head, tagged `@public` so knip keeps it.
- **Why:** the dev pages are references that should be checked like any other page, but must never ship. A build flag lets the review use a real production build. The double guard (build and boot) makes a mis-set flag on Vercel fail loudly instead of publishing them.
- **Alternatives considered:**
  - Reviewing `/dev` against `vite dev`: not a production build (different chunks, no font preloads, layout-shift numbers meaningless).
  - `clientEnv.VITE_DEV_ROUTES`: not folded, so dev-only code would stay in every bundle.
  - A runtime server variable: the client code would still ship.

## 0163: `pnpm strip-demo` removes layers (portfolio, apps) by data lists and markers; the core stays

- **What:**
  - **Script:** `scripts/strip-demo.ts` replaces `strip-demo.mjs`, with flags `--keep-portfolio`, `--keep-apps` and `--no-build`. The layers are `portfolio` and `apps` (empty until Task 41). Each layer's files, package scripts, `vercel.json` crons, `knip.json` entries and schema files are lists at the top of the script, so later tasks append to them.
  - **Core, never removed:** auth, admin, RBAC, audit, attachments, i18n, SEO, Test CRUD and all of `/dev`. `/dev/stack` and the Intl showcase now stay (dev-only references), so their old `demo` markers are gone.
  - **Markers** (`scripts/lib/strip-markers.ts`):
    - Blocks: `<layer>:start` / `<layer>:end` comment lines (`//`, `/*`, `{/*`, `<!--`, `#`).
    - Lines: a line ending in `// @<layer>`, or holding an HTML comment `@<layer>` outside backticks.
    - Never touched: mentions in prose, and the records (PLAN.md, decisions.md, docs/history). 0142 matched `demo:start` anywhere, so it would have cut lines from those.
    - `tests/unit/strip-markers.test.ts` checks every tracked text file for balanced blocks and for leftover `demo` markers.
  - **When the portfolio goes**, the script writes:
    - a neutral landing page, `src/routes/_public/index.tsx`, from `scripts/templates/landing/index.tsx.tpl` (`seo()` with `WebSite` JSON-LD);
    - its `landing_*` messages, which the script holds: unused keys would fail the message-usage test while the portfolio exists;
    - the route test's indexable home entry, at a `// @strip-demo:indexable` line;
    - a neutral `site_description` and `home_intro`.
  - **Then:** it drops messages nothing uses, runs `knip --fix --fix-type dependencies` and `pnpm install` (removing the portfolio's three fonts), formats, compiles the messages, runs `drizzle-kit generate --name strip_<layers>` when a layer had tables, and builds.
  - **Once no layer is left,** it deletes itself, its marker library, its landing template, its test, and CI's template job (a `# strip-demo:start` block). With a layer kept, it stays, so the rest can go later.
  - **CI:** the template job is a matrix: all layers stripped, `--keep-apps`, and `--keep-portfolio`. Each runs `new:feature`, typecheck, check, knip, test and the migration check.
- **Found while running that matrix locally (fixed here):**
  - The scaffolder's templates still imported the `src/lib` paths from before 0158, so `pnpm new:feature` failed to build.
  - knip's vite plugin loads `vite.config.ts` in serve mode, which validates the server env, so `pnpm knip` exited 2 without a `.env` (as in CI). knip now has `"vite": false`, with `vite.config.ts` as a plain entry.
  - `tests/setup/env.ts` only defaulted its values, so CI's `VITE_APP_TITLE` changed what the tests expected. It now sets them.
- **Why:** later tasks add the database-driven portfolio and six apps, which a new project may or may not want, so one all-or-nothing demo no longer fits.
- **Alternatives considered:** one script per layer (the shared steps would be duplicated); an AST-based remover (markers are simpler, and they work in CSS, Markdown and YAML); deleting by directory only (shared files like the sitemap and the route test need edits). Supersedes 0142.

## 0164: "Graphite": layered oklch tokens, accent, radius and density presets on `<html>`, contrast tested

- **What:**
  - **Tokens** (`src/styles/app.css`): cool graphite neutrals (hue 265) with three layers (`--background`, `--surface-1` for the sidebar and muted panels, `--surface-2` for cards and popovers); a near-black dark mode (`oklch(0.165 0.005 265)`); hairline borders; an elevation scale (`--elevation-*`, mapped to `shadow-*`, darker with a faint top highlight in dark mode); status tokens `success`, `warning`, `info` and `danger` (= `destructive`), each with `-foreground` (text on the fill) and `-subtle` (a tint); a type scale (`text-display`, `text-title`, `text-heading`, `text-body`, `text-caption`, registered in the app's `cn`); Inter's `cv11` and `ss01`; tabular figures in tables and `[data-figures]`.
  - **Presets**, each an attribute on `<html>` rendered by the server from a cookie (`preferenceHtmlProps`), so nothing flashes: `data-accent` (indigo, violet, emerald, amber, rose: `--primary`, `--primary-foreground`, `--accent-subtle`, `--chart-2…5` per theme), `data-radius` (sharp 4 px, default 8 px, round 14 px; `rounded-sm…xl` scale from `--radius` by multiplication, so the sharp preset never goes negative) and `data-density` (`--control-height` 36/32 px and `--row-padding`, used by Button, Input, InputGroup, Select, NativeSelect, the filter bar and table cells). `Preferences` gained `accent`, `radius` and `density`, with cookies, parsing and store actions; the appearance page (`/admin/settings/appearance`) sets them.
  - **Dark accents are light, with dark text on them** (as shadcn's dark primary): an indigo fill with white text would leave `text-primary` under 4.5:1 on the dark background.
  - **Accent selectors match any element** (`[data-accent="rose"]`, `.dark[data-accent="rose"], .dark [data-accent="rose"]`), so a swatch can show another accent; indigo repeats the `:root` defaults for that.
  - **`tests/unit/design-tokens.test.ts`** parses `app.css`, applies its rules as `<html>` would match them per accent × theme, resolves `var()`, converts oklch to sRGB (clipped) and checks 4.5:1 for every text pair. The browser review only sees the default preset.
  - **Shells** (`components/admin-shell`, `auth-shell`, `app-header`, `brand`): the admin frame on shadcn's `Sidebar` (icon collapse, a sheet on phones chosen by CSS rather than an `isMobile` state, which broke hydration of 403 pages on phones; the `sidebar` preference cookie instead of shadcn's own; a sticky container instead of a fixed one so the impersonation banner pushes it down; a `<div>` inset because pages own `<main>`), a split-screen sign-in frame with server-rendered contour art, and a compact header for the account page. Breadcrumbs moved out of `PageHeader`: the admin topbar shows them, other pages render `<Breadcrumbs />` above the header.
- **Checked:** Tailwind 4's `--text-<name>--line-height`, `--letter-spacing` and `--font-weight` sub-properties compile into the `text-<name>` utility (built CSS). shadcn's CLI (`shadcn@latest add`) still writes `from "cn"` and adds the unrelated `cn` package (reverted, 0118); every overwrite prompt was answered "no". Its sidebar writes a `sidebar_state` cookie, renders `<main>` and hard-codes English screen-reader text; its `BreadcrumbPage` is `role="link" aria-disabled`. All changed in our copies (design-system.md, pitfalls).
- **Why:** the owner chose a Linear-style admin with switchable presets (PLAN 10.2). Attributes on `<html>` keep the presets in CSS (no JavaScript per component, no runtime theme object) and SSR-safe; the test makes ten combinations as safe as the one the browser review sees.
- **Alternatives considered:** CSS variables set inline from JavaScript (flashes before hydration); generating the accent ramps at runtime with relative `oklch(from …)` colours (contrast can't be tested statically); one fixed accent (the owner asked for presets).
- **Entry JS:** +1.4 kB gzip (234.8 → 236.2): the root needs the preset state and `useAppearance` to render `<html>`'s attributes, plus the new route's options. The shell itself is in the `_admin` route chunk (35 kB).

## 0165: The command palette is part of the admin shell

- **What:** `components/admin-shell/command-menu.tsx` (cmdk) opens with Ctrl/⌘ K anywhere in the admin area, or with the topbar's search button. Groups: recent pages (the last five admin pages opened, in `localStorage`, every access in try/catch), every section the user may open (`permittedSections`, matching labels and each section's localized `keywords`), feature actions (`AdminCommand`s from `features/<name>/commands.ts`, collected in `ADMIN_COMMANDS`; Test CRUD's "New Test CRUD item"), theme, language (a full load, like the switcher) and sign out. It navigates with `viewTransition: true`. The `/dev/examples/command-palette` recipe and its messages are gone.
- **Why:** the owner chose a keyboard-first admin (PLAN 10.2); a palette that only exists as a recipe isn't keyboard-first. Actions registered per feature keep the palette free of feature imports beyond one list.
- **Known quirk:** after typing, cmdk's `aria-activedescendant` can briefly name an item the filter just removed, which axe flags while the dialog is open. The e2e review never opens it; the story closes it before its a11y check.
- **Alternatives considered:** keeping the recipe (0140); a palette that searches records too (needs a search endpoint per feature; later, when a feature wants it). Supersedes 0140.

## 0166: The admin dashboard reads one server function, filtered by permission

- **What:** `getDashboard` (`src/functions/admin.ts`, `requireAdminAccessMiddleware`, listed in the guarded-functions test with its reason) calls `src/server/admin/dashboard.ts`, which runs these reads in parallel, each only when the actor holds that section's read permission: Test CRUD totals by status plus items created in the last 7 days (one scan with `count(*) filter (where …)`), users (total, banned, new in 7 days), the role count, and the last 10 audit events (the audit list query). Parts the user may not read are `null`, so the browser never gets numbers it couldn't open. It also returns `generatedAt`, the "now" for relative times, so the server and the browser render the same words. The page (`features/admin/components/dashboard.tsx`) shows `StatCard`s, the activity list and quick actions (the `ADMIN_COMMANDS` the user may run, plus Appearance).
- **Why:** one round trip for the whole page (the database is about 300 ms away from the owner), and the permission rule lives on the server like every other read.
- **Alternatives considered:** one query per card through each section's list function (four round trips, and list functions return pages, not totals); counting on the client from cached lists (wrong once a list is filtered or paged).

## 0168: The admin component kit: heavy fields aren't registered, dialogs load on click, confirms are a promise

- **What:** Task 37's kit in `src/components`: page layouts (`PageTabs`, `DetailLayout`, `SettingsLayout`, `FormSection`, `FormCard`, `StickyFormBar`, `EmptyState` v2), data display (`DescriptionList`, `StatusOf` with `defineStatuses`, `UserCell`, `RelativeTime`, `CopyButton`, `Timeline`/`ActivityFeed`, `StatCard` with a sparkline), charts (0171), dialogs, DataTable v2 (0169), composite fields, hooks (`useHotkeys`, `useDebouncedValue`, `useMediaQuery`) and 13 shadcn primitives. Three rules shape it:
  - **Composite fields aren't registered on `useAppForm`.** `createFormHook`'s `fieldComponents` are imported by every page with a form, the login page included. The new fields (sortable lists, blocks, relations, slug, localized, the image gallery) bring dnd-kit, Query searches or Tiptap, so they are imported where they're used and rendered inside `form.AppField`; they read the field from context like the registered ones. `LocalizedField` is a `withFieldGroup` group (exported from `components/forms`).
  - **Dialogs that open on click are lazy.** The users and roles pages imported their form dialogs at module level, so every field on `useAppForm` came with the page (Task 34 measured 90–104 kB). They now `React.lazy` the dialogs: users 100.3 → 50.5 kB, roles 86.9 → 37.7 kB gzip on top of the root. The RBAC dialogs are `FormDialog`s.
  - **Confirms are `await confirm({ … })`.** `ConfirmProvider` is mounted once per shell (`AdminShell`, the `/dev` layout, Storybook's providers) and `useConfirm()` returns a promise of `true`/`false`. The per-page confirm state (`DeleteRequest`, `Confirming`, `Dialog`) and `ConfirmDialog` are gone; asking again while one is open answers the first with `false`.
- **Also:** `RelativeTime` renders from a `now` the server also used (`useSyncExternalStore` with that as the server snapshot), then one shared minute clock. `slugify` and `SLUG_PATTERN` moved to `src/lib/slug.ts` (Task 38 replaces the portfolio and RBAC copies). `/dev/examples` gained `components` and `fields`; its frame uses `FormCard` and `DescriptionList` (`Facts` is gone), list-extras uses the table's own CSV and views.
- **Why:** the plan's goal (features supply data, columns, fields and actions), without making every page pay for every component.
- **Trade-offs:** two ways to render a field (`field.TextField` vs `<SlugField />` inside `AppField`); the forms guide says which is which. Entry JS grew 1.7 kB gzip (236.3 → 238.0): two new routes in the route tree and longer preload lists of shared chunks, not kit code.
- **Alternatives considered:** registering everything (simplest call sites, heaviest pages); a second form hook for heavy fields (two `useAppForm`s to choose from); keeping `ConfirmDialog` controlled (every page re-implements the pending-request state).

## 0169: DataTable v2 runs on TanStack Table v9, in manual mode

- **What:** `DataTable` (same props: `DataTableColumn<Row>`, `tableId`, `rows`, `sort`, `bulkActions`) is built on `@tanstack/react-table` 9.3 (`useTable`, `tableFeatures`): column visibility (controlled from the preferences cookie), row selection (this page's rows only), column pinning (the first column and the checkboxes stay put on phones, by CSS `sticky`) and sorting state in manual mode (it only drives `aria-sort`; the header is still a `SearchLink`). New: `toolbar`/`activeFilters` slots and a button group with saved views (`savedViews`, localStorage per table), CSV (`exportName`, columns with `csv`) and the Columns menu (`DataTableColumnsMenu` merged in); `rowActions` returns `RowAction` data (`permission`, `destructive`, `separated`, `hidden`, `onSelect` or `render`), shown in the "…" menu and a non-modal right-click menu, the column omitted when no row has one; past 15 rows the table scrolls in a focusable frame under a sticky header (a bare `<table>`: `ui/table`'s own scroll wrapper would capture the sticky header).
- **Why v9:** it is the current major (9.3.1), its state is TanStack Store 0.11, the version the app already uses, and it works under the React Compiler (v8's `useReactTable` needed `"use no memo"`). Manual mode keeps the URL contract (0116) and server rendering: the table never sorts or pages in the browser.
- **Deviation from the plan:** pagination isn't registered with the table (`rowPaginationFeature`): rows are one server page and `Pagination` renders URL links, so the feature would hold state nothing reads.
- **Alternatives considered:** v8 (an older major and Compiler workarounds); keeping the hand-written table (selection, pinning and visibility logic duplicated, and no path to resizing or expansion: those are now a recipe, recipes.md).

## 0170: Sortable lists use `@dnd-kit/react`, pinned exactly, plus Alt + arrows

- **What:** `SortableList` (`components/forms/fields/sortable-list.tsx`) on `@dnd-kit/react` 0.5.1 and `@dnd-kit/dom` 0.5.1 (exact versions: pre-1.0, minors break, per 0119). Pointer and keyboard dragging come from its default sensors; the `Accessibility` plugin's announcements and instructions are Paraglide messages. Each handle also takes Alt + ↑/↓ to move one place, announced in a live region. `SortableListField`, `BlocksField`, `KeyValueField` and `ImageGalleryField` (which replaced the attachments field's native drag and drop and move buttons) use it.
- **Why:** `@dnd-kit/core` 6.3 and `@dnd-kit/sortable` 10 haven't had a release since December 2024; `@dnd-kit/react` is where development happens (0.5.1, October 2026), supports React 19, and its multi-list sortable is what the Kanban app (Task 41) needs. Alt + arrows is a one-key-press path that needs no drag mode, and it is deterministic in jsdom (the image gallery and list tests use it; Storybook covers the real browser).
- **Alternatives considered:** `@dnd-kit/core` + `sortable` (stable API, but unmaintained); move up/down buttons per item (two more buttons per row; the gallery had them); native HTML drag and drop (no keyboard, no touch).

## 0171: Charts: Recharts 3 loaded on demand into a fixed-size frame, with a data table for screen readers

- **What:** `components/charts`: `AreaChart`, `BarChart`, `DonutChart` render a `ChartFrame` (a fixed aspect ratio) that shows a skeleton on the server and until `React.lazy` has loaded the Recharts chunk (`ClientOnly` + `Suspense`), then the chart in the same box. The drawing is `aria-hidden` (`accessibilityLayer={false}`, the pie's `rootTabIndex={-1}`); a visually hidden `<table>` with the same numbers, captioned by `label`, is server-rendered. Values print with `formatNumber` (Devanagari digits in Nepali). `ui/chart.tsx` is shadcn's v3 chart without its injected `<style>` (colours are inline `--color-<key>` variables, `var(--chart-n)` by default) and with locale-aware numbers. `Sparkline` is plain SVG.
- **Why:** Recharts is about 150 kB gzip; no page should load it before it shows a chart, and a chart that sizes itself would shift the page (the review's CLS limit is 0.01). A table is the accessible form of a chart's numbers. A sparkline doesn't need a chart library.
- **Deviation from the plan:** `Sparkline` isn't a lazy Recharts wrapper (the plan listed it with the others): it renders on the server at its final size for nothing.
- **Trade-offs:** charts appear after hydration and a chunk load. Storybook's chart story preloads the chunk in a loader (under a full parallel run the first import outlasted the play function) and checks the mounted container, not Recharts' SVG (it needs a measured size, which a background test iframe may not have).

## 0172: Slugs are linked to their source, checked as you type, and a submit waits for async validation

- **What:** `SlugField` follows its source field (`from`, a dotted path) while linked: new records start linked, typing in the slug unlinks it, the link button re-links it. `slugValidators({ from, isAvailable })` puts a debounced async check on the AppField (`onChangeAsync`, re-run when the source changes through `onChangeListenTo`); Test CRUD's form uses it with a new `isTestCrudSlugFree` server function (`test-crud:read`, in the guard test; `isSlugFree` in the repository, tested on PGlite). The save still maps the unique violation to a field error. The shared `Form` now waits for validation to settle before calling `handleSubmit`.
- **Why the wait:** TanStack Form's `handleSubmit` returns without submitting on a first attempt while `canSubmit` is false, and `canSubmit` is false while any field validates (`isFieldsValidating` is true already during the debounce). A user who typed a title and pressed Create within the slug check's 400 ms got nothing: Storybook's Test CRUD story caught it under load, a jsdom test now covers it.
- **Alternatives considered:** checking on blur (the slug is usually never focused, as it follows the title); disabling Save while validating (the submit button stays enabled on purpose, so pressing it reveals every error; `SubmitButton`); `canSubmitWhenInvalid` (would submit invalid forms too).

## 0173: The CRUD standard: one shape, shared helpers on both sides, every section on it

- **What:** one way to build a feature, written once in `docs/guides/crud.md` and used by Test CRUD, users, roles, the permission matrix and the audit log (Task 38).
  - **Shape:** `features/<name>/` holds `search.ts` (URL contract), `schema.ts` (strict inputs, DTO schemas), `keys.ts`, `queries.ts` (queryOptions and mutationOptions), `columns.tsx`, `filters.tsx`, `labels.ts`, `commands.ts` and `components/` (list, form, detail, pending). Functions are `createServerFn → requirePermission, withServices → validator → one service call`; `server/<name>/` has the repository and the service. Routes are literal `createFileRoute` objects whose components come from the feature and read the URL with `getRouteApi`.
  - **Client helpers** (`src/lib/crud/`, `src/components/crud/`): `createCrudKeys`, `listSchema` (search, strict input, defaults, filter keys), `idSchema`, `isoDateTime()` (a `z.codec`: a row's Date to the wire's ISO string), `listSearch`, `listLoader`, `loadDetailOr404`, `titleHead`, `defineFilters` with chip specs (`textChip`, `choiceChip`, `eachChip`, `rangeChip`, `flagChip`), `CrudListPage`/`CrudListPending`, `useCrudMutation`, `useCrudForm` + `CrudForm` + `crudFormKey`, `NewButton`, `RecordLink`; also `QueryDialog` (a dialog that loads its record) and `availabilityValidators` (a debounced "is it free?" check).
  - **Server helpers** (`src/server/db/crud.ts`): `listPage`, `findOrThrow`/`notFound`, `updateVersioned` (the version in the UPDATE's WHERE, no separate lock), `uniqueViolation` (insert, then map the constraint to a field error), `isValueFree`, `uniqueSlug`, `withAudit` (the transaction and the audit rows the change reports). `withServices` (`src/middleware/services.ts`, server modules imported inside `.server()`) adds `context.db`, `context.actor` and `context.imageStore`; services take them as their first argument (`Services`, `src/server/services.ts`), so tests pass their own.
  - **RBAC:** one isomorphic `Actor` (`features/rbac/types.ts`) replaces the four copies; `canGrant` is the self-escalation rule on both sides; `useCan`/`<Can>` are the only UI checks; the matrix groups resources under the sidebar's groups; functions are named `listX`/`getX`/`createX`/`updateX`/`deleteX`/`setXStatus` with explicit return types.
  - **Behaviour that changed:** creates and edits of Test CRUD items are audited (supersedes 0132's scope: every change of admin data and content is), recording only the fields that changed (`changes()`); role names are unique by a case-insensitive index (`role_name_lower_unique`, migration `0010`) and emails by Better Auth's constraint, both mapped to field errors instead of checked first; a user's roles are saved against their version (`updatedAt`), so the roles dialog has a stale check and "Reload"; the invite form checks the address as you type; the delete confirm and the save, delete and failure toasts use shared messages (`crud_*`, `common_toast_failed`); the router has `defaultStructuralSharing`; the sidebar's sections are `linkOptions`.
  - **Removed duplicates:** the four `Actor` types, four `notFound`s, the role-key and portfolio slug copies (now `slugify(name, 40)` + `uniqueSlug`, `SLUG_PATTERN`), the two `day()` chip formatters (`dayValue`), `testCrudIdSchema`/`testCrudIdParamSchema` (`idSchema`), the hard-coded skeleton widths (from the columns), `refreshRbac` and the invalidation helpers (keys), the double row lock of a publish, the services the functions skipped.
- **Numbers (wc -l):**
  - Test CRUD's admin code (features, functions, server, admin routes; the public reads included both times): 1,895 → 1,462 lines (−23%). The shared code it now uses is 1,191 lines (`src/lib/crud`, `src/components/crud`, `server/db/crud.ts`, the services middleware and module, `QueryDialog`, `availabilityValidators`, `localizedValue`), written once for every section.
  - The roles, users and audit routes: 495 → 91 lines (their UI moved to `features/*/components`).
  - Every page's JavaScript: 238.0 → 232.5 kB gzip (the admin pages no longer pull Test CRUD's TanStack DB collection).
- **Deviation:** the plan asked for about 40% less Test CRUD code. It came out at 23%: the reference keeps its public pages, image gallery, masked dialog and analytics events, its filters and columns are its own, and creates and edits gained audit rows. The repetitive half (list page wiring, filter chips, mutations, form plumbing, routes, server boilerplate) is what shrank; the rest is the feature.
- **Choices:**
  - **Client helpers are split by what they need:** pure ones in `src/lib/crud/`, React ones in `src/components/crud/` (the plan put both in `lib`), and the route helpers in `src/lib/crud/route.ts`, kept out of components by Biome (it needs the Start runtime for the 404 status).
  - **`listLoader(route, options)`, not `loader: listLoader(options)`:** a non-inline loader is typed before the route's loader deps are, and its deps came out as `{}`.
  - **DTO schemas over types:** `dto.parse(row)` checks what leaves the server and picks the fields; a few parses per page cost nothing measurable.
  - **Reload by key:** "Reload" refetches the record's query, and its new `updatedAt` re-keys the form (`crudFormKey`); dialogs read their record from the list's cache by id. One way instead of Test CRUD's remount and roles' `form.reset()`.
- **Alternatives considered:** a generic `<ResourcePage resource={…}>` that renders everything from a config (hides too much: every feature differs in actions, dialogs and fields); keeping the four write styles and documenting them (the next six features would copy whichever they found first).

## 0174: Admin CRUD writes use Query mutations; TanStack DB is for client-first apps

*Supersedes 0068 and 0064's "edit with instant feedback" row. Superseded by 0294: the optimistic half moved to TanStack DB, with one collection per list instead of the one per page this entry removed.*

- **What:** admin writes go through `useCrudMutation` (Query's `useMutation` over the feature's `mutationOptions`): optimistic updates patch every cached page of the list (`queryClient.getQueriesData({ queryKey: keys.lists() })`) and roll back from the snapshot; after the write, the feature's keys are invalidated. Test CRUD's per-page TanStack DB collections and their LRU (`features/test-crud/collection.ts`) are gone. TanStack DB stays for `/dev/examples/optimistic` and the apps (Kanban, Habits, Notes; Task 41), where live queries over client state and optimistic transactions are the point.
- **Why:** an admin list is a server-paginated, server-sorted window: the collection held one page, needed a descriptor per search (and a cap on how many), and every feature would have repeated it. Query's cache already holds every page, so one helper patches them all and rolls back. The permission matrix's hand-written `onMutate` became the same helper.
- **Trade-offs:** no live queries in the admin (nothing there needs them); the DB runtime's 100.6 kB still loads with every page until Task 41 moves its provider (0066).
- **Alternatives considered:** keeping collections for admin lists (one per page and search, rebuilt as the URL changes); optimistic updates by hand per feature (what roles and the matrix did).

## 0175: `pnpm new:feature` v2: the standard's shape, `--public` and `--localized`, and a clean tree

*Supersedes 0141.*

- **What:** `scripts/new-feature.ts` (TypeScript, run by Node) writes a feature in 0173's shape from `scripts/templates/feature/` (28 templates): the table and migration, search/schema/keys/queries/columns/filters/commands, list, form, detail and pending components, functions on `withServices`, an audited repository and service, thin routes, messages, stories and mocks, a PGlite test. Shared lists get entries at their `// @new-feature:<slot>` lines (new slots: `commands`, `sitemap`, `indexable`, `content-titled`, `unguarded-functions`); imports go at the top of the file and Biome sorts them.
  - `--public`: a slug (with the as-you-type check) and a "published" switch; public list and detail pages under `_public` with `listSeo()`/`seo()`, unguarded read functions on `withPublicServices` (declared in the guard test), sitemap entries from the database (`SITEMAP_SOURCES`), route-SEO test entries.
  - `--localized`: the title and notes are `{ en, ne }` jsonb columns, `LocalizedField` in the form, searched in both languages and shown with `localizedValue()`.
  - Templates use `{{#flag}}…{{/flag}}` and `{{^flag}}…{{/flag}}` sections; `*.public.tpl` files exist only with `--public`.
- **Safety:** it refuses to run with uncommitted changes to tracked files; any failure runs `git checkout -- .` and `git clean` on the files it created (and drizzle's new migration), so a half-generated feature never stays.
- **Checked:** in a scratch worktree, `pnpm new:feature ci-pages --public --localized` then typecheck, check, knip, test (664 tests), test:storybook (364), i18n:check, the migration check and the full e2e review (735 passed, the generated admin and public pages included). CI's template job generates a plain feature and a `--public --localized` one after `strip-demo`, committing in between.
- **Why:** the generator now emits the standard, so the six apps and every new project start from it; the flags cover the two variants the portfolio needs (public pages, bilingual content). The clean-tree rule is what makes the rollback safe.
- **Alternatives considered:** separate templates per flag combination (four copies to keep in step); a template engine dependency (sections are a 15-line function).

## 0176: The portfolio's content lives in the database, edited in the admin, read through public server functions

*Supersedes 0106.*

- **What:** Task 39 moves the portfolio from typed fixtures to tables (`src/server/db/schema/portfolio.ts`, migration `0011_portfolio`): `portfolio_profile` (one row, id `profile`), `portfolio_project`, `portfolio_post`, `portfolio_experience`, `portfolio_skill`, `portfolio_process_step`, `portfolio_testimonial` and `portfolio_contact_message`.
  - **Columns:** localized fields are `{ en, ne }` jsonb (`localizedText()` in `schema/columns.ts`: one column per field, so a third language needs no migration); structured content (case-study blocks, metrics, links, principles) is jsonb written only after the same Zod schema the admin form uses (`features/portfolio/schema.ts`). Blocks carry an `id` and a `type` (what `BlocksField` needs); architecture edges are `{ from, to }`. Journal bodies are rich-text HTML per language, sanitized on the way in and out.
  - **Admin** (`/admin/portfolio/*`, sidebar group "Portfolio"): the profile (one form in a `SettingsLayout`), projects and journal on the CRUD standard (0173: list, form, publish, preview), projects reordered in a dialog, the four ordered sections on one `OrderedSection` page with a sheet each, the contact inbox. Permissions `portfolio:read|write|publish`, `messages:read|manage`, `media:read|write`; a save may change a status only with `portfolio:publish` (the services check it; a new record must then be a draft). Reordering keeps `updatedAt`, so it never makes an open edit stale. Every change is audited.
  - **Public reads:** `src/functions/portfolio-public.ts` (unguarded, declared in the guard test) calls `src/server/portfolio/public.ts`: published rows only, one call per page (`getHome` returns the whole story), the locale as an input. `?preview=1` asks for drafts; the handler grants it only when the session holds `portfolio:read` (the pages never look the session up otherwise, 0161), and such pages are noindex. The sitemap reads the published slugs.
  - **Seeding:** the fixtures moved to `scripts/lib/portfolio-data/`; `scripts/lib/portfolio-seed.ts` (plain SQL, idempotent and never destructive: it writes nothing once a profile exists) runs from `pnpm db:seed-portfolio`, `db:seed-demo`, the e2e harness and `dev:local`/`setup:local` (on every start, so a database that predates the tables gets content), so `/` is never empty.
  - **Contact form:** honeypot, Turnstile when configured, a database rate limit keyed by a keyed hash of the IP (3 per 10 minutes); the message is saved for the inbox, then emailed to the profile's address (`contact-message` template, in the site's base locale); a failed email is logged, not shown.
- **Why:** the owner edits the portfolio without a deploy, in both languages, with the same kit, permissions, audit and tests as every other section; publishing shows on `/` at once (no server cache: on Vercel a cache cleared on write would reach one instance only).
- **Notes:** the locale is an explicit input although server functions already receive the page's locale in a header (0022): it is part of the Query key anyway, and a read can't silently use another language. Only projects are reordered by hand; posts are chronological. The projects list has no year filter (there is no single-number filter control, and the list is short).
- **Alternatives considered:** keeping the `PortfolioSource` port with a database adapter (an extra layer once there is one source); one column per language (a migration per language, twice the columns); a CMS (another service to run, and the content would leave the template's audit and permissions).

## 0177: A media library: items reference library attachments by id; alt text in both languages

- **What:** `/admin/media` holds the portfolio's images and PDFs. Uploads use the existing direct-to-Cloudinary flow (0098) with the `media` scope, whose rules (`UPLOAD_RULES` in `features/attachments/constants.ts`) add PDFs, need `media:write` on top of `attachments:upload`, and record the verified upload straight into the library (entity type `media`: never pending, never cleaned up after a day). Portfolio records reference library items by id (`cover_id`, `portrait_id`… as foreign keys with `on delete restrict`; the project gallery as a `uuid[]`); a save locks them `FOR SHARE` and refuses an unknown or removed id on its form field. An item can be deleted only while nothing uses it: the delete locks it `FOR UPDATE`, checks every reference, and otherwise refuses with the first user's name.
  - **Alt text** moved to `{ en, ne }` jsonb (the migration keeps the old text as English). `CloudImage` shows the reader's language and marks an English fallback `lang="en"`; `ImageGalleryField` edits both. In the library the alt text belongs to the item and shows wherever it is used.
  - **Picking:** `MediaField` (features/media) is the form field for library items: "Choose from the library" opens a lazily loaded picker that searches, selects and uploads. `ImageGalleryField` stays for item-owned images (Test CRUD).
  - `ImageAsset` gained `format` and `url` (the original file: a PDF to open).
- **Why:** one image can serve several records (a portrait as the social image too) and be described once; a project's images outlive its edits; "used by" is what the owner needs to see before deleting.
- **Deviation from the plan:** the plan said `ImageGalleryField` picks from the library. Owned and shared images behave differently (who edits the alt text, whether removing deletes the file), so the library got its own field instead of a mode switch in the owned one.
- **Alternatives considered:** a usage join table for every attachment (a rewrite of Test CRUD's owned images for no gain there); copying a library image into each record (the alt text would drift); letting a delete orphan references (pages with broken images).

## 0178: Missing Nepali falls back to English, marked `lang="en"` on the record or block

- **What:** `resolveLocalized(value, locale)` (now in `src/lib/i18n/localized.ts`) shows English where a Nepali text is empty, and adds `lang: "en"` to an object none of whose own localized texts is in the page's language (a record or a block not translated yet). Components put it on the element that renders that object (`<article lang={project.lang}>`, a chapter, a testimonial). A partly translated object stays unmarked. `localized(schema)` is the Zod shape (Nepali may be empty); `isFallback` tells it for one value.
- **Why:** screen readers choose their voice and pronunciation by `lang`, and hyphenation follows it. A whole untranslated record is the common case (a new project typed in English first), and marking it needs no change to every string-rendering component.
- **Alternatives considered:** marking each string (a branded string type, or objects instead of strings, would touch every component); marking an object as soon as any text fell back (its translated texts would then be read with the English voice).

## 0179: The portfolio is "Himal": the Himalaya from Kathmandu, printed in altitude layers, in fields of colour

*Supersedes 0110 (Dhaka) and the look of 0108; 0108's scoping rule stands, renamed.*

- **What:**
  - **Idea:** the Himalaya seen from Kathmandu is the site's one picture. The hero is a range of generated mountains printed as stacked sheets, one per altitude, like a multi-block woodblock print (0180). Its sky follows the hour in Kathmandu (0182). The owner's name runs margin to margin under it.
  - **Tokens:** `src/styles/himal.css`, scoped under `.himal` with `hm-` utilities (the `_site` layout sets the class).
    - Semantic tokens: `--hm-ground`, `--hm-ground-2`, `--hm-ink`, `--hm-muted`, `--hm-accent`, `--hm-action`, `--hm-on-action`, `--hm-focus`.
    - Fields (`hm-field-snow-2`, `ridge`, `pine`, `night`, `rhodo`) reassign them for a section. Neighbouring sections never share a field.
    - The altitude ramp (`--hm-alt-0` … `8`) runs pine → rock blue → snow, like a relief map's tints and Nepal's own belts.
    - Rhododendron red marks what can be acted on (the primary button, a link's hover underline, focus, form errors) and the contact field, which the owner chose. Active states, selection, quote marks and the reading line use ink: the finish review found red spread onto them, and a serif with red everywhere is the look this direction refuses.
    - Dark mode is night on the ridge.
  - **Contrast:** `tests/unit/himal-tokens.test.ts` checks ink, muted and accent on every field's ground and surface step, the buttons, and the text set on the art (strata, sky labels), in both themes.
  - **Composition:** taste-skill's direction "The name as a monument" (seed 426837719) and its section layouts, adapted:
    - big project names beside a sticky preview;
    - name columns for skills;
    - switchback lines for the process;
    - quiet figure lines;
    - a lead quote with corner quotes;
    - a journal line-up;
    - the email as display type;
    - the name at full width in the footer.
  - **House rules:** taste-skill's (no eyebrows, rules, cards, shadows, gradients or index numbers), applied site-wide.
  - **Social image:** a page without its own image (a project's Cloudinary cover, the profile's social image) shares `public/himal/og.png` (`himalOgImage`, `lib/og-image.ts`): the range at dawn with the name, rendered once at 1200 × 630 from the art. The app's `public/og-default.png` stays the template's, outside the portfolio layer.
  - **Process:** impeccable's (`PRODUCT.md`, the surface brief's direction contract with roll `seed:b3d9cd8a084181f1`, the finish review, `DESIGN.md`).
- **Why:**
  - **The first written plan failed its own history:** a Fraunces serif on cream "snow paper" with a red accent, and prayer-flag markers. 0110 had already rejected the serif as house style and the flags as religious symbols, and that combination is the most common look of generated pages.
  - **Where Himal comes from:** the owner chose Himalayan topography; this keeps it but draws it in filled layers, not contour hairlines (0110's "common on developer portfolios").
  - **Fields of colour instead of cards** give each section its own place without dividers.
- **Alternatives considered:**
  - A lokta-paper woodblock world: impeccable's roll assigned it. The owner chose Himal, and the roll's layered print and print-on-load ritual were kept.
  - Kathmandu's bilingual painted signboards.
  - A plain conventional portfolio.

## 0180: The generated mountains: seeded peaks, marching squares, stacked sheets, the same markup everywhere

- **What:**
  - **Pipeline** (`features/portfolio/lib/terrain/`):
    1. A height field of seeded peaks: rounded pyramids with concave slopes, domain-warped and roughened by ridged simplex noise, with saddles and a foothill band. Each cover motif is a landform.
    2. Marching squares at 7–9 levels on a grid framed by "sea", so every contour closes into a ring.
    3. Each level's region is drawn as one even-odd path, smoothed through its midpoints and rounded to whole units.
    4. Each level is lifted a step above the one below and filled flat in its altitude colour. Above a snow line (the top 38% of the levels) the colours are the ramp's two snows, so every summit that clears it carries snow.
    5. The hero's plan is drawn wider than its frame (`bleed`), so the low land closes out of view and runs off both edges. Sides longer than 64 units are split before smoothing, or a straight edge's corner rounded across half the drawing.
  - **Rendering:**
    - `Relief` renders inline SVG, `aria-hidden`, coloured by tokens.
    - The hero splits its sheets into three stacked SVGs so motion can move bands of altitude on the compositor.
    - `PanoramaBoard` draws `/work`'s board with the same engine (`reliefOf` over a field of its own): a crest with one summit per project and a leader line from each name to the highest sheet drawn there.
    - `cachedRelief` keeps the last 64 reliefs.
- **Why:**
  - **No hydration mismatch:** noise and heights use only +, −, ×, ÷, floor and sqrt, exact in every engine, and the output is rounded, so the server and every browser print the same `d`.
  - **Bounded markup:** tests hold the hero under 35 kB and a cover under 8 kB, and check that every ring closes.
  - **No layout shift:** frames have fixed sizes or aspect ratios.
- **Alternatives considered:**
  - Hairline contour lines: the cliché 0110 named.
  - Side-view silhouettes only: they lose the map that rises.
  - Canvas or WebGL: no server render, more JavaScript.

## 0181: Portfolio motion stays CSS, plus a 1 kB pointer drift (no Motion library)

*Extends 0109.*

- **What:**
  - The map rises on load: each of the hero's three bands of altitude starts lowered to the flat map and lifts into relief (`hm-lift`, transform only, the low land first). The first version clipped and moved each sheet inside the SVG, which repaints the drawing every frame: 720 ms of blocking time on the home page under Lighthouse's applied mobile throttling, against 180 ms on `/login`.
  - Scrolling past the hero spreads the three bands of altitude apart (`animation-timeline: scroll(root)`).
  - `art/drift.ts`, loaded after hydration on fine pointers only, sets `--hm-px`/`--hm-py` so the bands move by depth with the cursor. It pauses while the hero is offscreen.
  - Section parts rise into view with `clip-path` and transform (`hm-reveal`, staggered by `--hm-i`). Archival pictures settle from a slight zoom.
  - The work index's preview swaps on hover and focus. Mountains morph from the index to the case study (`viewTransition`, `view-transition-class: hm-frame`). Articles draw a reading line.
  - Everything sits under `prefers-reduced-motion: no-preference` and `@supports`. Only transform, translate, clip-path and colour move.
- **Why:** the plan allowed the Motion library, but CSS covers every effect here, and Lighthouse mobile ≥ 95 leaves no room for tens of kB of animation code. Opacity fades stay out (0109: axe measured half-faded text).

## 0182: "Kathmandu at this hour": the sky from the sun's real position, hydrated from the server's read time

- **What:**
  - **Sky:** `lib/daylight.ts` (place constant `HOME`: Asia/Kathmandu, 27.7172° N 85.324° E) computes the sun's elevation and azimuth with NOAA's algorithm, and sunrise and sunset (within 2 minutes of the published times, tested).
    - Its phases: night, dawn, day, dusk. Dawn and dusk give the summits alpenglow.
    - The sun shows near the edge it rises or sets on, the view facing north. At noon it is behind the viewer.
  - **Server render:** the public profile read carries `generatedAt`. The server draws that moment, and hydration uses it.
  - **Browser:** `useMinuteClock` (`src/hooks/use-minute-clock.ts`, extracted from `RelativeTime`) takes over.
  - **Time line:** `HomeTime` writes the Kathmandu time. Only in the browser does it add the gap to the visitor's clock ("4 h 45 min ahead of you"), in a line reserved for it.
- **Why:** the one live thing taste-skill asks for, made from the subject: a remote client learns when the owner is awake. It works without JavaScript, can't mismatch on hydration, and never moves the layout.

## 0183: Archival pictures: public domain, credited, printed in the page's two inks

- **What:** five public-domain pictures from Wikimedia Commons, found with taste-skill's assets tool:
  - Vittorio Sella's Kangchen Glacier panorama (1899);
  - Sella's "Below the Jonsong La" (1899);
  - Kangchenjunga at first light (Round Kangchenjunga, 1903);
  - Kathmandu and the Tundikhel (about 1920);
  - Perceval Landon's Map of the Valley (1928).
  - **Preparation:** the books' printed captions were cropped off, the pictures greyed and saved as WebP at two widths in `public/himal/` (33–245 kB; the large map is the heaviest).
  - **Registry:** `lib/archive.ts` holds them, with alt text and captions in both languages, and the credits print in the footer.
  - **Display:** `ArchivalFigure` frames them at a fixed shape, lazy, in a CSS duotone. The field sets the inks: the map is printed in rhododendron on the contact field.
  - **Provenance:** each file's origin (creator, date, licence, Commons page) is also written beside it (`<file>.webp.json`, impeccable's `embed-prompt`), and `og.png` carries how it was made; `embed-prompt --scan public/himal` lists any picture without one.
  - **Left out:** a 1921 Everest plate (its photographer may still be in copyright in the UK) and a plate of people.
- **Why:** pages with real pictures read as finished (taste-skill's study), and these show the world the site is about. Captions say what each one is, and none is presented as the owner's work.

## 0184: Eczar for display in both scripts, preloaded, with measured fallbacks per weight

*Replaces 0110's type.*

- **What:**
  - **Faces:** Eczar Variable (wght 400–800) sets display type in Latin and Devanagari; the app's Inter and Noto Sans Devanagari set the text.
  - **Preloads:** the `_site` layout preloads Eczar Latin (25.8 kB) and Inter, and on Nepali pages both Devanagari files (Eczar 85.8 kB). All are under the 150 kB budget, so `scripts/check-bundle.ts` has no font exemption left. The Anek packages are removed.
  - **Fallbacks:** "Eczar Fallback" (Times New Roman, or Liberation Serif on Linux with the same metrics) and "Eczar Devanagari Fallback" (Nirmala UI), one face per weight range, with `size-adjust` and ascent/descent measured in Chrome.
  - **Fitting the name:** the hero name and the contact email are sized to their container from their length (`lib/fit.ts`), with no measuring script. Latin sums Eczar 700's advance widths, measured in Chrome (kerning only narrows, so a name fills 97–99% and never overflows). Devanagari, whose conjuncts make per-letter widths meaningless, counts letters, half forms and spacing signs by Unicode category, times a measured factor.
  - **Nepali display:** no negative tracking (it breaks conjuncts) and leading ≥ 1.2.
  - **Metric overrides:** the Eczar faces are declared in `himal.css` (Fontsource's files, its unicode ranges) with `ascent-override` and `descent-override` of 0.88/0.24 em (Latin) and 1.0/0.36 em (Devanagari). Eczar ships 1.14/0.63 em, and at display sizes the text's hit box reached half an em past the line, so a big mailto link caught clicks on the sentence above it; the taste inspector reported it as covered text.
- **Why:** one family for both scripts, as 0110 argued, in a face built for display in both. Impeccable flags Fraunces as a default every generated page uses.

## 0185: Guest sessions: Better Auth's anonymous plugin, no permissions, refused everywhere an account is needed

*Extends 0112 (one more endpoint off over HTTP) and 0045 (a stricter rate limit).*

- **What:**
  - Visitors try the showcase apps without an account: "Try it" calls `signIn.anonymous()` (the `anonymous` plugin, after `twoFactor` in the plugin list). A guest is a user row with `is_anonymous` true, the name "Guest" and a placeholder address (`…@anonymous.placeholder.invalid`); `pnpm auth:schema` added only that column (migration `0012_guests_kanban`).
  - `Session.isAnonymous` is set by `getServerSession`. `permissionsForUser` returns nothing for a guest, so the baseline `user` role never reaches one and `canEnterAdmin` is false.
  - **Refused, server side:** `requireUserMiddleware` answers UNAUTHORIZED to a guest, so every account function (sessions, password, two-factor, the dashboard, every `requirePermission`) refuses them; the apps use `requireAppUser` (`src/middleware/apps.ts`), which lets them in. `/api/account/export` answers 401. A Better Auth `hooks.before` (`refuseGuestPaths`) refuses a guest on the account-changing endpoints (`GUEST_REFUSED_PATHS`: the owner-only list of 0134 plus `/send-verification-email`, with two-factor's sign-in steps left open), and refuses `/sign-in/anonymous` to someone already signed in (it would replace their session). `/delete-anonymous-user` is in `disabledPaths`.
  - **Pages:** `_authed` sends a guest to `/upgrade` (sign up or sign in to keep the data); `_auth` treats a guest as signed out, so `/register` and `/login` open for them.
  - **Elsewhere:** `sendEmail` refuses any `.invalid` address; `ObservabilitySync` never identifies a guest to PostHog or Sentry; `/admin/users`, the role counts and the dashboard leave guests out (`isAccount`).
  - **Rate limit:** `/sign-in/anonymous` allows 5 per hour per client IP (each one is a user row). Turnstile isn't wired on it: the button would need a widget on every landing, and the limit plus the weekly cleanup bound the cost.
- **Why core, not the apps layer:** the plugin's column lives in the Better Auth–generated schema, and the guards sit in the auth middleware and the session type. With the apps stripped nothing starts a guest session; the endpoint stays, rate limited and cleaned up, and removing the plugin is one line (docs/guides/apps.md).
- **Alternatives considered:** a demo account shared by every visitor (everyone sees everyone's boards); data in localStorage (no server rendering, nothing to keep on sign-up); a guest role with an empty permission set (one role assignment away from holding something).

## 0186: Guest data: sample rows on start, moved to the account on sign-up or sign-in, deleted after 7 days

*Extends 0129 (deletion) and 0132 (what is audited).*

- **What:**
  - **Start:** an after hook on `/sign-in/anonymous` (`startGuest`) seeds every app's sample rows in the guest's language (`GUEST_DATA`, `src/server/guests/data.ts`, filled from the server apps registry) and sets the `guest_claim` cookie: the guest's id with an HMAC-SHA256 of it under `BETTER_AUTH_SECRET`, httpOnly, SameSite Lax, 7 days.
  - **Claim:** `claimGuest(db, guestId, userId)` moves every owner's rows and the guest's uploads to the account and deletes the guest, in one transaction; it does nothing unless `guestId` is still a guest and `userId` an account, so it is idempotent. It runs from the plugin's `onLinkAccount` (a sign-up verified in the same browser, any sign-in that sets a session in one step, Google) with `disableDeleteAnonymousUser` (the claim deletes the guest itself, after moving the rows), and from `claimGuestData` (`src/functions/guests.ts`), which reads the cookie. That fallback runs after every sign-in (`useAuthNavigation.afterSignIn`, two-factor included) and on the verify-email landing, because a password sign-in that stops for two-factor deletes the guest's session cookie before the plugin's hook looks, and `/two-factor/verify-totp` isn't one of the paths the hook matches.
  - Quotas don't apply to a claim: nothing a guest made is lost, though the account may have to delete some before adding more.
  - **No publishing by guests:** an app's service checks `user.isGuest` before anything public (short links, published forms, shared notes: Tasks 42 and 44), so the owner's domain can't serve a stranger's phishing page.
  - **Never audited:** app rows are users' own data, not admin actions; 0132's log stays the admin's.
  - **Cleanup:** `GET /api/cron/guests` (a Nitro route, daily in `vercel.json`, bearer `CRON_SECRET`) deletes guests created more than 7 days ago in batches of 200. Their app rows go by cascade (every app table's `owner_id`); their uploads are marked removed in the same transaction, then deleted from Cloudinary through the attachments service, and what Cloudinary refuses stays queued for the attachments cleanup. The plugin's own delete would skip both, which is why it is off (0185).
- **Why:** trying an app should cost nothing, and keeping what you made should cost one form. The cookie fallback is what makes the two-factor and verify-later paths keep the data.
- **Verified:** e2e `apps.spec.ts`: a guest moves a card with the keyboard, signs up, verifies and finds the board; another signs in to an account with two-factor and finds it; a guest can't enter the admin area or change an account. PGlite tests cover the claim, its idempotency and rollback, and the cleanup.
- **Alternatives considered:** claiming in `databaseHooks.session.create` (it fires for the guest's own session too, and has no cookie to read); a claim token in the verification URL (Better Auth builds that URL; the cookie needs no change to it).

## 0187: The showcase apps: a registry in two halves, an `_apps` frame, every row owned

- **What:**
  - **Registry:** `src/features/apps/registry.ts` (slug, name, tagline, description, icon, usage labels; it drives `/apps`, the app switcher, the sitemap and `/admin/apps`) and `src/server/apps/registry.ts` (each app's `seedGuestData`, `claim` and `usage`). The plan's single registry would have put server code in the browser's.
  - **Frame:** the pathless `_apps` layout (`AppsLayout`): the app header (brand, app switcher, a link to the app's case study, language, theme, the user menu or "Log in"), the guest banner, `ConfirmProvider` and `DbScope` (0189). Pages are private unless they say otherwise; `/apps` and each app's landing (`/apps/<slug>`) are indexable and in the sitemap. A landing explains the app with "Try it" for a visitor and becomes the app for anyone with a session.
  - **Case study link:** a published portfolio project whose "App" field names the app (Task 39's `appSlug`); the case study page links to the live app the same way. The plan's `projectSlug` in the registry would have been a second source of truth.
  - **Ownership:** every app table has `owner_id text not null references user(id) on delete cascade`; repositories take the owner and add `ownedBy(table, userId)` to every query, so another user's row is "not found", never "forbidden". App functions run `requireAppUser` then `withAppServices` (`context.db` and `context.user: { id, isGuest }`); no permission is involved, and the guard test checks that order for every file in `src/functions/apps/`.
  - **Admin:** `/admin/apps` (group "Apps", permission `apps:read`): guests alive now, the accounts and guests with data in each app (a stacked bar chart), rows per app. Counts only.
  - **strip-demo:** the `apps` layer is its routes, features, functions, server code, middleware, the Kanban schema, `src/lib/fractional-index.ts` and their tests, plus marked lines elsewhere (sections, permissions, labels, sitemap, schema index, guard test, e2e pages and harness, the case study's link). Guest sessions stay with the core (0185).
- **Why:** the apps hold real people's data on a portfolio's domain; scoping by owner in one helper is what lets "user A can't read or move user B's cards" be tested once per repository.

## 0188: Kanban: fractional positions, moves by pointer or keyboard, optimistic in TanStack DB

- **What:**
  - **Tables:** `kanban_board`, `kanban_column` (board, name, position), `kanban_card` (board, column, title, description, labels `text[]`, `due_on` date, checklist jsonb, position), each with `owner_id` and timestamps.
  - **Order:** positions are fractional order keys (`src/lib/fractional-index.ts`, rocicorp's algorithm, CC0, unit-tested with 2,000 random inserts), so a move writes one row. Keys compare by code unit: `collate "C"` in SQL, plain `<` in JavaScript (`boardLayout` sorts; a DB `orderBy` would need `stringSort: "lexical"`). The browser computes the key (`moves.ts`, the same code for pointer and keys) and the server checks its form (`isOrderKey`).
  - **Board:** dnd-kit (0170's pinned packages): cards are sortables grouped by column, columns are sortables that also accept cards (so an empty column takes one), committed on drop. From a handle: Space, arrows, Space (dnd-kit's keyboard sensor), or Alt + arrows at once (a card up or down its column or into the next column, a column left or right). Every move is announced in the page's language. On narrow screens the board scrolls sideways in a focusable, labelled region.
  - **Writes:** columns and cards are TanStack DB query collections over the board query (`select`), so they start from the server-rendered rows; a change shows at once, the handler saves it, then refetches the board explicitly and returns `{ refetch: false }` (the automatic refetch is deprecated and logs a warning). A refused save rolls the row back, with a toast. Ids are made in the browser, so the optimistic row and the saved one share a key. The board list and board names use Query mutations.
  - **Quotas:** 20 boards and 500 cards per user, 12 columns per board, checked by the service (CONFLICT, with a localized message).
  - **Guest seed:** "Getting started": To do, Doing, Done, and five cards that explain the board (labels, a checklist, the keyboard).
- **Why:** one-row moves keep a drag cheap and never renumber a column; computing the key where the move happens lets the optimistic row and the saved row agree.
- **Alternatives considered:** integer positions with renumbering (a move writes a column's worth of rows); `@dnd-kit/helpers`' `move()` in `onDragOver` (state changes mid-drag; optimistic sorting already shows the drag); the server computing keys from neighbours (the optimistic position would differ from the saved one).

## 0189: TanStack DB loads only with the pages that use it

*Supersedes 0066.*

- **What:** `routerWithDbClient` and `@tanstack/react-router-with-db` are gone. `dbClientFor(queryClient)` (`src/lib/tanstack-db.ts`) makes one DbClient per QueryClient (so per request on the server), and `<DbScope>` (`src/components/layout/db-scope.tsx`) provides it to the pages below it: the `_apps` layout and `/dev/examples/optimistic`. On the server it turns on DB's cleanup and runs it once the router has finished rendering, as the official integration does.
- **How the first paint is server-rendered without DB's stream:** the loader fills the Query cache (`ensureQuery`), the collections read that query (`select`), and the page uses `useLiveSuspenseQuery`. On the server the live query resolves from the cache inside the render (measured: 37 ms, no fetch); in the browser the same rows come from the dehydrated Query cache, and the suspended boundary keeps the server's HTML until they do. Nothing DB-specific is streamed.
- **Numbers:** every page's JavaScript went from 338.5 kB gzip (237.9 entry + 100.6 DB) to 245.6 kB. The entry line itself grew because TanStack Query's core, which the old `tanstack-db` chunk group had absorbed, is back in it; that group is removed, the entry budget is 250 kB, and `scripts/check-bundle.ts` fails if DB's code is ever preloaded by every page (`NOT_IN_ENTRY`). The Kanban board page adds 157.8 kB on top of the root (DB, dnd-kit, the board).
- **Found on the way:** the optimistic example's loader imported `OPTIMISTIC_SEARCH` from its collection module, which put DB in every page's JavaScript as soon as the router stopped doing so; the constant moved to `queries.ts`.
- **Alternatives considered:** keeping the router integration (100.6 kB on every page for two pages that use it); dehydrating DB state into loader data with `HydrationBoundary` (more moving parts for the same first paint).

## 0190: Notes: full-text search with the `simple` configuration, app uploads, revocable share links

- **What:**
  - **Table:** `note` (title, sanitized rich-text `body`, its visible text `body_text`, `tags text[]`, `pinned`, `archived`, `share_token` unique and nullable, timestamps, `owner_id`). Images are attachments with `entity_type` "note" (at most 8; the first is the card's cover).
  - **Search:** a stored generated column `search tsvector` holds the title (weight A) and body text (B) with the `simple` configuration, behind a GIN index, queried with `websearch_to_tsquery('simple', q)` and ranked by `ts_rank` (quoted phrases, `-word`, `or`; any text is valid input). `simple` doesn't stem, so English and Nepali words match as written: Postgres has no Nepali stemmer, and an English one would mangle Devanagari. Checked in PGlite: Devanagari words with vowel signs stay whole tokens. `body_text` comes from `richTextToText` (one line per block, entities decoded) and is also the list's excerpt.
  - **List:** a TanStack DB collection over the list query (0189): new notes, pin, archive and delete are optimistic and roll back with a toast. Search runs on the server and returns ranked ids; the page shows those rows of the collection, so a search never refetches the notes. The search box is the shared `FilterBar` (search as you type, a GET form without JavaScript); the archive and a tag are links.
  - **Editor:** `useCrudForm` with the stale-version check (two tabs can't silently overwrite each other), `RichTextField`, tags, `ImageGalleryField`.
  - **Uploads for app users:** guests hold no `attachments:upload`, so `ImageGalleryField` and `uploadImage` take an `UploadTransport` (sign, confirm, discard, settings, and the permission to check, `null` for none). Notes passes its own functions, behind `requireAppUser`, on the new `notes` upload scope, with 30 signed uploads per user per hour. The admin's transport is the default, so nothing else changed. `withAppServices` adds `context.imageStore`.
  - **Sharing:** accounts only (a guest's note can't become public, 0186). The token is 144 random bits in base64url. Sharing while already shared returns the same token, revoking clears it, and sharing after a revoke makes a new one, so an old link never comes back. `/apps/notes/s/$token` (the unguarded `getSharedNote`, declared in the guard test) shows the title, body and images, never the owner or the tags. It is `noindex` in the head and in an `X-Robots-Tag` header, set by a route request middleware (`src/middleware/robots.ts`).
  - **Quotas:** 500 notes per user.
- **Why:** search in the database keeps one source of truth and works the same for both of the site's languages; a random token instead of the note's id keeps "stop sharing" meaningful.
- **Alternatives considered:** client-side search over the collection (no ranking, and every body in the browser); an `english` configuration (stems English, breaks Nepali); `pg_trgm` similarity (fuzzy, but no phrases or exclusions, and an extension to install); a permission for app uploads (guests would need a role, which 0185 rules out).

## 0191: Links: a redirect route with request middleware, clicks without IPs, moderation

- **What:**
  - **Tables:** `link` (slug unique across everyone, target, title, `active` (the owner's switch), `expires_at`, `blocked_at` (a moderator's), timestamps, `owner_id`) and `link_click` (link, `at`, `referrer_host`, `country`, `device`, `owner_id`). No IP and no user agent are stored: only the referrer's host without `www.`, Vercel's `x-vercel-ip-country` when it is two letters, and a device class (desktop, mobile, tablet, bot) derived from the User-Agent.
  - **Rules:** slugs are `[a-z0-9-]{3,32}` and not in a reserved list (words that read like this site's pages or an official notice); left empty, the slug is 7 random characters without look-alikes. Targets are http(s), without credentials, at most 2,048 characters, and never this site's host (`VITE_SITE_URL`). A slug can't change after creation, so a printed QR code keeps working. Creates are limited to 30 per user per hour, and links to 200 per user.
  - **Redirect:** `src/routes/l/$slug.ts`. Its request middleware (`src/middleware/short-links.ts`, server code imported inside `.server()`) looks the link up and puts the answer in the context; the GET/HEAD handler returns it or calls `next()`. A link redirects only when it is active, not blocked, not expired and owned by an account (a guest's links never redirect, 0186). The answer is a 302 with `cache-control: private, no-store` (pausing takes effect at once) and `x-robots-tag: noindex, nofollow`. A GET records the click with `waitUntil`, so the redirect never waits for the insert and a failed insert is only logged; HEAD (link checkers) isn't counted. Anything else falls through to the router, where the route's `beforeLoad` throws `notFound()`: the localized 404, in both languages.
  - **Statistics:** the last 30 days by calendar day in Nepal time (days without clicks included), and the top 8 referrers, countries and devices. Country names are English in both languages, marked `lang="en"` in Nepali: browsers don't ship Nepali region names, and the server and the browser must print the same text. The QR code is `uqr`'s SVG (black on white whatever the theme); "PNG image" draws it on a canvas at 1024 px in the browser.
  - **Moderation:** `/admin/links` (group "Apps", permission `links:moderate`, held only by admins by default) follows the CRUD standard: every link with its owner (guests shown as "Guest"), search and a state filter, block or unblock (with a confirm before blocking), delete (one or many). Each change is audited (`link.block`, `link.unblock`, `link.delete`, target `link`). A blocked link stays off even if its owner turns it on. Unlike `/admin/apps`, this page shows what people wrote in an app, because short links are public by nature.
- **Found on the way:**
  - Start falls through from a server handler (`next()`) only to a route with a component, so the route has an empty one that never renders. With a component the route is a page, which may not import server code (the import-boundary test), hence the middleware.
  - Grouping by `to_char(at at time zone $1)` fails in Postgres when the zone is a bound parameter: the SELECT and GROUP BY expressions get different parameters. The query groups by position.
  - The link's click total was always 0: inside a subquery Drizzle printed `link.id` unqualified, which resolved to the click's own id. It now names `"link"."id"`.
- **Why:** a server handler keeps the redirect off the React render path; storing no IP keeps the statistics useful without collecting personal data; moderation exists because a short link on this domain can hide where it leads.
- **Alternatives considered:** a redirect in a global request middleware (it would run on every request); redirecting from the 404 page's loader (it renders HTML first); counting the click before redirecting (the visitor waits for a database write); hashed IPs for unique visitors (still personal data, and the app doesn't need uniques).

## 0192: Expenses: minor units per currency, budgets per month, a CSV import that runs once

- **What:**
  - **Tables** (singular, like the rest of the schema): `expense_category` (name unique per owner in any case, a palette colour, an icon), `expense_transaction` (`amount_minor` bigint, `currency` NPR or USD, `occurred_on` date, note, the category or null, the import's key), `expense_budget` (category, the month's first day, currency, `amount_minor`; unique per category, month and currency), `expense_import` (the idempotency key, owner, a SHA-256 of the rows, the result). All with `owner_id`. Migration `0014_expenses_habits`.
  - **Money:** integers in minor units (paisa, cents) everywhere: the database, the wire and the sums; forms take major units and convert with `toMinor` (`Math.round(x * 100)`). Totals, charts and budgets are per currency and never converted (no exchange rates to keep); the dashboard has an NPR/USD switch in the URL. Formatting goes through `formatCurrency`, so Nepali shows Devanagari digits and "नेरू".
  - **Dashboard** (`/apps/expenses?month=YYYY-MM&currency=…`; no month is the current one in Kathmandu): spent, budgeted and count tiles (`StatCard` takes a `format`); spending by category (a donut in the categories' own colours: `DonutChart` takes `colors`); six months of spending (bars); budget progress (spent of budget, "left" or "over"); the month's expenses with edit and delete. Writes are Query mutations that invalidate the user's keys.
  - **CSV import** (`/apps/expenses/import`): `parseCsv` in `src/lib/csv.ts` (RFC 4180: quoted delimiters, doubled quotes and line breaks, CRLF/LF/CR, a BOM, an unclosed quote reported by line). The page maps columns (guessed from the header, the export's own names in both languages), a date order (Y-M-D, D/M/Y, M/D/Y) and a default currency, then previews every line through `previewImport` (`features/apps/expenses/import.ts`), which checks each row with `importRowSchema`, the schema the server checks again. Only valid rows are sent, at most 1,000. The server claims the key (`insert … on conflict do nothing`) in the same transaction as the rows: a repeat waits for the first and gets its result, and the same key with other rows or from another owner is a CONFLICT (the routing guide's recipe, kept in Postgres). A refused import rolls the key back with the rows, so a retry runs. Categories are matched without case and made when missing (spelled as first seen). Ten imports an hour per user.
  - **CSV export:** every expense, oldest first, with localized headers, through `toCsv`/`downloadCsv` (formula cells neutralized). The import reads it back.
  - **Claim:** category names are unique per owner, so a guest's "Food" joins an account's "Food": its expenses move over, its budgets too unless the account has one for that month and currency.
  - **Quotas:** 5,000 expenses and 30 categories per user. **Guest seed:** five categories, six months of spending (and one dollar expense), three budgets for this month.
- **Why:** floats lose paisa; converting currencies needs rates nobody maintains; a bank CSV is the realistic way in, and a double click on "Import" must not double a month.
- **Alternatives considered:** a `numeric` column (fine in SQL, but JavaScript would still need care at every step); a server-side upload and parse (the preview would need a round trip per mapping change, and the browser already has the file); idempotency in memory (`/dev/examples/idempotency`; lost on a restart and per instance).

## 0193: Habits: streaks on calendar days in Kathmandu, a server-drawn heatmap, optimistic check-ins

- **What:**
  - **Tables:** `habit` (name, palette colour, `days` a weekday bitmask with bit 0 Sunday, `target` check-ins a day from 1 to 20, `archived`) and `habit_checkin` (habit, `day` date, `count` > 0; primary key habit and day; no row is zero).
  - **Streaks and rates** (`src/features/apps/habits/streaks.ts`) work on "YYYY-MM-DD" strings only, with "today" passed in as Kathmandu has it (`todayInZone(APP_TIME_ZONE)`). Days a habit isn't meant for neither count nor break a streak; today doesn't break it until it is over; a day is done at its target. History starts at the habit's creation day or an earlier back-filled check-in. The completion rate covers the last 30 days since the start, today only once done, and is null before any scheduled day. Unit-tested across month, year and leap-day boundaries and at 00:05 on 1 January in Kathmandu (still 31 December in UTC).
  - **Server-computed stats:** the overview loads every check-in of the user (bounded by 20 habits) and computes streak, best and rate with the same module; the list's strip shows the last 7 days.
  - **Check-ins** are a TanStack DB collection over the overview query (0189): a tap adds one, back to none after the target, shown at once and rolled back with a toast if refused; the handler saves the day's count and refetches, which brings the new streak. Check-ins are accepted for today and the 366 days before, in Kathmandu time, never ahead.
  - **Heatmap:** plain SVG, 53 weeks by 7 days from a Sunday, rendered on the server (no chart library), four levels of the habit's colour by share of the target, days the habit isn't meant for outlined; `role="img"` with a summary title, and a title per cell for hover.
  - **Accessibility:** a strip button's name is its visible text (weekday, date or count) followed by a visually hidden sentence ("Water, Tuesday 27 October 2026: 5 of 8"), as WCAG 2.5.3 asks (axe's label-content-name-mismatch caught an `aria-label` that didn't hold the visible text); done cells are a tint of the colour behind body text, not white on the colour.
  - **Colours** for categories and habits are one palette (`src/features/apps/colors.ts`), stored by name, each a middle lightness that shows on both themes.
  - **Deleting from the habit's own page** invalidates the overview only and drops the page's query after navigating away: invalidating it while still on screen would refetch a 404.
  - **Guest seed:** three habits begun 60 days ago (a 9-day reading streak, weekday walks, eight glasses of water part-done today).
- **Not done (stretch goals, each would need its own decision):** a Bikram Sambat calendar view and a daily reminder digest.
- **Why:** a streak is a calendar notion; computing it on instants would move days for anyone not on UTC, and Nepal is UTC+5:45. Server-side SVG keeps the year view out of the JavaScript and on the first paint.
- **Alternatives considered:** streaks in SQL (gaps-and-islands can't skip unscheduled weekdays simply); recomputing streaks in the browser from the strip (it would need the whole history on every page); a chart library heatmap (about 100 kB of JavaScript for 371 rectangles).

## 0194: A route's loader imports its queries on demand

- **What:** the apps' routes (`src/routes/_apps/apps/**`) load their query options inside the loader with `await import("@/features/apps/<app>/queries")` instead of a static import. A loader is in every page's JavaScript (0151), and a static import put the queries module there with the server-function stubs of every function in the app's functions file (a module lands in one chunk, whole). Now the queries load with the route: on the server while rendering, in the browser on navigation or on preload (intent), next to the component chunk that needs them anyway.
- **Numbers:** with Expenses and Habits added (five routes), the entry was 251.4 kB gzip, over the 250 kB budget. Loading the new routes' queries on demand gave 250.5 kB; doing the same for Kanban's, Notes' and Links' routes gave 248.5 kB, below Task 42's 248.9 kB.
- **Why:** the plan says new pages must not grow the entry chunk; this keeps an app's data layer out of pages that never show it.
- **Alternatives considered:** splitting each functions file into reads and writes (the loader's reads would still be in the entry, and the guard test's layout would change); raising the budget again. Task 45 can apply the same to the admin and portfolio routes.

## 0195: Forms: field definitions as data, one schema for both sides, a public page outside the sections

- **What:**
  - **Tables** (singular, like the rest of the schema): `form` (`slug` unique, random and never changed; title, description, `fields` jsonb, `status` draft or published, `published_at`) and `form_response` (the form, `data` jsonb, `submitted_at`, `ip_hash`). A response carries its form's owner as `owner_id`, so `ownedBy`, the claim and the guests' cleanup treat it like every other app row. Migration `0015_forms`.
  - **Field definitions** (`src/features/apps/forms/fields.ts`): a Zod discriminated union of nine types (short text, long text, email, number, one choice, several choices, rating 1–5, date, consent), each with `id`, `label`, `help`, `required` and its own settings (a length limit, a range and whole numbers, options with a radio or dropdown display, the most choices, the rating's end labels, date bounds). Fields and options have ids made in the browser (`f` + 8, `o` + 6 characters): answers are keyed by field id and choices stored as option ids, so renaming a question or an option keeps its answers. `fields` is written only after this schema.
  - **`toZodSchema(fields)`** turns a definition into the schema a response must pass: a strict object (no answers to questions the form doesn't have), optional fields taking their empty value, "Required" for an empty required number or rating (the fields store `undefined`), choices limited to the form's option ids. The public form's TanStack Form validators and the server's submission check use the same function; `tests/unit/forms-fields.test.ts` covers every type. The server stores the parsed answers without the empty ones.
  - **Builder** (`/apps/forms/$formId`): a draft held in the page, not a TanStack Form: the definition is a list of differently shaped items edited from three places (palette, list, settings panel), and a save validates the whole of it. Save checks the draft with `saveFormInput` first, then sends it against the version the builder loaded (a stale CONFLICT shows `StaleVersionAlert`); problems come back keyed like the input (`fields.2.label`) and show under their settings, the question marked in the list. Publishing doesn't change the version (it isn't an edit of the questions), as reordering projects doesn't (0176). The preview tab renders the draft with the public page's renderer.
  - **Drag and drop:** one dnd-kit provider holds the palette (draggables) and the questions (sortables that also accept palette items, plus a drop zone at the end), so a type dropped on a question goes in at its place. From the keyboard: each palette entry has an "add" button (after the selected question), its grip is a keyboard drag too, and questions move with Space/arrows/Space or Alt + ↑/↓, all announced. Options are a `SortableList` in the settings panel, outside that provider.
  - **Publishing:** accounts only (a guest's form is never public, 0186); a form needs a question. Editing a published form changes it live on save, which the builder says.
  - **Public page `/f/$slug`:** a root-level route (a short link to share), outside every section, so it renders its own small frame (brand, language, theme) and reads no session (`staticData.session: "skip"`). Only an account's published form; a draft, a guest's form or an unknown slug is the localized 404. `noindex` in the head and in `X-Robots-Tag`. The submission (`submitFormResponse`, unguarded and declared in the guard test) passes a honeypot (same "sent" answer, nothing stored), Turnstile when configured, a rate limit of 5 an hour per sender and form (a keyed hash of the IP, `clientIpHash`, now shared with the contact form), the form's schema, and a cap of 1,000 responses per form.
  - **Results** (`/apps/forms/$formId/results?page=`): computed from every response by `summarize` (`results.ts`): bars per option, the average and the 1–5 spread of ratings, average and range of numbers, agreement for consent, the newest text answers; answers that no longer fit their field (a removed option) are left out. Responses in a `DataTable`, 25 a page, a column per question; the CSV export has every response with the questions as headers and option labels as text.
  - **Quotas:** 20 forms per user. **Guest seed:** "Café feedback" in the guest's language, five questions and twelve responses, a draft.
  - **Not audited** (app data, 0186) and **not moderated:** a published form needs an account, the field types collect no passwords or files, and the owner can take it down; a moderation page like `/admin/links` (0191) can follow if forms are abused.
  - `NameDialog` moved from Kanban to `src/features/apps/components/` (Forms names a new form with it).
  - **Found on the way, in the form kit:** after a failed submit, a field fixed by typing kept its submit error until it lost focus; the message leaving moved the page between the press and the release of the next click, so pressing Send did nothing (the public form's e2e flow caught it). `clearServerErrorOnChange` now clears the server's, the submit's and the blur's errors of the changed field (the change validator has just checked it), so the message goes while typing. It is the listener `useCrudForm` already sets; forms without it keep the old behaviour (forms guide, pitfalls).
- **Why:** a definition that is data can be stored, previewed and validated by one schema on both sides, so the browser's errors are the server's. Option ids keep results meaningful when the owner fixes a typo after answers came in.
- **Alternatives considered:** a schema stored as JSON Schema (another validator, and Zod's localized messages would be lost); TanStack Form for the builder (nested arrays of unions with per-type settings; the draft-and-validate model is simpler and the errors map the same way); answers keyed by position (reordering would scramble them); versioned form definitions per response (more than a showcase needs; removed questions simply leave the results).

## 0196: Every form clears a field's stale errors when it changes

*Extends 0195's fix to every form.*

- **What:** `useAppForm` (`src/components/forms/index.ts`) wraps the hook `createFormHook` makes: every form gets `clearServerErrorOnChange` as its `listeners.onChange`, run before the form's own listener when it has one. Editing a field clears the errors the edit made stale (the server's, the last submit's and blur's); the change validator has just checked the field, so what it found is what shows. `useCrudForm`, the public form's renderer and `/dev/examples/forms` no longer pass the listener, and the forms barrel no longer exports it.
- **Why:** Task 44 found that without it a field fixed after a failed submit kept its message until it lost focus, and the message leaving moved the page between the press and the release of the next click, so the click on Send was lost. Only forms that remembered the listener were safe; the Expenses, Habits, Kanban, Links and media dialogs and the portfolio's section pages weren't.
- **Alternatives considered:** adding the listener to each form (easy to forget, which is how those forms missed it); a lint rule (no AST rule for "an options object without a key").

## 0197: Every route loader imports its queries on demand

*Extends 0194 from the apps to every section.*

- **What:** the admin, portfolio, `/dev` and `_apps` layout loaders load their feature's `queries.ts` with `await import(…)` inside the loader, as the apps' routes have since 0194; `/dev/examples/errors` and `/dev/examples/streaming` do the same for the functions module they call. Where a route's own component reads the same query options, the file also keeps the static import: the router's code splitter moves the component into its own chunk, and the reference file (loader, head, search) drops imports only the component uses. The auth routes keep their static import: `features/auth/queries` is in the root (the session) anyway.
- **Numbers (gzip, every page):** 249.8 kB → 246.3 kB; the server-function stubs in the entry chunk went from 94 to 11 (one stub pulls its whole functions file, and stubs are 64-character hashes that don't compress). The rest of the entry is the router (about 60 kB raw of `router-core` and `react-router`), React (66 kB gzip, its own chunk), Zod's core, and the route tree with every route's options and the messages their heads and crumbs use.
- **Trade-off:** a client-side navigation to a route whose chunk isn't loaded yet fetches the queries chunk before the loader can start its request. Links preload on intent (hover, focus, touch), which fetches the chunk and runs the loader before the click; on the server the import is a module already in memory. TanStack Router's docs advise against splitting the whole loader (`codeSplittingOptions` `['loader']`) for this reason; this moves only the import, route by route.
- **Not done:** the theme toggle's dropdown (Radix menu and floating-ui, about 45 kB raw) is in the entry because `theme.tsx` also holds what the root needs. Moving it to its own file would lower the entry line, but every section's header renders the toggle, so every page would still load it: the number would move, not the cost.
- **Alternatives considered:** splitting every loader with the router's option (an extra round trip even for routes whose loader needs nothing); raising the budget.

## 0198: Paraglide's CLI is told the output structure

*Corrects 0155.*

- **What:** `pnpm i18n:compile` (and so `pnpm typecheck`), `scripts/setup-local.ts`, `scripts/new-feature.ts` and `scripts/strip-demo.ts` pass `--output-structure locale-modules` to `paraglide-js compile`.
- **Why:** 0155 assumed the CLI reads `outputStructure` from `project.inlang/paraglide.config.ts`. It reads the config's other options, but this one is always the command-line value or the CLI's default, message-modules (Paraglide 2.25, `cli/commands/compile/command.js`). So `pnpm typecheck` replaced a running dev server's two message modules with 4,600 files, and a fresh clone's first `pnpm dev:local` (after `setup:local`) failed to load a message module while the Vite plugin rewrote them (Task 45's fresh-clone check).
- **Alternatives considered:** letting the CLI default stand and the plugin rewrite (the race above, and a thousand modules in dev, which 0155 removed).

## 0199: App quotas are checked under a transaction-scoped advisory lock

- **What:** `lockQuota(tx, scope)` (`src/server/apps/ownership.ts`) runs `pg_advisory_xact_lock(hashtextextended(scope, 0))`. Every app create that counts before it inserts (Kanban boards and cards, Notes, Links, Expenses' expenses, categories and imports, Habits, Forms) takes it first with `<app>:<user id>`, and a form's submission takes `forms-responses:<form id>` around the cap's count and the insert, now in one transaction.
- **Why:** under READ COMMITTED two requests could both count `quota − 1` and both insert, so a script could pass any per-user quota (the review of Part 4 found it). Kanban's columns were already safe because `createColumn` locks the board row; most quotas have no row to lock.
- **Also from the review:** an Expenses import's retry with a finished key is answered before the hourly import limit counts it (the key exists for retries); the short-link middleware no longer throws `URIError` on malformed percent-encoding (`/l/%E0`), though such a URL doesn't reach it yet: Nitro's h3 (2.0.1-rc.22) decodes every path with `decodeURI` while creating the request event, so any malformed path (`/work/%E0` too) is an uncaught exception and a request left without an answer on the Node server. h3 2.0.8 no longer decodes there; it comes with a Nitro upgrade; a short link can't target this site in another spelling (port, trailing dot, `www.`); a public form whose questions changed since the page loaded asks the respondent to reload (a CONFLICT with that message) instead of failing on questions the page doesn't show.
- **Alternatives considered:** `SERIALIZABLE` transactions (retries on every conflict for every create); a counter row per owner (another table and its upkeep in the claim and the cleanup).

## 0200: Part 4 measured (Task 45)

Measured on the owner's Windows machine (Node 24.11), 2026-10-30.

- **Every page's JavaScript:** 246.4 kB gzip (budget 250; 235.5 after Task 34, 338.5 with TanStack DB before Task 41). The heaviest routes on top of the root: the Kanban board 160.3 kB (TanStack DB, dnd-kit), the form builder 132.7, the notes list 127.6, the habits list 124.2, the `/dev/examples` pages 107–113, the admin profile editor 78.0. Preloaded fonts within budget, no exemptions.
- **`pnpm dev:local` on a fresh clone:** `pnpm install` 23 s, `pnpm setup:local` 10 s. Vite ready in 2.8–3.7 s once messages are compiled (15.9 s on the very first start, with the compile and the dependency scan); the first page 5.5–8.5 s; a page not seen yet 0.1–0.4 s, except the first app page (`/apps/kanban`: 18 s, the dependency optimizer bundling dnd-kit and TanStack DB); a repeat 0.1–0.4 s. A request in the first seconds after Vite prints its address can get a 503 ("Vite environment nitro is unavailable", Nitro 3 beta); a reload a moment later works.
- **Lighthouse 13.6, mobile, simulated throttling, behind a brotli proxy** (the harness server doesn't compress, portfolio guide): `/` 89, 97 and 94 in three runs (FCP and LCP 0.9 s, TBT 210–440 ms, CLS 0); `/login` 100, 99, 99. Task 40's 64 (home) and 69 (`/login`) were measured with TanStack DB still on every page (338.5 kB, removed in Task 41) and with an earlier Lighthouse, so the two aren't directly comparable. The home page's blocking time (hydrating the long page) is what still separates it from `/login`; the plan's ≥ 95 is met by one run in three.
- **Gates:** `pnpm test` 79 s (104 files, 905 tests); `pnpm test:storybook` 181 s (406 story tests, both passes); `pnpm build` 80 s; `pnpm build-storybook` 349 s; `pnpm test:e2e` 1,194 checks, all passed, none flaky, 14.8 min (Task 44: 1,194 in 14.4 min).
- **Review:** `/code-review` (high) over the Part 4 diff (`c129243..HEAD`, about 1,000 files) plus this task's changes. Fixed: the findings in 0199, the forms barrel's dead export and the missing decision (0196). Kept, with the reason: the loaders' on-demand import (0197's trade-off); the results page reading every response of a form (at most 1,000, and the summaries need them all).

## 0201: Loading states in every section, guest sign-ins per address, and the home page's first layout

*After Part 4, from the owner's review.*

- **Loading:**
  - **A navigation line** (`NavigationProgress`): a line across the top while a client-side navigation loads, after 150 ms (quick loads never show it), growing toward the end and filling when the page is ready. Decorative, transform only. Every section's frame mounts it (0161): the accent in Graphite, 4px of ink in the portfolio, like its reading line.
  - **The pending page** shows a spinner and "Loading…" in an `<output>`, and a layout can fit it to its frame with `<SectionPending>`: `insideMain` (the sign-in pages render `<main>` themselves; the old pending page nested a second one) or its own view.
  - **The portfolio's view** (`PortfolioPending`): a panorama drawn by the hero's engine and proportions from its own seed, printed over and over. Its three bands of altitude rise out of the ground low land first, hold, and sink snow first, each on its own keyframes (`hm-print-0…2`), so no band ever stands above the land under it (with one timeline shifted by delays, the snow floated like islands). Transform only, still under reduced motion.
  - **"Try it now"** shows the spinner while the guest session and its sample rows are made.
- **Guest sign-ins:** 30 an hour per address (`GUEST_SIGN_INS_PER_HOUR`), not 5, and none in dev builds. The owner hit "Too many attempts" trying the apps on `pnpm dev`: every attempt there comes from 127.0.0.1, and the count lives in the database across restarts (the row was `127.0.0.1|/sign-in/anonymous`, count 5). In production, mobile carriers put many visitors behind one address. The button says what the limit is ("Too many guest sessions from your network in the last hour…") instead of "wait a moment". The 7-day cleanup still bounds the rows.
- **The home page's hydration:** each section below the hero is a `Slice`, a Suspense boundary that never shows its empty fallback: React hydrates each boundary as its own task, so the long page hydrates in slices of 60–140 ms instead of one task (Lighthouse's long tasks). Lighthouse 13.6 mobile on `/` stays 87–97 run to run on this machine (TBT 210–510 ms, CLS 0); ≥ 95 is met by about half the runs.
- **Tried and dropped: `content-visibility: auto`.** On the sections below the hero it gave 98–99 in five runs (the first layout of the whole page, 0.9 s of Style & Layout, was the longest task), but axe then measured light text on the dark fields (pine, ridge) against the page's snow: hit testing doesn't reach a skipped section's contents, so checkers find the wrong background. The browser review failed `/` in the light theme, and any audit tool would report the same. On the section, on a wrapper and on its inner container alike; on the drawings alone (no text) it was safe but saved nothing.
- **Alternatives considered:** a progress bar in the root (it can't take each design system's colour); lazy-loading the pending view (it would suspend while the page it stands for is loading); removing the guest limit (each guest is a user row).

## 0202: Nitro 3.0.261029-rc (h3 2.0.8), and dev servers start on per-locale messages

*Fixes the two problems Task 45 left upstream (0200).*

- **Nitro:** from 3.0.260610-beta to 3.0.261029-rc, which brings h3 2.0.8. h3 2.0.1-rc.22 ran `decodeURI` on every path while creating the request event, so a malformed path (`/work/%E0`) was an uncaught `URIError` and a request that never got an answer on the Node server. Now it's an immediate 400 (`e2e/flows/health.spec.ts`). The dev server's 503 in the first seconds after start ("Vite environment nitro is unavailable") is gone too: the first request waits for the environment. TanStack Start keeps its own h3 (2.0.1-rc.20) for its helpers; nothing else changed in the lockfile, and every page's JavaScript is 238.8 kB gzip (was 246.4) with Nitro's new client chunking.
- **Dev messages:** `pnpm build` writes one module per message into `src/paraglide`; a dev server started on those loaded them while the Vite plugin rewrote them ("Failed to load url /src/paraglide/messages/<key>.js"). `pnpm dev`, `dev:local` and `dev:offline` now run `scripts/lib/dev-messages.ts` first, which compiles per locale only when `messages/en.js` is missing, so a normal start pays nothing (a compile on every start cost 7 s).
- **Alternatives considered:** a pnpm override for h3 alone (Nitro's beta was written against rc.22); a separate output folder for production messages (the app imports one path).
