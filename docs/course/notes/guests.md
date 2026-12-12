# The products as case studies: guests and owners

Notes for the module "The products as case studies", its lessons on guest sessions and on rows that are someone's: the owners of a guest's rows, Better Auth's hooks, the claim cookie, the seed, the claim and the cleanup, then ownership, quotas and the course's own rows. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/server/guests/data.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only: the build fails if a browser bundle reaches this file. Each owner is imported from its own module; a product's import ends with its layer's marker, so `pnpm strip-demo` drops the line with the product.

### `What owns rows a guest can make`

The doc comment: the list below is every owner, and both the start and the claim go through it in one transaction.

### `export type GuestData = {`

What an owner gives the core: a name, maybe a section, and three functions over a transaction (`Tx`), never the whole database, so that each runs inside the caller's transaction.

### `/** Its name in logs`

A name for the log lines.

### `The section whose guests it seeds`

Optional. An owner that starts guests from its own pages sets it; the `guest_scope` cookie those pages set names the section.

### `/** Sample rows for a new guest`

The seed, in the language the guest started in, so the samples read in the page's language.

### `/** Moves every row of`

The claim: from the guest's id to the account's.

### `Removes the rows of expired guests`

Optional, for rows that can't be deleted with the user row by a cascading foreign key (rows other people's rows point at). Most owners have none.

### `export const GUEST_DATA`

Every owner, in order. The core's own (the course's) is last; a product's line goes with its layer.

### `The owners a new guest is seeded from`

The doc comment of the filter below: a scope picks its section, no scope picks the rest.

### `export const guestOwnersFor`

The owners list is a parameter with the real list as its default, so a test passes its own owners. With a scope, the owners of that section; without, the owners with no section at all.

## src/server/sikai/guest-data.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only, as every owner. It imports only the type and the course's own claim.

### `Sikai's guests (decision 0451)`

The doc comment: no samples, the read cards go to the account, and when both read a card, the account's time stays.

### `export const SIKAI_GUEST_DATA`

The course's entry in `GUEST_DATA`.

### `slug: "sikai",`

Its name in the logs, and its section: a guest started from the course is seeded from the course alone.

### `seedGuestData: async () => {},`

Nothing to seed: a new learner starts with no cards read.

### `claim: claimProgress,`

The service's claim, which moves the read cards and the answers ("Rows that are someone's").

## src/server/guests/auth-hooks.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only. The imports: the scope cookie's name and parser (shared with the client, which sets it), the hook's context type, the language to seed in, the sign-in path, the database, the log, the claim cookie, the owners and the service.

### `Better Auth's side of guest sessions`

These two functions are passed to Better Auth in `src/server/auth/auth.ts`: one as an after hook, one as the anonymous plugin's `onLinkAccount`.

### `created a guest: the`

The doc comment of the after hook. A failed seed doesn't fail the sign-in: a guest with empty apps is better than no guest.

### `export async function startGuest`

Better Auth calls every after hook for every auth request, so the hook checks first.

### `if (ctx.path !== GUEST_SIGN_IN_PATH) return;`

Only the anonymous sign-in.

### `const created = ctx.context.newSession;`

The session the request created, if any.

### `if (!created || !isGuestUser(created.user)) return;`

No new session, or one for an account: nothing to do.

### /^\s*ctx\.setCookie\(GUEST_CLAIM_COOKIE/

The signed `guest_claim` cookie, set on the same response as the session's cookie.

### `// A section that starts its own guests`

A section's pages set `guest_scope` before they start a guest.

### `const scope = parseGuestScope(`

The scope, read from the request's cookie; a value that names no section parses to null.

### `if (scope) ctx.setCookie(GUEST_SCOPE_COOKIE, ""`

Once read, the scope cookie is cleared (`maxAge: 0`), so a later guest in this browser isn't scoped by an old visit.

### `await seedGuest(db, created.user.id`

The seed, in the request's language and from the scope's owners.

### `log("error", "guest seed failed"`

Logged with the user's id and the error's fields; nothing is thrown, so the sign-in still answers with the session.

### `a guest signed up (and verified) or signed in`

The doc comment of the second hook: it runs when a guest signs up or in on the same browser. A failure leaves the guest and the cookie, so the cookie's claim can try again.

### `export async function linkGuest(input: {`

The plugin's argument, typed by what the hook reads: the guest, the new account, and a way to set a cookie.

### `anonymousUser: { user: { id: string } };`

The guest and the account it becomes; the context's `setCookie` takes the claim cookie's options type.

### `const from = input.anonymousUser.user.id;`

The two ids.

### `if (await claimGuest(db, from, to)) {`

The claim, in one transaction. True when it moved something: then the log line and the cookie's removal.

### `input.ctx.setCookie(GUEST_CLAIM_COOKIE, ""`

The same options with `maxAge: 0`: the browser drops the cookie.

### `log("error", "guest claim failed"`

Logged, not thrown. The guest is as it was, and the cookie stays for `claimGuestData`.

## src/server/guests/claim-cookie.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only: the file holds the secret's use. Node's HMAC and constant-time comparison, the guest's lifetime (shared with the client, which says it in the banner) and the server's environment.

### `cookie (decision 0186): set when a guest session starts`

The doc comment: what the cookie holds, how it is signed, and the two paths that need it.

### `export const GUEST_CLAIM_COOKIE`

Its name.

### `/** How long a guest lives`

Seven days in milliseconds: the cleanup's cutoff and the cookie's age.

### `const signature = (guestId: string) =>`

An HMAC-SHA256 of the guest's id under the auth secret. The prefix `guest-claim:` keeps the signature from being valid for anything else signed with the same secret.

### `/** The cookie's value for a guest`

`<id>.<signature>`.

### `/** The guest a cookie value names`

The doc comment of the reader: every bad value is null, never an error.

### `export function readGuestClaim(`

An absent cookie names nobody.

### `const dot = value.lastIndexOf(".");`

The last dot: the signature is base64url, which has no dots.

### `if (dot <= 0) return null;`

No dot, or nothing before it.

### `const guestId = value.slice(0, dot);`

The id, and the signature given, as bytes.

### `const expected = Buffer.from(signature(guestId));`

The signature the id should have.

### `return given.length === expected.length`

Equal only when the lengths match and every byte does, compared in constant time.

### `export type GuestClaimCookieOptions`

The options, as a type the hook's `setCookie` accepts.

### `export const guestClaimCookieOptions`

The options: not readable by script, sent over HTTPS only where the site is served over it, sent on top-level navigations from other sites (`lax`: a verification link from an email), for every path, for the guest's lifetime.

## src/server/guests/service.ts#seed-claim
<!-- lines: all -->

### `/** A new guest's sample rows`

The seed's doc comment.

### `export async function seedGuest(`

The database, the guest, the language, and the owners (the real list by default, a test's own otherwise).

### `if (owners.length === 0) return;`

A scope with no owners: no transaction at all.

### `await inTransaction(db, async (tx) => {`

One transaction for every owner: a guest has every sample or none.

### `Moves a guest's rows to an account`

The claim's doc comment. Idempotent, and quotas don't apply: a guest's rows are never thrown away, even past an account's quota.

### `export async function claimGuest(`

From the guest's id to the account's; true when it moved something.

### `if (guestId === userId) return false;`

A user can't claim themselves.

### `return inTransaction(db, async (tx) => {`

Everything below is one transaction.

### `const rows = await tx`

Both user rows, in one query.

### `.for("update");`

`FOR UPDATE` locks them until the transaction ends: a second claim of the same guest waits here, then reads it deleted.

### `const guest = rows.find(`

Which row is which.

### `if (!guest?.isAnonymous || !account || account.isAnonymous) return false;`

Only a guest, only into an account. Otherwise nothing has changed and nothing will.

### `for (const owner of owners) await owner.claim(tx, guestId, userId);`

Every owner's claim, in order, inside this transaction: one that fails undoes them all.

### `await tx.update(attachment)`

The guest's uploads become the account's.

### `// Its sessions go with it`

The guest's user row goes, and with it its sessions; the browser is signed in as the account by now.

### `return true;`

Something moved.

## src/server/guests/service.ts#cookie
<!-- lines: all -->

### `Moves the guest this browser's`

The doc comment: the claim through the cookie, as idempotent as the claim itself.

### `export async function claimFromCookie(`

The account is the caller; the guest is whoever the cookie names.

### `const guestId = readGuestClaim(`

The cookie, read from the request and checked. A missing or forged one names nobody, and nothing is claimed.

### `const claimed = await claimGuest(db, guestId, userId);`

The same claim as the plugin's.

### `if (claimed) log(`

Logged only when something moved.

### `deleteCookie(GUEST_CLAIM_COOKIE`

Deleted either way: a guest that was claimed or cleaned up will never be claimed through it.

### `return { claimed };`

The answer the client gets.

## src/functions/guests.ts
<!-- lines: all -->

### `import { createServerFn }`

The function's parts: Start's server function, the account guard and the services, and the service call.

### `Moves this browser's guest data`

The doc comment: when the client calls it (after every sign-in, and on the verify-email landing), and why both are needed.

### `export const claimGuestData`

A write, so POST.

### `.middleware([requireUser, withServices])`

Accounts only: a guest or a visitor gets UNAUTHORIZED. It takes no input; the cookie is the input, and only the server can read it (`httpOnly`).

### `.handler(`

One call into the service with the caller's id.

## src/server/guests/service.ts#cleanup
<!-- lines: all -->

### `/** Guests deleted per batch`

At most 200 guests a transaction and 25 transactions a run: 5,000 a day, and no transaction holds its locks for long.

### `The daily cleanup (GET /api/cron/guests)`

The doc comment: what goes with a guest, and why uploads take the attachments service rather than the plugin's own delete.

### `export async function deleteExpiredGuests(`

The image host's client (null without one), the time to measure from (a test passes its own), and the owners.

### `const cutoff = new Date(`

Created before this, a guest is expired.

### `let guests = 0;`

The run's counts, for the job's log line.

### `for (let batch = 0; batch < MAX_BATCHES; batch++) {`

Batch after batch, each its own transaction.

### `const removed = await inTransaction(db, async (tx) => {`

One batch.

### `const expired = await tx`

Up to 200 guests created before the cutoff.

### `.for("update", { skipLocked: true });`

Locked, passing over rows another transaction holds (a claim, another run).

### `const ids = expired.map((row) => row.id);`

None left: the batch returns null and the loop ends.

### `const uploads = await tx`

Their uploads, marked removed in this transaction, returned so they can be deleted from the host after it.

### `// Rows no foreign key removes`

Each owner's `forget`, for rows the cascade doesn't reach, then the guests themselves: their sessions and every row with a cascading `owner_id` go with them.

### `return { count: ids.length, uploads };`

What the batch removed.

### `if (!removed) break;`

Nothing expired.

### `guests += removed.count;`

Counted, then the uploads deleted from the host after the commit, through the attachments service. An upload the host didn't delete stays marked, for the attachments cleanup.

### `if (removed.count < BATCH) break;`

A short batch was the last one.

### `return { guests, attachments, failedAttachments: failed };`

The counts the job logs.

<!-- apps:start -->
## src/server/apps/registry.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only. The client half's slug type, the apps' main tables, the database's type, the owner type, each app's seed, claim and usage, and the ownership type.

### `/admin/apps' numbers for one app`

The doc comment of the usage type.

### `export type AppUsage = {`

Accounts and guests with rows, the rows by kind, and the parts of those rows that are something (shared, published).

### `The server half of the apps registry`

The doc comment: the client half holds what pages show; this half what the server does with each app.

### `export type AppServer = GuestData & {`

An app is an owner of guest rows (`GuestData`) and more: its slug, its usage numbers and its main table.

### `/** The app's main table`

Whoever owns a row of it uses the app: the admin counts each account once across the apps.

### `export const APP_SERVERS`

The four apps. None has a `section` or a `forget`: every guest outside a section gets their samples, and their rows cascade with the user.
<!-- apps:end -->

<!-- taskline:start -->
## src/server/taskline/guest-data.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only: the type, and the sandbox's claim and seed.

### `(src/server/guests/data.ts): a guest's sandbox and its claim`

The doc comment: only a guest started from Taskline's landing gets a sandbox as it starts (decision 0391).

### `export const TASKLINE_GUEST_DATA`

Its section is `taskline`, so the landing's guests are seeded from Taskline alone.

### `seedGuestData: async (tx, userId, locale) => {`

A sandbox workspace with a sample project, in the guest's language.

### `claim: claimSandbox,`

The sandbox becomes the account's, or merges into the one it has.
<!-- taskline:end -->

## src/server/sikai/repository.ts#read
<!-- lines: all -->

### `/** A learner's read cards`

The course page and the drawer read this list.

### `export async function listRead(`

The owner is a parameter of every function here: the repository can't be asked for rows without naming whose.

### `return db`

A plain read, outside any transaction: the lesson and when it was marked.

### `.where(eq(sikaiProgress.ownerId, ownerId))`

The learner's rows only.

### `.orderBy(desc(sikaiProgress.readAt)`

Newest first, then by lesson so that two cards marked in the same instant keep one order.

### `/** Marks a card read;`

The doc comment: marking twice is harmless.

### `export async function insertRead(`

A write takes a transaction (`Tx`), the service's. One insert.

### `.values({ ownerId, lesson, readAt })`

The row, and on the primary key (learner, lesson) a conflict does nothing: a card marked again keeps the time it was first marked, and a repeated request is safe.

### `/** Marks a card unread`

The doc comment of the delete.

### `export async function deleteRead(`

A delete by owner and lesson: a card that wasn't read deletes nothing, and someone else's row can't be named.

### `Moves a guest's read cards to an account`

The doc comment of the claim's half for read cards.

### `export async function transferRead(`

From the guest to the account, inside the claim's transaction.

### `const rows = await tx`

The guest's cards and their times.

### `if (rows.length === 0) return;`

A guest who read nothing: nothing to write.

### `.values(rows.map(`

Each card as the account's. Where the account has read it too, the conflict keeps the account's row and its time.

### `await tx.delete(sikaiProgress).where(eq(sikaiProgress.ownerId, fromUserId));`

The guest's rows go: copied or already the account's. The claim then deletes the guest itself.

<!-- The quota is shared by the apps, the portfolio, Taskline, Marquee and Kharcha (strip-demo's SHARED): its notes go with any of them, as its lesson section does. -->
<!-- apps:start -->
<!-- portfolio:start -->
<!-- taskline:start -->
<!-- marquee:start -->
<!-- kharcha:start -->
## src/server/db/quota.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only. Drizzle's `sql` for the raw statement, and the transaction's type: the lock exists only inside one.

### `Serializes the quota checks of one scope`

The doc comment: what the lock is for, where to call it (in the transaction, before the count) and why an advisory lock (no row to lock, nothing to release). A position taken as the last one plus one is the same race, and takes the same lock.

### `export async function lockQuota(`

The scope is a string the caller chooses: what is counted, and whose.

### `await tx.execute(`

`hashtextextended` turns the scope into a 64-bit number; `pg_advisory_xact_lock` waits until no other transaction holds that number, then holds it until this transaction commits or rolls back.
<!-- kharcha:end -->
<!-- marquee:end -->
<!-- taskline:end -->
<!-- portfolio:end -->
<!-- apps:end -->

<!-- apps:start -->
## src/server/apps/ownership.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server-only. Drizzle's `eq` and `sql`, its table and column types, the `user` table and the database's type.

### `Ownership in the showcase apps (decision 0187)`

The doc comment: every read and write is scoped by its owner, and someone else's row is "not found".

### `export type Owned`

A table with an `ownerId` column: every app table.

### `/** The condition every query`

The doc comment of the condition below.

### `export const ownedBy`

`owner_id = <user>`, joined with `and(…)` to each query's own conditions. A claim moves rows by it too.

### `Whose rows may be public`

The doc comment: an account's rows may be public, a guest's never, and a banned account's not any more.

### `export const mayPublish`

A condition over the owner's `user` row, for a query that joins it. `coalesce` makes a missing value count as false.

### `What an app's service works with`

The doc comment of the services type: the caller is a guest or an account alike, and `isGuest` decides only what can be published.

### `export type AppServices`

The database and the caller, as `withAppsServices` provides them; a test passes its own.

## src/server/apps/notes/service.ts#create
<!-- lines: all -->

### `/** A new, empty note`

The editor opens on the note the server returns, so this create waits for the server (it isn't optimistic).

### `export async function createNote(`

The caller from the services, the new note's id and title from the input.

### `return inTransaction(db, async (tx) => {`

The lock, the count and the insert in one transaction.

### `await lockQuota(tx,`

The owner's Notes scope, before the count.

### `if ((await repo.countNotes(tx, user.id))`

At the limit, a CONFLICT with a message that names the limit.

### `const [row] = await repo.insertNotes(`

The insert, owned by the caller.

### `if (!row) throw internalError(`

An insert that returns no row is a bug, not a refusal.

### `return {`

The summary the list shows for a new note: empty, unpinned, not shared.
<!-- apps:end -->
