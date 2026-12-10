# Across every feature: the database

Notes for the module "Across every feature", its lessons on the database: transactions, the repository's helpers and the migrations' checks. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/server/db/transaction.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only"`

Server code only.

### `import { PgTransaction`

Drizzle's transaction class, to tell a transaction from the client, and the type of its settings.

### `import { databaseError }`

Finds the driver's error, with its SQLSTATE, in the chain Drizzle wraps around it.

### `import { errorFields, log }`

The server's log.

### `import type { Db, Tx }`

The client and a transaction, each a type of its own.

### `Two transactions that could not both commit`

Postgres refused one of them and rolled it back whole: nothing of it was kept.

### `const RETRYABLE = new Set(`

`40001`, a serialization failure, and `40P01`, a deadlock. Only these mean "try again".

### `/** Whether a failed transaction can run again`

Exported for its test. A lost race that still fails after the last run reaches the error mapper, which answers CONFLICT with reason `retry`.

### `/** inTransaction's options`

Postgres' own settings, plus two of the helper's.

### `export type TransactionOptions`

`PgTransactionConfig` is the isolation level, the access mode and `deferrable`.

### `/** Runs in all, the first included`

Three by default. A transaction that calls out of the app sets one.

### `/** Waits before a run again`

The tests pass a sleep that doesn't wait.

### `// timer: the backoff`

The standard asks every timer to say what it is for.

### `The one way to run a transaction`

Whole or not at all, and a lost race runs again, 20 then 40 ms later, with jitter so two losers don't meet again. Hence the rule: the work touches only the database.

### `Inside a transaction (`

Nested, it is a savepoint: its failure can be caught without losing the outer work, and only the outer one runs again.

### `return inTransaction(db, async (tx)`

The shape every service writes: each query on `tx`, the result returned.

### `export async function inTransaction<T>(`

The work's result is the call's result.

### `db: Db,`

The client, or a transaction when called inside one.

### `work: (tx: Tx) => Promise<T>,`

The work, given the transaction to write through.

### `{ attempts = 3, sleep = defaultSleep`

The helper's options out, Postgres' settings left in `config`.

### `): Promise<T> {`

The work's result, once committed.

### `const settings =`

No settings given means Drizzle's defaults (read committed).

### `if (db instanceof PgTransaction)`

Already inside a transaction: a savepoint, run once.

### `for (let attempt = 1; ; attempt++)`

Until it commits, or fails for good.

### `try {`

One run.

### `return await db.transaction(work, settings);`

Drizzle's transaction: commits when the work resolves, rolls back when it throws.

### `} catch (error) {`

A run that failed.

### `if (attempt >= attempts`

The last run, or an error a run again wouldn't fix: thrown to the caller, for the error mapper.

### `log("warn", "transaction retried"`

A line per lost race: a run of them in the log is contention worth a look.

### `// nosemgrep:`

A scanner flags `Math.random`; jitter is no secret, and the comment says so where the scanner reads it.

### `await sleep(20`

20 ms, then 40, each between half and one and a half times that.

## src/server/db/crud.ts#find
<!-- lines: all -->

### `/** The record doesn't exist`

One error for a row that isn't there and a row the caller may not see, so the answer never says which.

### `/** The row with this id`

Any table with an `id`; `what` names the record in the error.

### `const [row] = (await db`

One select by id. The cast is the row's type, which Drizzle can't infer for a table passed in.

### `if (!row) throw notFound(what);`

NOT_FOUND: a 404 page for a loader, a toast for a function.

### `return row;`

The row, typed.

## src/server/db/crud.ts#versioned
<!-- lines: all -->

### `only while the row still has`

The version is the row's `updated_at` when the form opened. The check sits in the update's own `where`, so it needs no lock.

### `deleted (NOT_FOUND)`

No row matched: it was deleted, or someone saved first.

### `"reload"). With`

A repeat of an edit that already landed (the browser sent it again after a lost answer) returns the row instead of a stale conflict.

### `export async function updateVersioned`

A table with an `updatedAt`, which Drizzle moves on every update (`$onUpdate`).

### `db: Db,`

The connection, the table, then the edit: the row's id, the version it started from, the columns to set, the record's name for errors, and the repeat check.

### `}: { id: string; version: string`

The version is a timestamp sent as text: a JavaScript `Date` would drop its microseconds.

### `): Promise<RowOf<T>> {`

The row after the edit.

### `const [row] = (await db`

One update…

### `.update(table as PgTable)`

…of the table…

### `.set(set as`

…with the edit's columns…

### `.where(and(eq(table.id, id), sameVersion(`

…only where the id matches and the version is still the one the edit started from.

### `.returning())`

The updated row, or nothing.

### `return row ?? afterNoMatch(`

No row: `afterNoMatch` reads it again to say why (gone, a repeat, or stale).

## src/server/db/crud.ts#unique
<!-- lines: all -->

### `/** Postgres' unique_violation`

`23505`, on the named constraint.

### `export function isUniqueViolation`

True or false, for a caller that answers otherwise.

### `for (let current`

Drizzle wraps the driver's error, so the chain is walked.

### `const pg = current`

The fields a driver's error has.

### `if (pg.code === "23505"`

The violation, and of this constraint: another unique column's is another field's error.

### `current = pg.cause;`

One step down the chain.

### `return false;`

Not this violation.

### `Uniqueness is the database's job`

Insert, then map the violation: a check first races with another save, and both would pass.

### `catch (error) { throw uniqueViolation(`

How a repository uses it: around the insert or the update.

### `export function uniqueViolation(`

The error, and for each constraint the form field and the message it means.

### `): unknown {`

A new error, or the one it was given.

### `for (const [constraint`

Each constraint the caller knows.

### `if (isUniqueViolation(error, constraint))`

This one was violated…

### `return new AppError("CONFLICT"`

…so a CONFLICT whose field error the form shows under that field, in the user's language.

### `return error;`

Anything else goes back as it was, for the caller to throw and the error mapper to read.

## scripts/lib/migrations.ts#rules
<!-- lines: all -->

### `/** What each rule finds`

Each rule is a pattern over one statement, written to be read: what it finds and why it is dangerous now.

### `const RULES:`

A rule's name, its test, its message, and a pattern that lets it pass.

### `rule: "ban-drop-table"`

A dropped table: the running release still reads it.

### `rule: "ban-drop-column"`

A dropped column, for the same reason.

### `rule: "renaming-table"`

A renamed table is a missing table to the running release: add the new one, copy, drop the old one a release later.

### `rule: "renaming-column"`

The same for a column.

### `rule: "changing-column-type"`

A new type rewrites the table under a lock, and the running release may write values the new type refuses.

### `rule: "setting-not-null"`

Fails on any null already there, and scans the table to find out.

### `rule: "adding-required-field"`

A NOT NULL column without a value for the rows already there fails on a table with rows.

### `unless: /`

A default or a generated value fills those rows, so the rule lets it pass.

### `rule: "ban-delete-rows"`

Deleted rows are gone: the migration says what goes and why.

### `on the lines above a statement lets that rule pass`

A meant statement carries its reason in the migration itself, where review sees it.

### `const ALLOW =`

The rule's name, a colon, and a reason that isn't empty.

## scripts/lib/migrations.ts#shipped
<!-- lines: all -->

### `/** A shipped migration`

The three ways the record and the folder disagree.

### `export type ShippedProblem`

One file, one problem.

### `/** Shipped files that changed`

Run by `pnpm db:lint` and by `tests/unit/migrations.test.ts`.

### `export function checkShipped`

The folder and the record, both parameters for the tests.

### `const problems:`

Everything found, not only the first.

### `const files =`

The migration files on disk, in order.

### `for (const [file, hash]`

Each recorded file…

### `if (!files.includes(file))`

…that is gone: a database that ran it has a table this folder can't make.

### `// nosemgrep:`

A scanner reads `!==` on a hash as a timing attack; this hash is no secret.

### `else if (hashMigration(`

…or whose text changed: a database that already ran it never sees the change. Line endings are made `\n` first, so Windows hashes as CI does.

### `for (const file of files)`

Each file not recorded yet: a new migration must be recorded, with `pnpm db:lint --ship`, in the commit that adds it.

### `return problems;`

Empty means the folder is as shipped, plus nothing new.
