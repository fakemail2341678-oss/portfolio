# Decisions 0366–: After the plan (from 2026-12-02)

Part of the record of decisions; the index of every file is [README.md](README.md).

## 0366: CI's failures after Task 127a, the owner's résumé as content, and "Try it with demo data"

- **Date:** 2026-12-04. Records: `docs/guides/portfolio.md` ("Content and seeding", "Trying a product"), `scripts/lib/portfolio-data/`. Guide: `docs/guides/marquee.md` is unchanged (the party's read is now as any page's).
- **CI, each reproduced before it was fixed:**

  | # | Failure | Cause | Fix |
  | --- | --- | --- | --- |
  | 1 | Every template row but `--keep-apps`: `Cannot find module '@/middleware/robots'` in `tests/server/middleware.test.ts` | 0364's test of the robots middleware sat outside the file's `apps:start` block, and `src/middleware/robots.ts` is the apps layer's | The test moved inside the block. The seven rows (strip-demo, `new:feature`, typecheck, check, knip, test, the migration check) were run locally in worktrees with CI's environment |
  | 2 | The review of `/admin/roles/permissions` at 390 and 768: horizontal overflow | Radix's checkbox server-renders a hidden, absolutely positioned input beside each box until it hydrates (it can't know there is no `<form>` before). The matrix's scroll box wasn't positioned, so the hundred inputs escaped it and widened the page; on a slow runner the review measured before hydration removed them | The scroll box is `relative`: the inputs scroll with the table. Reproduced locally with Chrome's CPU throttled eight times |
  | 3 | The same page: CLS 0.026 at 768 | The streamed HTML paints the table before its last rows arrive; with an automatic layout a later row's longer word widened the first column (103 to 121 px) and every row above wrapped again | `table-fixed`, with the widths on the header's cells (`w-48`, `w-28`): the columns never depend on rows still arriving. The same 0.0263 reproduced under throttling, and 0 after |
  | 4 | `/app/marquee/party/$code` signed out: `GET getMarqueeParty` on the first load | Its read was `staleTime: 0`, so a hydration more than a second (Query's minimum for a suspense read) after the server's read asked again: row 1 of 0364's table, for the account pages | `FRESH.page`. A later visit still reads it again: its loader forgets an earlier visit's answer (`forgetEarlierVisit`, 0361) |

  Flaky only (passed on retry), not changed: `/app/chaal/puzzles training` at 390 (a layout shift of the board's rows once, not reproduced under throttling). The watch page's read has the same `staleTime: 0`; its first-load calls are allowed by `FIRST_LOAD_ASKS` for its playback write, so the review can't tell, and it is left as it was.
- **The owner's content (0340 still holds: nothing invented):** the owner gave their résumé, so the profile (role, address, headline, intro, manifesto, three paragraphs of bio with the degree, principles, four honest numbers, the toolbox), both jobs, three skills cards and four process steps are theirs now. The internship's dates aren't in the résumé: it is set to the six months before the current job and says so in `experience.ts`. GitHub and LinkedIn stay placeholders until the owner gives the addresses. The owner asked for journal posts: three, each about work in this repository (Kharcha's money, the first load, row 2 and 3 above). No testimonial: a quote nobody said would be a fabricated review.
- **The small apps as case studies:** Notes, Links, Habits and Forms follow the four products, each with four chapters from its guide, one screen (`notes-list`, `links-list` and `habits-overview` taken as a new guest per language, who got the app's samples: `guest: true` in the screens spec; `forms-builder` as the member) and a social card.
- **"Try it with demo data" beside "Try the live app":** the live app opens the product as the visitor is: signed out, its landing; signed in, their own space, which can be empty. That was the owner's report: Taskline showed no sample project, because a guest started in another product (Kharcha, Marquee and Chaal scope their guests, 0236) has no sandbox. The demo button (`case-study/try-demo-button.tsx`) always ends on sample rows: signed out, a new guest (scoped to Kharcha for Kharcha); signed in, `prepare` (Taskline's `startTasklineSandbox`, which returns the sandbox there is). It opens Taskline's sandbox projects, Kharcha's Home or the small app. The portfolio reads no session (`session: "skip"`), so the button asks for it on the click. The file is shared by the apps, Taskline and Kharcha layers (`SHARED` in strip-demo).
- **The case study's column is pinned as a whole:** the facts were `sticky` and the buttons below them weren't, so on a wide screen the buttons scrolled over Role and Client.
- **Alternatives considered:** `useQuery` for the matrix's data with a client-only render (it would move the first paint, and the page must render on the server); hiding the checkboxes' inputs with CSS (they are Radix's, and its form behaviour needs them inside a form); a demo that signs out a guest of another product and starts a new one (it would drop what that guest made without asking).

## 0367: Production opens on the portfolio, not on Marquee

**What:** The redirect of `/` and `/ne` to `/app/marquee` in Vercel and Docker builds (0252, kept by 0344) is gone: production serves the portfolio at `/`, as dev and e2e always did. Marquee stays at `/app/marquee`, linked from the portfolio's case study and the apps gallery. From 2026-12-04 Coolify is the main host and Vercel the secondary one.

**Why:** The owner's choice (2026-12-04): the domain is the owner's portfolio. With the redirect its home page was unreachable in production, and production disagreed with dev and e2e about what `/` is.

**Alternatives considered:** keeping Marquee at `/` (the deployment stays one product); one domain per product (more DNS and certificates for no gain now).

## 0368: The finished plan and Part 9's audit leave the repository; the decisions are one file per Part

**What:** The cleanup of 2026-12-04:

- **Removed:** `docs/PLAN.md` (every Part done), `docs/history/`, `scripts/audit/` (and knip's `openssl` ignore it needed), the `plan-task` skill, `.impeccable/critique/` and `.cta.json`. All stay readable in git at `58a686b`.
- **PLAN 15.6** (which writes are optimistic) moved to state.md, "Which writes are optimistic"; the `write-class` rule's messages point there.
- **PLAN citations** were stripped from code comments, tests and docs (632 in 521 files). Shipped migrations and the decisions keep theirs: they are records.
- **The decisions** moved from one 1.2 MB file to `docs/decisions/<NN>-<part>.md`, split by number range, with the index in `docs/decisions/README.md`. `pnpm docs:index` writes it from every file's headings, and its test also checks that each number appears once and the numbers rise. A comment cites `decision NNNN`, never a file. A new decision goes at the bottom of the newest file.
- **CLAUDE.md** went from 42 kB to about 14 kB: the task-history paragraph went, the rules stayed.
- **Packages:** carets updated within their ranges; the exact pins' patches bumped by the owner's choice (0119): Biome 2.6.10, Playwright 1.65.2, Vitest and `@vitest/*` 5.1.2, axe 4.14.1, the inlang plugins. Sentry, posthog-js, Nitro and dnd-kit wait for a task with tests.
- **`.dockerignore`** leaves out `docs`, `tests`, `e2e`, `.storybook`, `.github`, `.impeccable` and Markdown: the image build reads none of them.
- **Kept by the owner's choice:** Marquee as it is (player, probe and ads), the template machinery (`strip-demo`, markers, CI's template job), the browser review's full matrix, and `test:mutation`, `test:visual` and `test:load`.

**Why:** The owner asked for the repository cleaned up. A 1.2 MB decisions file and a 760 kB finished plan were too large for editors and AI sessions, CLAUDE.md cost about 10k tokens in every session, and 632 comments cited a file that no longer existed.

**Alternatives considered:** keeping PLAN.md as a record (nobody read it whole, and git keeps it); deleting the decisions (code cites about 2,960 of their numbers); stripping the decision citations too (they still resolve); splitting the decisions by year (the Parts are how the code and the guides are organised).
