# Turning /dev/learn into a full interactive learning app

Scope: a design proposal for a granular, interactive learning app built on the existing Learn page (`/dev/learn`, `docs/learn.md`, `scripts/learn/*`, decisions 0316, 0317, 0386, 0392). Repo facts were read from the checkout on 2026-12-09 and are cited by file path. Web facts are cited by URL. Where a fetched page did not say something, the gap is noted.

## What exists now, and what is missing against the owner's list

### Takeaway
The Learn page is already a generated, drift-proof manual: one long page built from `docs/learn.md` plus code by marker, guide sections by heading, generated tables (packages, standard, tests), and a reference of about 1,051 shared exports with `?q=` search. It is a reference, not a course. It has no line-level explanation, no lessons, no exercises, no progress, no syntax highlighting, and only 11 code markers, all in Test CRUD, the permission catalog, one service test and the learn test.

### Cited Findings
- **Structure of `docs/learn.md` (448 lines):** Run it; Every script (set up, gates, tests, database, messages, generators, fixtures, Storybook); Rules (MUST, NEVER, pitfalls, all embedded from `CLAUDE.md`); File structure; The standard (rules table, conventions, import boundaries); A request, end to end; Build a feature (12 steps: schema, table and migration, repository, service, server functions, queries and writes, route, list, form, permissions, tests, stories, messages and docs); The kit (page anatomy, components, both embedded from design-system.md); Tables and filters; Forms; Writes; State; Errors; i18n; Auth and RBAC; Tests and the gates (which test goes where, suites, patterns, writing an e2e test, Storybook, browser review, standard's tests, coverage floors, mutation/load/visual, what `pnpm gates` runs, pitfalls); Every test file (generated table); Packages (generated table); The products' layers; Checklists; Rules for AI sessions — [docs/learn.md](docs/learn.md)
- **Three directives exist:** `<!-- code: <file>#<marker> -->` takes the lines between `learn:start <name>` and `learn:end <name>`, dedented; `<!-- doc: <file>#<heading> -->` embeds a guide section; `<!-- table: packages|standard|tests -->` builds a table from the repo. A missing file, marker, heading or table throws, which fails the page and `tests/unit/learn.test.ts` — [scripts/learn/path.ts](scripts/learn/path.ts); [docs/decisions/10-after-the-plan.md "## 0386"](docs/decisions/10-after-the-plan.md)
- **Markers in source today:** 9 source files carry `learn:start` markers (`src/features/rbac/lib/permissions.ts`, `test-crud-form.tsx`, `test-crud-list.tsx`, `test-crud/queries.ts`, `test-crud/schema.ts`, `src/functions/test-crud.ts`, `src/server/test-crud/repository.ts`, `src/server/test-crud/service.ts`, `tests/server/test-crud-service.test.ts`) — repo grep of `learn:start`
- **Delivery:** `vite/learn-plugin.ts` serves `virtual:learn` (and `virtual:learn-pages` for the devtools "This page" panel). `src/server/learn/service.ts` imports it lazily. Dev-only server functions guarded by `requireDev` read it through the loader and `useSuspenseQuery`, so the page is server-rendered. "A build without the /dev pages gets an empty one." — [docs/decisions/09-one-standard.md "## 0316"](docs/decisions/09-one-standard.md); [vite/learn-plugin.ts](vite/learn-plugin.ts)
- **Measured at 0316:** builds in 533 ms. 16 sections, 12 code blocks, 1,051 exports in 43 folders, 693 with a use outside the shared folders, 116 with a live example. 713 kB of JSON, none of it in client JavaScript. `/dev/learn` is 190 kB of HTML — [0316](docs/decisions/09-one-standard.md)
- **Alternatives 0316 rejected:** reading source at request time ("a production-like build has no source"), MDX ("a compiler and a second component system for one page"), a client-side search index, and TypeScript-checker types for signatures ("seconds instead of half a second") — [0316](docs/decisions/09-one-standard.md)
- **0386 rejected a new tab per topic:** "the path is one page with its contents beside it… a tab would split it" — [0386](docs/decisions/10-after-the-plan.md)
- **The reference** lists every export of `src/lib`, `src/hooks`, `src/components` (not `ui/`), `src/middleware`, `src/server/db`, `src/server/http`, `tests/utils` and `scripts`. Each entry has its signature, doc comment, guide, importing files (the first use is its example) and the `/dev/examples` pages that import it — [0316](docs/decisions/09-one-standard.md); [scripts/learn/reference.ts](scripts/learn/reference.ts)
- **Code rendering:** `CodeCard` renders a plain `<pre><code>{code}</code></pre>` with a copy button and the source path. There is no syntax highlighting, no line numbers and no highlighting of lines — [src/features/learn/components/code-card.tsx](src/features/learn/components/code-card.tsx). `package.json` has no shiki, prism, highlight, expressive-code, codemirror, monaco, sandpack or webcontainer dependency (grep).
- **i18n today:** the page chrome is messages in both languages (`learn_*` keys in `messages/en.json`, 46 matches for "learn" in `messages/ne.json`). The path's text is English and "carries `lang="en"` on a Nepali page" — [messages/en.json](messages/en.json); [0316](docs/decisions/09-one-standard.md)
- **Packages table:** a package's use is one line in `PACKAGE_USES`. A test fails for a package without a line and for a line whose package is gone. strip-demo prunes these lines — [scripts/learn/packages.ts](scripts/learn/packages.ts); [0392](docs/decisions/10-after-the-plan.md). `package.json` has 75 dependencies, 54 devDependencies and 59 scripts (counted with node).
- **Tests table:** one row per `*.test.ts(x)`/`*.spec.ts` with the comment at its top or its first `describe`. The test counts files from the tree — [scripts/learn/tests.ts](scripts/learn/tests.ts); [0392](docs/decisions/10-after-the-plan.md)
- **Test suites:** Vitest projects are `unit`, `components`, `server`, `postgres`, `fuzz`, `api`, `stories` (Storybook in chromium, plus `storybook-dark-ne`). There are also Playwright `e2e/flows`, `e2e/review.spec.ts`, `e2e/visual`, `e2e/network`, and mutation, load and visual runs — [vitest.config.ts](vitest.config.ts); [docs/guides/testing.md](docs/guides/testing.md) (headings: suites, 44 gates, patterns, coverage floors, mutation/load/visual, Storybook, E2E and the browser review, writing a test, the standard's tests, pitfalls)
- **/dev/examples** has 27 entries (route files and folders), for example analytics, attachments, background-jobs, caching, components, data-table, errors, feed, fields, filters, forms, i18n, idempotency, list-extras, loader-query, masking, optimistic, order-keys, pacing, permissions, preferences, seo and shortcuts — `src/routes/dev/examples/`
- **Size of the reference feature:** Test CRUD is 42 tracked files and 3,674 lines (excluding `.md`) — `git ls-files | grep test-crud | wc -l`
- **Generators:** `scripts/templates/{feature,landing,module}` feed `pnpm new:feature` — `scripts/templates/`
- **Learn tests today** cover markdown parsing, guide sections, test purposes, excerpts, the reference, one anchor per heading, every package and script named, every rule and test file listed, documented exports, and the "This page" panel covering every route — [tests/unit/learn.test.ts](tests/unit/learn.test.ts) (381 lines)

### Inferences
- **Coverage against the owner's list:**
  - Scripts: covered, hand-written in `docs/learn.md` and checked.
  - Guides: covered by embedding.
  - Shared exports: covered by the reference (signature and doc only).
  - Packages: covered by one line each. Missing: which of each package's features the repo uses.
  - Tests: covered by the file list and the guide's patterns. Missing: a per-suite lesson with an annotated real example and a "write one" exercise.
  - CRUD: covered as 12 code excerpts with a sentence each. Missing: a line-by-line explanation and a hands-on build.
  - Server functions: only Test CRUD's `#functions` excerpt. Missing: the product pattern (`require<Product>User` then `with<Product>Services`), public `with<Product>Public`, `defineApiRoute`, `defineCron`, `createOutbound`, list and feed contract functions, and guard ordering.
  - UI kit: the design-system section plus reference entries. Missing: a visual per-component lesson, even though 116 exports have live examples.
  - Line-by-line: absent everywhere.
- **The existing engine is the right base.** Generated from source, server-rendered, tested so a missing anchor fails. A new app should extend the plugin and directives, not replace them. A parallel MDX or CMS system would break 0316 and 0386.
- **0386's "one page, no tabs" choice was made for a reference.** A course needs lesson pages. Changing that needs a new decision that supersedes 0386's alternatives line (CLAUDE.md NEVER 10: do not rewrite old decisions, add a new one).

### Gaps
- I did not read `docs/guides/conventions.md` ("The Learn page") or `scripts/learn/{areas,pages,examples,markdown}.ts` in full. Exact behavior of `areas.ts` (`AREA_GUIDES`, `inReference`) is inferred from 0316.
- Current counts (exports, page HTML size) may have grown since 0316's measurement. I did not rebuild the data.

## Line-by-line annotation that cannot drift, within CSP, bundle, SSR and i18n

### Takeaway
Highlight at build time inside the existing Vite plugin with Shiki, and ship tokens as JSON to React spans: no `innerHTML`, no client highlighter. Keep the `learn:start/end` region markers. Put annotations in sidecar Markdown files keyed by region plus anchor text (CodeTour's `pattern` idea), with a test that fails when an anchor matches zero or several lines, or when a line in an annotated region has no note. Skip twoslash at first. Link identifiers to the existing reference instead.

### Cited Findings
- **Shiki decorations** take `start`/`end` as `{ line, character }` (0-indexed; negative character counts from line end) or as string offsets, with `properties` such as `class`. They are added in a transformer's `preprocess` hook — [Shiki decorations](https://shiki.style/guide/decorations)
- **The Transformers API** gives "full access to the tokens and the HAST tree." The decorations page shows only `codeToHtml` output — [Shiki decorations](https://shiki.style/guide/decorations)
- **Shiki notation transformers:**
  - `transformerNotationHighlight` (`// [!code highlight]`, `// [!code highlight:3]`)
  - `transformerNotationFocus` (`// [!code focus]`)
  - `transformerNotationDiff` (`// [!code ++]` / `// [!code --]`)
  - `transformerNotationErrorLevel`, `transformerNotationWordHighlight`, `transformerMetaHighlight` (```` ```js {1,3-4} ````)
  - `transformerRenderLineNumber`, `transformerStyleToClass` and `transformerRemoveComments`
  
  The page states removal only for `transformerRemoveComments`. Its rendered examples omit the notation comments — [@shikijs/transformers](https://shiki.style/packages/transformers)
- **Shiki engines:** Oniguruma is "compiled to WebAssembly." The JavaScript RegExp engine (Oniguruma-To-ES) avoids the WASM file and "is best when running in the browser." For build time or Node, Oniguruma "ensures maximum language compatibility." The page does not discuss CSP or eval — [Shiki regex engines](https://shiki.style/guide/regex-engines)
- **@shikijs/twoslash:** "By default twoslash runs on Node.js and relies on your local system to resolve TypeScript and types for the imports." Importing it in non-Node environments "would not work." `rendererRich` is the default, and "the default output is unstyled" (ships `style-rich.css`). It recommends `explicitTrigger` so it runs only on marked blocks. Browser use goes through `twoslash-cdn` with Automatic Type Acquisition — [@shikijs/twoslash](https://shiki.style/packages/twoslash). The page gives no benchmark.
- **Code Hike annotations:**
  - Comments such as `// !name(1:5)` give a block range relative to the comment, and `[5:16]` an inline range.
  - Regex ranges work: `// !border[/ipsum/gm] orange`.
  - `!name(start)`/`!name(end)` mark a block without counting lines.
  - Rendered examples omit the comments. The page does not state its rendering model.
  
  — [Code Hike annotations](https://codehike.org/docs/concepts/annotations)
- **Code Hike scrollycoding** is "a layout combining a scrollytelling effect with code blocks… ideal for walkthroughs where you explain code step by step" — [Code Hike scrollycoding](https://codehike.org/docs/layouts/scrollycoding)
- **CodeTour step format:** `file`, `directory`, `uri`, `line` (1-based), `pattern` ("A regular expression to associate the step with", used only when `line` is unset), `title`, `description` (Markdown), `commands`, `view`. Tour-level fields are `title`, `description`, `ref`, `isPrimary`, `nextTour`, `when`, `steps`. Tours pinned to a commit or tag "will never get out of sync." Drift checks are separate CI tasks (CodeTour Watch for GitHub Actions) — [microsoft/codetour](https://github.com/microsoft/codetour)
- **Expressive Code** offers "editor & terminal frames, copy to clipboard, text markers, collapsible sections." It is plugin-based, with "zero dependencies on React, Vue" and similar, and works with Astro, Next.js, Markdown and MDX. The homepage does not state its engine, JS output or CSP behavior — [Expressive Code](https://expressive-code.com/)
- **Repo CSP:** `script-src 'nonce-…' 'strict-dynamic'`, `style-src 'self' 'unsafe-inline'`, `require-trusted-types-for 'script'` with named policies including `default` — [src/lib/http/csp.ts](src/lib/http/csp.ts); [src/lib/trusted-types.ts](src/lib/trusted-types.ts). Zod is jitless because "the CSP forbids eval" — [CLAUDE.md](CLAUDE.md) MUST 7
- **The Learn Markdown reader lets no HTML pass** ("no HTML passes") — [0316](docs/decisions/09-one-standard.md)
- **Bundle budget:** entry budget 300 kB gzip; each route is limited to `ROUTE_BUDGET_KB` on top of the root — [scripts/check-bundle.ts](scripts/check-bundle.ts)

### Inferences
- **Highlighting.** Run Shiki once, in the Vite plugin, on Node (Oniguruma WASM in Node costs the browser nothing). Emit `codeToTokens`-style token arrays (text plus a theme-variable class or color) into `virtual:learn`, and render them with React spans in `CodeCard`.
  - This keeps "no HTML passes," needs no `dangerouslySetInnerHTML`, and so avoids a Trusted Types sink on client navigation.
  - It adds zero client JavaScript.
  - For light and dark themes, use CSS variables or `transformerStyleToClass` so colors follow the theme tokens. The current `style-src 'unsafe-inline'` would allow inline styles anyway.
  - Verify that Shiki's API returns tokens without HTML, through the transformers page or the Shiki docs, when implementing. Only `codeToHtml` was confirmed this session.
- **Annotation format (recommended): region markers in source, notes in sidecar files.**
  - Keep `// learn:start <name>` / `// learn:end <name>` in source. They already exist and are tested.
  - Put the notes in `docs/learn/notes/<file-slug>.md`. Each note is a heading or list item keyed by `@<marker>` plus an anchor: an exact substring, or `/regex/`, of a line inside that region, optionally with `+N` lines for a range. This is CodeTour's `pattern` idea scoped to a named region.
  - Why sidecar: inline `// @learn:` comments on every line would roughly double Test CRUD's 3,674 lines and fight Biome formatting and the standard's comment rules. Code Hike or Shiki notation comments in real code would ship explanatory noise in production files.
  - Sidecar notes are new prose, not copies, so 0316's "nothing written twice" holds. The code itself stays embedded from source.
- **Drift tests** (extend `tests/unit/learn.test.ts`):
  1. Every note's anchor matches exactly one line in its region. Zero or more than one fails, naming the note.
  2. Every non-blank line of a region marked `lines: all` is covered by some note. Adding or changing a line without a note fails. This enforces the "every line" requirement.
  3. Every region a note names exists. The current `excerpt()` already throws for a missing marker.
  4. Optional: a content hash per region stored in the note's front matter, reported (not failed) when stale.
  
  A hard fail on hashes would force re-annotation on any edit. Anchor uniqueness and line coverage already catch structural drift. A soft report also conflicts with "gates green with no warnings," so either fail or drop it. I recommend dropping the hash and relying on tests 1 to 3.
- **Step-through ("scrollytelling") view:** a sticky `CodeCard` with the highlighted lines of the current note, prose steps beside it, and the step in the URL hash. Without JavaScript it renders as a static list: each step shows its excerpt slice with highlighted lines. This follows the repo's "works without JS" pattern (FilterBar) and the SSR rule: all data comes from the loader, and the client only moves a highlight class.
- **Type hovers:** twoslash runs the TypeScript language service on Node. 0316 rejected checker types for speed ("seconds"). The repo type-checks with TypeScript 7's `tsc`, but the library is TS 6 (CLAUDE.md), so twoslash would run on the TS 6 package. Recommendation: no twoslash in phase 1. Instead, link every token whose text equals a reference export name to `/learn/reference#<anchor>`, and show the reference entry's signature and doc in a CSS-only popover or `<details>`. This uses data already built, costs no TypeScript time, and fits SSR. Add twoslash later, opt-in per block (`explicitTrigger`) and cached, only if hovers prove necessary.
- **i18n:** keep the 0316 precedent. Lesson and note prose is English in `docs/` with `lang="en"`. All chrome (lesson nav, quiz buttons, progress labels, empty states) is messages in en and ne. Translating hundreds of notes into Nepali doubles authoring and review, and `pnpm i18n:translate` output needs review. Optional later: per-note `ne` text in the sidecar, with a test that the two sets of keys match.

### Gaps
- Not confirmed from Shiki docs this session: the exact token API (`codeToTokens`, `codeToHast`), dual-theme CSS variables, and whether the JS engine uses `new RegExp` with dynamic patterns (allowed under CSP, since RegExp is not eval, but unverified).
- Not verified: twoslash compatibility with TypeScript 6 or 7 and its per-block cost in this repo.
- Expressive Code's engine and HTML/JS output were not stated on its homepage. It mainly targets Astro and rehype pipelines, which this repo does not use (0316 rejected MDX), so it was not evaluated further.

## Interactive elements: quizzes, progress, sandboxes, exercises, glossary, diagram

### Takeaway
Server-rendered lessons with small client islands: checkpoints (multiple choice and "click the line"), progress in localStorage, guided local exercises verified by a `pnpm learn:check` script, a glossary generated with the reference, and a request-lifecycle diagram whose steps link to code regions. Skip in-browser sandboxes. The live examples already exist in `/dev/examples`, and running this stack (Postgres or PGlite, Better Auth, CSP) in a WebContainer is out of proportion.

### Cited Findings
- **Next.js Learn** has 16 chapters (React Foundations, then a dashboard app), quick knowledge-check quizzes per chapter, and progress that is "synced as you complete chapters" so learners "pick up where you left off." The course builds a real app (public home, login, protected dashboard, invoice CRUD) — [nextjs.org/learn](https://www.nextjs.org/learn); [dashboard-app](https://nextjs.org/learn/dashboard-app). Search snippets only; page not fetched in full.
- **Epic Web's epicshop** is a "React Router v7 app that runs on your machine" with "exercises, steps, diffs, videos, and progress," started by `npx epicshop init` and `epicshop start` — [epicweb-dev/epicshop](https://github.com/epicweb-dev/epicshop)
- **epicshop structure:**
  - `exercises/` holds one directory per exercise (`01.composition`), and each step has a problem and a solution (`01.problem.reuse`, `01.solution.reuse`).
  - There is a `README.mdx` per step, exercise and workshop.
  - A "Set to Playground" action copies an app into `playground/`, with optional saved playgrounds.
  - The doc says tests "don't entirely work well yet."
  
  — [workshop-structure.md](https://github.com/epicweb-dev/epicshop/blob/main/docs/workshop-structure.md)
- **Repo hydration marker:** `HydrationMark` sets `<html data-hydrated>` after effects, and e2e waits on it — [0392](docs/decisions/10-after-the-plan.md). Guest sessions exist for the apps — [CLAUDE.md](CLAUDE.md)
- **`/dev/examples`** has one working page per shared module (27 entries) — `src/routes/dev/examples/`
- **Generator templates** live in `scripts/templates/feature|landing|module` — `scripts/templates/`

### Inferences
- **Checkpoints and quizzes:**
  - Multiple choice, authored in the lesson Markdown as a new directive (`<!-- quiz: … -->` followed by a list whose correct answer is marked).
  - "Click the line" questions ("which line enforces the permission?"), where the answer is a note anchor, so a drift in code fails the same anchor test.
  - Answers are checked client-side in a tiny island. Without JS, a `<details>` reveals the answer, which keeps the page usable.
- **Progress:** localStorage, through `useSyncExternalStore`, rendered only after hydration so server and client HTML match (SSR rule; no hydration mismatch). There are no accounts for a public reader. A DB table would need a migration, a permission, a guest session and privacy text, which is not worth it for a learning aid. A cookie would let the server render progress but adds a request header to every page. Not recommended.
- **Sandboxes:** none in the browser.
  - The repo needs Postgres (PGlite in tests), Better Auth and a strict CSP.
  - StackBlitz WebContainers need cross-origin isolation headers and third-party framing, which conflicts with this CSP. This comes from general knowledge and was not verified this session (see Gaps).
  - Instead, follow the epicshop model locally: "Try it" links to the matching `/dev/examples/<module>` page when running `pnpm dev`, plus a Storybook link for components.
  - In a public build, show the example's source, from the same markers, and a static screenshot (the repo already has `portfolio:screens` tooling).
- **Guided exercises** (epicshop-style problem and solution, done in the learner's own checkout):
  1. "Build Bookmarks": `pnpm new:feature bookmarks`, then the steps fill in a schema field, a repository query, a service rule, a server function, a list column, a form field, a permission row, a test, both message files, and `pnpm standard`.
  2. `pnpm learn:check <exercise> [<step>]` verifies each step by inspecting the learner's tree: files exist, `pnpm standard <file>` is clean, a named test passes, the message keys exist in en and ne.
  3. The "expected diff" per step is generated, not committed. A test runs the generator into an in-memory tree (the `Tree` abstraction in `scripts/standard/tree.ts` already exists) and the lesson shows that output. Template changes then update the lesson automatically.
  4. A solution branch is optional. Generated output is better because it cannot drift.
- **Glossary:** a `docs/learn/glossary.md` of terms (loader, server function, collection, list contract, layer, gate, marker…). Each term links to its lesson and reference entry. A test fails if a term's link target is missing. Terms are auto-linked on first use in each lesson, at build time.
- **Request-lifecycle diagram:** a hand-written React/SVG component (no Mermaid: rendering it needs a DOM or headless browser and adds runtime script). Its numbered steps come from a lesson file, each pointing at a code region marker: route `beforeLoad`, then loader `ensureQuery`, server function, `requirePermission`, `withServices`, service, repository, DB, then `useSuspenseQuery` render, hydration, `useCrudMutation` write, optimistic collection. Clicking a step opens the annotated region. The existing "A request, end to end" section is its prose.
- **"Package features used here", generated:** the reference's import index already knows every import. Extending it to collect, per package, the named specifiers imported across `src`, `tests` and `scripts`, with counts and first use, gives an exact and drift-free answer to "every package and the features of it used here." `PACKAGE_USES` keeps the one-line "why."

### Gaps
- WebContainers' requirements (COOP/COEP, supported Node APIs, PGlite inside one) were not fetched or verified this session.
- epicshop's progress storage and diff internals (`docs/diff.md`) were not read.
- Next.js Learn's quiz format and progress storage (account or local) were not verified beyond the search snippet.

## Public `/learn` or dev-only: SEO, bundle, build-time source, security

### Takeaway
Make it public at `/learn`, outside `/dev`, because the repo will be public and a course is portfolio value. Build its data at production build time, not only under `DEV_ROUTES`. Keep live `/dev/examples` and anything that writes data dev-only. Index the English lessons with `seo()` and the sitemap, and decide deliberately for the Nepali duplicates.

### Cited Findings
- **`/dev` gating:** `DEV_ROUTES` is `import.meta.env.DEV || VITE_DEV_ROUTES === "true"`. A plain build folds it to `false` and drops dev-only code. "A production deploy with the flag on fails at build and at boot (decision 0162)." `/dev` layout throws `notFound()` and sets `NOINDEX` — [src/lib/dev-routes.ts](src/lib/dev-routes.ts); [src/routes/dev/route.tsx](src/routes/dev/route.tsx)
- **Learn server functions use `requireDev` middleware** — `src/functions/learn*` (grep)
- **The virtual module is server-only and lazily imported.** 713 kB of JSON, "none of it in the client's JavaScript." Search runs on the server by a GET form because "the reference is 700 kB, which no page should ship" — [0316](docs/decisions/09-one-standard.md)
- **Every page must be indexable** (`seo()`/`listSeo()` and the sitemap) **or private** (`noindex`/`privateHead()`), checked by `tests/unit/route-seo.test.ts` — [CLAUDE.md](CLAUDE.md) MUST 8. The sitemap is built from `src/server/seo/sitemap.ts` — [src/routes/sitemap[.]xml.ts](src/routes/sitemap[.]xml.ts)
- **LEARN_ROOTS:** `src`, `tests`, `scripts`, `e2e`, `docs`, plus root `package.json` and `CLAUDE.md`. No `.env` and no other root files are read — [scripts/learn/learn.ts](scripts/learn/learn.ts)
- **Products are removed by `pnpm strip-demo`.** Learn already follows strip-demo for packages — [0392](docs/decisions/10-after-the-plan.md)

### Inferences
- **Placement.** A new top-level route, `src/routes/learn/…` (or `_learn` layout), with `seo()` per lesson and lessons added to the sitemap.
  - Keep `/dev/learn` as the dev-time reference, or redirect it to `/learn`.
  - The devtools "This page" panel and `/dev/examples` stay dev-only.
  - Learn server functions for public lessons drop `requireDev`. They are read-only, take no input except a lesson id or `?q=`, and validate with Zod. They are public functions, so the access-matrix tests need rows.
- **Build-time data in production.** The plugin must build `virtual:learn` in every build, not only `DEV_ROUTES` builds.
  - Cost: Shiki tokens enlarge the JSON (tokens are a few times the raw text). Server memory and cold-start parse time rise, and the module is still lazy so other pages are unaffected.
  - Alternative: prerender `/learn/*` to static HTML at build. This needs care with CSP nonces and locale.
  - Measure both before deciding. 0316's 533 ms and 713 kB are the baseline.
- **Bundle.** Lessons are server-rendered. The client islands (quiz, step-through highlight mover, progress) should fit in one lazy route chunk under `ROUTE_BUDGET_KB`. No highlighter ships to the browser. Add `/learn` to the bundle check and to the e2e browser review: axe, 390px width (0392 already fixed `/dev/learn` overflow with `wrap-anywhere`), and CLS.
- **SEO and locales.** English lessons are indexable. Nepali URLs would render the same English prose with Nepali chrome, which is near-duplicate content. Options:
  1. Index both with hreflang (thin difference).
  2. Index en only, with `noindex` or canonical-to-en on ne.
  3. Translate the notes.
  
  Recommendation: option 2 until notes are translated. Confirm how `seo()` emits hreflang and canonical before choosing (not read this session).
- **Security.** Everything shown is already in the public repo, so source display adds no exposure. Rules:
  1. Never widen `LEARN_ROOTS` to the root, `.env*`, `.data/` or `drizzle/meta` snapshots without review.
  2. Add a test that the built learn data matches no secret patterns (reuse whatever secret scan the gates run).
  3. No live example that writes or calls outside services in production. `/dev/examples` stays behind `DEV_ROUTES`.
  4. Search stays a server-side GET with a length-limited Zod schema, plus a rate limit since it becomes public.
  5. Ops detail in docs (hosting, Neon latency notes) is already public in the repo, but review the decisions and guides once for anything the owner would rather not feature on a public page.
- **strip-demo.** A template user who strips products must get a learn app without product lessons. Product lessons need `// @<layer>` or `<!-- @<layer> -->` markers, or live under per-layer files that strip-demo deletes. The tests must count from the tree, not magic numbers, matching the memory rule "Robust CI tests" and 0392's fix.

### Gaps
- Not read: how `seo()`/`listSeo()` handle hreflang and canonical, the exact `ROUTE_BUDGET_KB` value, and whether a public-functions access test exists for non-product functions.
- Not measured: the size of the learn JSON with Shiki tokens, or server cold-start impact.

## Comparable learning sites, and the proposed design

### Takeaway
Combine three models: Next.js Learn (linear chapters, a real app as the thread, quick checks, saved progress), epicshop (problem and solution steps done in your own checkout, diffs), and CodeTour or Code Hike (code-anchored, step-through explanations). Build them on the repo's own generated-from-source engine. Content authoring, not the engine, is the dominant cost.

### Cited Findings
- **Next.js Learn:** 16 chapters, chapter quizzes, progress synced, and a dashboard app as the running project — [nextjs.org/learn](https://www.nextjs.org/learn)
- **epicshop:** a local app with exercises, steps, problem/solution folders, diffs, playground and progress — [epicshop](https://github.com/epicweb-dev/epicshop); [workshop-structure.md](https://github.com/epicweb-dev/epicshop/blob/main/docs/workshop-structure.md)
- **CodeTour:** file and line/pattern anchored steps with Markdown descriptions, `nextTour` chaining, `ref` pinning, and CI drift checks — [microsoft/codetour](https://github.com/microsoft/codetour)
- **Code Hike:** scrollycoding layout and comment-range annotations — [scrollycoding](https://codehike.org/docs/layouts/scrollycoding); [annotations](https://codehike.org/docs/concepts/annotations)

### Inferences

**Information architecture.** One `docs/learn/` folder, one Markdown file per lesson, an index file giving module order, and notes sidecars. Each module ends with a checkpoint. Modules:
0. **Start here:** run it, `pnpm diagnose`, the map, the glossary, how to read a lesson. This reuses "Run it," "Every script" and "File structure."
1. **Primer for newcomers:** TypeScript, React 19 and the React Compiler, TanStack Start, Router and Query, Zod. Short, linking out to official docs; only the shapes used here, each with a repo excerpt.
2. **A request, end to end:** the lifecycle diagram plus the step-through tour (route, loader, server function, guard, service, repository, DB, render, hydrate, write).
3. **Anatomy of Test CRUD, line by line:** one lesson per layer (schema, table, migration, repository, service, functions, queries and collection, route, list, form, permissions, messages, stories, tests). 42 files and 3,674 lines; annotate the core 12 to 15 files fully (`lines: all`) and the rest by region.
4. **Build your own feature:** the guided Bookmarks exercise with `pnpm learn:check` and generated expected diffs.
5. **Server functions, every pattern:** public read, protected CRUD (`requirePermission` then `withServices` then `z.strictObject`), list contract, feed contract, product functions (`require<Product>User` then `with<Product>Services` / `with<Product>Public`, access-test rows), `defineApiRoute`, `defineCron`, `createOutbound`, errors (`AppError`, `ruleError`, `notFound`, `internalError`), `log()`. Each pattern gets one real excerpt by marker and its test row.
6. **Data and state:** Query vs DB vs Store vs Form vs URL; `useCrudMutation`, optimistic writes, `newId()`/`insertOnce`, `inTransaction`, query budgets.
7. **The UI kit:** one lesson per `src/components` folder (page, data-table, data-display, charts, filters, navigation, dialogs, forms, crud, layout, errors, brand, auth-shell, app-header). Each lesson has the reference entries, the story and example links, and one annotated real usage (the reference's "first use").
8. **Shared libs and hooks:** `src/lib` (38 entries) and `src/hooks` (14). Lessons for the load-bearing ones (`query.ts`, list SQL, `zod.ts`, `seo`, `http/csp`, `trusted-types`, breadcrumbs); the rest stays in the reference.
9. **Testing, one lesson per suite:** unit, components, server (PGlite), postgres, fuzz, api, stories and dark-ne, e2e flows, browser review, visual, network, load, mutation, the standard's tests, coverage floors, `pnpm gates`. Each has "when to use," an annotated real test by marker, "write one" with `learn:check`, and its pitfalls (embedded from testing.md).
10. **Packages:** the generated table plus the generated "features used here" per package (named imports, counts, first use).
11. **Cross-cutting:** database and migrations, i18n, RBAC, security and CSP, observability, SEO, deployment. Each embeds its guide sections by `doc:` and adds a short tour.
12. **The products as case studies (advanced, layer-marked):** Taskline, Marquee, Chaal, Kharcha, Portfolio and Apps, with what each adds to the standard pattern.
13. **The standard and AI sessions:** rules, import boundaries, checklists.

**Interaction types:**
- Read: embedded guide text.
- Tour: step-through annotated code.
- Check: quizzes and click-the-line.
- Do: local exercise plus `learn:check`.
- Try: `/dev/examples` and Storybook links (dev) or source plus screenshot (public).
- Look up: reference and glossary, search with `?q=`.

**New pieces:**
- Shiki tokens in the plugin.
- A notes sidecar parser.
- Directives `<!-- tour: … -->`, `<!-- quiz -->` and `<!-- exercise: … -->`.
- Lesson routes.
- Progress, quiz and step islands.
- The `learn:check` script.
- The package-features generator.
- The glossary.
- Tests: anchors unique, regions fully covered, quiz anchors valid, every lesson listed in the index, every component folder and suite has a lesson, glossary links resolve.
- A new decision, plus the conventions.md "The Learn page" and testing docs.

**Effort** (rough; my estimate, not measured):
- Engine (Shiki tokens, notes parser and tests, lesson routing, islands, public build path, SEO and sitemap, e2e review): about 1 to 2 weeks of focused work.
- Bookmarks exercise and `learn:check`: about 3 to 5 days.
- Content: the dominant cost.
  - Line notes for about 15 core Test CRUD files (roughly 1,500 lines): about 1 to 2 weeks.
  - 14 kit lessons, about 13 test-suite lessons, about 8 server-function patterns, and cross-cutting tours: about 2 to 4 weeks more.
- Ship in phases: (1) engine plus modules 0, 2 and 3, (2) modules 4, 5 and 9, (3) 6, 7, 8 and 10, (4) 11 to 13.

**Public?** Yes, at `/learn`, English-indexed, built at production build time. Live examples and devtools stay dev-only. This needs a new decision, since it changes 0316's dev-only and empty-in-build behavior and 0386's one-page shape.

### Gaps
- No measured data on how long annotating a line takes. The effort figures are judgment, not sourced.
- Did not fetch Rust by Example or web.dev learn pages. Nothing from them is cited.
- Owner preferences on putting the course in the public portfolio nav (portfolio design "Himal," memory "never invent content") need the owner's call.
