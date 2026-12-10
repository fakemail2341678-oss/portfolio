# The audit log

Every change an admin makes (a role, a user, a ban) and every create, edit and delete of content writes an `audit_event` row in the same transaction as the change (decisions 0132, 0173). A refused or failed change leaves none, and a change never commits without its row. `/admin/audit` reads them, filtered by who, what and when, or by a request id copied from an error page or a log line.

## In the change's transaction

A service runs its change inside `withAudit`, read in "A save, from the form to the row":

<!-- code: src/server/db/crud.ts#audit -->

The change reports its entries through `audit(…)` as it goes; they are written after it returns, before the commit.

## The rows

<!-- code: src/server/audit/record.ts#record -->

```quiz request-id-on-the-row
An error page shows "Reference: 4f1c…". Where else is that value?
- [ ] Only in the browser's console
- [x] In the response's `x-request-id`, on every log line of the request, on its Sentry event, and on any audit row it wrote
- [ ] In the session cookie

One request, one id ("One request, one id"): pasting it into the audit log's search finds what that request changed.
```

## Only what changed

An edit records the fields that changed, before and after:

<!-- code: src/server/audit/record.ts#changes -->

```quiz unchanged-save
Someone opens an item, changes nothing and presses Save. What does the audit log get?
- [x] Nothing: `changes` returns null when no field differs, and no row is written
- [ ] A row with empty before and after
- [ ] A row with every field, before and after

A row says something happened. A save that changed nothing didn't, and a log full of them would hide the ones that did.
```

## What else it records

The user's own security changes (a password, the address, two-factor, a passkey, a linked account) are recorded too, with the browser that made them (0440). Better Auth makes those changes, not a service, so `recordSecurityEvent` writes the row from the auth hooks right after, and a failed write is logged without failing the change.

Never await a Better Auth call inside a transaction: it runs on another connection, which waits for the transaction that waits for it (rbac.md, "Pitfalls already solved").
