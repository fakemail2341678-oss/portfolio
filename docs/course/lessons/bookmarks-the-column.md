# A column for the address

A bookmark needs the address it points to. This step adds the column to the table and writes the migration that adds it to every database, which `pnpm db:lint` refuses until you say why it is safe here.

## The column

The table is `src/server/db/schema/bookmarks.ts`, Drizzle's description of it. Add the address after the summary:

```change src/server/db/schema/bookmarks.ts
 		title: text().notNull(),
 		summary: text().notNull().default(""),
+		/** The address bookmarked: http or https, each one once. */
+		url: text().notNull().unique(),
 		createdBy: text().references(() => user.id, { onDelete: "set null" }),
```

`notNull()` makes every bookmark have one. `unique()` asks Postgres to refuse a second row with the same address, through a constraint Drizzle names `bookmarks_url_unique`; step 4 turns that refusal into an error on the form's field. The column's name in the database is the key's, `url`.

## The migration

Let drizzle-kit compare the schema with `drizzle/` and write the difference, named after the layer and what it does:

```sh
pnpm db:generate --name core_bookmarks_url
```

It writes two statements. Then run `pnpm db:lint`, which reads every new migration for what would break the release still running while it deploys. It refuses the first statement: a `NOT NULL` column with no default fails on a table that already has rows. On a real table you would add the column nullable, fill it, and set `NOT NULL` in a later migration. Bookmarks is a day old and has no rows in any database, so here the rule has nothing to protect: say so on the line above the statement, and the rule lets it pass.

```migration core_bookmarks_url
-- lint-allow adding-required-field: bookmarks is new and holds no rows yet
ALTER TABLE "bookmarks" ADD COLUMN "url" text NOT NULL;--> statement-breakpoint
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_url_unique" UNIQUE("url");
```

```quiz required-field
Why does `pnpm db:lint` refuse a new `NOT NULL` column with no default?
- [ ] Postgres can't add a column to a table with rows
- [x] On a table with rows the statement fails: the rows have no value for it
- [ ] Drizzle can't read a column without a default

Postgres adds the column to every row at once, and a row with no value breaks `NOT NULL`, so the migration stops and the deploy with it. A default gives every row a value; adding the column nullable and filling it first does the same in two steps.
```

Once `pnpm db:lint` is clean, record the migration as shipped, then restart `pnpm dev:local` so it applies it. If you saved a bookmark in step 1, the migration stops on it: delete the folder `.data/pglite`, and `pnpm dev:local` makes a new local database, migrated and seeded.

```sh
pnpm db:lint --ship
```

Then check the step:

```sh
pnpm learn:check bookmarks 2
```
