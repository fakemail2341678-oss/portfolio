# Build Bookmarks: generate the feature

This module is an exercise you do in your own checkout: generate a Bookmarks section with `pnpm new:feature`, give it the address each bookmark points to, and carry that address through every layer, the way Test CRUD carries its fields. Each lesson is one step, and `pnpm learn:check bookmarks` checks your files against it.

## How the exercise works

- **Work on a branch.** `git switch -c learn/bookmarks` keeps `main` as it was. The generator refuses to run with uncommitted changes, since it puts the tree back with git if anything fails.
- **Run the app on the local database.** `pnpm dev:local` serves the app on PGlite in `.data/pglite` and applies new migrations each time it starts, so the exercise never touches the database `DATABASE_URL` names.
- **Each step shows its expected change.** The lessons build it from the generator's own templates, so it is always what the generator writes for you. A line marked `+` is yours to add, `-` to remove; the number beside a line is its place in the file once changed. Biome formats the generated files, so a long line may wrap differently in yours.
- **`pnpm learn:check bookmarks` checks every step in order** and stops at the first that isn't done; `pnpm learn:check bookmarks 3` checks steps 1 to 3. It compares code, not layout: spacing, line breaks, trailing commas, semicolons, quote marks and comment lines are yours to choose, and an import counts by the names it brings in, wherever it sits. The last step also runs the standard, the tests and the type check.

## Generate the feature

Run the generator with the feature's name and its title in both languages:

```exercise bookmarks
pnpm new:feature bookmarks --title Bookmarks --title-ne बुकमार्कहरू
```

It renders the templates in `scripts/templates/feature` with every spelling of the name (`bookmarks`, `Bookmarks`, `BOOKMARKS`), adds the feature's entries above each `// @new-feature:<slot>` line of the shared lists, adds its messages (the section's name, its labels, its permissions and audit actions) to both message files, writes the table's migration `drizzle/NNNN_core_bookmarks.sql` and records it as shipped. It then formats what it wrote, compiles the messages and runs a build, which regenerates the route tree; that takes a minute or two. If anything fails on the way, it puts the tree back as it was.

```quiz shipped-at-once
Why does the generator record the table's migration as shipped at once?
- [ ] So that `pnpm db:migrate` finds it
- [x] It is final as written: a column added later comes in a migration of its own
- [ ] So that the build can read the new table

`drizzle/shipped.json` holds the hash of every migration that may have run somewhere, and `pnpm db:lint` fails when one of them changes. A migration that has run is never edited: the next change to the table is a new migration (decision 0315), which is what the next step writes.
```

## Look at it

Start the app with `pnpm dev:local` (or restart it, so it applies the new migration), sign in as the admin and open `/admin/bookmarks`. The section is in the admin's sidebar and in the command palette, with its six permissions in `/admin/roles/permissions`. **Don't save an item yet:** the next step adds a column every row must have, and a row without it would stop the migration.

Then check the step:

```sh
pnpm learn:check bookmarks 1
```

It finds each file the generator writes, the generator's entries in the shared lists, its messages in English and Nepali, and the migration, recorded as shipped.
