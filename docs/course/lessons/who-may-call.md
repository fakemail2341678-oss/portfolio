# Who may call

Every server function starts with its guards: middleware that runs on the server before the validator and the handler, and refuses a call that may not go on. This lesson reads each guard a function can start with, from "anyone, but read the session" to "only in development".

## The session, read once

Each guard needs to know who is calling. `withSession` asks Better Auth and puts the answer in the context; it refuses nothing, so a guard that does refuse builds on it.

<!-- code: src/middleware/auth.ts#session -->

The session is resolved once per request (decision 0153): a page whose loader calls three server functions asks the database for the session once, because the request's scope keeps the answer.

## An account: `requireUser`

The guard behind every admin function and everything about an account. It refuses two callers with UNAUTHORIZED: someone with no session at all, and a guest.

<!-- code: src/middleware/auth.ts#user -->

```quiz guest-and-account
A guest (signed in with "Start as guest") calls a server function guarded by `requireUser`. What does the guest get?
- [ ] FORBIDDEN: the guest is signed in but lacks a permission
- [x] UNAUTHORIZED: a guest has a session but no account
- [ ] The result: a guest is a signed-in user like any other

`requireUser` refuses a session that `isAnonymous` the same way as no session at all (decision 0185). FORBIDDEN is for an account that lacks a permission; a guest has no account to hold one.
```

## A permission, or one of several

"A request, end to end" read `requirePermission`, which needs every permission it names. Its sibling needs any one of them:

<!-- code: src/middleware/auth.ts#any -->

It exists for an own-records scope (decision 0444): `requireAnyPermission("test-crud:update", "test-crud:update-own")` lets in a user with either. The guard can't know whose row the call is about, so it only lets the call in; the service then refuses a row the user didn't create when they hold only the `-own` permission (`assertOwnRecords`, `src/server/rbac/own.ts`).

## Only in development

The functions behind the `/dev` pages, Sikai's included, start with `requireDev`:

<!-- code: src/middleware/dev.ts -->

In a production build `DEV_ROUTES` is the constant `false`, so these functions answer NOT_FOUND, as their pages do. A function that answered FORBIDDEN would tell a stranger that something is there.

## The other gates

The showcase apps let in guests: `requireAppsUser` refuses only a call with no session, and every read and write of an app is scoped to the caller's own rows, so no permission is involved (decision 0185). <!-- @apps -->

Each product has its own pair, `require<Product>User` then `with<Product>Services`, and a public one, `with<Product>Public`. The guard only says who is calling; what they may see is the service's question, answered before anything else. Sikai's are `requireSikaiUser` and `withSikaiServices`.

## Checked by tests

`tests/server/functions-guards.test.ts` holds a row for every server function with its guard, and checks that the guards come first. `tests/server/functions-contract.test.ts` runs every function's real middleware chain without its handler: anonymous is UNAUTHORIZED, a guest is UNAUTHORIZED where an account is needed, a user without the role is FORBIDDEN, and bad input is VALIDATION with its field errors. A new function without its row fails the first test.
