# Migrations the running release survives

The schema lives in `src/server/db/schema/`; each change to it comes with a migration in `drizzle/`, written by `pnpm db:generate --name <layer>_<what>` and applied before the new release serves (the Docker image runs them as it starts, "The image: migrate, serve, stop"). There is no `db:push` (decision 0118). While a migration applies, and until the new release is live, the release before keeps serving on the new schema, so a migration must not break it: add first, drop later.

## The lint

`pnpm db:lint` reads each migration from 0059 on and refuses what would break the running release, under squawk's rule names (decision 0302):

<!-- code: scripts/lib/migrations.ts#rules -->

A statement that is meant says why on the line above it, `-- lint-allow ban-drop-table: Task 200 stopped reading it one release ago`, and the lint lets that rule pass for it.

```quiz required-field
A migration adds `alter table "item" add column "rank" integer not null;`. What does the lint say, and why?
- [ ] Nothing: adding a column is additive
- [x] `adding-required-field`: on a table with rows it fails, since the existing rows have no value; give it a default or add it nullable
- [ ] `changing-column-type`

A `default` (or a generated column) fills the existing rows, and the rule's `unless` lets it pass. Added nullable, the column can be backfilled, then made NOT NULL in a later release.
```

## Shipped files never change

`drizzle/shipped.json` holds the hash of every migration that has shipped. A database that already ran a file never runs it again, so an edit to it would reach only new databases:

<!-- code: scripts/lib/migrations.ts#shipped -->

`pnpm db:lint --ship` records a new migration once it is final, in the commit that adds it. A mistake in a shipped migration is fixed forward, with a new one.

```quiz unrecorded
Click the line that fails a migration added to `drizzle/` but never recorded.
<!-- code: scripts/lib/migrations.ts#shipped -->
answer: `problem: "unrecorded"`

A file not yet in `shipped.json` is reported too, so the commit that adds a migration also records it, and `tests/unit/migrations.test.ts` fails in `pnpm test` until it does.
```

## The upgrade test

`tests/server/migrations-upgrade.test.ts` runs the newest migration on a database the release before filled: the migrations stop just before it, the seeds write their rows, it runs, and every row must still be there with the same values. A migration that changes rows on purpose names its tables in the test's `CHANGES` and checks them in its own test.

## A destructive change

<!-- doc: docs/guides/database.md#a-destructive-change -->
