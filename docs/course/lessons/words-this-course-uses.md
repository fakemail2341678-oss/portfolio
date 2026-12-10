# Words this course uses

The course uses a few dozen words in one sense each: a loader, a service, an optimistic write, the standard. This card lists them, each with what it means here and the lesson that teaches it, so you can keep it open beside any other card. Every reference is checked when the course is built: a lesson renamed or removed fails the build until this card follows.

## A request

```glossary
loader | a-page-end-to-end | A route's function that runs before its page renders. On the first load it runs on the server and awaits the page's data, so the HTML arrives complete.
`beforeLoad` | tanstack-router | A route's check that runs before any loader, outermost layout first: where a layout asks who you are, or answers 403.
server function | the-server-functions | A function made with `createServerFn` that always runs on the server: a direct call during the server's render, an HTTP request to `/_serverFn/…` from the browser.
middleware | who-may-call | What runs before a server function's handler, in order: the guard first, then what builds the services, then the validator.
`requirePermission` | who-may-call | The guard of a protected server function. It refuses a call with no session, or from a user without the permission, before anything else is built.
`withServices` | a-read-for-everyone | The middleware that builds what a service gets: the database, the actor (who acts) and the image store.
service | the-service | Where a feature's rules live (`src/server/<feature>/service.ts`): it resolves who may do what, then reads or writes through the repository.
repository | the-repository | SQL only (`src/server/<feature>/repository.ts`), over the database or the transaction it is given.
hydration | a-page-end-to-end | The browser's React taking over the HTML the server rendered, with the data the server wrote into the page, so nothing is asked again.
nonce | security-headers | A random value made for each request. The Content Security Policy runs only the scripts that carry it.
```

## Errors

```glossary
`AppError` | one-envelope | A refusal the server means, with a code such as VALIDATION, FORBIDDEN or NOT_FOUND. Server code throws one instead of a bare `Error`.
envelope | one-envelope | The one shape every failure leaves the server in: a code, a reason, a message, field errors for a form, and the request's id.
request id | one-request-one-id | The id each request gets at the front door. Its log lines, its error envelope and its error report all carry it.
```

## Data and state

```glossary
`ensureQuery` | reads-and-the-cache | The one way a loader reads: the cached data if there is any, otherwise the query function, awaited.
`useSuspenseQuery` | reads-and-the-cache | How a component reads the data its loader already loaded, so the first paint never fetches.
query key | keys-queries-and-the-collection | The address of data in the Query cache. `testCrudKeys.all` names every Test CRUD query, so one call invalidates them all.
invalidate | a-save-end-to-end | To mark cached data stale, so the queries that show it read again. After a save, the lists show the server's truth.
collection | collections-and-db-scope | The rows on screen, kept in TanStack DB over the Query cache; a pending change is laid over them until the server answers.
optimistic write | a-change-that-shows-at-once | A change that shows before the server answers. The server still checks everything, and a refusal takes the change back.
`useCrudMutation` | the-write-hook | The one way to write: the feature's mutation run through the write engine, with its optimistic change, its tries and what it invalidates.
`newId()` | a-save-end-to-end | A UUIDv7 made in the browser, so a create carries the same id on every try.
`insertOnce` | a-save-end-to-end | An insert that, sent twice with one id, finds the row the first send made: what makes a create safe to send again.
list contract | the-url-is-the-state | `listSchema`, `listLoader`, `useListPage` and `CrudListPage`: a list's page, sort and filters kept in the URL.
cursor contract | the-cursor-contract | The list contract's version for a feed: newest first, a page at a time after a cursor, with no count.
preferences | preferences-in-the-store | What the user chose on this device (the theme, each table's page size and columns), kept in one TanStack Store and saved in cookies the server reads.
```

## The database

```glossary
`inTransaction` | transactions | The one way to run a transaction. A transaction that loses a race runs again, so its work touches only the database.
`withAudit` | the-audit-log | Runs a change and writes its audit rows in the same transaction, so both commit or neither does.
migration | migrations | A SQL file for each change to the schema, made by `pnpm db:generate`, checked by `pnpm db:lint`, and never edited once shipped.
own records | own-records | A permission such as `test-crud:update-own`, which reaches only the records its holder created.
permission | the-permission-catalog | A `<resource>:<action>` written in code. Roles are sets of them; the server function checks them, the route answers 403, and the UI only hides.
```

## The page

```glossary
`Page` | the-page-frame | The `<main>` landmark and its width: the frame every page starts with, before its `PageHeader` and its layout.
`CrudListPage` | a-list-page-assembled-once | The admin list page built once from the kit: header, filter bar, table, pagination and empty state. A feature gives it only its own columns, filters and texts.
`FilterBar` | the-filter-bar | The filters above a list. They keep their state in the URL, and work without JavaScript.
`useCrudForm` | the-form | How a form saves: it validates, runs the mutation, and on a refusal opens the form again with each error on its field.
message | two-languages | A string the user sees, written in `messages/en.json` and `messages/ne.json` and called as `m.key()` while rendering, so each request gets its own language.
indexable or private | indexable-or-private | Every page is one of the two: `seo()` for a public page, `privateHead()` for one kept out of search results.
React Compiler | react-and-its-compiler | Memoizes components when the code is built, so the code holds no `useMemo` or `useCallback` for speed.
```

## Checks

```glossary
the standard | rules-as-code | One folder shape, one naming scheme and one way to do each thing. `pnpm standard` checks it in seconds, and any deviation fails.
the gates | bookmarks-the-test | Every check (types, lint, the test suites, the browser, the builds and the rest), run by `pnpm gates`: green before work is called done.
PGlite | server-tests | Postgres compiled to WebAssembly. The server tests run on it, with no database to install.
the browser review | the-browser-review | A visit to every page, in both languages and both themes at three widths, holding each load to the same rules.
fuzzing | fuzz-tests | Calling every server function with inputs made from its own schema, plus hostile ones: each answer is a result or a refusal, never a crash.
mutation testing | mutation-testing | Changing the code one small edit at a time and counting the edits no test noticed.
```
