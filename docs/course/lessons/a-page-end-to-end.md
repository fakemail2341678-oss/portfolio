# A page, from the address to the HTML

You type `/admin/test-crud?status=published` and press Enter. This lesson follows that request through every file it passes, in the order the code runs, until the browser has a finished page that asks the server for nothing more.

## The whole path

Here is the path at a glance, one step per file, on four lanes: the server's entry, the page's routes, the server function, and the database. Each section below opens one stretch of it.

```flow page-load
A page load, from the address to the finished HTML.
lanes: Entry | Page | Function | Database
Entry | src/server.ts | The request opens its scope (id, user, locale, timing), and Paraglide reads the locale from the address.
Entry | src/start.ts | Start's middleware adds the security headers with their nonce and refuses a cross-site call.
Page | src/router.tsx | The router strips `/ne` before matching, so both languages share one set of routes.
Page | src/routes/_admin.tsx | The admin layout's `beforeLoad` asks the server who you are.
Page | src/routes/_admin/admin/test-crud/route.tsx | Test CRUD's layout asks for `test-crud:read` with `assertRoutePermission`.
Page | src/routes/_admin/admin/test-crud/index.tsx | The page's loader imports the queries and hands them to `listLoader`.
Page | src/lib/query.ts | `ensureQuery` runs the query function and waits for it.
Function | src/functions/test-crud.ts | The server function: `requirePermission`, `withServices`, then `zodInput` checks the input.
Function | src/server/test-crud/service.ts | The service lists the rows, each with what this actor may do to it.
Database | src/server/test-crud/repository.ts | The repository turns each filter into one SQL condition.
Database | src/server/db/crud.ts | `listPage` counts, clamps the page, and reads one page of rows in order.
Page | src/router.tsx | The page renders with the data there, and the HTML streams with the Query cache written into it.
Page | src/features/test-crud/components/test-crud-list.tsx | In the browser, React hydrates, and the list reads the same query from the cache.
```

## The server's front door

Every request, a page or a server function, enters through one file. It opens a scope for the request (its id, its user, its locale, its timing), turns a known error into its HTTP status, and lets Paraglide read the locale from the address before TanStack Start takes over.

<!-- code: src/server.ts -->

Start then runs its middleware, in two lists: one for every request and one for every server function call. This is where the security headers, with the nonce the Content Security Policy needs, and the check against cross-site calls come from.

<!-- code: src/start.ts -->

## The router and the layouts

The router strips `/ne` from the address before matching (`rewrite` in `src/router.tsx`), so both languages share one set of routes. The root route loads the session into the Query cache once per request. Then each layout around the page runs its `beforeLoad`, outermost first. The admin layout is the first gate: it asks the server who you are, every time a page of the admin is entered.

<!-- code: src/routes/_admin.tsx#guard -->

Inside it, Test CRUD's own layout (`src/routes/_admin/admin/test-crud/route.tsx`) asks for one permission, `test-crud:read`, with `assertRoutePermission`. A user without it gets the 403 page; the page's code never loads.

## The page's loader

The page's route file holds no logic of its own. It names the search schema, then its loader imports the feature's queries on demand and hands them to `listLoader`.

<!-- code: src/routes/_admin/admin/test-crud/index.tsx -->

`listLoader` adds the page size the user saved for this table, then loads the list:

<!-- code: src/lib/crud/route.ts#list-loader -->

Entering the page, the loader waits for the data, so the server renders the page complete. Changing a filter on the page only starts the load, so the address and the filter controls change at once while the old rows stay on screen, marked busy:

<!-- code: src/lib/query.ts#load-list -->

`ensureQuery` is the one way a loader reads: the cached data if there is any, otherwise the query function, awaited.

<!-- code: src/lib/query.ts#ensure -->

## Across to the server

The query function calls a server function. On the server during the first render it is a direct call; in the browser it is an HTTP request to `/_serverFn/…`. Either way the same chain runs: the guards, the validator, one call into the service.

<!-- code: src/functions/test-crud.ts#functions -->

`requirePermission` refuses before anything else is built. It reads the permissions the session's roles grant, from the database, never from the browser:

<!-- code: src/middleware/auth.ts#permission -->

`withServices` builds what the service needs: the database, the actor (who acts) and the image store.

<!-- code: src/middleware/services.ts#services -->

`zodInput` checks the input against the same schema the URL was parsed with, so a hand-made request with bad values is refused with field errors:

<!-- code: src/functions/_lib/validator.ts -->

## The service and the SQL

The service is where the rules of the feature live. Listing has one: each row says what this actor may do to it.

<!-- code: src/server/test-crud/service.ts#list -->

The repository turns the input into SQL with the list helpers, one condition per filter:

<!-- code: src/server/test-crud/repository.ts#list -->

`listPage` is the one way to read a page of a table: count, clamp the page number, read the rows in order, then map them to items in one go.

<!-- code: src/server/db/crud.ts#list-page -->

## Back to the browser

The rows go back up the same way: the repository's items, the service's page, the server function's answer, the loader's cache. The router renders the page with the data already there, streams the HTML, and writes the Query cache into the stream (`setupRouterSsrQueryIntegration` in `src/router.tsx`). In the browser, React hydrates the page, and the list component reads the same query with `useListPage`, which finds the data in the cache: the first load asks the server for nothing more. The end-to-end review fails any page that does.

Read the documentation's lessons "A request, end to end" and "Layers" for the same path from above, and `docs/guides/routing-data.md` for loaders and server functions in full.
