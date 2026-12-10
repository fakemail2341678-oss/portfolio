# The map of a feature

Test CRUD is spread over four folders, and every feature in the repository is split the same way. Before reading its files one by one, see which file holds what, and in what order the next lessons take them: from the table up to the page.

## Four folders, one feature

| Folder | Runs | What it holds |
| --- | --- | --- |
| `src/server/db/schema/test-crud.ts` | server | The table, in Drizzle's terms |
| `src/server/test-crud/` | server | `repository.ts` (the SQL) and `service.ts` (the rules) |
| `src/functions/test-crud.ts` | both | The server functions: the door from the browser to the service |
| `src/features/test-crud/` | both | The schemas, the URL contract, the Query options, the components |
| `src/routes/_admin/admin/test-crud/` | both | The pages: thin files that load data and render one component |

The server folders never reach the browser: the build refuses any import of them from client code. The functions file is the one bridge. Start compiles each server function into an HTTP call in the browser's JavaScript and keeps its body on the server.

## Inside the feature folder

Every feature folder has the same files, each with one job:

- `constants.ts`: values the database schema needs too, with no imports.
- `schema.ts`: the Zod schemas of what is saved and what is sent back.
- `search.ts`: the URL contract (search params, the list's input). Route files may import only this one.
- `keys.ts`, `queries.ts`, `collection.ts`: the Query keys, the reads and writes, the list's rows as a TanStack DB collection.
- `labels.ts`, `columns.tsx`, `filters.tsx`: how statuses read, the list's columns, its filters.
- `components/`: the pages' components, one per file.

`pnpm standard` checks these names and what each file may import; `pnpm new:feature <name>` writes all of them for a new feature, shaped like Test CRUD's.

## The smallest file

`constants.ts` is the one file both the database schema and the app import. Drizzle's command-line tool loads the schema without the app's path aliases or its messages, so this file imports nothing at all.

<!-- code: src/features/test-crud/constants.ts -->

## The order of this module

The next lessons follow the data upwards: the table, the schemas that say what may be saved, the repository that reads and writes it, the service with its rules, the server functions in front of it. Then the browser's side: the Query options, the URL contract, the routes, the list page and the form.
