# Across every feature: security

Notes for the module "Across every feature", its lessons on security: the policy each page is sent with, Trusted Types, cross-site calls, the client's address and rate limits. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/middleware/security-headers.ts#nonce
<!-- lines: all -->

### `const createNonce`

A nonce is a value an attacker can't guess, so it is made by the platform's cryptographic generator.

### `new Uint8Array(16)`

Sixteen random bytes, 128 bits: more than enough that no injected script could carry the right one by chance.

### `crypto.getRandomValues(bytes)`

Web Crypto, the same in Node and in the browser; `Math.random` is predictable and never used for a secret.

### `return btoa(`

Base64, the form a CSP's `'nonce-…'` source and a script's `nonce` attribute take.

## src/middleware/security-headers.ts#middleware
<!-- lines: all -->

### `A fresh CSP nonce per request`

The middleware's whole job: one nonce, put where the page's render finds it and where the header names it, and reports sent to one address.

### `Production only:`

Development has no policy, since its tooling injects scripts without a nonce. Every other security header is static and set for every answer by Nitro's `routeRules`.

### `export const securityHeadersMiddleware`

A request middleware: it runs for every request the app answers, pages and server functions alike (`requestMiddleware` in `src/start.ts`).

### `const nonce = createNonce();`

Made before the page renders, since the render needs it.

### `const result = await next(`

Everything after this middleware runs here, the page's render included, with `context.nonce` set; the router writes it on Start's inline scripts. `result.response` is the answer, still open to new headers.

### `if (import.meta.env.PROD`

Only a production build, and only an HTML answer: JSON from a server function or a static file runs no scripts, and a policy there would be noise.

### `const [cloudinary, frameOrigins`

What depends on the server's configuration, read once and cached by each loader: the image host's origins, the captcha's frame, the report address and the Trusted Types mode. `Promise.all` reads them together.

### `// What one section's pages add`

The base policy is strict; a section that needs more (a worker of its own, a live channel, a host it frames) adds it here, and only its own pages get it.

## src/middleware/security-headers.ts#headers
<!-- lines: all -->

### `if (WORKER_PAGES.some(`

A page of an installable section registers that section's service worker, so it gets `worker-src 'self'`. Every other page may start no worker at all.

### `"reporting-endpoints"`

Names the report address for the `report-to` directive, which newer browsers use in place of `report-uri`.

### `if (section.trustedTypes === "report")`

In report mode the Trusted Types rule goes in a second, report-only header: a string at a script sink is reported, and still works ("Strings that could run").

### /^result\.response\.headers\.set\($/

The policy itself, one header built by `buildCsp` (`src/lib/http/csp.ts`).

### `nonce,`

Scripts run only with this request's nonce, plus `'strict-dynamic'` for the chunks they load.

### `connectOrigins:`

Where the page may send requests: its own origin, then the error and analytics services and the image host when they are configured, then the section's. A `Set` drops a host named twice.

### `imgOrigins:`

Where images may come from: the image host's delivery origin, and the section's.

### `frameOrigins,`

What may be framed in the page: the captcha's challenge, when one is configured.

### `embedOrigins:`

A section's framed hosts, then the workers it may start.

### `upgradeInsecureRequests:`

`upgrade-insecure-requests` only when the site is served over https, or a local production build over http would ask for https and fail.

### `reportUrl,`

`report-uri`, for browsers without `report-to`.

### `trustedTypes: section.trustedTypes === "enforce"`

Enforced, the Trusted Types rule goes into the policy itself; reported, it went into the report-only header above; off, nowhere.

## src/lib/trusted-types.ts#default
<!-- lines: all -->

### `/** What React writes`

React makes a `<script>` element it renders on the client (a page's JSON-LD after a navigation) by setting this exact string as HTML. It runs nothing, so the default policy lets it through.

### `/** A URL's origin`

A script URL is judged by its origin. A relative path is read against the page's address; a URL that doesn't parse has no origin and is refused.

### `policy's rules: what a library may write`

The `default` policy is what the browser calls when code without a policy of its own writes a string to a sink. It must never throw: even report-only, an exception reaches the code that wrote, and the page breaks.

### `export const defaultPolicyRules`

Exported so its unit test can call the rules without a browser. The page's origin is a parameter for the same reason.

### `createHTML: (input, _type, sink)`

HTML for `innerHTML` and its kind. `sink` names where the string was going; called by name, outside any sink, it is undefined.

### `if (sink === undefined)`

A library that calls the policy itself, to trust its own value, is already running code: refusing it protects nothing.

### `// Without "<"`

A string with no `<` can only become text, so it is let through: JSON-LD (escaped on the server) and the editor's stylesheet. Anything else that looks like markup is refused.

### `createScriptURL: (input) => {`

A script's or a worker's URL.

### `const origin = originOf(`

Only this origin, or a host the app named (`scriptOrigins`); a `data:`, `blob:` or `javascript:` URL has no matching origin and is refused.

### `// No script text`

A string to be run as script (`eval`, a script's text) is never allowed, from anyone.

### `(src/client.tsx, before hydration)`

The browser keeps one `default` policy, so it is made once, at the start of the client entry, before any library writes to a sink.

### `export function installTrustedTypes`

`scriptOrigins` is the analytics assets host, the one origin a library loads scripts from by itself.

### `const types = factory();`

The browser's `trustedTypes`, or undefined on the server and in a browser without Trusted Types.

### `if (!types || types.defaultPolicy) return;`

Nothing to install there; and a second call (a hot reload) would throw, since a policy name can be used once.

### `types.createPolicy("default"`

Named `default`, the policy the browser falls back to.

## src/lib/trusted-types.ts#sinks
<!-- lines: all -->

### `const safeHtmlPolicy`

A named policy that passes its input through: what it accepts is decided by the function in front of it, by type.

### `The sanitizer's output as TrustedHTML`

`RichTextContent` is the one component that sets `innerHTML`, and this is the value it sets.

### `export const trustedSafeHtml`

Takes only `SafeHtml`, the branded string the server's sanitizer returns: a plain string doesn't type-check. Where the browser has no Trusted Types it returns the string itself.

### `const inertHtmlPolicy`

The second policy: HTML read, never shown.

### `Parses HTML into a document that is never shown`

The editor reads stored HTML this way, never through its own string parser: a document with no browsing context runs no script and loads no image.

### `export function parseInertHtml`

Returns the parsed body for the caller to walk.

### `const trusted = inertHtmlPolicy()`

`DOMParser` is a sink too, so its string goes through the policy first.

### `// The DOM types know no TrustedHTML`

TypeScript's DOM types predate Trusted Types, hence the cast; the browser takes the trusted value.

### `const scriptUrlPolicy`

The third policy, for a script's or a worker's URL.

### `createScriptURL: (input) => {`

Its rule, read when a URL is passed in.

### `const url = new URL(input, window.location.href);`

A relative URL is read against the page's address.

### `return url.origin === window.location.origin`

This origin, or any https URL: the app names its third-party scripts in its own code, and what this refuses is a URL that carries its script inline (`data:`, `blob:`, `javascript:`).

### `A script's URL for`

The function the app calls wherever it sets a script's source or starts a worker.

### `export function trustedScriptUrl`

Returns a string to the caller's types, a trusted value to the browser.

### `const policy = scriptUrlPolicy();`

Made on first use, or null without Trusted Types.

### `// The DOM types know no TrustedScriptURL`

The same cast as above, for the same reason.

### `return policy ?`

Without a policy the URL is used as it is: the browser enforces nothing there.

## src/middleware/csrf.ts
<!-- lines: all -->

### `import { createCsrfMiddleware }`

Start ships the check; this file only configures it.

### `Server functions are same-origin RPC endpoints`

A server function is called only by the app's own pages. A page on another site that posts to one, with the visitor's cookies attached, is refused with 403 before any guard runs.

### `(checked via Sec-Fetch-Site`

The browser's `Sec-Fetch-Site` header says whether the request came from the same site, and a page can't set it. Older browsers without it are judged by `Origin`, then `Referer`.

### `export const csrfMiddleware`

A request middleware, listed in `src/start.ts`.

### `filter: (ctx)`

Only a server function's call is checked. A page request is not: following a link from another site is how visitors arrive, and it changes nothing.

## src/server/auth/client-ip.ts#trusted
<!-- lines: all -->

### `Rate limiting needs a client IP it can trust`

A header a client can send itself is no address: trusting it would let one client dodge every limit with a new value, or spend everyone's budget with one.

### `- On Vercel`

There the edge sets its headers and drops a client's own.

### `- Self-hosted behind a reverse proxy`

Behind Coolify's Traefik the proxy's header holds the address, and the last one in it is the one the proxy saw. The variable is set only where every request comes through the proxy.

### `- Otherwise the TCP socket address.`

With no proxy, the connection's own address, which the client can't forge.

### `export const trustedClientIp`

The address a server function uses: Start's `getRequestIP` reads the socket of the current request.

### `clientIpOf(request, process.env.VERCEL`

On Vercel the socket is the edge's, never the client's, so it isn't passed.

### `The same rule where the caller brings the socket`

A server route runs outside Start, so it reads the socket itself and passes it in.

### `export const clientIpOf`

One rule, two callers.

### `if (process.env.VERCEL)`

Vercel's own header, set by its edge.

### `const forwarded =`

The forwarded header first, then `x-real-ip`.

### `return forwarded`

Its first address is the client's: Vercel writes it, not the client.

### `const proxyHeader`

`TRUSTED_IP_HEADER`, validated with the rest of the environment at boot.

### `if (proxyHeader)`

The last address of the proxy's header, which the proxy appended, or the socket when the header is missing.

### `return socketIp;`

No proxy configured: the socket's address.

## src/server/http/rate-limit.ts#consume
<!-- lines: all -->

### `/** Takes one from a key's budget`

A fixed window: a key may make `max` calls in `windowSeconds`, counted from its first call.

### `export async function consumeRateLimit(`

The form that answers rather than refuses, for a caller that decides what to do when the budget is spent.

### `db: Db,`

The database: the count lives there, so every instance of the server reads the same one.

### `key: string,`

What is being protected, as the caller names it: an address, a user, a target.

### `{ max, windowSeconds }`

The rule: how many calls, in how many seconds.

### `now = Date.now(),`

The time, a parameter so the tests can move it.

### `): Promise<RateLimitResult>`

Whether the call may go ahead, how many are left and how long to wait.

### `const id =`

Better Auth's `rate_limit` table holds its own keys, which are paths; the prefix keeps the app's apart.

### `const windowStart`

A counter last used before this moment belongs to a window that has passed.

### `const [row] = await db`

One statement inserts the key's first call or updates its count, and returns the result.

### `.insert(rateLimit)`

The first call makes the row.

### `.values({ id, key: id`

Its count starts at 1, its window now.

### `.onConflictDoUpdate({`

A key already there is updated in the same statement, under its row's lock: two calls at once count as two.

### `target: rateLimit.key`

The unique key that says the row is there.

### `set: {`

The update, with both cases written in SQL.

### `// A window that has passed`

An old window starts again; a current one counts one more call.

### `count: sql`

The count: 1 again, or one more.

### `lastRequest: sql`

The window's start: now again, or kept.

### `.returning({ count`

The new count and the window's start, read back in the same round trip.

### `const count = row`

The statement always returns its row; the fallbacks keep the types honest.

### `const started = row`

When the current window began.

### `return {`

The answer.

### `allowed: count <= max`

The call that makes `max` is the last one allowed.

### `remaining:`

What is left, never below zero.

### `retryAfterSeconds:`

Seconds until the window ends, for a `Retry-After` or a message.

## src/server/http/rate-limit.ts#enforce
<!-- lines: all -->

### `/** Throws the localized`

The form a server function calls: it refuses for the caller.

### `export async function enforceRateLimit`

The same parameters as `consumeRateLimit`.

### `const result = await consumeRateLimit`

Takes one from the budget.

### `if (!result.allowed)`

Spent: refuse.

### `throw ruleError("RATE_LIMITED"`

An `AppError` with the code `RATE_LIMITED` (429 on a route) and the "Too many attempts" message in the caller's language. The key goes only into the error's internal message.

### `return result;`

Allowed: the caller may read what is left.
