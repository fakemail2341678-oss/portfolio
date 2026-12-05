# Plan: sign-in and sign-out destinations, board drag error, dev:offline (2026-12-05)

A browser tour of every login and logout (production build, e2e harness, 2026-12-05) found every flow working. It also found these gaps, which the owner asked to fix:

- Dragging a card on Taskline's board logs "useInsertionEffect must not schedule updates" from `BoardCard` (`useSortable`, `@dnd-kit/react` 0.5.3, the latest). Its `DragDropProvider` destroys its manager in a `useInsertionEffect` cleanup, which updates every card's sortable.
- `pnpm dev:offline` fails at start: it blanks `SENTRY_AUTH_TOKEN` but not `SENTRY_ORG` and `SENTRY_PROJECT` from `.env` ("Set SENTRY_AUTH_TOKEN, SENTRY_ORG and SENTRY_PROJECT together, or none of them").
- Signing out of the admin, `/account`, the apps or `/dev` lands on the portfolio (`/`), which has no way back in. Signing in with no `?redirect=` lands on `/account`, a dead end for a non-admin.
- Marquee's command palette has no "Log out" (Taskline's, Kharcha's, Chaal's and the admin's do).
- A guest's menu offers "Create an account" and "Log out" but no "Log in".

## The owner's choices (2026-12-05)

- `/apps` stays public. It is not moved under `/dev`: the portfolio's case studies, the sitemap, `/f/<slug>` and `/l/<slug>` use it, and `/dev` is 404 in production.
- The products keep `/app/*`. Renaming it to `/work` would collide with the portfolio's case studies (`/work/taskline`, `/work/marquee`, `/work/chaal`, `/work/kharcha`) and break installed PWAs and emailed links.
- Signing in with no `?redirect=`: an admin lands on `/admin`, everyone else on `/apps`.
- Signing out stays in the section: admin to `/login?redirect=/admin`, `/dev` to `/login?redirect=/dev`, the apps to `/apps`, `/account` to `/login`. The products keep their own landings (as today).

| Task | What | Effort | Plugins | Status |
| --- | --- | --- | --- | --- |
| 1 | Taskline board: no "useInsertionEffect must not schedule updates" on drag | high | none | done (0394) |
| 2 | `pnpm dev:offline` starts with Sentry set in `.env` | low | none | done (0395) |
| 3 | Sign-in and sign-out destinations (the owner's choices above) | medium | none | done (0396) |
| 4 | Marquee's palette gets "Log out"; a guest's menu gets "Log in" | low | none | done (0397) |
| 5 | Taskline writes answer fast in dev (task Save, timer start and stop); Stop reads as Stop | high | none | done (0398) |
| 6 | Taskline calendar: long titles clip with an ellipsis | low | none | done |

## Task 1: Board drag error

Reproduce in `pnpm dev` (drag a card within a column and across columns). Find what remounts `DragDropProvider` (or what else runs the insertion cleanup) around a drop. Fix it on our side: keep the provider mounted, or patch `@dnd-kit/react` with `pnpm patch` if the bug is in the library (record which, and the upstream issue, in a decision). Check that keyboard moves (Alt + arrows) and the announcements still work. Task-end checks: typecheck, Biome, `pnpm standard`, the board's unit and story tests, and the Taskline board e2e spec once.

## Task 2: dev:offline

`scripts/dev-offline.ts` blanks `SENTRY_ORG` and `SENTRY_PROJECT` with the token. Optionally accept a port (`--port`, default 3000) so it can run beside `pnpm dev`; Vite's lock refuses a second dev server of the same project, so say so in recipes.md. Check: it starts, and admin@example.com signs in.

## Task 3: Sign-in and sign-out destinations (done, 0396)

- `landingAfterSignIn(session)` (`src/lib/session.ts`): `/admin` for whoever may enter it (or must turn on two-factor), `/apps` otherwise. Used by `afterSignIn(to?)` (login, sign-in code), the `_auth` guard (so Google comes back to `/login` when there is no `?redirect=`) and `/verify-email`'s Continue. `?redirect=` still wins.
- Sign-out: `UserMenu`, `Topbar`, `SiteHeader` take `signedOutTo`. Admin menu, topbar and palette: `/login?redirect=/admin` (`ADMIN_SIGNED_OUT_TO`, `src/features/admin/constants.ts`); `/dev`: `/login?redirect=/dev`; apps: `/apps`; `/account`: `/login`. Products unchanged.
- Tests: `tests/unit/session.test.ts` (the landing); `e2e/flows/auth.spec.ts` now expects `/apps` after a code sign-in and checks sign-out from the apps (`/apps`) and from `/account` (`/login`). Typecheck, Biome, `pnpm standard` clean; auth and account e2e 8/8.
- Guides: routing-data.md (`_auth`), apps.md. Left for the owner: nothing.

## Task 4: Marquee palette and the guest's menu (done, 0397)

Done: the search overlay (Marquee's palette) ends with `PreferenceCommands` when nothing is typed; `AccountMenuItem` takes a required `signIn` (apps: `/login?redirect=<here>`, products: their sign-in page). Chaal already had both. Typecheck, Biome, `pnpm standard`, `pnpm i18n:check` clean; `tests/components/navigation` 12/12. Guides: marquee.md, apps.md. Left for the owner: nothing.


- Marquee's palette: the shared `PreferenceCommands` sign-out, landing on `/app/marquee` (as its menu does).
- A guest's `UserMenu` (and the product menus that show a guest) gets "Log in" to `/login?redirect=<here>` (the product's sign-in page in a product), beside "Create an account". Both message files.
- Check: typecheck, Biome, `pnpm standard`, `pnpm i18n:check`, the menu's story or unit test.

## Task 5: Task Save and Start timer in dev (done, 0398)

Done: every Taskline write reads its answer (`taskDetail`, a summary, an entry's names) after the commit on the pool, in parallel, not inside the transaction (the pg warning's source: `taskDetail`'s `Promise.all` on the transaction's client, and `logTime`/`updateEntry`). The access resolver joins workspace + member and project + role (4 queries to 2). `startTimer` answers from its own rows. Counted on PGlite: start 14 to 8 queries, update 20 to 6 in the transaction plus 12 in parallel after it. On the page: Start and Stop change the pill and button at once (a provisional timer, rolled back on a refusal); Save shows "Saving…" (`WriteMark`) while the write is out; Stop is a primary `CircleStopIcon` with the word. Typecheck, Biome, `pnpm standard`, `pnpm i18n:check` clean; Taskline server tests 238/238 (the access count test now expects 2 and 4); task panel, shell, timesheet component tests; the timer e2e test passes with no pg warning. Left for the owner: try Save and Start in `pnpm dev` on Neon. Not done: the admin's time edits still name the entry inside their audited transaction (0398).

Reported on `/app/taskline/sandbox/t/WEB-11` (a guest's sandbox): Save and Start timer "not working". Measured on 2026-12-05 against WEB-7:

- Production build (local PGlite): both work at once (Save 200, the button turns to "Stop timer").
- `pnpm dev` (remote Neon, about 300 ms a query): both succeed, but slowly. `startTasklineTimer` takes 18 queries and 4,988 ms, then the `tasklineKeys.user` refresh. `updateTasklineTask` takes 24 queries and 7,385 ms. For several seconds the page shows no change, so it looks broken.
- The dev log also shows the pg warning "Calling client.query() when the client is already executing a query" (queries in parallel on one client, likely a `Promise.all` inside a transaction). pg 9 will remove this.

Work: count and batch the queries of both writes (and the shared access and revision steps every Taskline write runs), find and fix the parallel queries on one client, and make the start visible at once (the timer pill and button change on click, rolled back on failure). Stopping is as slow (same refresh), so the stop gets the same instant change.

The owner also saw Stop as "a black box only": the pill's and the task's Stop are a `SquareIcon` with `fill-current`, a solid square in the text colour, with no visible word on the pill. Give Stop a readable look: the primary colour, a smaller square or a stop-circle icon, and the word "Stop" or a tooltip.

Check with the dev log's `queries` and `ms` before and after. The owner confirmed (2026-12-05) that the timer did start, only late.

## Task 6: Calendar long titles (done)

The title span in `calendar.tsx` is now `block min-w-0 truncate` with `title={task.title}`, and the calendar page's `TaskSheetLink` is `block min-w-0 flex-1`, so a long title clips with an ellipsis inside its day and in "No date". Checked in the guest sandbox at 1400 px and 390 px, English and Nepali: "Fix the broken contact form" and "Sketch the mobile menu" no longer run into the next day. No decision: a plain CSS fix.

Left for the owner: at 1400 px a day cell shows only three or four letters of a title after the handle and two icons. If that reads too short, a two-line clamp (`line-clamp-2`) would show more; say so and it is a small follow-up.
