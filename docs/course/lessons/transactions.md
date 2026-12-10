# Transactions that run again

A change that writes more than one row must keep all of them or none: an item and its images, an expense and its ledger, a role and its audit row. `inTransaction` is the one way to run that (decision 0302; the standard's `transaction` rule refuses a bare `db.transaction`), and it does one thing more than Drizzle's: a transaction that lost a race with another runs again.

## The helper, whole

<!-- code: src/server/db/transaction.ts -->

```quiz retried-codes
Click the line that decides which failures run the work again.
<!-- code: src/server/db/transaction.ts -->
answer: `const RETRYABLE = new Set(`

`40001` (a serialization failure) and `40P01` (a deadlock) mean Postgres rolled the transaction back and kept nothing of it, so the same work can start over. Any other error, a constraint or a refusal, is thrown at once: running it again would fail the same way.
```

## So the work touches only the database

The work may run up to three times. A row written in a run that failed was rolled back with it; an email sent from it was not. So `work` does nothing outside the database: an email, a push or a call to another service is handed out after the commit (`deliverAfter`, "Work after the answer"), and a transaction that can't avoid a call out sets `{ attempts: 1 }`.

```quiz email-in-transaction
A service sends a welcome email inside `inTransaction`, then writes a second row, and the transaction loses a race twice before it commits. How many emails went out?
- [ ] One: the transaction committed once
- [x] Three: each run sent one, and a rollback can't take an email back
- [ ] None: the email waits for the commit

That is why the work only writes rows. The service collects what to send, and sends it once the transaction has returned.
```

## One connection, one query at a time

A transaction's queries go to one connection, one after another. `Promise.all` over a `tx` makes node-postgres queue them with a deprecation warning, which only the e2e run on real Postgres shows: PGlite says nothing (database.md, "Pitfalls already solved"). Inside a transaction, await each query in turn.
