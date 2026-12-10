# Sikai

Sikai (सिकाइ, "learning") is the course through this repository at `/dev/learn`: an app of its own beside the documentation at `/dev/docs`, dev-only like every `/dev` page (decisions 0448 and 0449). The documentation is the reference you come back to; Sikai is the path through it, lesson by lesson.

**Where it stands: Task 40a.** The layout, the design ("card catalogue"), accounts (read freely; guest or signed in), the course page, the lesson reader with its drawer, search, three modules (decision 0450): "Start here", "A request, end to end" (a page load and a save through every file) and "Test CRUD, line by line" (its 18 files, each shown whole, a note on every line), and progress: cards marked read and your place (0451). Quizzes are Task 40b, the guided "Build Bookmarks" exercise Task 40c; more content is Tasks 41 and 42.

## The parts

| Part | Path |
| --- | --- |
| Feature | `src/features/sikai/`: `lib/brand.ts` (`SIKAI_NAME`, `SIKAI_BRAND`, `sikaiTitle`), `lib/fonts.ts` (the preloads), `lib/call-number.ts` (`callNumbers`), `lib/place.ts` (`nextCard`), `lib/sikai-icon.svg`, `schema.ts`, `search.ts`, `keys.ts`, `queries.ts`, `collection.ts` (`sikaiReadRows`), `hooks/use-read-marks.ts`, `components/` |
| Routes | `src/routes/_sikai/route.tsx` (the layout: guard, brand, stylesheet, 404) and `src/routes/_sikai/dev/learn/`: `index` (the course), `$lesson`, `search` |
| Server | `src/server/sikai/service.ts` over `src/server/learn/course.ts` (the reads it shares with `/dev/docs`) and `repository.ts` (progress); `guest-data.ts` (a guest's marks to its account) |
| Data (progress) | `sikai_progress` (`src/server/db/schema/sikai.ts`, migration `0077_core_sikai_progress`): one row per card a learner marked read |
| Guards | `src/middleware/sikai.ts`: `requireSikaiUser` (dev build, any session, guests too), `withSikaiServices` (`db`, `learner`) |
| Functions | `src/functions/sikai.ts`: `getSikaiCourse`, `getSikaiLesson`, `searchSikai` (each `requireDev`), `getSikaiProgress`, `setSikaiRead` (`requireSikaiUser`, `withSikaiServices`) |
| Data | `virtual:sikai` (`vite/learn-plugin.ts`), built by `buildSikai()` in `scripts/learn/learn.ts` from `docs/course/` |
| Look | `src/styles/sikai.css` (faces, tokens, the catalogue's classes; loaded by the layout), `src/styles/sikai.tailwind.css` (its Tailwind names, in `app.css`) |
| Tests | `tests/server/sikai.test.ts` (the reads over the real course), `tests/server/sikai-progress.test.ts` (marks, a lesson outside the course, a guest's claim), `tests/unit/sikai-place.test.ts` (`nextCard`), `tests/unit/sikai-tokens.test.ts` (contrast, motion, preloads), `tests/unit/dev-examples.test.ts` (404 in a plain build), the `/dev/learn` rows in `e2e/support/pages.ts` |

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

## The design: the card catalogue

A library's card catalogue: the drawer (the course), guide cards (modules), the cards on the rod (lessons). The full system is `docs/design/sikai.md`; in short:

- **Steel and card stock.** The masthead is the cabinet's steel drawer front, with the brass label holder (`.sk-label`, its rivets) as the home link. Pages are the drawer's floor (`--sk-ground`), lessons are cards (`.sk-card`, a 3px double rule under the head line, `.sk-card-head`).
- **Brass only on what you press** (the primary button, the current card's hole, links' underlines). Text on brass is ink.
- **Call numbers.** Module `m`, lesson `l` is `m.l` (`callNumbers(modules)`), set in the mono face: on each card's head, in the drawer, in search hits, in the previous and next links.
- **The rod.** `ol.sk-rod` threads its cards on one line with a hole per card. `data-passed` makes the run heavy: the cards marked read, or signed out, up to the current lesson; `data-read` fills a read card's hole with the rod's steel. The current card is pulled out of line (`.sk-pulled`) with a brass hole, which wins over a read one. `data-size="small"` is the rail's size.
- **The date stamp.** A read card carries `.sk-stamp` (`ReadStamp`): "Read" and the day in the mono face, in the stamp's violet ink (`--sk-stamp`), boxed and set 1.5° askew, on its head line in the drawer and at its foot.
- **Guide tabs** step across as modules go on: `.sk-tab` with `data-step` 0–3 (no inline style: the CSP forbids it).
- **Type.** Martel Sans ("Sikai Sans", 400/600/800) for every rank in both scripts, JetBrains Mono ("Sikai Mono", no ligatures: the course shows the characters typed) for code and call numbers. Fallbacks are metric-matched (Arial, Nirmala UI, Courier New), so swapping causes no layout shift.
- **One motion.** `.sk-pull` lifts a card 3px on hover or focus, only under `prefers-reduced-motion: no-preference`.
- **The kit follows.** `sikai.css` maps Graphite's tokens (`--background`, `--primary`, `--ring`, …) to the catalogue's, and the masthead redefines them for the steel, so shared components (buttons, the user menu, the language switcher) need no Sikai variant.

## Writing a lesson

The course's text is `docs/course/`, on the engine `/dev/docs` uses (`buildCourse`, decisions 0447 and 0448), so the rules are conventions.md's "The documentation (/dev/docs)":

- `course.md`: `# Sikai`, the introduction (the course page shows it), then `##` modules, each with a one-line introduction and its numbered lessons as links.
- `lessons/<slug>.md`: `# Title`, an introduction whose first paragraph is the summary (on the course page and the drawer), then `##` sections. `search` is not a lesson's slug.
- `notes/*.md`: line notes per region (`request.md`, `test-crud-server.md`, `test-crud-client.md`, `sikai.md`). Code comes from `// learn:start <name>` and `// learn:end <name>` markers in the real files, or a whole file; a lesson whose code or notes drift fails the build.
- **Every region of the course is `lines: all`:** each line with a letter or digit has its note. Start a doc comment's note at its first line of text (the bare `/**` needs none). Where a line repeats in a file (`return (`, `} catch (error) {`), let the note above run over it, or end that note on it with `to`. A whole file shows the markers of the regions inside it as blank lines.
- `tests/server/sikai.test.ts` checks that every block of code in modules 2 and 3 has notes and that Test CRUD's core files are shown whole.

## Pitfalls already solved

- **A 404 under `/dev/learn` keeps the frame.** A layout's `notFoundComponent` replaces the layout, so `SikaiNotFound` brings the frame itself; the guard's 404 goes to the root instead (`routeId: rootRouteId`).
- **Kit colours on the steel.** Without the masthead's token overrides, a ghost button's hover and the language switcher would draw Graphite's light-page colours on the dark steel.
- **The `font-sans` utility is the kit's face** (`@theme inline` writes Inter literally), so `sikai.css` maps `.font-sans` to Sikai's face too.
- **Links on cards.** Graphite's `hover:text-primary` would turn link text brass (unreadable on card); `.sk-prose a` keeps it brass-ink, ink on hover.
- **A new font package** needs its line in `PACKAGE_USES` (`scripts/learn/packages.ts`), or `/dev/docs` fails to build.
- **An anchor can't hold a backtick** (the anchor itself is written in backticks): pick another part of the line, or a `/pattern/`. A text that also appears in a JSX attribute on another line (`search={search}`) needs a pattern anchored to the line, `/^\s*search=\{search\}$/`.
