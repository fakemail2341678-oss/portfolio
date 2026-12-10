# A guest, from the click to the claim

A visitor can use a product without an account: one click makes a guest, a user row with no email and no password, and a session for it. What the guest makes is theirs for seven days; signing up or in hands all of it to the account, and a daily job deletes the guests nobody claimed. This lesson follows a guest through that life, on the core's side (Better Auth's hooks, a signed cookie, one transaction per step), and then through the products that give a guest something to start with.

## Every owner of a guest's rows

The core doesn't know what a guest can make. Each part of the app that keeps rows for a user lists itself here, with three things: the rows a new guest starts with, how its rows move to an account, and, when its rows can't simply follow the user's deletion, how to remove them:

<!-- code: src/server/guests/data.ts -->

A section is a part of the site that starts guests of its own: a guest started from the course's masthead gets only the course's samples (none), not every product's. The course is such an owner, and the smallest:

<!-- code: src/server/sikai/guest-data.ts -->

```quiz section-scope
A visitor clicks Start as guest on a course page, so `guest_scope` says `sikai`. Whose `seedGuestData` runs?
- [ ] Every owner's: a guest is a guest wherever it started
- [x] Only the owners whose `section` is `sikai`
- [ ] Only the owners with no `section`

`guestOwnersFor` keeps the owners of the scope's section when there is a scope, and the owners with no section when there isn't. The claim later goes through every owner, so nothing a guest made anywhere is left behind.
```

## The click: Better Auth's hooks

Start as guest calls `authClient.signIn.anonymous()`. Better Auth's anonymous plugin creates the user (`is_anonymous`, the name "Guest", an address ending in `.invalid` that no email is ever sent to) and its session. The app's part runs in Better Auth's hooks, wired in `src/server/auth/auth.ts`:

<!-- code: src/server/guests/auth-hooks.ts -->

The seed runs in the language the guest started in, so a guest who started on a Nepali page gets Nepali samples.

## A cookie that names the guest

Signing up usually happens in the browser that holds the guest's session, and the anonymous plugin's `onLinkAccount` (the `linkGuest` above) moves the rows at once. Two paths lose that session first: a sign-in that stops for a second factor, and a verification link opened later. For those, a second cookie names the guest, signed so that nobody can name someone else's:

<!-- code: src/server/guests/claim-cookie.ts -->

```quiz constant-time
Click the line that refuses a cookie someone wrote by hand.
<!-- code: src/server/guests/claim-cookie.ts -->
answer: `return given.length === expected.length && timingSafeEqual(given, expected) ? guestId : null;`

The signature is an HMAC of the guest's id under the app's secret: without the secret nobody can make the one that matches an id. `timingSafeEqual` takes as long for a near miss as for a far one, so the time of a refusal tells nothing about how close a guess was; it throws on buffers of different lengths, which the check before it rules out.
```

## Seeding and claiming, in one transaction each

<!-- code: src/server/guests/service.ts#seed-claim -->

The claim locks both user rows before it reads them, so two claims of one guest (the plugin's and the cookie's, a second apart) can't both move the rows: the second waits, then finds no guest and returns false.

```quiz claim-twice
`linkGuest` claimed a guest a moment ago. Now `claimGuestData` runs with the same `guest_claim` cookie. What happens?
- [ ] The rows move a second time, which changes nothing
- [ ] It fails with NOT_FOUND, and the sign-in page shows an error
- [x] `claimGuest` returns false, nothing changes, and the cookie is deleted

The guest's row was deleted by the first claim, so `guest?.isAnonymous` is undefined and the transaction returns false before it touches anything. `claimFromCookie` deletes the cookie either way. A step that may run twice is written so that the second run is harmless.
```

After a sign-in, the client calls the claim through the cookie, an ordinary server function for accounts:

<!-- code: src/functions/guests.ts -->

<!-- code: src/server/guests/service.ts#cookie -->

## The daily cleanup

`GET /api/cron/guests` (a `defineCron`, "A scheduled job") deletes the guests older than seven days, in batches:

<!-- code: src/server/guests/service.ts#cleanup -->

```quiz skip-locked
Click the line that lets two runs of the cleanup work at the same time without waiting for each other.
<!-- code: src/server/guests/service.ts#cleanup -->
answer: `.for("update", { skipLocked: true });`

`FOR UPDATE SKIP LOCKED` locks the rows it reads and passes over the ones another transaction holds: a second run takes the next 200 guests instead of waiting for the first run's. A guest being claimed at that moment is locked by the claim, so the cleanup skips it too.
```

The uploads are marked removed in the transaction and deleted from the image host after it: a call out can't be rolled back, so it waits for the commit ("Work after the answer").

<!-- apps:start -->
## The apps: four owners in one list

The showcase apps (Notes, Links, Habits, Forms) are four owners, each with its seed and claim, in one registry that also gives the admin its usage numbers:

<!-- code: src/server/apps/registry.ts -->

`GUEST_DATA` spreads `APP_SERVERS` into its list. Each app's claim is one `update … set owner_id = <account> where owner_id = <guest>` per table, children first; its rows have `owner_id … on delete cascade`, so a cleaned-up guest's rows go with the user row and no app needs a `forget`.

```quiz apps-section
A visitor starts a guest from the apps' gallery, where no `guest_scope` is set. Which samples does the guest get?
- [x] The four apps', and any other owner's without a `section`
- [ ] None: only a section's guests are seeded
- [ ] Every owner's, the course's included

The apps' entries have no `section`, so with no scope `guestOwnersFor` keeps them. Owners that start their own guests (the course, a product's landing) set a `section` and are left out.
```
<!-- apps:end -->

<!-- taskline:start -->
## Taskline: a sandbox for a guest

Taskline's guest gets a sandbox, a private workspace with a sample project, only when the guest starts from Taskline's landing (decision 0391):

<!-- code: src/server/taskline/guest-data.ts -->

The claim (`claimSandbox`) makes the sandbox the account's, or merges it into the sandbox the account already has, a project key already taken there getting a number (`freeProjectKey`). A guest started elsewhere opens Taskline and starts the sandbox from its Home.
<!-- taskline:end -->

## Checked by tests

`tests/server/guests.test.ts` covers the life on PGlite: a guest holds no permission and gets no email, the cookie names only the guest it was signed for, a scoped guest is seeded from its section only, a claim moves rows and uploads and is undone whole when an owner fails, and the cleanup takes batch after batch and nobody else. `tests/server/guests-auth-hooks.test.ts` drives the two hooks and `tests/server/guests-claim.test.ts` the cookie's claim. Each owner's own suite tests its seed and claim.
