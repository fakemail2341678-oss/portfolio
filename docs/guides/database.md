# Database

How the app reads and writes Postgres, and how the schema changes: the client, repositories and services, transactions, query budgets, plans and indexes, migrations and seeds. The decisions are 0118 (no `db:push`), 0122 (versions), 0132 and 0173 (audit, the CRUD standard), 0251 (dropped idle connections), 0302 (this guide's rules) and 0303 (seeds, `db:explain`, indexes).

## The client

`src/server/db/client.ts` is the app's one Drizzle client, over node-postgres (TCP) as Neon advises for Vercel's Fluid compute.

- **The pool** is small (`max: 5`): Neon's PgBouncer (the `-pooler` host) does the real pooling. Idle connections close after 10 s in production and 5 min in dev; `attachDatabasePool` keeps a Vercel function alive until they do. An idle connection the server drops is logged and replaced (0251).
- **Opening a connection is tried again** (`RetryingPool`, `src/server/db/pool.ts`): three tries, 100 and 200 ms apart with jitter, when the connection was refused or reset, or Postgres said it is starting or full (Neon waking a suspended compute). Not for the pool's own 10 s wait, a refused login or anything else. **A query is never sent twice:** a connection that drops mid-query may have run it.
- **Limits:** a statement is cancelled after 15 s (`57014`, a `TIMEOUT` to the caller) and a transaction left idle is closed after 30 s. On a direct connection the client sends them when it connects (`sessionLimits`, `src/server/db/connection-string.ts`). **Neon's pooler refuses them** (PgBouncer allows no such startup parameter, and `SET` does not survive a transaction there), so on Neon the role carries them. Run once, on the direct connection:

  ```sql
  alter role current_user set statement_timeout = '15s';
  alter role current_user set idle_in_transaction_session_timeout = '30s';
  ```

  `pnpm diagnose` warns while the pooled database has no statement timeout. Migrations use the direct connection, and a long backfill can raise its own limit with `set local statement_timeout = '5min';` at its top.
- **Tests and dev:local** run PGlite (`tests/utils/test-db.ts`, `scripts/lib/local-db.ts`). PGlite ignores the startup limits, so nothing there times out. PGlite 0.6 is Postgres 19; Coolify's database (PostgreSQL 17, deployment.md) and CI's e2e (`postgres:17`) are older, so a query that only 19 accepts passes the server tests and fails in CI's e2e.
- **`pnpm dev:pg`** (0482) runs the dev server on Postgres 17 instead (`scripts/lib/docker-db.ts`): the container `portfolio-dev-pg` on `127.0.0.1:54321` (`DEV_PG_PORT`), the image's own driver, collation and connection pool, autovacuum, data in the named volume `portfolio-dev-pg` with fsync on, `--memory=512m`. Use it to see what PGlite hides (19-only syntax, `bigint` as strings, concurrent pool queries, plans). Each start migrates; a database without the e2e admin is seeded as `dev:local`'s first start is (`prepareLocalData`). It starts Docker Desktop when docker doesn't answer, reuses a running container, and stops the container on exit (it is `--rm`; the volume stays). `docker volume rm portfolio-dev-pg` starts over. The volume holds a Postgres 17 data directory: a new major needs a new volume.

## Repositories and services

A server module is a folder with `repository.ts` (SQL only, over an injected `Db`) and `service.ts` (access, rules, transactions, audit). Repositories use the helpers of `src/server/db/crud.ts` and `list.ts`:

| Need | Helper |
| --- | --- |
| One row or NOT_FOUND | `findOrThrow(db, table, id, what)` |
| A page of a list | `listPage(db, table, { input, where, sort, map })`, its `where` from `list.ts` (`allOf`, `textSearch`, …) |
| A feed (newest first, "load more") | `cursorPaginate` in `list.ts` (no layer uses it yet; Task 106 makes the feed rule) |
| A create the client may send twice (its id is the client's, 0304) | `insertOnce(db, table, values, { isOwn, what })`: a repeat returns the creator's row (`repeat: true`: audit nothing), another's id is a CONFLICT |
| An edit of a form (`updated_at` is the version) | `updateVersioned(db, table, { id, version, set, what, repeat })`; with `repeat` (the rest of the edit, its child rows, is already as it wants: `() => true` when `set` is all of it), a repeat of an edit that landed returns the row instead of a stale CONFLICT (0304) |
| An edit of a row with an integer `version` | `saveVersioned(db, table, { id, version, set, what, repeat })`, with the same `repeat` |
| A settings table's one row | `singletonRow(db, table, id, what)`: the row, made again with its defaults when a database lost it (0312) |
| An admin overview's counts per day | `src/server/db/daily.ts`: `utcDayOf(column)` to group by day, `rollupDays(db, table, { now, backfillDays, count })` for the daily job (the backfill starts at a UTC midnight, 0357), `storedDays(db, table, day, before?)` for the overview (0312) |
| A unique value | insert, then `uniqueViolation(error, { constraint: { field, message } })`; `isValueFree` for a form's check while typing |
| A change and its audit rows | `withAudit(db, actor, async (tx, audit) => …)` |
| A transaction | `inTransaction(db, async (tx) => …)` |
| A raw query (a union, a group by an expression) | `sqlRows(db, sql`select …`, rowSchema)`: its rows parsed by a Zod schema, never cast; a sum or a `bigint` comes as text, so `z.coerce.number()` (0327) |

**Where a layer does it another way, and why** (0302):

- **Reading one row.** The products resolve a row together with the caller's access (`resolveWorkspace`, `resolveProject`, `resolveExpense`, `resolveGroup`, …): a row the caller can't see is NOT_FOUND, as `findOrThrow` would say, but the resolver reads the membership in the same query. The showcase apps read through `ownedBy(table, ownerId)`, which is the same rule for one owner. rbac, media and the forms app read their row and throw `notFound` themselves because they lock it (`for update`) or check more on the same read (a system role is refused); the helper has neither.
- **Versions.** The core's forms use `updated_at` (`updateVersioned`). Taskline, Kharcha and Marquee's admin keep an integer `version` apart from it (`saveVersioned`), because a single-field change there is last-write-wins and must not make an open form stale. Until Task 104 each of the three had its own copy; they share `saveVersioned` now. Chaal's and Kharcha's admin settings and the notes and forms apps write their one-row version checks inline: each is one `where` on a settings row, and Tasks 110–118 decide whether they move. **Since Task 108 (0312)** Chaal's and Kharcha's settings save through `saveVersioned` and read through `singletonRow`, as Marquee's do. A switch that an edit form also holds (Taskline's rules, 0359; a Marquee server's Enabled and Pinned, 0361) does move the version: the form would put the old value back.
- **Lists.** Everything under the list contract pages through `listPage`, except Taskline's task table, whose repository pages its own joined query with `paginate` and `countRows`. The showcase apps list an owner's rows unpaged (the quotas cap them at a few hundred). Kharcha's lists are feeds and computed views with their own paging (Spend's page window, the threads' `limit + 1`); Tasks 106 and 114 decide whether they move to the contracts. **Since Task 114 (0327)** Spend's input is the list contract's, extended with its search language's `q`, and Kharcha's other lists are bounded sets that say so (`// list:`).
- **Transactions.** `inTransaction` is the one way (the standard's `transaction` rule). The core uses it; the 149 `db.transaction` calls left in the products and the apps are on the list of known deviations, and each layer's task moves them after checking that its work does nothing outside the database a second run would repeat. **Since Task 114 (0327)** the core, the apps, Taskline and Kharcha have none; Marquee's 8 and Chaal's 3 are left for Tasks 116 and 118.

## Transactions

`inTransaction(db, work, options?)` (`src/server/db/transaction.ts`) runs `work` in one transaction: it commits whole or not at all.

- **A lost race runs again.** A serialization failure (`40001`) or a deadlock (`40P01`) means Postgres rolled the transaction back and nothing of it was kept, so the same work runs again from the start: three runs in all, 20 and 40 ms apart with jitter, each logged as `transaction retried`. Any other error is thrown at once.
- **So `work` must only touch the database.** An email, a push or a call to another service is handed out after the commit (`deliverAfter`, 0286). A transaction that can't avoid a call out sets `{ attempts: 1 }`.
- **Inside a transaction** (`db` is a `Tx`) it opens a savepoint: its failure can be caught without losing the outer work, and it never runs again by itself (a lost race aborts the outer transaction, whose `inTransaction` runs it again).
- **Options:** `isolationLevel`, `accessMode`, `deferrable` as Drizzle takes them. The default, read committed, rarely loses a race; `serializable` is for a check-then-write that no constraint or row lock can express.
- `withAudit` runs through it, so every audited change gets the same retry.

## Query budgets

A service call should send a fixed number of queries whatever the page size: one for the count, one for the page, one for each kind of related row. A loop that reads one row per row (N+1) is the slow list nobody notices on ten rows.

- `expectQueries(testDb, budget, work)` (`tests/utils/test-db.ts`) runs `work` and fails when it sent more than `budget` queries through the test database's Drizzle client, listing the SQL. `testDb.countQueries(work)` returns the queries themselves.
- `tests/server/db-budgets.test.ts` holds every layer's admin and content lists with their budgets, on the demo seeds and a volume of 60 rows a list ("Seeds" below), so every list has more than a page of 50: each must stay within its budget and send the same number for a page of 10 and of 50. A new list adds its row to `tests/utils/db-lists.ts`, and its layer's `volume` fills it.
- **A page's queries** (Task 124): the app's Drizzle client counts every query against its request (`countQuery`), and the response's `Server-Timing` says how many were sent before the head (`db;desc="7 queries"`; in production only with `SERVER_TIMING=true`, 0355). The e2e review holds every page's server render to `MAX_PAGE_QUERIES`, or to its line in `QUERY_BUDGETS` (`e2e/support/pages.ts`) with what it reads. Each query is a round trip, so the count is also what the region costs (deployment.md, "The region").

## Plans and indexes

`pnpm db:explain` (`scripts/db-explain.ts` running `tests/server/db-explain.test.ts`) fills PGlite with every seed and `--volume` (20,000 rows a list; `--size` changes it), runs each list of `tests/utils/db-lists.ts`, the same lists searched, Taskline's task search and Kharcha's Spend, and puts every query they send through `explain (analyze, format json)`. It prints each query's time and the big tables it read whole, and fails when:

- a query takes more than 100 ms (PGlite is Postgres in WebAssembly, slower than Neon; at 20,000 rows the slowest, a typo search of Taskline's inbox, takes about 70 ms);
- a **page** (a query with a `LIMIT`) reads a table holding half the volume or more from end to end, and `SCANS` in the test gives no reason. That is a missing index. A total or a sum reads the rows it counts, and a search (the lists' `q`) may read every row, so neither fails this rule; their times are still budgeted.

Each list is searched twice: for `volume 12`, which nearly every volume row contains, and for `Kathmndu`, a close spelling no row holds (0377). The second is the costly one: every row the trigram indexes don't rule out is measured for similarity, which took 120 to 290 ms on the big lists before their indexes and takes under 1 ms with them. A list over 100 ms there needs `trigramIndex` on every column its search reads.

`pnpm test` runs the same test on 2,000 rows a list and checks only the plans. A new list or search adds its case; a new index goes in the schema with its migration ("Migrations").

## Migrations

Tables live in `src/server/db/schema/` (a product's in its own folder); migrations in `drizzle/`, written by `drizzle-kit generate` and applied by `pnpm db:migrate` over the direct connection. There is no `db:push` (0118): CI fails when `drizzle-kit generate` would still write one. The `migration` skill is the recipe.

- **Names:** `NNNN_<layer>_<what>.sql` from 0059 on (`pnpm db:generate --name <layer>_<what>`; the layers are `core`, `apps`, `portfolio` and the products). The standard's `migration-name` rule checks it.
- **Additive first.** The release before keeps running while a migration applies and until the new one is live, so a migration must not break it: add tables and columns (nullable or with a default), backfill in the same or a later migration, and drop or rename only in a later release, once no running code reads the old shape.
- **Shipped files are never edited.** `drizzle/shipped.json` holds the hash of every migration that has shipped. `pnpm db:lint` (and `tests/unit/migrations.test.ts` in `pnpm test`) fails when a shipped file changed or went, and when a new file is not recorded yet: once the migration is final, `pnpm db:lint --ship` records it, in the commit that adds it. Fix a shipped migration forward, with a new one. The two scripts that write a migration record their own (decision 0315): `pnpm new:feature`'s table is final as generated (your columns come in a migration of their own), and `pnpm strip-demo`'s, which drops the removed layers' tables, says why above each drop (`allowFindings`) since no release of the new project has used them.
- **The lint** (`scripts/lib/migrations.ts`, from 0059 on) finds what breaks the running release: `ban-drop-table`, `ban-drop-column`, `renaming-table`, `renaming-column`, `changing-column-type`, `setting-not-null`, `adding-required-field` (NOT NULL with no default) and `ban-delete-rows`. A statement that is meant says why on the line above it: `-- lint-allow ban-drop-table: Task 200 stopped reading it one release ago`. The rules keep squawk's names; squawk itself is not used, because its main advice (`create index concurrently`, `not valid` then `validate`) needs a migration outside a transaction, and Drizzle's migrator runs every pending migration in one (0302). An index on a big table therefore locks its writes while it builds: build it by hand, `concurrently`, before the migration that adds it (whose `create index if not exists` then finds it).
- **The upgrade test** (`tests/server/migrations-upgrade.test.ts`) runs the newest migration on a database the release before filled: the migrations stop before it, the seeds write their rows, it runs, and every row must still be there with the same values. A migration that changes rows on purpose names its tables in the test's `CHANGES` and checks them in its own test (`kharcha-expenses-migration.test.ts` is the model; `migrationsUntil(tag)` cuts the folder at any migration). If the seeds no longer run on the schema before it, the migration took something the release before still writes.

### A destructive change

A dropped table or column, a narrowed or changed type, a rename, a NOT NULL on an existing column, or deleted rows:

1. The owner agrees to it, in the task or the decision.
2. The release before stops reading and writing the old shape (or writes both), and has shipped.
3. A backfill, if any, ran and was checked (a count before and after in its test).
4. The migration that drops says why with `-- lint-allow <rule>: <reason>`, and the upgrade test names its tables in `CHANGES`.
5. There is a way back: Neon keeps the history, so a branch from just before the deploy (point-in-time restore) is made before the migration runs.
6. `pnpm db:lint` and the gates are green, then `pnpm db:lint --ship`.

### Renames the standard asks for

None today: the standard's `table-name` rule (layer prefixes) and snake_case columns hold with no known deviation, so Part 9 renames no table or column. A rename later goes through the checklist above as add, copy, drop.

## Seeds

One entry, `pnpm db:seed <name|all>` (`scripts/db-seed.ts`), over the seeds in `scripts/seed/` (0303). `pnpm db:seed --help` lists them; `all` is every one but `admin`.

| Seed | Writes | `--volume` fills |
| --- | --- | --- |
| `admin` | the first admin (`--email`, `--name`); an existing account becomes one | |
| `demo` (`core.ts`) | three users holding the default roles editor and viewer (one with none; a deleted default role is made again), 30 Test CRUD items | users, Test CRUD, the media library, the audit log |
| `portfolio` | the demo content, only while there is no profile <!-- @portfolio --> | contact messages, posts <!-- @portfolio --> |
| `taskline` | the demo team: 5 accounts, every admin as a member, 3 projects, 60 tasks <!-- @taskline --> | placeholder members, projects, and in project `V1` tasks, activity and time <!-- @taskline --> |
| `marquee` | nothing (the catalogue is TMDB's) <!-- @marquee --> | reports, takedowns <!-- @marquee --> |
| `chaal` | nothing (the games are Lichess's) <!-- @chaal --> | blocks <!-- @chaal --> |
| `kharcha` | three accounts who share a group, its expenses and a payment, Maya's invite <!-- @kharcha --> | Asha's personal expenses, invites she sent <!-- @kharcha --> |

- **The kit** (`scripts/seed/kit.ts`): a seed is a `Seed` (`name`, `about`, `needsPassword`, `run`, `reset`, `volume`), plain SQL through an injected `SeedQuery`, so it runs on node-postgres and on PGlite. Ids are stable: `stableId("user", email)` for a row made one at a time, `sqlStableId(…)` (an md5 read as a uuid) for rows made by `generate_series`; rows below them (a task, a share) take the database's default. `ensureAccount` makes a verified account with a "credential" password. Days are `day(offset)`, the app's today in its zone, the generator the guests' samples use (`addDays(todayInZone(APP_TIME_ZONE))`), not the database's UTC `current_date`.
- **Safe to run twice:** `run` writes with stable ids and `on conflict`, or only while its rows are absent; `volume` with stable ids. `tests/server/seed-kit.test.ts` runs every seed twice, its volume twice, then `--reset` and `reset`, and compares every table's rows (`tests/utils/table-state.ts`, which the upgrade test shares): the second run changes nothing, and `reset` leaves the database as it was.
- **`--reset`** removes what the seed wrote (its accounts by address, its rows by stable id, the volume's by the stable ids its marks give, a team's own field, template or rule by its name in the team workspace, where the name is unique), then writes it again: an owner's project keyed WEB or an item titled "Volume knob" stays (0358). Kharcha's reset keeps a demo person another account's expense still names, as a contact with no account, as deleting a real account does. The portfolio's reset empties the content tables, the owner's edits too.
- **Passwords** come from `--password` (or `DEMO_PASSWORD`; `ADMIN_PASSWORD` for the admin), 12 characters or more, hashed once with Better Auth's `hashPassword`.
- **Production** (`NODE_ENV` or `VERCEL_ENV` is `production`) is refused unless `--production` is given too, and then only the admin seed runs: demo data, `--reset` and `--volume` never do.
- **One transaction:** a failing seed writes nothing. The e2e harness, `pnpm dev:local` and the server tests call the same seeds (`DEMO_SEEDS`, `runSeed`).
- **A new layer** adds its `Seed` to `scripts/seed/index.ts` on a marked line, with a `volume` for each of its big lists and its lists in `tests/utils/db-lists.ts`.

## Pitfalls already solved

- **Drizzle's `.desc()` in an index makes `DESC NULLS LAST`; a query's `desc(column)` sends plain `DESC`, which is NULLS FIRST.** Postgres can't serve one order from the other, so the audit log's and Taskline's team activity's indexes were never used for their pages (`pnpm db:explain` found it, 0303). An index for a newest-first page is `.on(table.createdAt.desc().nullsFirst(), table.id)`.
- **A GIN index keeps rows written after it was made in a pending list until a vacuum,** and the planner, costing that list, reads the table instead: on the volume seed the typo searches read every table whole with their trigram indexes in place. Autovacuum empties the list in production; `pnpm db:explain` runs `vacuum analyze` after the seeds for the same reason (0377).
- **An index or a generated column needs an immutable expression:** `array_to_string` is stable (it formats any element type), so the posts' search reads `portfolio_post.tags_text`, a stored column of `array_words(tags)`, the same function declared immutable for `text[]` (migration 0069). Not an index on `array_words(tags)` itself: Postgres doesn't inline a function whose body is less immutable than it says, so a search that reads the table would call it once a row (the posts' search went from 30 to 85 ms at 20,000 rows).
- **PGlite needs its extensions at every start:** `pg_trgm` is passed in `newPglite()` (`scripts/lib/pglite.ts`), which the tests, `pnpm dev:local`, `dev:offline` and the e2e harness use. A `new PGlite()` fails at migration 0069, or later at a search, on a data directory that has the extension.
- **`archived_at is null` can't lead an index that orders a page:** the planner orders only past equality conditions. The contact inbox orders by `created_at desc, id` and filters the archive.
- **An index on `user` goes in a migration's SQL, not `src/server/db/schema/auth.ts`:** `pnpm auth:schema` writes that file again from Better Auth's config (`user_created_idx`, migration 0059).
- **`statement_timeout` in the pool's config fails on Neon's pooler** ("unsupported startup parameter"): it is sent only to a direct connection; the pooled role carries its own (above).
- **A `db.transaction` that loses a race** reached the caller as a CONFLICT with reason `retry`; `inTransaction` runs it again on the server first.
- **Counting queries:** the test database's Drizzle logger records only while `countQueries` runs, and only what goes through `db`; `testDb.client` (raw SQL) is not counted.
- **PGlite has one connection:** inside a transaction, read through `tx`, never `testDb.client`, or the call waits for the transaction that waits for it.
- **A PGlite on a new Postgres major can't open an older data directory** (0372): it says only "PGlite failed to initialize properly". The test snapshot's name carries PGlite's version, so an upgrade builds a new one; `pnpm dev:local` names the major that wrote `.data/pglite` and asks to move it and `.data/pglite.seeded` aside, then makes a new one.

- **A transaction's queries go one after another** (0364): `Promise.all` over a `tx` sends them on one connection, which node-postgres queues with a deprecation warning ("Calling client.query() when the client is already executing a query"; pg 9 will refuse it). PGlite says nothing, so only the e2e run on CI's Postgres showed it. A helper that may get a `tx` (`loadCuration`) reads one query after another too.