# Every kind of server call

Notes for the module "Every kind of server call": the guards, the services, the error envelope, server routes, scheduled jobs and calls out. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/middleware/auth.ts#session
<!-- lines: all -->

### `export const withSession`

Function middleware with no guard of its own: it runs on the server before the function and refuses no one.

### `const { getServerSession }`

The session module is server-only. It is imported inside `.server()`, which the client build removes, so this file can reach the browser (through the server-function modules that import it) without the server code following.

### `const session: Session | null`

The signed-in user with their permissions from the database, or `null` for nobody. A guest has a session too, marked `isAnonymous`.

### `return next({ context: { session } })`

The next middleware, and the handler after it, find the session in `context.session`.

## src/middleware/auth.ts#user
<!-- lines: all -->

### `export const requireUser`

A guard: the middleware a function lists first when only an account may call it.

### `.middleware([withSession])`

Middleware can list middleware of its own. Start runs `withSession` first, and this guard reads what it added.

### `.server(async`

The check runs on the server, for every call. Nothing in the browser can skip it.

### `if (!context.session`

No session, or a guest's: either is refused. A guest's session is real, but it belongs to no account (decision 0185).

### `// A session cookie that names no session`

A request can carry a session cookie for a session that expired or was revoked. That caller was signed in a moment ago, so the refusal says why.

### `const { sentSessionCookie }`

Whether the request sent a session cookie at all, asked only when there is no session. Server-only, so loaded here.

### `const ended =`

Ended means a cookie came but named no session. A guest has a session, so it never counts as ended.

### `throw new AppError("UNAUTHORIZED"`

The refusal. `reason: "session-ended"` sends the browser to a page that says so and offers to sign in again, instead of the plain "Log in" page.

### `return next({`

Allowed: the context grows by what every function behind this guard needs.

### `user: context.session.user`

The account: its id, name, email and role.

### `permissions: context.session.permissions`

The permissions of the user's roles, read from the database on each request, so a role changed a moment ago applies at once.

### `twoFactorRequired:`

Whether an admin's permissions are held back until they turn on two-factor authentication (decision 0126); `requireAdminAccess` refuses them until then.

### `impersonatedBy:`

The admin behind an impersonated session, or `null` (decision 0134). The audit log records both people.

## src/middleware/auth.ts#any
<!-- lines: all -->

### `export const requireAnyPermission`

Like `requirePermission`, a function that makes a middleware. Its type asks for two permissions at least: with one, `requirePermission` is the guard to use.

### `createMiddleware({ type: "function" })`

Function middleware, around a server function.

### `.middleware([requireUser])`

An account first: a guest or an anonymous caller is refused with UNAUTHORIZED before any permission is looked at.

### `.server(async`

On the server, for every call.

### `if (!anyOf.some(`

Refused only when the user holds none of the permissions. One is enough to go on.

### `await refuse(`

The refusal shared with `requirePermission`: one `authz.denied` log line with what was asked for, then FORBIDDEN (decision 0443).

### `return next();`

Let in. With only the `-own` permission, the service still has to check that the row is the caller's.

## src/middleware/dev.ts
<!-- lines: all -->

### `import { createMiddleware }`

Start's middleware builder, the build's dev switch, and the app's one error class.

### `Refuses with NOT_FOUND unless`

The check by itself, so a server route or a loader can call it too.

### `if (!DEV_ROUTES)`

`DEV_ROUTES` is a constant the build replaces: `false` in a plain production build, so the bundler drops what only the `/dev` pages use.

### `Server functions that exist for the /dev pages only`

The same check as a guard, for a function's middleware list.

### `export const requireDev`

It reads no session: a dev helper is for anyone running `pnpm dev`, signed in or not.

### `assertDev();`

Throws NOT_FOUND in production; otherwise the call goes on.

## src/server/services.ts
<!-- lines: all -->

### `"@tanstack/react-start/server-only"`

Importing this file from code that reaches the browser fails the build: what follows holds the database client.

### `import { getRequest }`

The request (for the client's address), the types of an actor, a session and the image store, the app's database client and image store, and the request's id.

### `What every service function works with`

The bag every service takes first. Decision 0173 made it one object, so adding something every service needs changes one type, not every signature. The example is how a test calls a service: it builds the bag by hand.

### `export type Services`

The database, who acts, and the image store. `imageStore` is `null` when Cloudinary isn't configured, so a service must work without images.

### `What a public read works with`

The same bag without the actor. `Pick` builds it from `Services`, so the two never drift apart.

### `export const publicServices`

Nothing to resolve: the app's database and image store, the same for every caller.

### `The signed-in user of a server-function call`

What `servicesFor` reads from the context: what `requireUser` put there.

### `The services of one call`

Where the actor's fields come from: the user, the impersonating admin, the request's scope and the trusted client address.

### `export const servicesFor`

Called by `withServices` once per call. `db` and `imageStore` are the module's own, shared by every call.

### /^\s*actor: \{$/

Who acts: the user's id, which `createdBy` columns and the audit log record.

### `isAdmin: context.user.role`

Whether the user has the admin role. An admin passes every own-records check, and only an admin may change another admin (`src/server/rbac/own.ts`, `src/server/rbac/service.ts`).

### `permissions: context.permissions`

The permissions again, for the rules a service checks itself (an own-records scope).

### `impersonatorId:`

The admin behind an impersonated session; the audit log stores it beside the user's id.

### `requestId: currentRequestId()`

The request's id, so an audit row can be matched to the request's log lines.

### `ip: trustedClientIp(`

The client's address from the same trusted source the rate limits use; `null` when there is none.

## src/functions/test-crud-public.ts
<!-- lines: all -->

### `import { createServerFn }`

The function builder, the public types the functions return, the list's and the detail's input schemas, and the validator wrapper.

### `import { requireDev }`

The guards: the dev switch and the public services. The service module is imported whole, as `testCrud`.

### `Test CRUD's public reads: no sign-in`

What the file is for. Hiding a draft is the service's job, and a draft and a missing slug answer the same.

### `export const listPublicTestCrud`

A `GET`: a read. Its guards are the dev switch, then the public services; there is no user to check.

### `zodInput(testCrudPublicList.input)`

The public list's own input, the one its route parses the URL with: a search and a page, no filters an admin has.

### `testCrud.listPublished(context, data)`

One call into the service, with the public services as its context.

### `export const getPublicTestCrud`

The detail page's read, by slug, with the same guards.

### `zodInput(testCrudSlugParamSchema)`

The slug, checked as the route's path parameter is.

### `testCrud.getPublished(context, data.slug)`

The service returns the published item or throws NOT_FOUND, which the route turns into its 404 page.

## src/middleware/services.ts#public
<!-- lines: all -->

### `export const withPublic`

A provider with no guard before it: it never refuses, so it must come alone, or after a guard like `requireDev`.

### `const { publicServices }`

Loaded inside `.server()`, as `withServices` loads its module: this file reaches the browser, the server code doesn't.

### `return next({ context: publicServices() })`

The handler's `context` holds `db` and `imageStore`, and no actor.

## src/middleware/sikai.ts
<!-- lines: all -->

### `import { createMiddleware }`

Start's middleware builder, the error class, the session middleware, and the dev check `requireDev` is made of.

### `Sikai's gate for a learner's own rows`

What the guard lets in and what it adds. Reading a lesson needs no session at all; only a learner's marks and answers need one.

### `export const requireSikaiUser`

A product's guard, named as every product's is: `require<Product>User`.

### `.middleware([withSession])`

The session first. The guard reads it; it doesn't ask for an account.

### `.server(({ next, context })`

On the server, for every call.

### `assertDev();`

Sikai exists only with `pnpm dev`: in a production build every one of its functions answers NOT_FOUND, as `requireDev` would.

### `if (!context.session)`

Only a call with no session is refused, with UNAUTHORIZED. A guest's session passes: a guest may keep progress too.

### /^\s*return next\(\{$/

The caller goes into the context under the product's own name.

### `context: { learner:`

`learner`: the user's id and whether they are a guest, nothing more. No permission is read: every row Sikai keeps is the learner's own.

### `Sikai's services after`

What the provider hands each service, and why no permission is involved.

### `export const withSikaiServices`

The product's provider: `with<Product>Services`.

### `.middleware([requireSikaiUser])`

It lists its guard, so the provider can't run without it; a function that lists both still runs the guard once, since Start drops a middleware it has already run.

### `.server(async`

The server module loads inside `.server()`, which the client build strips.

### `const { db } = await import`

The database, loaded on the server only.

### `learner: context.learner`

A Sikai service gets the database and the learner, and scopes every read and write to `learner.id`.

## src/lib/errors.ts#codes
<!-- lines: all -->

### `export const APP_ERROR_CODES`

The codes as a list, `as const`: the type below is read off it, and the tests can loop over it.

### `"BAD_REQUEST",`

A request the rules refuse, and input that failed its schema. VALIDATION carries field errors, so a form can mark each field.

### `"UNAUTHORIZED",`

Nobody signed in, or the wrong kind of session; signed in, without the permission.

### `"NOT_FOUND",`

No such row or page. METHOD_NOT_ALLOWED is for a server route asked with a method it doesn't take; a server function never answers it.

### `"CONFLICT",`

Taken, changed since read, or a lost race; too many calls.

### `"INTERNAL",`

The three unknown outcomes: a bug, a service or the database down, and work that took too long. After any of them the write may or may not have happened.

### `One of APP_ERROR_CODES`

The union of the eleven strings, read off the list, so the two can't drift.

### `The HTTP status each AppError code answers with`

A `Record` over the union: adding a code without its status fails the type check. A server route answers with this status; a server function's answer is a 200 that carries the error.

### `VALIDATION: 422`

422, not 400: the request was well formed but its content was not. The rest are the usual statuses.

### `INTERNAL: 500`

Every status from 500 up is an unknown outcome; `isRefusal` draws its line there.

## src/lib/errors.ts#app-error
<!-- lines: all -->

### `export class AppError extends Error`

A real `Error`, so it has a stack in the server's log and `throw` works with it as with any error.

### `override name = "AppError"`

The name the log shows instead of `Error`.

### `readonly code: AppErrorCode`

The code and its HTTP status. Both are read-only: an error doesn't change once made.

### `readonly fieldErrors:`

Field errors (a field's path to its messages), the reason, and the request's id, each optional.

### `constructor(`

The code comes first, then the message.

### `message: string = code`

The message is for developers and the log; without one it is the code.

### `extra: {`

The rest is optional: field errors, a reason, the request's id, and the cause, the error this one stands for.

### `super(message`

`Error` keeps the message and, when there is one, the cause, which the log follows down the chain.

### `this.code = code`

The status is looked up from the code, so the two always agree.

### `The same error, tagged with the request it happened in`

A copy with the request's id, made through the shape, so the error that crossed no wire gets one too.

### `toShape(): AppErrorShape`

The plain object that crosses the wire: code, status and message.

### `...(this.fieldErrors ?`

The optional fields only when they are set, so the payload carries no `undefined` keys.

### `static fromShape(`

The way back: an `AppError` from the plain object, which the browser does on arrival.

## src/lib/errors.ts#helpers
<!-- lines: all -->

### `Whether a value is an AppError`

A type guard: after it, TypeScript knows the value has a `code`.

### `Whether the server refused`

The question a failed write asks. A refusal (under 500) will fail again, so the page undoes its optimistic change and says why; anything else may have been written, so the page keeps it and offers to retry.

### `A broken invariant`

For a bug the code notices itself. The caller sees only INTERNAL; the log has the message and the stack.

### `The site is in maintenance`

The switch `MAINTENANCE_MODE` turns every call into this: a 503 with its own reason, which the browser shows as the maintenance page.

### `Registered in src/start.ts`

TanStack Start's serialization adapter: how a value of a class survives the trip from the server to the browser.

### `key: "app-error"`

The adapter's name in the payload, and the test that picks the values it handles.

### `toSerializable:`

On the server, the error becomes its shape; in the browser, the shape becomes an `AppError` again.

### `An AppError that carries a localized explanation`

A refusal with a message for the user, in the form's own slot (`_form`). The service calls `m.key()` on the server, in the request's locale, so the message arrives in the reader's language.

## src/middleware/errors.ts
<!-- lines: all -->

### `import { createMiddleware }`

Start's middleware builder, the maintenance error, and the logging middleware this one runs inside.

### `Whatever a server function throws`

What the middleware guarantees: every function's failure leaves as the envelope, a function that runs too long answers TIMEOUT, and maintenance turns every call away.

### `The server modules are imported inside`

This file is in every page's JavaScript, because `src/start.ts` registers it; the server code it uses loads only on the server.

### `export const errorNormalizationMiddleware`

Function middleware, registered once for every server function instead of listed in each.

### `.middleware([requestLoggingMiddleware])`

It runs inside the logging middleware, so the log line of a call records the error this one made of it.

### `.server(async ({ next, context, serverFnMeta })`

`serverFnMeta` names the function, for the timeout's message.

### `const [{ normalizeServerError, withDeadline }`

The mapper and the deadline helper, and the server's settings, loaded in parallel.

### `try {`

Everything after this middleware runs inside the `try`: the guards, the validator and the handler.

### `if (serverEnv.MAINTENANCE_MODE)`

In maintenance, nothing runs: the call answers 503 with the maintenance reason.

### `return await withDeadline(`

The rest of the chain, with `REQUEST_TIMEOUT_MS` to finish. Past it the call answers TIMEOUT; the work isn't stopped, only no longer waited for.

### `} catch (error) {`

Whatever any of them threw.

### `throw normalizeServerError(`

Thrown again as the envelope, tagged with the request's id. A redirect or a `notFound()` from the router passes through untouched.

## src/server/http/errors.ts#to-app-error
<!-- lines: all -->

### `export const toAppError`

The one function that says what a thrown value means. `foreign` tells the caller whether it was mapped from something else, so the log can say what it was.

### `if (error instanceof AppError)`

An `AppError` is what the code meant to say: it keeps its code.

### `const from = (mapped: Mapped`

Builds the `AppError` for a mapped value, keeping the original as its cause, so the log still has the database's or the library's own words.

### `if (error instanceof z.ZodError)`

A schema that failed inside a service (input is parsed earlier, by the validator): VALIDATION, with the issues grouped by field.

### `if (error instanceof UpstreamError)`

A call out that failed: the service is down, which is UPSTREAM_UNAVAILABLE. A call blocked because its host isn't the service's is the code's own mistake, so INTERNAL.

### `const pg = databaseError(error)`

Postgres' SQLSTATE, found anywhere in the cause chain (Drizzle wraps the driver's error), and what it means, from the table below.

### `const status = authApiStatus(error)`

Better Auth's errors carry an HTTP status; it keeps its meaning.

### `error.name === "TimeoutError"`

An aborted wait: TIMEOUT.

### `if (isConnectionFailure(error))`

A connection refused or dropped: a service or the database is unreachable.

### `return from({ code: "INTERNAL"`

Anything else is a bug.

## src/server/http/errors.ts#database
<!-- lines: all -->

### `const mapDatabase`

From a SQLSTATE to a code and a message the browser may read; `undefined` for one it doesn't know, which is then a bug.

### `switch (pg.code)`

SQLSTATE codes are five characters; their first two name the class.

### `case "23505":`

A unique violation: the value is taken. CONFLICT.

### `case "23503":`

A foreign key: the row points at one that is gone, or one still points at the row being deleted. CONFLICT too.

### `case "23502":`

A NOT NULL or CHECK constraint, or a value Postgres can't store (too long, out of range, a bad date or number): the value is wrong, BAD_REQUEST.

### `// A NUL character`

Postgres stores no NUL character in text or jsonb. The fuzzing gate found that this was a 500; it is a refusal.

### `// Two transactions that could not both commit`

A serialization failure or a deadlock: nothing was written, and the same call can be sent again. CONFLICT with `reason: "retry"`.

### `case "57014":`

A query cancelled by its statement timeout: TIMEOUT.

### `case "53300":`

Too many connections, or the server shutting down: the database is unavailable for now.

### `default:`

Class 08 is the connection's: unavailable. Any other code isn't mapped.

## src/server/http/errors.ts#envelope
<!-- lines: all -->

### `export const toEnvelope`

Called by the function middleware and by `defineApiRoute`: from anything thrown to the error that is sent.

### `const { error, foreign } = toAppError(thrown)`

What it stands for, and whether it was mapped.

### `if (error.code === "INTERNAL")`

A bug: the one case that is reported.

### `// The only place an unexpected error reaches Sentry`

Sentry gets the original error with its stack, tagged with the request's id the user sees on the error page, so a report can be matched to the event. Loaded lazily, and not awaited: the answer doesn't wait for the report.

### `log("error", "unexpected error"`

The log line has the stack and the cause chain; the answer has neither.

### `} else if (foreign) {`

A mapped error is not a bug, but the log keeps what it was, at `warn`, with its cause chain.

### `const publicMessage = PUBLIC_MESSAGE[error.code]`

For INTERNAL, UPSTREAM_UNAVAILABLE and TIMEOUT the message is replaced by a fixed one: the server's own detail never leaves.

### `if (!publicMessage && error.requestId)`

A refusal that already carries its request's id goes out as it is.

### `return AppError.fromShape({`

Otherwise a copy with the public message and the request's id.

## src/routes/api/health.ts
<!-- lines: all -->

### `import { createFileRoute }`

The router's file route, the health check and its answer, and the route helper.

### `/api/health: JSON for uptime monitors`

What the route is for. A monitor watches this, not the `/health` page: JSON, a status code, no HTML to render.

### `export const Route = createFileRoute`

A file route like a page's, at the path of its file, but with no component: it answers only on the server.

### `server: {`

Start's server handlers for this path, one per method.

### `handlers: defineApiRoute({`

`defineApiRoute` builds them; the route never writes a handler of its own.

### `name: "health"`

The name in the route's log line and in its rate limit's key.

### `methods: ["GET", "HEAD"]`

Any other method answers 405 with `Allow: GET, HEAD`. `auth` isn't set, so the route is public.

### `handler: async ({ request })`

The work: check the database, answer 200 or 503. `HEAD` gets the same status with no body.

### `}).handlers`

The handlers for Start's route; a Nitro route takes `.nitro`.

## src/server/http/api-route.ts#define
<!-- lines: all -->

### `export function defineApiRoute`

Generic over the route's `auth`, so the handler's `user` is typed by it: `null` is impossible when the route asked for a user.

### `const { name, methods, auth = "public"`

The options with their defaults (public, a 64 kB body), and the `Allow` header's value.

### `const answer = async (request`

The checks and the handler, as one function the deadline below can wrap.

### `if (options.secret)`

Routes a machine calls (a job, a probe) carry a secret. It is read when the request comes, so a test can set it.

### `if (!secret) throw`

Not configured: the route doesn't exist.

### `if (!bearerMatches(`

`Authorization: Bearer <secret>`, compared in constant time, so the time an answer takes says nothing about how much of a guess was right.

### `if (!methods.includes(`

A method the route doesn't list.

### `if (options.sameOrigin`

For a route only the app's own pages post to: a POST, PUT, PATCH or DELETE from another origin is refused, which is the route's CSRF protection.

### `// A declared size past the limit`

A body announced as too large is refused before a byte of it is read.

### `const locale = extractLocaleFromUrl`

The locale from the URL (`/ne/…`), set on the request's scope so messages and logs use it.

### `let user: ApiUser | null = null`

No session is read for a public route: it costs a database query.

### `user = await (options.deps?.session`

The session's user, or a test's stand-in, and the user goes on the request's scope for the log.

### `if (auth !== "optional"`

`"session"` needs any session, a guest's too; `"user"` needs an account. `"optional"` reads the session and refuses no one.

### `if (options.rateLimit)`

A limit per route and caller, kept in Postgres so every instance shares it.

### `// Loaded here: a route with no limit`

The rate limiter and the database load only for a route that has a limit.

### `const caller = user?.id`

The caller is the user, or a keyed hash of the client's address, never the address itself.

### `const result = await consumeRateLimit(`

One more call counted in the window; the answer says whether it is allowed.

### `if (!result.allowed)`

RATE_LIMITED, with how long to wait attached, for the `Retry-After` header below.

### `let body: Promise<string> | undefined`

The body is read only if the handler asks for it, once, through `text()`, which stops past the limit.

### `return options.handler({`

The handler gets the request and its URL, the request's id, the locale, the user its `auth` promised, and the body readers.

### `json: async () =>`

`json()` parses what `text()` read.

### `if (error instanceof AppError) throw error`

A body past its limit stays BAD_REQUEST.

### `throw new AppError("VALIDATION"`

Anything that isn't JSON is VALIDATION, never a 500.

### `const fetch: ApiRoute["fetch"]`

The route as one `fetch` function, run inside a request scope: an id, the timing, and inside a page's request, that request's scope.

### `const started = performance.now()`

For the log line's time.

### `const timeout = options.timeoutMs === false`

`false` turns the deadline off, for a stream or a job; otherwise `REQUEST_TIMEOUT_MS`.

### `let response: Response`

The checks and the handler under the deadline. Past it the route answers TIMEOUT.

### `} catch (thrown) {`

Whatever any check or the handler threw.

### `const error = toEnvelope(thrown, requestId)`

The same mapper server functions use, so a route and a function answer a failure alike.

### `const headers: Record<string, string>`

A 405 says which methods the route takes.

### `"retryAfterSeconds" in thrown`

A 429 says how long to wait.

### `response = problemResponse(`

Problem JSON (`application/problem+json`, RFC 9457): the envelope's fields with a `type`, a `title` and the status.

### `const { status } = response`

Whatever happened, the status is known now.

### `log(status >= 500`

One `api-route` line per request: an error for a 5xx, a warning for a 4xx, information otherwise.

### `{ request },`

The scope is opened for this request, so its id and timing reach the answer's headers.

### `return {`

The same route in the three shapes callers need: `fetch` for tests,

### `nitro: (event) =>`

a Nitro handler, with the client's address from the event,

### `handlers: Object.fromEntries(`

and Start's handlers, one per method plus `ANY`, so a method the route doesn't list still reaches the 405.

## src/server/routes/cron-attachments.ts
<!-- lines: all -->

### `GET /api/cron/attachments`

What the job does: images removed from their rows, and uploads no row ever claimed, are deleted from Cloudinary, then their rows.

### `Called by Vercel Cron`

How it is called and how it refuses. Safe to run repeatedly: each run deletes what is left to delete.

### `import { cleanup }`

The service that does the work, the image store, the database and the job helper. A Nitro route is server code: it imports the server's modules directly.

### `export default defineCron({`

A Nitro route exports its handler as the default.

### `name: "attachments"`

The job's name: its route is `cron-attachments` in the log, its lease `cron:attachments`, its Sentry monitor `cron-attachments`.

### `schedule: "17 3 * * *"`

At 03:17 UTC every day, as a crontab, the same as in `vercel.json`. Sentry's monitor expects a run at that time and reports one that never comes.

### `steps: () =>`

One step, named `attachments`. The steps are built per run, so each run has its own "now".

### `}).nitro`

The Nitro handler; a Start route would take `.handlers`.

## src/server/http/cron.ts#define
<!-- lines: all -->

### `export function defineCron`

A cron route is a server route with more rules, so it is built on `defineApiRoute`.

### `const { name, schedule, leaseMs`

A run holds its lease for 15 minutes at most.

### `return defineApiRoute({`

Every check of a route applies.

### /name: .cron-/

The route's name in the log, and only `GET`, as the hosts call it.

### `secret: options.secret`

`CRON_SECRET`: unset, the route is a 404; another token, a 401. A test passes its own.

### `// A job runs as long as the host lets it`

No deadline: a job isn't a page someone waits on. The lease keeps a second run out instead.

### `handler: async () =>`

The work, after every check passed.

### `const db = options.db`

The app's database, or a test's.

### `const takenAt = Date.now()`

The lease's time, kept to give back only this run's lease.

### `if (!(await acquireLease(`

Another run holds the lease: this one logs a warning and answers 200 without running.

### `try {`

From here the lease is held, and the `finally` gives it back whatever happens.

### `const run = await monitored(`

The steps run inside Sentry's cron monitor, which records the run's start, its end and whether a step failed.

### `log(run.ok ? "info" : "error", "cron"`

One line per run: each step's time and result, and the steps that failed.

### `return jsonResponse(run.ok ? 200 : 500`

A failed step makes the run a 500, so the host's cron log shows it; the body says which step.

### `} finally {`

Success or failure, the lease goes back.

### `await releaseLease(`

Only this run's lease: a run that outlived its 15 minutes finds another's there, and leaves it. Failing to give it back is logged; the lease then expires.

## src/server/http/cron.ts#lease
<!-- lines: all -->

### `export async function acquireLease`

`now` is a parameter so a test can play a run that died long ago.

### `const taken = await db`

The lease is a row in Better Auth's `rate_limit` table, keyed `cron:<job>`: one insert claims it.

### `.onConflictDoUpdate({`

If the row exists, it is taken over by writing the new time,

### `setWhere:`

but only when its time is older than the lease: a live run's row is left alone.

### `.returning(`

The row comes back only when this insert claimed or took it over.

### `return taken.length > 0`

One statement, so Postgres decides between two instances asking at once: exactly one gets the row.

## src/server/http/cron.ts#steps
<!-- lines: all -->

### `export async function runSteps`

Runs a job's steps in their order; exported so a product's tests can run its steps without the route.

### `const started = performance.now()`

The run's time, each step's result and time, and the steps that failed.

### `for (const [step, run] of Object.entries(steps))`

Steps run one after another, never together: a job is gentle with the database.

### `try {`

What a step returns is kept in its result, with `ok: true`.

### `} catch (error) {`

A step that throws is marked failed, and the next step still runs: one broken step doesn't stop the others.

### `log("error", "cron step failed"`

The failure is logged with its stack, since a job has no page to show it on.

### `void import("@sentry`

And sent to Sentry, tagged with the job and the step.

### `timings[step] = Math.round`

Each step's time, for the run's log line and its answer.

### `return {`

The run passed only if no step failed.

## src/server/http/turnstile.ts#verify
<!-- lines: all -->

### `const SITEVERIFY`

The one address the client calls.

### `Cloudflare's host only`

The client, made once when the module loads: the service's name for the logs, its only base URL, and a 5-second timeout. A POST is sent once, never retried.

### `Checks a Turnstile token`

What the check is for: a form of the app's own. The sign-in forms are checked by Better Auth's captcha plugin instead.

### `export async function verifyTurnstile`

The secret, the token the form sent, and the client's address.

### `fetcher: Outbound | typeof fetch`

The client by default; a test passes a fake `fetch`. The type is `fetch`'s, so the two are interchangeable.

### `if (!token) return false`

No token, no pass, and no call.

### `const body = new URLSearchParams`

The form fields Cloudflare asks for; the address is optional.

### `try {`

Called as `fetch` is called: the client adds the host check, the timeout and the log line.

### `const result =`

Only an explicit `success: true` passes.

### `} catch {`

A failure here is an `UpstreamError` (Cloudflare down, or no answer in 5 seconds). The form is refused rather than let through unchecked.

## src/server/http/outbound.ts#create
<!-- lines: all -->

### `export function createOutbound`

Takes a service's options and returns a function shaped like `fetch`.

### /^\s*const \{$/

The options, with their defaults:

### `timeoutMs = DEFAULT_TIMEOUT_MS`

8 seconds for the whole call, its retries and their waits included;

### `retries = 1`

one more try for a read that failed, and at most 10 seconds of waiting for a `Retry-After`;

### `maxBytes = DEFAULT_MAX_BYTES`

an answer's body of 5 MB at most;

### `logs = "all"`

and a log line for every call. A chatty service can log only its failures.

### `const fetcher = options.fetcher`

The real `fetch` and a real wait, unless a test passes its own.

### `// An empty base is a host`

The origins (scheme, host and port) the client may reach: nothing else, whatever the path.

### `const note = (call: string`

What every call leaves when it ends: its time goes into the request's `Server-Timing`,

### `const failed = failure !== undefined`

a failure is a thrown one, a 5xx or a 429,

### `log(failed ? "warn" : "info", "outbound"`

and the log line names the service, the method, the path and the status. Never a header, a query string or a body: they carry keys and users' data.

### `return async (input, init = {})`

The function every call goes through.

### `const { outbound: call = {}, ...request }`

`init.outbound` is the call's own options (a stream, a label, a timeout); the rest is `fetch`'s.

### `const url = new URL(`

The URL, parsed, and the method, upper case.

### `const method = (request.method`

A `Request` object carries its own method; a URL defaults to GET.

### `const label = call.label`

The name in the log: the path, unless the call names itself.

### `if (!origins.has(url.origin))`

A host that isn't the service's: refused before anything is sent.

### `const limit = call.timeoutMs`

The call's timeout, its own or the client's.

### `const attempts = method === "GET"`

Only a read is tried again. A write is sent once: a second send could do the work twice.

### `// One deadline for the call`

The deadline is fixed when the call starts; every attempt and every wait counts against it.

### `for (let attempt = 1; ; attempt += 1)`

One pass per attempt, each with its own abort controller.

### `// timer: what is left of the call's timeout`

The timer aborts the attempt when the deadline comes. The comment is the one the standard asks of every `setTimeout`.

### `const settle = () => clearTimeout(timer)`

Clears the timer once the answer has arrived.

### `const signal = request.signal ?`

The caller's own signal and the deadline's, joined: either one stops the call.

### `let response: Response`

The request itself. `redirect: "error"`: a redirect fails the call, so the service can't send it on to another host either.

### `} catch (error) {`

No answer at all.

### `// The caller gave up`

The caller aborted (the page closed): its error goes back to it as it is.

### `const kind: UpstreamFailure`

Otherwise, the deadline or the network, logged as such.

### /^\s*throw new UpstreamError\($/

The failure, with the service, its kind and the original error as its cause.

### `const wait =`

A 429 or a 5xx with attempts left: how long to wait, from `Retry-After` or a doubling backoff.

### `// A wait that would end past the deadline`

A wait that fits in the deadline is taken: the answer's body is dropped and the loop tries again. One that doesn't fit isn't: this answer is returned instead.

### `if (call.stream || response.body === null)`

A stream, or an answer with no body, is returned at once: a stream's timeout covered only its head, and its body has no cap.

### `const declared = Number(`

The size the answer says it has.

### `if (Number.isFinite(declared) && declared > maxBytes)`

Too large, by its own account: refused before a byte is read. Otherwise the call is logged as done.

### `return new Response(cappedBody(`

The answer, with its body wrapped: reading past the cap fails, and so does reading past the deadline.

<!-- kharcha:start -->
## src/middleware/kharcha.ts
<!-- lines: all -->

### `import { createMiddleware }`

Start's middleware builder, the error class, the helper that turns a session into a caller, and the session middleware every gate builds on.

### `Kharcha's gate (docs/guides/kharcha.md, decision 0277)`

Why a product needs no permission: a guest gets sample data of their own and may use Kharcha like anyone. Who may see which group or expense is decided per row by the resolvers in `src/server/kharcha/access.ts`.

### `export const requireKharchaUser`

The product's guard, named as the standard names every product's: `require<Product>User`.

### `.middleware([withSession])`

The session first, as `requireUser` reads it.

### `.server(({ next, context })`

On the server, for every call. No `await` is needed: the check only reads the context.

### `if (!context.session)`

Only a call with no session at all is refused. A guest's session passes, unlike `requireUser`.

### /^\s*return next\(\{$/

The caller goes into the context under the product's own name, so a Kharcha function can't mistake it for `requireUser`'s `user`.

### `kharchaUser: sessionCaller(context.session)`

The user's id, whether they are a guest (their quotas are smaller) and their permissions: an admin's `kharcha:` permissions open the counts at `/admin/kharcha`, never anyone's data (decision 0186).

### `Kharcha's services:`

What the provider hands each service, and how a function lists the pair: the guard, then the provider.

### `export const withKharchaServices`

The product's provider: `with<Product>Services`.

### `.middleware([requireKharchaUser])`

It needs the guard's caller, so it lists the guard itself; listing both in a function runs the guard once.

### `.server(async`

The server modules load here, in parallel, inside `.server()`, which the client build strips.

### `const [{ db }, { imageStore }, { backgroundDelivery }]`

The database, the image store for receipts, and the email deliverer, each a dynamic import.

### `deliver: backgroundDelivery(db)`

The context Kharcha's services take: `deliver` sends a write's instant notification emails in the background, and `user` is the caller from the guard.

## src/functions/kharcha/payments.ts
<!-- lines: all -->

### `import { createServerFn }`

The function builder, the payment's input schemas from the feature's `schema.ts`, the type the functions return, and the validator wrapper.

### `import { requireKharchaUser, withKharchaServices }`

The product's guard and provider, and the service module, whole.

### `Kharcha's payments (docs/guides/kharcha.md)`

What the file holds, and where its access is tested: the matrix, not `functions-guards` alone.

### `export const getKharchaPayment`

A read: `GET`, the product's guard and provider, the payment's id as input.

### `payments.getPayment(`

One call into the service. It answers NOT_FOUND for a payment the caller isn't on.

### `export const createKharchaPayment`

A write: `POST`, the same guard and provider.

### `zodInput(createPaymentInputSchema)`

The payment's input: who paid whom, the amount in minor units, the currency, and the id the browser made for it.

### `payments.createPayment(`

The service the next block reads.

### `export const updateKharchaPayment`

An edit, with the same guards.

### `zodInput(updatePaymentInputSchema)`

The fields that may change, and the `version` the form loaded, so an edit that started from an older version is refused as stale.

### `payments.updatePayment(`

The service checks that the caller may still edit it, then saves at that version.

### `To the trash: restorable for 30 days.`

A delete moves the payment to the trash; the doc comment says so, since the name doesn't.

### `payments.deletePayment(`

The service refuses a caller who may see the payment but not delete it with FORBIDDEN.

### `export const restoreKharchaPayment`

Back from the trash, within the 30 days.

### `payments.restorePayment(`

The same chain, a fifth time: the shape never changes.

## src/server/kharcha/payments/service.ts#create
<!-- lines: all -->

### `export async function createPayment(`

A service function: its services first, then the input the validator parsed.

### `{ db, user, deliver }: KharchaServices`

Destructured from the context: the database, the caller and the deliverer. It returns the payment as the caller sees it.

### `await inTransaction(db, async (tx)`

Everything that reads or writes the database runs in one transaction. `inTransaction` runs the work again after a lost race, so the work touches only the database.

### `const me = await resolveMe(tx, user)`

The caller's person in Kharcha, made on first use. Every check below is about `me`.

### `const repeat =`

The browser makes the payment's id, so after a lost answer it can send the same create again. A payment with that id from this caller is returned as it is, with nothing checked or written twice; someone else's is a CONFLICT.

### `const group = input.groupId`

In a group, the group is resolved first: NOT_FOUND unless the caller is or was a member, so a stranger learns nothing about it.

### `if (input.fromId === input.toId)`

A rule of the product: a payment is between two people. `ruleError` carries a message for the form.

### `if (group) {`

Inside a group, the group's rules.

### `assertGroupCan(group, "edit")`

The caller can see the group, but may they change it? Not if they left it or it is archived: FORBIDDEN.

### `const members = await currentMembersAmong`

Both people must be current members of the group.

### `} else {`

Outside a group, the caller is one side of the payment, and the other side must be a friend.

### `const other =`

The other person: whoever isn't the caller. A payment between two other people is refused.

### `await resolveFriend(tx, me, other)`

NOT_FOUND for anyone who isn't the caller's friend.

### `const settings = await getSettings(tx)`

The admin's settings for Kharcha: the currencies offered and the quotas.

### `assertCurrencyOffered(settings, input.currency)`

A new payment must be in a currency the admin offers, and so must the one it was handed over in, when that differs.

### `assertPaidAtRate(input)`

The amount handed over must match the typed rate: the browser shows it from the same function, so a mismatch is a stale or forged form.

### `await assertQuota(`

A limit on payments per person, smaller for a guest. The scope is locked until the transaction ends, so two creates at once can't both pass the count.

### `const payment = await addPayment(`

The write: the row, the ledger, the activity and the revision counters, all in this transaction (`writeLedger` and `bumpRevs`, as every Kharcha money write).

### `// Task 92: whoever was paid hears`

`produce` writes the notification rows in the transaction: the one who was paid hears, never the one who recorded it. It returns the ids of those to be emailed at once.

### `const can =`

What the caller may do next with the payment, sent with it so the page shows the right buttons.

### `const view = await paymentView(`

The payment as the caller sees it, read in the same transaction. The transaction returns it with the ids to email.

### `deliverAfter(deliver, instant)`

After the commit, the emails. Had the transaction rolled back, nothing would be sent; a transaction run twice still sends once.
<!-- kharcha:end -->
