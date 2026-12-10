# The table

Every feature starts with its table. Test CRUD's is written in TypeScript with Drizzle, and that one file is both the database's shape (the migrations are generated from it) and the type of every row the code reads.

## The schema file

Read it top to bottom: an enum for the status, the columns, then the indexes the list's filters need.

<!-- code: src/server/db/schema/test-crud.ts -->

## From the file to the database

The file changes nothing on its own. A schema change is followed by `pnpm db:generate --name <layer>_<what>`, which compares the file with the last migration and writes the SQL for the difference into `drizzle/`. `pnpm db:lint` checks that SQL for changes that would lock or break a live table, and `pnpm db:migrate` applies it. A migration that has shipped is never edited: the next change is a new one.

The `migration` recipe in `.claude/skills/` and `docs/guides/database.md` have the steps in full.
