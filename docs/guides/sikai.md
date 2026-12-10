# Sikai

Sikai (सिकाइ, "learning") is the course through this repository at `/dev/learn`: an app of its own beside the documentation at `/dev/docs`, dev-only like every `/dev` page (decisions 0448 and 0449). The documentation is the reference you come back to; Sikai is the path through it, lesson by lesson.

**Where it stands: Task 42f.** The layout, the design ("card catalogue"), accounts (read freely; guest or signed in), the course page, the lesson reader with its drawer, search, three modules (decision 0450): "Start here", "A request, end to end" (a page load and a save through every file) and "Test CRUD, line by line" (its 18 files, each shown whole, a note on every line), progress: cards marked read and your place (0451), quizzes checked on the server (0452), and the first exercise, "Build Bookmarks" (0453): seven lessons from `pnpm new:feature bookmarks` to a tested feature, each step checked in the learner's own checkout by `pnpm learn:check`; then "Every kind of server call" (0455): the guards, the services and a public read, a product's functions, the error envelope and where errors become it, a server route, a scheduled job and a call out; then "Data and state" (0456): the Query cache and its defaults, reads that wait, the write engine and its hook, collections and `<DbScope>`, the preferences store, the cursor contract and pacing; then "The UI kit" (0457), part 1: the page frame, the table, the filter bar, the values a page shows, charts, links and pagination, dialogs and the form kit; and part 2 (0458): the list page and the form assembled from the kit, the frame around every page, the two smaller frames, the brand, the pages a failure gets, the primitives and rich text; then "Shared libraries and hooks" (0459): the list's URL and its pages, two languages, the head of a page, validation, the environment, headers and safe redirects, analytics and errors by consent, the session, and the small helpers and hooks; then "Tests in Vitest" (0460): unit tests, components in jsdom, server code on PGlite and on real Postgres, the api suite over HTTP, fuzzing every server function, the standard's tests and stories as tests, each lesson ending with how to write one; then "Tests in the browser and beyond" (0461): the harness the browser tests meet, flows, the browser review, visual snapshots, the flows in Firefox and WebKit, a failing network, mutation testing, load and k6, Lighthouse, and the ZAP and Semgrep scans; then "The packages" (0462): every package by the files that import it, then a lesson per family (TanStack Start and Router, the data libraries, the smaller TanStack libraries, React and its compiler, Zod and the environment, Drizzle and Postgres, Better Auth, the UI's packages, the services, the test tools), each with tables of what the code takes from it, counted on every build; then "Across every feature" (0463), from the cross-cutting guides: the per-request policy and its nonce, Trusted Types, cross-site calls and rate limits, the permission catalog and its checks, own records, the audit log, transactions, the repository's helpers, migrations, the server's log and the request id, the Docker image (migrate, serve, stop) and the work after the answer; then "The products as case studies", part 1 (0464): a lesson per need a product has, the core's part first and each product's in its strip blocks: a guest from the click to the claim, rows that are someone's, roles inside a team, pages that stay fresh, and public pages from the admin's rows; and part 2 (0465): Marquee, Chaal and Kharcha the same way, in two new lessons (money in whole minor units; answers from another service: the cache, the wait before a retry, a cooldown and a token) and in part 1's roles and freshness lessons; then "The standard, checked" (0466): the code that checks the standard, rule by rule: what a rule reads and is, `pnpm standard`, where a file goes, a file's length and its list, names, a server function's shape, the reason comments, and the editor hook with Biome's plugins; then flows and a glossary (0467): the page load and the save each open with their whole path drawn as a diagram, one step per file, and "Words this course uses" (third in "Start here") lists 43 terms, each with the lesson that teaches it.

## The parts

| Part | Path |
| --- | --- |
| Feature | `src/features/sikai/`: `lib/brand.ts` (`SIKAI_NAME`, `SIKAI_BRAND`, `sikaiTitle`), `lib/fonts.ts` (the preloads), `lib/call-number.ts` (`callNumbers`), `lib/place.ts` (`nextCard`), `lib/quiz.ts` (`hasQuizzes`), `lib/sikai-icon.svg`, `schema.ts`, `search.ts`, `keys.ts`, `queries.ts`, `collection.ts` (`sikaiReadRows`), `hooks/use-read-marks.ts`, `hooks/use-quiz-answers.ts`, `components/` (`quiz-card.tsx`: a quiz; `change-card.tsx`: an exercise's expected change; `flow-card.tsx`: a flow; `glossary-list.tsx`: a glossary) |
| Routes | `src/routes/_sikai/route.tsx` (the layout: guard, brand, stylesheet, 404) and `src/routes/_sikai/dev/learn/`: `index` (the course), `$lesson`, `search` |
| Server | `src/server/sikai/service.ts` over `src/server/learn/course.ts` (the reads it shares with `/dev/docs`) and `repository.ts` (progress and answers); `guest-data.ts` (a guest's marks and answers to its account) |
| Data (progress) | `src/server/db/schema/sikai.ts`: `sikai_progress` (migration `0077_core_sikai_progress`), one row per card a learner marked read; `sikai_answers` (`0078_core_sikai_answers`), a learner's last answer to each quiz |
| Guards | `src/middleware/sikai.ts`: `requireSikaiUser` (dev build, any session, guests too), `withSikaiServices` (`db`, `learner`) |
| Functions | `src/functions/sikai.ts`: `getSikaiCourse`, `getSikaiLesson`, `searchSikai` (each `requireDev`), `getSikaiProgress`, `setSikaiRead`, `getSikaiAnswers`, `submitSikaiAnswer` (`requireSikaiUser`, `withSikaiServices`) |
| Data | `virtual:sikai` (`vite/learn-plugin.ts`), built by `buildSikai()` in `scripts/learn/learn.ts` from `docs/course/`: the course, its lessons, and its quizzes' keys (`scripts/learn/quiz.ts`); its exercises are built by the same pass (`scripts/learn/exercise.ts`, `sikaiExercises()`) |
| Checker | `scripts/learn-check.ts` (`pnpm learn:check [<exercise> [<step>]]`): a learner's checkout against an exercise's steps |
| Look | `src/styles/sikai.css` (faces, tokens, the catalogue's classes; loaded by the layout), `src/styles/sikai.tailwind.css` (its Tailwind names, in `app.css`) |
| Tests | `tests/server/sikai.test.ts` (the reads over the real course), `tests/server/sikai-progress.test.ts` (marks, a lesson outside the course, a guest's claim), `tests/server/sikai-answers.test.ts` (answers checked and kept, refusals, an older version hidden, a guest's claim), `tests/unit/learn-quiz.test.ts` (the quiz block and every way it fails the build), `tests/unit/learn-exercise.test.ts` (an exercise's blocks, the ways a step fails the build, the comparison, and Build Bookmarks step by step), `tests/unit/learn-imports.test.ts` (the import scan and its tables), `tests/unit/learn-flow.test.ts` (flows and glossaries, and every way one fails the build), `tests/unit/sikai-place.test.ts` (`nextCard`), `tests/unit/sikai-tokens.test.ts` (contrast, motion, preloads), `tests/unit/dev-examples.test.ts` (404 in a plain build), the `/dev/learn` rows in `e2e/support/pages.ts` |

## A page of Sikai

- **Outside the `/dev` shell.** `_sikai` is a pathless layout whose pages are at `/dev/learn/…`, so none of the `/dev` header or sidebar renders. Its `beforeLoad` throws `notFound({ routeId: rootRouteId })` without `DEV_ROUTES`: a production build answers the root's plain 404, with nothing of Sikai's frame. Its `staticData.brand` and its head's links are there only with `DEV_ROUTES`.
- **Never indexed.** The layout's head adds `NOINDEX`. Each page sets only its title through `sikaiTitle()` ("Lesson · Sikai").
- **Server-rendered.** Each loader `await import`s `queries.ts` and awaits `ensureQuery`; the components read with `useSuspenseQuery`. A lesson that isn't one answers 404 from the loader. The search page loads only when `q` is set.
- **Search works without JavaScript.** The masthead's field and the search page's are a GET form to `/dev/learn/search` (localized); with JavaScript it is a client navigation. Search finds the sections that hold every word, as `/dev/docs` does, each hit with its lesson's call number.

## Accounts

Reading needs no account (the owner's choice, 2026-12-09). The masthead offers **Log in** (back to the page) and **Start as guest**: `setGuestScope("sikai")` then `signIn.anonymous()`, the apps' guest session (decision 0185) scoped to Sikai, so it is seeded with nothing. A guest is deleted with everything it made 7 days after it started, unless it signs up. Signed in, the shared `UserMenu` shows, and signing out comes back to `/dev/learn`.

## Progress and your place

Signed in (a guest too), each card's foot has **Mark this card read**; once marked, the card carries its date stamp and the button reads **Mark unread** (decision 0451). Signed out, the foot says how to keep your place, with Log in and Start as guest. The marks are one row each in `sikai_progress`, written through `useCrudMutation` over `sikaiReadRows` (Sikai's layout mounts `<DbScope>`), so a mark shows at once and goes back if refused.

- **Your place** is computed from the marks, never stored: `nextCard` gives the first unread card after the one marked last, else the first unread from the start. The course page counts the cards read and offers **Continue with …** (**Begin with …** with none read).
- **Every page reads progress, signed out too:** `sikaiProgressQueryOptions(null)` answers no marks without calling the server, so a component reads one query (`useReadMarks`) whoever is there. A loader awaits it beside its own data.
- **A guest who signs up or in** brings its marks to the account (`SIKAI_GUEST_DATA`); for a card both read, the account's time stays.
- **A lesson renamed or removed** leaves its rows: `getProgress` skips them, and the learner marks the new card again.

## Quizzes

A lesson's section can end with a quiz (decision 0452): a question and its choices, or "click the line", a question about real code whose lines are the choices. Answering needs an account, a guest's too (the owner's choice, 2026-12-10); signed out, the slip offers Start as guest and Log in.

- **The answer stays on the server.** The engine splits each quiz into the block the lesson carries (question, choices or code, the lines that may be picked) and its key (answer, the answers it takes, why, a version) in `SikaiData.quizzes`, which only the service reads. Search sees the question and the choices.
- **Check** sends the answer (`submitSikaiAnswer`); the server checks it, keeps it in `sikai_answers` (replacing the last one) and answers with the verdict, the right answer and why. The write waits for it (no optimistic change: only the server knows), then the lesson's answers are read again. The same button then reads **Try again**.
- **A changed quiz** (its question, choices, code or answer, not its explanation) gets a new version: an answer to the older one isn't shown, and the learner answers again.
- **The loader** reads the learner's answers only for a lesson with quizzes (`hasQuizzes`); signed out, none, without a call.
- **A guest who signs up or in** brings its answers, as its marks; for a quiz both answered, the account's answer stays.

## Exercises

A module can be an exercise (decision 0453): the learner builds a feature in their own checkout, one step per lesson, and `pnpm learn:check` says which steps are done. "Build Bookmarks" is the first: `pnpm new:feature bookmarks`, then an address column (`url`, unique) and its migration, the schemas, search and a taken address in the repository, a server function that asks whether an address is free, the list's column and the form's field, and a test.

- **The expected files are made, never read from the checkout.** The engine renders the generator's templates for the exercise's command and applies each step's changes in memory: step n's files are step n − 1's with its hunks. The shared lists (permissions, labels, the guards' table, …) are the entries the generator adds to them (`featureSharedEdits` in `scripts/lib/feature-templates.ts`, the generator's own data), so Sikai builds the same before, during and after a learner's exercise.
- **Its blocks**, each inside a `##` section of a lesson of the module:
  - ```exercise <id>``` holds the generator's command (`pnpm new:feature <name>` with `--title`, `--title-ne`, `--public` or `--localized`; not `--in`). It starts the exercise: its lesson is step 1, and each later lesson of the module one step more. The page shows the command, the files it writes and the shared files it adds to.
  - ```change <file>``` is a hunk: a line starting with a space is kept, `+` added, `-` removed; an empty line is a kept blank. Its kept and removed lines must be found exactly once in the file as the step before leaves it, at whole lines: a hunk that drifts fails the build. The page shows it as a change card with the file's line numbers and a button that copies the added lines (a shared file's hunk shows without numbers).
  - ```messages```: one `key: English | Nepali` per line, shown as a table.
  - ```migration <name>```: the SQL `pnpm db:generate --name <name>` writes, with any `-- lint-allow` line the step adds; `db:lint` must pass it at build.
  - ```check```: the commands `learn:check` runs for the step, one per line, once its files pass.
- **How `learn:check` compares.** Step by step, it looks for each changed file's expected lines in their order, not necessarily together (the learner may add more), as code: spacing, line breaks, quote marks, semicolons, trailing commas and the quotes round a key that needs none don't count, since Biome rewrites what the learner pastes. Comments and blank lines are the learner's own and aren't checked; imports count by module and name, wherever they sit. A message must be in both files, its Nepali not the English. A migration is one `NNNN_<name>.sql` holding its expected lines, `db:lint` clean and recorded in `drizzle/shipped.json`. Then the step's commands run. It stops at the first step not done, names what is missing (twelve at most) and links the step's lesson.
- **Writing a step.** Take the hunks from the real result: run the exercise on a branch (the generator, then each step), with `pnpm learn:check` after each. Keep a hunk to two or three kept lines that occur once in the file. Every step checks something (a change, a message, a migration or a command), and its lesson says `pnpm learn:check <exercise> <n>`. `tests/unit/learn-exercise.test.ts` checks that each step passes on its own files, fails on the step before's and still passes at the end, and that the finished feature holds the standard.

## The design: the card catalogue

A library's card catalogue: the drawer (the course), guide cards (modules), the cards on the rod (lessons). The full system is `docs/design/sikai.md`; in short:

- **Steel and card stock.** The masthead is the cabinet's steel drawer front, with the brass label holder (`.sk-label`, its rivets) as the home link. Pages are the drawer's floor (`--sk-ground`), lessons are cards (`.sk-card`, a 3px double rule under the head line, `.sk-card-head`).
- **Brass only on what you press** (the primary button, the current card's hole, links' underlines). Text on brass is ink.
- **Call numbers.** Module `m`, lesson `l` is `m.l` (`callNumbers(modules)`), set in the mono face: on each card's head, in the drawer, in search hits, in the previous and next links.
- **The rod.** `ol.sk-rod` threads its cards on one line with a hole per card. `data-passed` makes the run heavy: the cards marked read, or signed out, up to the current lesson; `data-read` fills a read card's hole with the rod's steel. The current card is pulled out of line (`.sk-pulled`) with a brass hole, which wins over a read one. `data-size="small"` is the rail's size.
- **The date stamp.** A read card carries `.sk-stamp` (`ReadStamp`): "Read" and the day in the mono face, in the stamp's violet ink (`--sk-stamp`), boxed and set 1.5° askew, on its head line in the drawer and at its foot.
- **Guide tabs** step across as modules go on: `.sk-tab` with `data-step` 0–3 (no inline style: the CSP forbids it).
- **Type.** Martel Sans ("Sikai Sans", 400/600/800) for every rank in both scripts, JetBrains Mono ("Sikai Mono", no ligatures: the course shows the characters typed) for code and call numbers. Fallbacks are metric-matched (Arial, Nirmala UI, Courier New), so swapping causes no layout shift.
- **The question slip.** A quiz is `.sk-slip`, tucked into the card: the code's ground, a dashed top edge, "Check yourself" in the mono face. Once answered, only the right option is tinted, marked "The answer" in the stamp's ink; the verdict ("Right", "Not quite") is stamped in the date stamp's box. Words carry right and wrong, never colour alone.
- **The expected change.** An exercise's hunk is `.sk-change`, on the code's ground with its file's path above: an added line is tinted `--sk-sel` with a 3px steel bar at its start and marked `+`, a removed one is muted, struck through and marked `−`. The marks and the strike carry the change, never colour alone.
- **One motion.** `.sk-pull` lifts a card 3px on hover or focus, only under `prefers-reduced-motion: no-preference`.
- **The kit follows.** `sikai.css` maps Graphite's tokens (`--background`, `--primary`, `--ring`, …) to the catalogue's, and the masthead redefines them for the steel, so shared components (buttons, the user menu, the language switcher) need no Sikai variant.

## Writing a lesson

The course's text is `docs/course/`, on the engine `/dev/docs` uses (`buildCourse`, decisions 0447 and 0448), so the rules are conventions.md's "The documentation (/dev/docs)":

- `course.md`: `# Sikai`, the introduction (the course page shows it), then `##` modules, each with a one-line introduction and its numbered lessons as links.
- `lessons/<slug>.md`: `# Title`, an introduction whose first paragraph is the summary (on the course page and the drawer), then `##` sections. `search` is not a lesson's slug.
- `notes/*.md`: line notes per region (`request.md`, `test-crud-server.md`, `test-crud-client.md`, `sikai.md`, `server-calls.md`, `data-and-state.md`, `ui-kit.md`, `ui-kit-crud.md`, `ui-kit-frames.md`, `ui-kit-base.md`, `lists.md`, `languages-and-head.md`, `validation-env-http.md`, `observability-session.md`, `helpers-and-hooks.md`, `tests-node.md`, `tests-whole.md`, `tests-browser.md`, `tests-outside.md`, `packages.md`, `security.md`, `permissions.md`, `database.md`, `operations.md`, `guests.md`, `products.md`, `money.md`, `upstream.md`, `standard.md`, `standard-rules.md`). Code comes from `// learn:start <name>` and `// learn:end <name>` markers in the real files, or a whole file; a lesson whose code or notes drift fails the build.
- **Every region of the course is `lines: all`:** each line with a letter or digit has its note. Start a doc comment's note at its first line of text (the bare `/**` needs none). Where a line repeats in a file (`return (`, `} catch (error) {`), let the note above run over it, or end that note on it with `to`. A whole file shows the markers of the regions inside it as blank lines.
- **A product in a lesson goes in strip blocks** (decision 0455): teach the pattern on core code (Test CRUD, Sikai's own guards), and put a product's part, in the lesson and its notes alike, between `<!-- <layer>:start -->` and `<!-- <layer>:end -->`; a paragraph about one ends with `<!-- @<layer> -->`. `pnpm strip-demo` then leaves a course that builds. Not a lesson file only a layer has: it would need its path in `scripts/strip-demo.ts` (at its size limit) and its outline line marked. So a lesson on the products is a lesson per need, the core's part first (decision 0464). A core file shown whole may hold a product's marked line: anchor its note on a core line above, whose note runs over it.
- **What the code takes from a package is a table, not prose:** `<!-- table: imports:<package> -->` lists each name the code imports from it, counted on every build (decision 0462), and `<!-- table: imports -->` every package. Give a table only to a package the core code imports: a product's package leaves `package.json` with `pnpm strip-demo`, and its table would fail the build.
- **A rule a guide already states is shown, not retold:** `<!-- doc: docs/guides/state.md#which-writes-are-optimistic -->` shows the guide's section in the lesson, as `/dev/docs` does (decision 0456). The target is the heading's id, lowercase with dashes; a line that doesn't parse fails the build.
- `tests/server/sikai.test.ts` checks that every block of code in modules 2 and 3 has notes and that Test CRUD's core files are shown whole.
- **A quiz** is a fenced block named `quiz` with an id (lowercase words joined by dashes, unique in the lesson), inside a `##` section: the question as one paragraph, then the choices (exactly one `- [x]`) or the code and its `answer:` anchor, then a blank line and why the answer is right (shown once answered). Its code shows without notes. An answer anchor drifts as a note's does, and fails the build the same way:

      ```quiz create-guard
      Click the line that refuses a user who may not create.
      <!-- code: src/functions/test-crud.ts#create -->
      answer: `requirePermission(`

      The middleware runs first, so the validator and the service never run for them.
      ```

  A choice quiz lists `- [ ] wrong` and `- [x] right` lines in place of the code and `answer:` lines.
- **A flow** draws a path through the code as a diagram (decision 0467): a fenced block named `flow` with an id, inside a `##` section: the caption, then `lanes:` with one to four lanes, then one step per line, `Lane | file | what it does`. Every lane holds a step, and every step's file must exist, so a file moved fails the build. Keep lane names short (they stand on end at the track's head) and the steps in the order the code runs:

      ```flow save
      A save, from the Create button to the row and back.
      lanes: Browser | Server | Database
      Browser | src/features/test-crud/components/test-crud-form.tsx | The form gives `useCrudForm` its mutations.
      Server | src/functions/test-crud.ts | `requirePermission` refuses first.
      Database | src/server/db/crud.ts | `insertOnce` writes the row.
      ```

  Name core files only: a product's file leaves with `pnpm strip-demo`, and its step would fail the build.
- **A glossary** is a fenced block named `glossary`, one term per line, `term | lesson-slug | what it means` (decision 0467). The build checks every slug against the course and shows the lesson's title in a "See" reference: a lesson renamed or removed fails it until the glossary follows. A new term the course leans on goes in "Words this course uses".

## Pitfalls already solved

- **Biome rewrites what a learner pastes:** it joins short imports onto one line, unwraps calls and unquotes keys (`"bookmarks": [` becomes `bookmarks: [`). The comparison ignores all three, so a hunk needs no particular layout (decision 0453).
- **A file on the `file-size` list can't take markers** if it sits at its listed length: the list only shrinks. Split the part the lesson shows into a file of its own and show it whole (`data-table.tsx`, decision 0457).
- **Code outside `LEARN_ROOTS`** (`src`, `tests`, `scripts`, `e2e`, `docs`) is read only when `LEARN_FILES` names it (`scripts/learn/learn.ts`): `vitest.config.ts`, four of `.storybook/`, `playwright.config.ts` and `stryker.config.mjs` are there for the lessons on the tests (decisions 0460, 0461; a `.mjs` file is highlighted as TypeScript), `vite.config.ts` for the lessons on the packages (0462), `Dockerfile` for the lesson on the image (0463; a file the highlighter has no grammar for shows as plain text, and its markers are `#` comments). Name the file, not its folder.
- **A file the generator grows can't be on the `file-size` list.** `sections.ts` sat at its listed length, so every `pnpm new:feature` failed the standard: the generator's admin sections are in `feature-sections.ts` (decision 0454).
- **Two navigation landmarks with one name** fail the browser review (`landmark-unique`): the rail is "Lessons", the card's previous and next links "Previous and next lessons".
- **Adding a NOT NULL column fails `db:lint`** (`adding-required-field`). Bookmarks' table is new and empty at step 2, so its migration says so with `-- lint-allow`; a learner who saved a row before then deletes `.data/pglite` (the lesson says so).

- **Sikai's masthead at 768px in Nepali:** the search field, the language switcher, Log in and "Start as guest" didn't fit, and the page scrolled sideways for a signed-out reader. The field shows from `lg`, the search icon below it (decision 0467).
- **A line marker takes its whole line:** `<!-- @apps -->` anywhere on a line removes the line, so a core sentence sharing it goes too. Put the product's sentence in a paragraph of its own, the marker at its end (decision 0464).
- **A 404 under `/dev/learn` keeps the frame.** A layout's `notFoundComponent` replaces the layout, so `SikaiNotFound` brings the frame itself; the guard's 404 goes to the root instead (`routeId: rootRouteId`).
- **Kit colours on the steel.** Without the masthead's token overrides, a ghost button's hover and the language switcher would draw Graphite's light-page colours on the dark steel.
- **The `font-sans` utility is the kit's face** (`@theme inline` writes Inter literally), so `sikai.css` maps `.font-sans` to Sikai's face too.
- **Links on cards.** Graphite's `hover:text-primary` would turn link text brass (unreadable on card); `.sk-prose a` keeps it brass-ink, ink on hover.
- **A /pattern/ anchor sees the code as the page shows it:** a tab is two spaces there, so `/^\tconst/` matches nothing; write `/^\s*const \{$/`. Write it bare after `###`: wrapped in backticks it is a text to find, and matches nothing.
- **A marker inside JSX is a JSX comment,** `{/* learn:start more */}`: a `//` line there renders as text (decision 0456).
- **A guide's section with a fenced code block can't be a `<!-- doc: … -->`** in Sikai: the block has no notes, and `tests/server/sikai.test.ts` fails every block of code without them (decision 0463). Say what the section says in the lesson, naming the guide's section.
- **A fenced code block written in a lesson fails the same test** in every module after "Start here": it has no notes. Show the real code from a marker, or say it in prose (decision 0466).
- **A new font package** needs its line in `PACKAGE_USES` (`scripts/learn/packages.ts`), or `/dev/docs` fails to build.
- **A "Log in" link's `redirect` has no #hash** (`useReturnTo()`): the server never sees the hash, so `location.href` made the server's HTML and the browser's differ on a page opened at an anchor (decision 0452).
- **A text anchor matches every line that holds it:** `return (` also matches `return () => clearTimeout(timer);`, and `invalid={a11y.invalid}` a longer line that ends with it. Anchor a line that repeats, or a short one, with a pattern fixed at both ends: `/^\s*return \($/` (decision 0458).
- **An anchor can't hold a backtick** (the anchor itself is written in backticks): pick another part of the line, or a `/pattern/`. A text that also appears in a JSX attribute on another line (`search={search}`) needs a pattern anchored to the line, `/^\s*search=\{search\}$/`.
- **A line a file repeats at one indentation can't be anchored** in that file shown whole: two tests that both call `await serverDown(page);` match one anchor twice. Show the file in regions, one per test (`network/writes.spec.ts`, decision 0461). Where the indentation differs, a pattern fixed at the start picks one: `/^ {2}docker\(/`.
