# Across every feature: operations

Notes for the module "Across every feature", its lessons on running the app: the server's log, the request's scope, Sentry and what nothing caught, the image, a clean stop, and the work after the answer. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/server/log.ts#scrubs
<!-- lines: all -->

### `/** A field with one of these names`

The first rule, by name: such a field is written as `[redacted]` at any depth, whatever it holds.

### `const SECRET_KEY =`

The names end the pattern (`$`), so `refreshToken` and `x-api-key` match, and `tokenCount` doesn't.

### `/** Secrets and personal data`

The second rule, by content: what a string may carry whatever its field is called, an error's message or a URL above all.

### `const SCRUBS:`

Each pattern with what replaces it, applied in turn.

### `// user:password@`

The credentials in a connection string or a URL; the scheme and the host stay.

### `(Bearer|Basic)`

An `Authorization` value copied into a message.

### `// A JSON Web Token`

Three base64url parts, the first always starting `eyJ` (`{"` encoded).

### `code_verifier|client_secret`

A secret as a query parameter: the name stays, its value goes.

### `// An email address keeps`

`maya@example.com` becomes `m***@example.com`: enough to recognise in a support case, not to write to.

## src/server/log.ts#log
<!-- lines: all -->

### `/** A server log line`

The server's one writer: Biome's `noConsole` refuses `console.*` everywhere else in server code.

### `export const log =`

A level, a short message that names the event, and its fields.

### `const request = currentRequest();`

The request's scope, if this runs inside one: a script or a test has none.

### `let line: string;`

Built in a `try`, since some values can't be written as JSON.

### `try {`

The usual case.

### /^\s*line = JSON\.stringify\(\{$/

The standard fields first, in the same order on every line: the time, the level, the message.

### `...(request ? { requestId`

The request's id, the same as its `x-request-id` header.

### `...(request?.userId ?`

Who the request is from, once the session's resolver has said so.

### `...(redact(fields)`

The event's own fields last, redacted on the way out.

### `} catch {`

A value JSON can't hold.

### `// A value JSON can't hold`

A cycle, or a `BigInt` that slipped through: the line is still written, without the fields, and says so.

### `everything else calls log()`

Errors to stderr, warnings and the rest to stdout, as hosts and log drains expect. Each `console` call says why it is allowed.

## src/server/log.ts#error-fields
<!-- lines: all -->

### `An error for a log line`

What a line needs of an error to be read later: the message, its own name, and the chain under it, where the driver's message and SQLSTATE say what really happened.

### `export const errorFields`

Spread into a line's fields: `log("warn", "…", { id, ...errorFields(error) })`.

### `if (!(error instanceof Error))`

Anything thrown that isn't an `Error`, as text.

### `const causes:`

The chain, one line of text each.

### `for (let cause`

At most five deep.

### `causes.push(`

Its name, message and code (`describe`).

### `cause = cause instanceof Error`

One step down; a cause that isn't an `Error` ends the chain.

### /^\s*return \{$/

The fields.

### `error: error.message`

The message, always.

### `...(error.name &&`

Its name, only when it isn't the plain `Error`.

### `...(causes.length > 0`

The chain, when there is one.

### `...(stack && error.stack`

The stack only when asked: a bug needs it, an expected refusal would only fill the log.

## src/server/http/request-scope.ts#run
<!-- lines: all -->

### `as one request: inside it`

The scope every request runs in; the rest of the file reads it. A server route of the app called under the server entry joins the scope already open.

### `The response carries`

The id always; `Server-Timing` in development, or in production when `SERVER_TIMING` is set.

### `export const runInRequestScope`

Wraps a request's handling: the server entry and `defineApiRoute` call it.

### `handle: (requestId: string)`

The handling, given the id it runs under.

### `{ request, createId = () => crypto.randomUUID() }`

The request, for its method and path, and how the id is made: a new UUID, never a header the client sent.

### `): Promise<Response> => {`

The response, with its headers added.

### `const open = storage.getStore();`

`AsyncLocalStorage` holds the scope across every `await` of the request.

### `if (open) return handle(open.id);`

Already inside one: one request, one id.

### `const url = request ?`

The path, for the slow-request line.

### `const scope: RequestScope = {`

A new scope.

### `id: createId(),`

The id, then the memo the request's parts share (the session, resolved once).

### `startedAt:`

When it started; who asked and in which language, filled in once known; the timings, the query count, and the work for after the answer.

### `const response = await storage.run(scope`

The request runs inside the scope: every `currentRequest()` in it finds this one.

### `const ms = Math.round(`

Measured to the response's head: a streamed body goes on after it.

### `// Loaded here, not at the top`

The log reads this file, so importing it here at the top would be a cycle; and the component tests reach this file, where the environment must not load.

### `for (const [key, { value, run }] of scope.after)`

The work registered for after the answer (`afterRequest`), now that the writes have committed.

### `storage.run(scope, () => {`

Inside the scope again, so its log lines carry the request's id.

### `run(value);`

Each one…

### `} catch (error) {`

…and a failure in one is logged, never thrown at a response already made.

### `log("error", "after-request work failed"`

With its key and stack: nothing else would ever see it.

### `const slow = serverEnv.SLOW_REQUEST_MS;`

The threshold; 0 turns the line off.

### `if (slow > 0 && ms >= slow)`

A slow request…

### /^\s*storage\.run\(scope, \(\) =>$/

…leaves one line, inside the scope for its id.

### `log("warn", "slow request"`

Its method, path, status, time, the parts `Server-Timing` names, and its query count: where the time went.

### `const timing =`

`Server-Timing` is public: on in development, and in production only when asked for, since a query count can tell a hidden row from a missing one.

### `return withHeaders(response`

The response with its headers (copied first if they are immutable, as a redirect's are).

### `[REQUEST_ID_HEADER]: scope.id`

`x-request-id`, on every response.

### `...(timing ?`

The timings and the query count, when allowed.

## src/sentry.server.ts
<!-- lines: all -->

### `Server Sentry setup, imported first`

Imported by the server entry before anything else, so Sentry instruments what loads after it. Without a DSN nothing starts.

### `Not named`

Under Sentry's conventional name, its Vite plugin would also run a copy of this file at start-up, which would win and never see a request's id.

### `import * as Sentry`

Sentry's SDK for TanStack Start, on the server.

### `import { dropExpectedErrors`

The options shared with the browser, the filter for expected errors, and the tagger.

### `import { currentRequestId }`

The request's id, from its scope.

### `import { onShutdown }`

Work for a clean stop.

### `if (sentryDsn)`

Only with a DSN.

### `Sentry.init({`

Starts the SDK.

### `...sentryOptions(sentryDsn)`

The shared options: the trace rate, what isn't collected (cookies, bodies, queries), and URLs cut to their path.

### `// Every server event carries the request id`

So an event leads to its log lines, and back.

### `beforeSend: (event, hint)`

Called for every event before it leaves.

### `const kept = dropExpectedErrors`

An `AppError` below 500 is an answer, not a failure: dropped.

### `return kept && tagRequestId(`

What is kept carries the request's id as a tag.

### `the events still queued go out`

On `docker stop`, the queue is sent before the process ends.

### `onShutdown("sentry"`

At most two seconds, after the background work.

## src/server/plugins/process-errors.ts
<!-- lines: all -->

### `What nothing else caught reaches the log`

Nitro's `error` hook gets every error that escaped a request, and the process's own unhandled rejections and uncaught exceptions.

### `Errors of a server function or a server route never get here`

Those are mapped and logged where they happen. A 404 Nitro raises for a path with no route is an answer.

### `import { definePlugin }`

A Nitro plugin, listed in `vite.config.ts`, runs once when the server starts.

### `import { errorFields, log }`

The server's log.

### `const statusOf =`

The HTTP status an error carries, if any.

### `if (typeof error !== "object"`

Something that isn't an object carries none.

### `const status = "status" in error`

`status` or `statusCode`, the two names it goes by.

### `return typeof status === "number"`

A number, or nothing.

### `export default definePlugin`

The plugin, given the Nitro app.

### `nitroApp.hooks.hook("error"`

Every error that reached Nitro, with its context.

### `const status = statusOf(error);`

Its status, if it has one.

### `if (status !== undefined && status < 500) return;`

Below 500 is an answer to the client, not a failure of the server.

### `const tags = context`

Nitro's tags say where it came from: a request, `unhandledRejection`, `uncaughtException`.

### `log("error", "unhandled error"`

One line…

### /^\s*tags,$/

…with the tags…

### `...(context?.event ?`

…the request's path, if a request was running…

### `...errorFields(error, { stack: true })`

…and the stack: nobody expected this.

### `void import("@sentry/tanstackstart-react")`

Sentry is loaded only when an error needs it. Without a DSN, `captureException` does nothing.

### `Sentry.captureException(error`

Tagged with where it came from.

## Dockerfile#runtime
<!-- lines: all -->

### `FROM node:24-alpine`

The runtime stage, on Alpine: smaller than the build's Debian, and the server's dependencies are all JavaScript. The image is pinned by digest, so a moved tag can't change it; Dependabot proposes the new digest.

### `WORKDIR /app`

Where the app lives in the container.

### `ENV NODE_ENV=production`

A production server…

### `DEPLOY_TARGET=docker`

…that knows it runs in Docker…

### `HOST=0.0.0.0`

…listening on every IPv4 address of the container, so Docker's port mapping reaches it…

### `PORT=3000`

…on port 3000…

### `MIGRATIONS_DIR=/app/drizzle`

…with the migrations here.

### `/app/.output ./.output`

The built server, from the build stage, owned by the unprivileged `node` user.

### `/app/drizzle ./drizzle`

The migrations' SQL, which the migration runner reads.

### `cron.mjs ./cron.mjs`

The script a scheduled task runs to call a job's route.

### `The server needs node alone`

The base image's npm, npx and corepack are removed: the server needs node alone, and the packages npm bundles would only be more to scan and patch.

### `USER node`

The server never runs as root.

### `EXPOSE 3000`

The port, for whoever maps it.

### `# /api/health answers 503`

Docker asks the health route every 30 seconds, after a minute's grace at start; three failures mark the container unhealthy.

### `HEALTHCHECK --interval`

Asked with Node itself: the image needs no `curl`.

### `# SKIP_MIGRATIONS=true`

The start: the migrations first, unless they run elsewhere…

### `CMD ["sh"`

…and the server only if they succeeded. `exec` makes the server the shell's replacement, so it receives Docker's SIGTERM itself.

## scripts/docker/migrate.ts
<!-- lines: all -->

### `Runs the pending migrations when the Docker image starts`

Bundled with its dependencies at build time, so the runtime image carries no `drizzle-kit` and no source.

### `Plain Node over one pg connection`

One connection, an advisory lock against a second container, and the direct connection when there is one, as `drizzle.config.ts` does.

### `import { drizzle }`

Drizzle over node-postgres…

### `import { migrate }`

…and its migrator, which applies each migration not yet in its journal table, all in one transaction.

### `import pg from "pg"`

The driver.

### `import { withVerifiedSsl }`

The connection string with certificate checks on, as the app's own client makes it.

### `/** Any fixed number`

The lock's key: what matters is that every container asks for the same one.

### `const url = process.env.DATABASE_URL_UNPOOLED`

The direct connection first: a pooler can break DDL.

### `if (!url)`

No database: nothing can start.

### `migrate: DATABASE_URL is not set`

A plain line on stderr: this runs before the app and its log.

### `process.exit(1);`

The container's command then stops before the server.

### `const client = new pg.Client(`

One client, with 15 seconds to connect: Neon may be waking a suspended compute.

### `try {`

The work.

### `await client.connect();`

Connects.

### `select pg_advisory_lock`

Waits for the lock: a second container starting now waits here for the first's migrations, then finds nothing left to apply. The lock goes with the connection.

### `const started = Date.now();`

For the line below.

### `await migrate(drizzle({ client })`

Every pending migration, from the folder the image carries.

### `migrate: up to date`

One line on success, with the time it took.

### `} catch (error) {`

A migration that failed…

### `migrate: failed:`

…says why…

### `process.exitCode = 1;`

…and the exit code stops the server from starting on a schema it doesn't expect.

### `} finally {`

Either way…

### `await client.end()`

…the connection closes, and the lock with it.

## src/server/plugins/shutdown.ts
<!-- lines: all -->

### `A graceful stop on the Node server (decision 0427)`

On SIGTERM the server stops taking connections and waits for the requests in flight. Two things kept that from ending cleanly.

### `- a keep-alive connection`

The proxy's open connections held the drain until its timeout. While stopping, each answer closes its connection.

### `- the database pool's idle connections`

They kept the process alive past Docker's SIGKILL. After the drain, the background work is awaited, the pool ended and Sentry flushed.

### `Only after a signal`

A dev reload closes Nitro too, and must keep its pool.

### `import { definePlugin }`

A Nitro plugin.

### `import { shutdown }`

The shutdown's work.

### `import { log }`

The server's log.

### `const SIGNALS =`

`docker stop` sends SIGTERM; Ctrl+C sends SIGINT.

### `export default definePlugin`

Runs once, when the server starts.

### `let stopping = false;`

Set by a signal, read by both hooks.

### `for (const signal of SIGNALS)`

Each signal…

### `process.once(signal`

…once: a second signal is the server's own.

### `stopping = true;`

From now on, every answer closes its connection.

### `log("info", "shutting down"`

A line in the container's log, with the signal.

### `// srvx traps both signals`

When the server's own handler isn't there (`CI` or `TEST` set), nothing else would act on the signal, so it is sent again with this listener gone, and ends the process as it would have.

### `if (process.listenerCount(signal) === 0)`

No other listener: send it again.

### `nitroApp.hooks.hook("response"`

Every answer, while stopping, says `Connection: close`.

### `try {`

Its headers may be immutable.

### `response.headers.set("connection", "close");`

The proxy closes the connection after this answer, and the drain can end with the last request.

### `} catch {`

A redirect or a proxied response.

### `// A Response with immutable headers`

Its connection closes when the drain times out, as before this plugin.

### `nitroApp.hooks.hook("close"`

After the drain, when Nitro closes; only after a signal.

### `const left = await shutdown();`

Waits for the background work, at most three seconds, then runs every closer.

### `log("info", "shut down"`

The last line, with how much background work was still running.

## src/server/http/shutdown.ts#wait-until
<!-- lines: all -->

### `in the background, after the answer`

What a request starts and doesn't wait for: an email after a commit, a counter.

### `export function waitUntil`

The app's one way to do that.

### `state.pending.add(promise);`

Kept in a set the whole server shares, until it settles.

### `// Handles the rejection here`

Tracking must not add an unhandled rejection of its own; a failure nobody caught is logged here.

### `promise.then(`

When it settles…

### `() => state.pending.delete(promise)`

…it leaves the set…

### `(error: unknown) => {`

…and if it failed, it leaves the set…

### `log("error", "background task failed"`

…with a line, since no response will carry its failure.

### `platformWaitUntil(promise);`

On Vercel, the platform keeps the function alive until it settles; elsewhere this does nothing, and the set above is what a stop waits for.

## src/server/notify/deliver-after.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only"`

Server code only.

### `Hands a write's instant notification rows`

Called after the transaction returns, never inside it. Kept apart from the deliverer, so a service that calls it doesn't load the email sender.

### `export function deliverAfter`

The call's deliverer (`services.deliver`) and the ids the transaction produced.

### `if (deliver && ids.length > 0)`

Without a deliverer (a test, the daily job) the rows wait for the digest; with one, they are sent in the background.

## src/server/examples/jobs.ts#steps
<!-- lines: all -->

### `// timer:`

The standard asks every timer to say what it is for.

### `export async function runSteps(`

A job: steps in order.

### `steps: ReadonlyArray<`

Each step has a name and a function, given its attempt number.

### `{ retries = 3`

Three retries, a backoff that starts at 50 ms, and a sleep the tests replace.

### `): Promise<{ ok: boolean`

Whether the job finished, and what happened, step by step.

### `const log: StepLog[]`

A record of every attempt, for the example page to show.

### `for (const step of steps)`

One step at a time: a step reads what the steps before it wrote.

### `let done = false;`

Until it succeeds.

### `for (let attempt = 1;`

The first try and its retries.

### `const delayMs =`

No wait the first time, then 50, 100, 200 ms: each wait twice the last.

### `if (delayMs) await sleep`

Waits before a retry.

### `try {`

One attempt.

### `await step.run(attempt);`

The step's work.

### `outcome: "ok"`

Recorded…

### `done = true;`

…and never run again.

### `} catch {`

It failed…

### `outcome: "failed"`

…recorded, and retried by the loop.

### `// Out of retries`

A step that never succeeded stops the job: the steps after it would read what it should have written.

### `return { ok: true, log };`

Every step done.
