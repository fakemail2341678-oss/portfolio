# The showcase apps

Small, complete apps under `/apps/<slug>` that visitors try without an account (decisions 0185–0189): Notes and Links (decisions 0190, 0191), Habits (0193) and Forms (0195). Kanban, the first (0188), grew into Taskline and moved there in Part 5 Task 48 ([taskline.md](taskline.md), 0210). Expenses (0192) moved into Kharcha in Part 8 Task 95 ([kharcha.md](kharcha.md), 0289). Their old addresses redirected there until Task 111a (0322); now they are the 404. The whole folder is the `apps` layer of `pnpm strip-demo`; guest sessions stay with the core.

## How a visit goes

1. `/apps` lists the apps; `/apps/notes` is Notes' landing: what it does, **Try it now** and **Sign in**. Both pages are indexable and in the sitemap.
2. **Try it now** calls `authClient.signIn.anonymous()`. Better Auth creates a guest (a user row with `is_anonymous`, the name "Guest", a `…@anonymous.placeholder.invalid` address) and a session; an after hook gives the guest every app's sample rows in the page's language and the signed `guest_claim` cookie (0186). The landing re-renders as the app.
3. A banner on every app page says the guest's data is deleted after 7 days and links to sign-up. The guest's menu offers "Create an account" and "Log in" (back to the page, 0397). Account pages send a guest to `/upgrade`. Signing out of the apps lands on `/apps`, and signing in with no `?redirect=` lands there too unless the account may enter the admin (0396).
4. Signing up (and verifying) or signing in moves the guest's rows to the account: the anonymous plugin's `onLinkAccount` when the browser still holds the guest's session, otherwise `claimGuestData` with the cookie (after a two-factor sign-in, or on the verify-email landing). Both are one transaction, and idempotent.
5. Guests nobody claimed are deleted by `GET /api/cron/guests` (daily), with their rows (foreign keys cascade) and uploads (through the attachments service).

## The gallery (0322)

`/apps` shows two sections: **Products** (Taskline, Kharcha, Marquee, Chaal) and **Small apps** (the four here). Both come from `src/features/apps/lib/registry.ts`:

- `APPS` (with `APP_SLUGS`): the small apps, at `/apps/<slug>`, inside this frame. The server half (`src/server/apps/registry.ts`) knows only these.
- `PRODUCTS`: one `ProductEntry` per product (brand name, tagline, description, icon file in `public/<id>/`, landing link, admin link and its read permission). A product keeps its own address (`/app/<name>`) and frame; each entry and its imports sit in the product's layer markers, so `pnpm strip-demo` takes a stripped product's card with it. Its sitemap line is its own layer's.

**Installed on its own (0468):** `/apps` has a manifest (`src/server/apps/manifest.ts`, answered by the app's manifest route): it opens on the gallery, stays inside `/apps`, and has a shortcut per small app. `_apps`'s `staticData.manifest` makes the root link it in place of the app's.

The app switcher in the header lists both, under headings. `/admin/apps` ends with a link to each product's admin overview the user may open.

**Keys in the frame:** G H is the gallery; G then N, L, B or F opens Notes, Links, Habits or Forms (`goKey` on each `AppEntry`); C starts a new note, link, habit or form on each list (`useActionShortcuts`, bound only while the quota allows one). `?` lists them.

## What a guest can't do (0185)

Nothing in the admin area (no permissions, not even the baseline role's), no account change (Better Auth `GUEST_REFUSED_PATHS`, `requireUser`), no email (`sendEmail` refuses `.invalid` addresses), no analytics identity, and nothing public: an app checks `context.user.isGuest` before publishing a short link, a form or a shared note. Guests are left out of `/admin/users`, the role counts and the dashboard.

## The shape of an app

| Piece | Where | Notes |
| --- | --- | --- |
| Client registry entry | `src/features/apps/lib/registry.ts` (`APP_SLUGS`, `APPS`) | name, tagline, description, icon, its G letter, usage labels |
| Server registry entry | `src/server/apps/registry.ts` (`APP_SERVERS`) | `seedGuestData`, `claim`, `usage` |
| Tables | `src/server/db/schema/apps/<app>.ts`, exported from the schema index with `// @apps` | `note`, with its images as attachments |
| Feature code | `src/features/apps/<app>/` | `types.ts`, `schema.ts`, `search.ts`, `keys.ts`, `queries.ts` (reads, and one `<app>Mutations` object for the write hook), `collection.ts` (the rows the writes change), `lib/uploads.ts`, `components/` |
| Repository and service | `src/server/apps/<app>/` | every query takes the owner (`ownedBy`); quotas in the service, counted under `lockQuota` (0199) |
| Server functions | `src/functions/apps/<app>.ts` | `.middleware([requireAppsUser, withAppsServices])`, then one service call; a `list…` that returns a user's whole set (bounded by its quota) says so in `// list:` |
| Routes | `src/routes/_apps/apps/<app>/` | `index.tsx` (landing or notes), `$noteId.tsx` (private), `s/$token.tsx` (shared); loaders import `queries.ts` on demand (0194) |
| Admin usage | `usage(db)` on the server entry, and its main table as `owned` | accounts and guests with notes, `rows` (notes, images) and `parts` (shared notes: some of those rows, shown beside them, not added to the total). The page's Accounts counts each account once across the apps' `owned` tables (0358) |

**Ownership (0187):** every table has `owner_id text not null references user(id) on delete cascade`. A repository function takes the owner and adds `ownedBy(table, ownerId)` to every query, so someone else's row is simply not found. There is no permission on app functions; the guard test checks that every function in `src/functions/apps/` runs `requireAppsUser` then `withAppsServices`.

**Not audited:** app rows are their users' own data, not admin actions (0186).

## Adding an app

1. Add the slug to `APP_SLUGS` and an entry to `APPS` (messages in both languages, a `goKey` no other app uses), and an entry to `APP_SERVERS` with its `seedGuestData`, `claim` (one `update … set owner_id = to where owner_id = from` per table, children first) and `usage`.
2. Tables in `src/server/db/schema/apps/<app>.ts` with `owner_id` as above; export them from the schema index with a `// @apps` line; `pnpm db:generate`.
3. Repository and service in `src/server/apps/<app>/`, tested on PGlite: ownership isolation first (user A can't read or change user B's rows), then quotas (a create takes `lockQuota(tx, "<app>:<user id>")` in its transaction before it counts), the seed and the claim.
4. Functions in `src/functions/apps/<app>.ts` and their names in the guard test's `APP_FUNCTIONS`.
5. Routes under `src/routes/_apps/apps/<app>/`: the landing at `index.tsx` with `seo()` (add it to `INDEXABLE` in `tests/utils/indexable-pages.ts`), inner pages private; every route in `e2e/support/pages.ts`. The sitemap and the gallery pick the app up from the registry. A loader imports the app's `queries.ts` with `await import(…)`, never statically (0194).
6. Add the new paths to the `apps` layer in `scripts/lib/strip-layers.ts`.
7. A flow in `e2e/flows/` that a guest can use it and keeps it on sign-up.

## Writes (0321)

Every write of an app goes through the write hook (`useCrudMutation`, state.md "Writes"), as the admin's do.

- **The rows:** each app's `collection.ts` holds `crudCollection` descriptors over the user's cached reads, one per user (`collectionPer`): Habits' `habitRows` (the overview's habits and each habit's page) and `checkinRows` (the strip's days), `linkRows`, `noteRows`, Forms' `formRows` (the list) and `formDetailRows` (the builder). A page reads Query (`useSuspenseQuery` after the loader's `ensureQuery`) and shows each row as its collection has it (`useLiveRows`), with `WriteMark` beside its name while a write is out.
- **Optimistic, safe to send again:** a check-in (it sets the day's count), a new habit (with the browser's `newId()`; `insertHabit` is `insertOnce`, and the quota is counted after the insert, so a repeat at the quota is not refused), edits, archiving, pausing a link, pinning a note, opening or closing a form, and every delete (with Undo instead of a confirm, and `.catch(deletedAlready)`, so a delete sent again after it landed ends as done).
- **Waiting:** a new note and a new form (their editor opens on the server's copy), a new link (the server makes its slug), the note editor's and the form builder's saves (the draft is already on screen, and the next save needs the version this one returns), and sharing a note (the server makes the link, and who can read a note changes only once it holds).
- **A dialog's save** (a habit, a link's edit) closes the dialog when the change shows. If the server refuses it, the dialog opens again with what was typed and why (`RefusedSave`, with `CrudFormReturned` inside the dialog).
- **TanStack DB (0189):** the `_apps` layout mounts `<DbScope>`, so the collections exist on app pages and nowhere else. Route files never import a collection module.

## Notes (0190)

- **Search:** a generated `search tsvector` (title A, body text B, the `simple` configuration: no stemming, so Nepali works as written) with a GIN index; `websearch_to_tsquery` takes quoted phrases and `-word`. The server returns ranked ids; the list shows those rows of its TanStack DB collection.
- **Images:** an app user holds no `attachments:upload`, so the editor gives `ImageGalleryField` Notes' own `UploadTransport` (`features/apps/notes/lib/uploads.ts`, the `notes` scope, 30 uploads an hour). Any app that uploads does the same.
- **Sharing:** accounts only; a random token, revoked by clearing it. The shared page `/apps/notes/s/$token` is public and `noindex` (in the head and in `X-Robots-Tag`, `src/middleware/robots.ts`).
- **Export (0481):** "Export" on the list saves every note, archived ones too, as one Markdown file. `exportNotes` converts each sanitized body on the server (`src/server/rich-text/markdown.ts`, `richTextToMarkdown`, over `htmlparser2`), and the page writes the file in the reader's language (`lib/export.ts`, `notesMarkdown`): a `#` section per note (the editor's headings are `##` and `###`), a line of tags, flags and date, the body, the images by address, a rule between notes.
- **Quotas:** 500 notes per user, 8 images per note.

## Links (0191)

- **Redirect:** `/l/$slug`. Request middleware (`src/middleware/short-links.ts`) finds the link; the handler returns its 302 or falls through to the localized 404. Only an account's active, unblocked, unexpired link redirects; a guest's or a banned account's never does (`mayPublish`, 0355; the same holds for a published form and a shared note). `linkState` (`lib/state.ts`) says why one doesn't, for the server and for /admin/links' Unblock, which shows at once; a banned owner's links show as "Owner banned" there and never under Live (0358). An edit refuses an expiry already past, as a create does. At most 60 clicks a minute from one visitor are recorded (per server instance); the redirect itself never waits. The click is recorded with `waitUntil` and keeps no IP: the referrer's host, a country, a device class.
- **Statistics and QR:** 30 days in Nepal time, top referrers, countries and devices; the QR code as SVG or PNG.
- **Moderation:** `/admin/links` (`links:moderate`): block or delete, audited. A blocked link stays off whatever its owner does, and its owner can't delete it (that would free its short name for a new, unblocked link; 0354).
- **Quotas:** 200 links per user, 30 creates an hour; slugs unique across everyone, never changed after creation.

## Habits (0193)

- **Streaks on calendar days:** `features/apps/habits/lib/streaks.ts` takes "today" from `todayInZone(APP_TIME_ZONE)` and works on "YYYY-MM-DD" strings. Unscheduled weekdays neither count nor break a streak; today stays open until it ends. The server computes each habit's streak, best and 30-day rate from every check-in.
- **Check-ins** are rows of `checkinRows` over the overview query: a tap sets the day's count (back to none after the target) through the write hook, one write at a time per day, rolled back with a toast if refused; the refetch after the save brings the new streak. Today and the 366 days before only.
- **Heatmap:** server-rendered SVG, 53 weeks by 7 days (`lib/heatmap.ts` places the cells).
- **Export (0481):** "Export CSV" on the list saves every check-in of every habit, archived ones too: one row per habit and day (date as written, habit, check-ins, check-ins a day), by day, then in the habits' order (`exportHabitCheckins`, `lib/export.ts`'s `habitsCsvColumns`).
- **Quotas:** 20 habits.

## Forms (0195)

- **Definitions are data:** `features/apps/forms/lib/fields.ts` is a Zod union of nine field types; `toZodSchema(fields)` makes the schema a response must pass, used by the public form's validators and again by the server. Answers are keyed by field id and choices stored as option ids (both made in the browser), so renaming keeps the answers.
- **Builder** (`/apps/forms/$formId`): a draft in the page; Save validates it with `saveFormInputSchema` and sends it against the loaded version (stale: Reload). Problems are keyed like the input (`fields.2.label`). The palette and the questions share one dnd-kit provider (a type dropped on a question goes in there); every palette entry also has an add button, and questions move with Alt + ↑/↓. Publishing keeps the version and needs an account.
- **Public page** `/f/$slug`: outside every section (its own frame, no session lookup), an account's published form only, `noindex` in the head and `X-Robots-Tag`. Submissions: honeypot, Turnstile, 5 an hour per sender and form (`clientIpHash`), the form's schema, 1,000 per form. A published form keeps a question: a save that removes the last one is refused until the form is taken down (0358). The submit waits for the server (`// write: irreversible`): the captcha's token is used once, so the write hook's retries can't send it again. The CSV keeps numbers as numbers.
- **Results:** `summarize` (`lib/results.ts`) per question, the responses in a `DataTable` (`?page=`), every response as CSV. The three apps' exports share `ExportButton` (`features/apps/components/export-button.tsx`): it waits while the file is made and shows a failure as a toast.
- **Quotas:** 20 forms per user. A submission whose answers don't match the form's question ids (the questions changed since the page loaded) is a CONFLICT asking to reload (0199).

## Turning guest sessions off

Remove `anonymous(…)` from `src/server/auth/auth.ts` and `anonymousClient()` from `src/lib/auth-client.ts`, and the "Try it" buttons. The guards can stay: they never match without guests.

## Pitfalls already solved

- **A scroll region needs `relative`:** an `sr-only` label inside a sideways-scrolling board is absolutely positioned and escapes the region, widening the page on phones (the review's overflow check). The board's region is `relative`.
- **Route files never import a collection module:** a loader's import is in every page's JavaScript (0151), and a collection brings TanStack DB with it. Constants a loader needs live in `queries.ts`.
- **A server handler falls through only to a page:** `next()` in a route's `server.handlers` throws unless the route has a component, and a route with a component may not import server code. `/l/$slug` has an empty component behind a `beforeLoad` that throws `notFound()`, and does its lookup in request middleware, which hands the answer to the handler in `context`.
- **Grouping by a parameterized expression:** `group by to_char(at at time zone $4)` doesn't match `select to_char(at at time zone $1)`, because every value in a `sql` template is its own parameter. Group by position: `` .groupBy(sql`1`) ``.
- **A loader's imports are in every page:** a route that imports its `queries.ts` statically puts the queries and every server-function stub of the app in the entry chunk (`check-bundle.ts` fails). Import it inside the loader (0194).
- **A button's name holds its visible text:** an `aria-label` that leaves out what the button shows ("Tue 27") fails axe's label-content-name-mismatch. Keep the visible text and add the rest in an `sr-only` span (`checkin-button.tsx`; the button is `relative` so the span stays inside).
- **Deleting what the page shows:** invalidating a detail query while its page is still mounted refetches a 404. A delete from a habit's page or the note editor invalidates the lists only and goes back to the list as soon as the change shows (`onChange`), where the Undo toast is.
- **A page outside every section renders its own frame:** `/f/$slug` has no layout, so its component draws the header, preloads the fonts in its `head` and sets `staticData.session: "skip"` (a respondent has no session to look up).
- **A two-factor sign-in loses the guest's session:** the password step clears the session cookie before the anonymous plugin's hook runs; the `guest_claim` cookie and `claimGuestData` after sign-in are what keep the data.
- **"Too many attempts" when trying an app:** guest sign-ins are limited per address and per hour (30, `GUEST_SIGN_INS_PER_HOUR`), counted in the database. Mobile carriers share one address among many visitors, and in dev every attempt is 127.0.0.1 (dev builds don't limit it). The try button names the limit instead of "wait a moment" (0201).
- **A guest's start waits for its sample rows:** the after hook seeds in the sign-in's request, which ends with a 504 after 30 s (`REQUEST_TIMEOUT_MS`), and over a distant database each statement is a round trip (about 300 ms to Neon from a development machine). A seed is one insert per table with its ids made in code, and a product's samples go only to guests started there (its `section`): Taskline's sandbox took 144 statements row by row and went to every guest, so "Try it" timed out (0391). `tests/server/taskline.test.ts` holds its budget.
- **A count then an insert isn't a limit:** under READ COMMITTED two requests both count `quota − 1` and both insert. Take `lockQuota` (`src/server/db/quota.ts`, core since 0206: a transaction-scoped advisory lock per owner, or per form for responses) before the count, inside the same transaction (0199).
- **A session can be a guest's** (`session.isAnonymous`, 0185): visitors trying the apps. They hold no permissions; `requireUser` refuses them, so account functions must use it (or a `requirePermission`), and the apps use `requireAppsUser` + `withAppsServices`. App tables have `owner_id` and every query goes through `ownedBy`.
