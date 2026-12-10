# Notes: the packages

Notes for the module "The packages": the scan the import tables are built from (`scripts/learn/imports.ts`), TanStack Start's and React's plugins in `vite.config.ts`, the router's options (`src/router.tsx`), the database client (`src/server/db/client.ts`) and Better Auth's plugins (`src/server/auth/auth.ts`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## scripts/learn/imports.ts#scan
<!-- lines: all -->

### `Every name the code takes from each package`

What the scan finds: every name a file imports from a package, every re-export (`export … from`) and every `import()`. Finding them is two steps, and the doc comment says why: parsing all 2,800 files whole was three seconds of every build.

### `export function scanImports(`

The answer is a map from a package's name to the names taken from it.

### `const found = new Map<string, Map<string, Imported>>();`

Inside, one map per package, keyed by the module and the name, so `z` from `zod` and `z` from `zod/v4` stay two entries here (the overview table merges them).

### `for (const file of tree.files.filter(counted)) {`

Every TypeScript and JavaScript file the course reads (`src`, `tests`, `scripts`, `e2e` and the configs `LEARN_FILES` names), but no declaration file and not the generated route tree,

### `const text = tree.read(file);`

read as text,

### `ts.preProcessFile(text, true, true)`

and handed to TypeScript's pre-processor: its scanner lists every module the file names, with where its string starts. It skips strings and comments, so a template that holds `import … from` (the feature generator's) is not an import. `true, true`: `import()` calls count too.

### `const owner = packageOf(module.fileName);`

The package a specifier names: `@tanstack/react-start/server` belongs to `@tanstack/react-start`. The repository's own modules (`./`, `@/`, `virtual:`) and Node's (`node:`) have none.

### `const start = keywordBefore(text, module.pos);`

Where the statement starts: the last `import` or `export` before the string, as a word of its own.

### `if (!owner || start < 0) continue;`

A module of the repository's own, or one with no keyword before it, is skipped.

### `const names = found.get(owner)`

The package's map, made the first time it is seen.

### `for (const { name, types } of namesOf(`

Only now does TypeScript parse, and only the statement, from the keyword to the string's closing quote: a few dozen characters, not the file. `namesOf` answers each name with whether it is taken only as a type; `default` and `*` stand for a default and a namespace import, an empty name for an import made for its effect (`import "@tanstack/react-start/server-only"`).

### `const key = `

One entry per module and name,

### `const entry = names.get(key)`

made at its first import,

### `entry.types &&= types;`

a type only while every file takes it as a type,

### `if (!entry.files.includes(file)) entry.files.push(file);`

and each file counted once, however many statements name it.

### `return new Map([...found]`

The maps become lists. `packageImports` then files each package under its line of `package.json` (k6's modules under `@types/k6`, since k6 itself is not an npm package) and fails the build on an import `package.json` doesn't list.

## vite.config.ts#start
<!-- lines: all -->

### `tanstackStart({`

TanStack Start's Vite plugin: it builds the server and the client from one source tree, generates `routeTree.gen.ts` from `src/routes`, and turns each `createServerFn` into a call to the server in the client's bundle.

### `router: {`

The router's code splitting. By default a route's `component`, `errorComponent` and `notFoundComponent` leave the route file for chunks of their own, loaded with the page;

### `// only, so a route's pendingComponent`

the pending component didn't, so it landed in the chunk every page loads. Listing all four splits each one.

### `// must stay inline object properties`

The splitter reads the route's options as written: an option behind a spread or a helper's return value stays in the route file. That is why CLAUDE.md asks for inline `component` and its siblings.

### `importProtection: {`

The plugin refuses a client bundle that imports server code:

### /^\s*\/\/ .files. replaces the defaults/

any `.server.` file and anything under `src/server`. A route or component that reaches `src/server/**` fails the build, which is the NEVER rule on server-only code made into a check. The other way in is `import "@tanstack/react-start/server-only"` at a file's top, the most imported line of the package.

## src/router.tsx#router
<!-- lines: all -->

### `const router = createTanStackRouter({`

One router per request on the server, and one in the browser.

### `routeTree,`

The tree the Start plugin generates from `src/routes`.

### `context: { queryClient, preferences, session: null }`

What every route's `beforeLoad` and `loader` receive: this request's Query cache, its preferences store and the session, which the root route's `beforeLoad` fills. `satisfies` checks the object against `RouterContext` without widening it.

### `// Per-request CSP nonce`

The nonce the security headers put in this response's Content-Security-Policy,

### `// and ScriptOnce. Only meaningful during SSR`

given to the inline scripts Start writes into the HTML, so the CSP lets them run.

### `ssr: { nonce:`

`getGlobalStartContext()` is the request's context, read on the server only.

### `// Arrays in the URL are repeated keys`

The search params' format: `tags=a&tags=b`, what a GET form sends,

### `// form submits, so filter URLs look the same`

so a filter works with and without JavaScript ("The list's URL, parsed").

### `scrollRestoration: true,`

Back and forward return to where the page was scrolled.

### `defaultPreload: "intent",`

A link starts loading its page when the pointer rests on it or it takes focus.

### `// Selected router state (useSearch, useLoaderData…)`

Structural sharing: a value read from the router keeps its identity while its content is equal,

### `// components reading the same search after a navigation`

so components that read it don't render again, and the React Compiler's memoization holds.

### `// Let TanStack Query decide freshness for preloaded data.`

The router keeps no cache of its own for preloads: a loader always runs, and `ensureQuery` answers from Query's cache when it is fresh.

### `// A navigation answered within a second keeps the old page`

A page that answers within a second replaces the old one directly; a slower one shows the pending page,

### `// so it never flashes (decision 0306).`

for half a second at least.

### `// A new page cross-fades in where the browser has view transitions`

View transitions between pages,

### `// reduced motion). A new search on the same page doesn't`

but not between two searches of one page, where a frozen screen would interrupt typing.

### `defaultErrorComponent: ErrorPage,`

The pages a route gets when it sets none: an error, a 404, a wait ("When a page fails").

### `// Paraglide URL strategy`

The two languages in the URL: the routes are written once, without `/ne`,

### `// mapped onto them on the way in`

so an incoming `/ne/…` loses its prefix before the router matches it,

### `output: ({ url }) => localizeUrl(url),`

and every link it writes gets the prefix back in Nepali ("Two languages").

### `// Official integration: dehydrates the QueryClient`

`@tanstack/react-router-ssr-query`: the server's Query cache goes into the HTML stream,

### `// hydrates it on the client`

the browser's cache starts from it, and the app is wrapped in `QueryClientProvider`.

### `setupRouterSsrQueryIntegration(`

This is why a page that awaited `ensureQuery` in its loader reads the same data with `useSuspenseQuery` without asking the server again.

## vite.config.ts#react
<!-- lines: all -->

### `viteReact(),`

React's Vite plugin: JSX and Fast Refresh in dev.

### `// React Compiler: memoizes components`

The React Compiler runs at build time through Babel, and memoizes components and hooks itself: hand-written `useMemo` and `useCallback` for speed are not needed (CLAUDE.md's NEVER 7).

### `// own source: the compiled Paraglide messages`

Only `src` is compiled: the message functions Paraglide generates, a thousand modules with no component among them,

### `// have no components, and running Babel over them`

slowed every `pnpm dev` start.

### `babel({`

The Babel plugin for Rolldown, Vite's bundler,

### `include: [`

over every JavaScript and TypeScript file under `src`,

### `exclude: [`

but not dependencies or the messages,

### `presets: [reactCompilerPreset()],`

with the compiler as its one preset.

## src/server/db/client.ts#client
<!-- lines: all -->

### `The app's Drizzle database, with its pool.`

The database's type: Drizzle over node-postgres, typed with every table of `./schema` (so `db.query.<table>` knows them), and the pool reachable as `$client`.

### `const createPool = () => {`

The pool of connections to Postgres.

### `// Opening a connection is tried again`

`RetryingPool` is pg's `Pool` with one change: opening a connection is tried again when the database is waking (Neon). A query is never retried: it may already have run.

### `connectionString: withVerifiedSsl(`

The address, with TLS that checks the server's certificate,

### `...sessionLimits(`

and the session's limits (statement and idle timeouts) sent as connection options.

### `// Neon's PgBouncer`

Neon's pooler does the pooling between many servers and Postgres; this process keeps five connections at most.

### `// Production closes idle connections quickly`

Idle connections close after 10 seconds in production;

### `// long TLS handshake away`

in dev after five minutes, since a remote database is a slow handshake away.

### `connectionTimeoutMillis: 10_000,`

Ten seconds to get a connection, then an error.

### `// An idle connection the server drops`

A dropped idle connection is an `error` event on the pool;

### `// the pool emit "error"; unheard`

with no listener, Node crashes on it.

### `// already discarded the client`

The pool has already replaced it, so a warning in the log is all it needs.

### /^\s*\/\/ On .docker stop./

On shutdown the pool closes last,

### `// keep the process alive for idleTimeoutMillis`

or its idle connections would hold the process open past Docker's kill.

### `// Reuse one pool across dev hot reloads`

In dev, Vite reloads this module on every edit:

### `const globalForDb =`

the pool lives on `globalThis`,

### `const pool = globalForDb.__appDbPool ?? createPool();`

so an edit reuses it instead of opening five more connections.

### `if (process.env.NODE_ENV !== "production")`

Production loads the module once and needs no such store.

### `// On Vercel Fluid`

`@vercel/functions`: on Vercel, the function instance stays alive until the pool's idle connections are closed. Elsewhere it does nothing.

### `The app's database (the pool's Drizzle client).`

The one Drizzle client. Services receive it from `withServices` rather than importing it,

### `Its logger only counts:`

and its logger doesn't print queries: it counts them for the response's `Server-Timing` header.

### `export const db: Database = drizzle(`

`casing: "snake_case"` maps `createdAt` in TypeScript to `created_at` in SQL, so the tables are written in camelCase and stored in snake_case.

## src/server/auth/auth.ts#plugins
<!-- lines: all -->

### `plugins: [`

Better Auth's core does email and password, sessions and social sign-in; everything else is a plugin, each adding its endpoints, its columns or tables, and its client methods.

### `admin({ defaultRole: "user", adminRoles: ["admin"] }),`

`admin`: roles on the user, bans, impersonation, and the admin's user list. The app's permissions build on its role (rbac.md).

### `emailOTP({`

Sign-in with a code sent by email:

### `otpLength: 6,`

six digits,

### `expiresIn: AUTH_LIFETIMES.otpSeconds,`

valid for the lifetime the app sets once,

### `allowedAttempts: 3,`

three tries.

### `// Six digits can be guessed from a hash`

A hash of six digits falls to a million guesses, so the code is stored encrypted instead.

### `// OTP signs existing users in`

A code signs in an account that exists; a new account goes through sign-up and its verification.

### `sendVerificationOTP: async ({ email, otp }, ctx) => {`

How the code leaves: the app's email,

### `deliver(`

sent in the background so the answer's timing says nothing about the address,

### `template: "otp-code",`

with the code's template,

### `locale: resolveEmailLocale(ctx?.request),`

in the language of the page that asked,

### `data: { code: otp, expiresInMinutes:`

and the minutes it is valid.

### `twoFactor({`

`twoFactor`: a time-based code from an authenticator app after the password, and backup codes.

### `issuer: clientEnv.VITE_APP_TITLE,`

The name the authenticator app shows.

### `// Users without a password (Google only)`

An account that signs in with Google only, with no password, can turn it on too; it applies once a password is set.

### `haveIBeenPwned({`

A new password is checked against known breaches (only a hash prefix leaves the server), on the paths that set one, when the environment turns it on.

### `// Passkeys (decision 0374).`

Passkeys come from their own package, `@better-auth/passkey`.

### `// its own: the device and its unlock`

A passkey sign-in skips the second factor, so it must be two factors itself: the device, and its unlock (`userVerification`).

### `// asks for any of the site's passkeys`

Resident keys only, so the sign-in button needs no address first.

### `// BETTER_AUTH_URL's host`

The relying party is the site's host, so a passkey made on a preview address doesn't open production.

### `// Guest sessions (decisions 0185, 0186).`

`anonymous`: a guest gets a session without an account ("Who is signed in").

### `// second factor has dropped the session`

It comes after `twoFactor`, so a sign-in that stops for the second code claims nothing yet;

### `// claimed before the code is checked`

the guest's rows move to the account in one transaction, which also deletes the guest,

### `// not by the plugin.`

not the plugin.

### `anonymous({`

Every guest is named "Guest", the plugin never deletes one itself (the claim does), and `linkGuest` is the claim.

### `...(turnstile`

A captcha on the sign-in and sign-up endpoints, only when Turnstile's keys are set.

### `// Must be last: lets Better Auth set cookies`

`tanstackStartCookies` writes the cookies Better Auth sets into the response of a TanStack Start server function. It wraps the others' answers, so it comes last.
