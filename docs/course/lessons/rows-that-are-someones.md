# Rows that are someone's

An admin feature's rows belong to the site: who may change them is a permission ("Permissions, from the catalog to the page"). A product's rows belong to a person: a learner's read cards, a user's notes. No role decides who sees them; the row does, through its `owner_id`. This lesson reads how the course keeps its learners' rows apart, how a limit on how many rows someone may have holds when two requests race, and how a product puts both to work.

## Every query names its owner

The course's progress: each row has its learner's id, and every function of the repository takes it:

<!-- code: src/server/sikai/repository.ts#read -->

The service passes the caller's id from the session (`context.learner.id`, set by `requireSikaiUser`), never an id from the input: there is no way to ask for someone else's rows, so there is nothing to refuse. The table's `owner_id` references the user `on delete cascade`, so a deleted user's rows go with it, guests included ("A guest, from the click to the claim").

```quiz owner-from-session
A learner's browser sends `submitSikaiAnswer` with another learner's id added to the input. What happens?
- [x] The call fails validation: the input schema is a strict object, and the owner is never an input
- [ ] The answer is saved for the other learner
- [ ] The answer is saved for the caller, and the extra field is ignored

Inputs are `z.strictObject`, so an unknown key fails validation. Even with a loose schema, the service would never read it: the owner comes from the session, which the server reads itself.
```

<!-- The quota is shared by the apps, the portfolio, Taskline, Marquee and Kharcha (strip-demo's SHARED): the section goes with any of them. -->
<!-- apps:start -->
<!-- portfolio:start -->
<!-- taskline:start -->
<!-- marquee:start -->
<!-- kharcha:start -->
## A limit that holds under a race

A limit on how many rows an owner may have is a count, then an insert. Two requests can both count 99 of 100 before either inserts, and both insert. A lock on the owner stops that:

<!-- code: src/server/db/quota.ts -->

The lock is Postgres's: an advisory lock on a number (the scope's hash), held until the transaction ends. Nothing is stored, and nothing needs releasing; a lost race (`inTransaction` runs the work again) takes the lock again.

```quiz lock-before-count
A service counts an owner's rows, then calls `lockQuota`, then inserts. Can two requests still go past the limit?
- [x] Yes: both can count before either takes the lock
- [ ] No: the lock is held until the transaction ends
- [ ] No: the advisory lock locks the table's rows

The lock serializes what comes after it. Counted before it, both requests see the same count; the second only waits to insert. The lock comes first, then the count, then the insert.
```
<!-- kharcha:end -->
<!-- marquee:end -->
<!-- taskline:end -->
<!-- portfolio:end -->
<!-- apps:end -->

<!-- apps:start -->
## The apps: `ownedBy` everywhere

The showcase apps have one helper for the owner's condition, and one for whose rows may be public:

<!-- code: src/server/apps/ownership.ts -->

Every function of an app's repository takes the owner and adds `ownedBy(table, ownerId)` to its query: `getNote(db, ownerId, id)` reads `where id = ? and owner_id = ?`. Someone else's note is simply not there, so the answer is NOT_FOUND, which tells nobody whether the id exists.

```quiz not-found-not-forbidden
A signed-in user opens `/apps/notes/<id>` with the id of someone else's note. What does the server answer, and why?
- [ ] FORBIDDEN: the note exists but isn't theirs
- [x] NOT_FOUND: the query asks for that id and their own id, and finds nothing
- [ ] The note, read-only

The repository never reads a note without its owner, so it can't tell "someone else's" from "missing", and neither can the caller. FORBIDDEN would confirm that the id exists.
```

## A note within the quota

Notes allows each user a number of notes. The create takes the lock on the owner's scope first, then counts, then inserts:

<!-- code: src/server/apps/notes/service.ts#create -->

```quiz quota-scope
Click the line that makes two creates by the same user wait for each other.
<!-- code: src/server/apps/notes/service.ts#create -->
answer: /^\s*await lockQuota\(tx, /

The scope is the app and the owner: two users never wait for each other, and one user's two tabs do.
```

A claim moves a guest's notes past the quota on purpose ("A guest, from the click to the claim"): nothing a guest made is thrown away, and the account deletes some before it adds more.
<!-- apps:end -->

## Checked by tests

`tests/server/sikai-progress.test.ts` checks that a card is kept once with the first time it was marked, that unmarking twice changes nothing more, and that a guest's cards go to the account it becomes, the account's own time winning.

Notes' suite (`tests/server/apps-notes.test.ts`) starts with ownership: one user never sees another's notes, and every change to someone else's note is refused as not found. Then the quota: at the limit the next create is CONFLICT, and another user's create still goes through. <!-- @apps -->
