# Sikai

Sikai (सिकाइ, "learning") is the course through this repository: lesson by lesson, from running it to building a feature the standard way. Each lesson shows the code that runs, taken from the real files and explained line by line, and a lesson whose code drifted fails the build, so what you read is what is there. It runs only with `pnpm dev`, beside the documentation at `/dev/docs`, which is the reference you come back to; Sikai is the path through it.

## Start here

How the course works, how to run the repository, and the map you will walk through.

1. [How this course works](lessons/how-this-course-works.md)
2. [Run it and look around](lessons/run-it-and-look-around.md)
3. [Words this course uses](lessons/words-this-course-uses.md)

## A request, end to end

One page load and one save, followed through every file they touch, in the order the code runs.

1. [A page, from the address to the HTML](lessons/a-page-end-to-end.md)
2. [A save, from the form to the row](lessons/a-save-end-to-end.md)

## Test CRUD, line by line

The reference feature, every file every feature copies, with a note on every line.

1. [The map of a feature](lessons/the-map-of-a-feature.md)
2. [The table](lessons/the-table.md)
3. [The schemas](lessons/the-schemas.md)
4. [The repository](lessons/the-repository.md)
5. [The service](lessons/the-service.md)
6. [The server functions](lessons/the-server-functions.md)
7. [Keys, queries and the collection](lessons/keys-queries-and-the-collection.md)
8. [The URL is the state](lessons/the-url-is-the-state.md)
9. [The routes](lessons/the-routes.md)
10. [The list page](lessons/the-list-page.md)
11. [The form](lessons/the-form.md)

## Build Bookmarks

An exercise in your own checkout: generate a feature with `pnpm new:feature`, give it an address, and carry the address through every layer, `pnpm learn:check` checking each step.

1. [Build Bookmarks: generate the feature](lessons/bookmarks-generate.md)
2. [A column for the address](lessons/bookmarks-the-column.md)
3. [The address in the schemas](lessons/bookmarks-the-schemas.md)
4. [Search, and an address taken](lessons/bookmarks-the-repository.md)
5. [The service, and a server function](lessons/bookmarks-a-server-function.md)
6. [The list and the form](lessons/bookmarks-the-list-and-the-form.md)
7. [A test, then the gates](lessons/bookmarks-the-test.md)

## Every kind of server call

Who may call a server function, what it is handed, what the server answers when it refuses, and the calls that are not server functions: routes, scheduled jobs and the server's own calls out.

1. [Who may call](lessons/who-may-call.md)
2. [What a service gets, and a read for everyone](lessons/a-read-for-everyone.md)
3. [A product's functions](lessons/a-products-functions.md)
4. [One envelope for every error](lessons/one-envelope.md)
5. [Where every error becomes the envelope](lessons/where-errors-become-the-envelope.md)
6. [A server route](lessons/a-server-route.md)
7. [A scheduled job](lessons/a-scheduled-job.md)
8. [A call out to another service](lessons/a-call-out.md)

## Data and state

What the page reads and how long it trusts it, how a write shows before the server answers and what happens when it fails, where the rows on screen live, the preferences that render on the first byte, feeds read a page at a time, and the pacing of work that must not run every time.

1. [Reads: the cache and its defaults](lessons/reads-and-the-cache.md)
2. [Reads that wait](lessons/reads-that-wait.md)
3. [A change that shows at once](lessons/a-change-that-shows-at-once.md)
4. [One write at a time, and the tries](lessons/one-write-per-row.md)
5. [The write hook](lessons/the-write-hook.md)
6. [Collections and DbScope](lessons/collections-and-db-scope.md)
7. [Preferences in the Store](lessons/preferences-in-the-store.md)
8. [The cursor contract](lessons/the-cursor-contract.md)
9. [Pacing](lessons/pacing.md)

## The UI kit

The parts every page is built from, one folder of `src/components` a lesson: the page's frame, the table, the filter bar, the values a page shows, charts, links and pagination, dialogs and the form's fields; then the list page and the form assembled from them, the frames around the pages, the brand, the pages a failure gets, the primitives under it all, and rich text.

1. [The page's frame](lessons/the-page-frame.md)
2. [The table](lessons/the-data-table.md)
3. [The filter bar](lessons/the-filter-bar.md)
4. [Showing a value](lessons/showing-values.md)
5. [Charts](lessons/charts.md)
6. [Links, pagination and menus](lessons/links-and-pagination.md)
7. [Dialogs](lessons/dialogs.md)
8. [The form kit](lessons/the-form-kit.md)
9. [A list page, assembled once](lessons/a-list-page-assembled-once.md)
10. [A form, assembled once](lessons/a-form-assembled-once.md)
11. [The frame around every page](lessons/the-frame-around-every-page.md)
12. [Two smaller frames](lessons/two-smaller-frames.md)
13. [The brand](lessons/the-brand.md)
14. [When a page fails](lessons/when-a-page-fails.md)
15. [The primitives](lessons/the-primitives.md)
16. [Rich text](lessons/rich-text.md)

## Shared libraries and hooks

The code under every feature that is not a component: the list's URL and its pages, two languages, the head every page gets, validation, the environment, the headers and the redirects, what leaves for the analytics and error services, who is signed in, and the small helpers and hooks the rest leans on.

1. [The list's URL, parsed](lessons/the-list-url.md)
2. [A page of rows](lessons/a-page-of-rows.md)
3. [Two languages](lessons/two-languages.md)
4. [Indexable or private](lessons/indexable-or-private.md)
5. [Validation in both languages](lessons/validation-in-both-languages.md)
6. [The environment](lessons/the-environment.md)
7. [Headers and safe redirects](lessons/headers-and-redirects.md)
8. [Analytics and errors, by consent](lessons/analytics-and-errors.md)
9. [Who is signed in](lessons/who-is-signed-in.md)
10. [Small helpers and hooks](lessons/small-helpers-and-hooks.md)

## Tests in Vitest

The suites Vitest runs, one lesson each, and how to write a test for each: pure logic, components in jsdom, server code on PGlite and once more on real Postgres, the HTTP contract against a production build, every server function fuzzed, the standard's own tests, and the stories, which are tests too.

1. [Unit tests](lessons/unit-tests.md)
2. [Components in jsdom](lessons/component-tests.md)
3. [Server code on PGlite](lessons/server-tests.md)
4. [The same tests on Postgres](lessons/postgres-tests.md)
5. [Over HTTP: the api suite](lessons/api-tests.md)
6. [Fuzzing every server function](lessons/fuzz-tests.md)
7. [The standard's tests](lessons/standard-tests.md)
8. [Stories as tests](lessons/story-tests.md)

## Tests in the browser and beyond

The suites that run the built app: flows in a real browser against the harness, the browser review of every page, pictures of pages, the flows in Firefox and WebKit, a network that fails, then the code mutated to see whether the tests notice, load, Lighthouse, and the two security scans.

1. [The harness the browser meets](lessons/the-e2e-harness.md)
2. [Flows: a user's way through](lessons/e2e-flows.md)
3. [The browser review of every page](lessons/the-browser-review.md)
4. [Pictures of pages](lessons/visual-snapshots.md)
5. [The flows in Firefox and WebKit](lessons/other-browsers.md)
6. [When the network fails](lessons/network-failures.md)
7. [Testing the tests: mutation](lessons/mutation-testing.md)
8. [Load: a budget per endpoint, then k6](lessons/load-tests.md)
9. [Lighthouse on the landings](lessons/lighthouse.md)
10. [Two security scans: ZAP and Semgrep](lessons/security-scans.md)

## The packages

Every package the repository depends on and what the code takes from each, counted from the imports on every build: TanStack Start and Router, the data libraries, the smaller TanStack libraries, React and its compiler, Zod and the environment, Drizzle and Postgres, Better Auth, the UI's packages, the services, and the test tools.

1. [What the code imports](lessons/what-the-code-imports.md)
2. [TanStack Start](lessons/tanstack-start.md)
3. [TanStack Router](lessons/tanstack-router.md)
4. [Query, DB, Form and Store](lessons/query-db-form-and-store.md)
5. [Pacer, Hotkeys, Table, Virtual and AI](lessons/the-smaller-tanstack-libraries.md)
6. [React and its compiler](lessons/react-and-its-compiler.md)
7. [Zod and the environment](lessons/zod-and-the-environment.md)
8. [Drizzle and Postgres](lessons/drizzle-and-postgres.md)
9. [Better Auth](lessons/better-auth.md)
10. [The UI's packages](lessons/the-uis-packages.md)
11. [Email, push, errors and analytics](lessons/email-errors-and-analytics.md)
12. [The test tools](lessons/the-test-tools.md)

## Across every feature

What no feature writes for itself and every one relies on: the headers and the policy each page is sent with, the strings that could run as script, calls from other sites and calls too often, permissions from the catalog to the page, records only their creator may change, the audit log, transactions, the repository's helpers, migrations, the server's log and its request id, the image that migrates, serves and stops, and the work that waits for the answer.

1. [Headers on every page](lessons/security-headers.md)
2. [Strings that could run](lessons/trusted-types.md)
3. [Calls from elsewhere, and too many](lessons/calls-from-elsewhere.md)
4. [Permissions, from the catalog to the page](lessons/the-permission-catalog.md)
5. [Only your own records](lessons/own-records.md)
6. [The audit log](lessons/the-audit-log.md)
7. [Transactions that run again](lessons/transactions.md)
8. [The repository's helpers](lessons/the-repository-helpers.md)
9. [Migrations the running release survives](lessons/migrations.md)
10. [The server's log](lessons/the-server-log.md)
11. [One request, one id](lessons/one-request-one-id.md)
12. [The image: migrate, serve, stop](lessons/the-image.md)
13. [Work after the answer](lessons/work-after-the-answer.md)

## The products as case studies

What a product needs that a feature doesn't, each shown first where the core does it (guest sessions, the course's own rows, the request's scope, the sitemap, the currency helpers, the cache of upstream answers) and then where a product does: visitors without an account, rows that are someone's, roles inside a team, pages that stay fresh while others change them, public pages built from the admin's rows, money that adds up to the paisa, and answers from a service that is slow and rations them.

1. [A guest, from the click to the claim](lessons/a-guest-from-click-to-claim.md)
2. [Rows that are someone's](lessons/rows-that-are-someones.md)
3. [Roles inside a team](lessons/roles-inside-a-team.md)
4. [Pages that stay fresh](lessons/pages-that-stay-fresh.md)
5. [Public pages from the admin's rows](lessons/public-pages-from-the-admins-rows.md)
6. [Money in whole minor units](lessons/money-in-minor-units.md)
7. [Answers from another service](lessons/answers-from-another-service.md)

## The standard, checked

The one shape, the one naming scheme and the one way to do each thing, read as the code that checks them: what a rule reads and is, the command, where a file goes, a file's length, names, a server function's shape, the comments that say why the one way doesn't apply, and the checks that run as each file is saved.

1. [Rules as code](lessons/rules-as-code.md)
2. [Where a file goes](lessons/where-a-file-goes.md)
3. [A file's length](lessons/a-files-length.md)
4. [Names, checked](lessons/names-checked.md)
5. [A server function's shape](lessons/a-server-functions-shape.md)
6. [One way, or a reason](lessons/one-way-or-a-reason.md)
7. [Checked as you save](lessons/checked-as-you-save.md)
