# A request, end to end

What happens between a browser asking for a page and the page answering, in the order the code runs.

1. **Server entry** (`src/server.ts`): Sentry starts, Paraglide resolves the locale from the URL, and an `AppError`'s status becomes the HTTP status.
2. **Request middleware** (`src/start.ts`): security headers with a per-request CSP nonce, CSRF for server functions.
3. **Router:** `/ne/…` maps onto the same routes; the root loads the session into the Query cache; layout guards run (`_authed`, `_admin`).
4. **Loader:** `ensureQuery(queryClient, options)` (or `listLoader` for a list). The query function calls a server function.
5. **Server function:** the guards (`requirePermission`, then `withServices`), the Zod validator, then one call into a service, which calls its repository.
6. **Response:** the page streams as HTML with the Query cache in it and hydrates without asking again. The first load asks the server for nothing more (the e2e review fails a page that does).

Read `docs/guides/architecture.md` for the layers and `docs/guides/routing-data.md` for loaders and server functions.
