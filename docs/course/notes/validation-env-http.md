# Shared libraries: validation, the environment, headers

Notes for the module "Shared libraries and hooks": Zod configured for the CSP and the shared field schemas (`src/lib/zod.ts`, `src/lib/validation.ts`, the field errors in `src/lib/errors.ts`), the environment (`src/lib/env/`), and the headers and redirects (`src/lib/http/`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/zod.ts
<!-- lines: all -->

### `Zod, configured.`

Every `import … from "zod"`, the app's and its libraries', resolves to this file through an alias in each build's config, so the line below runs before any schema is made.

### `Why: Zod 4 compiles object schemas`

Zod 4 makes its object parsers with `new Function` when it may, and checks whether it may with an `eval` the moment a `z.object` is created. The CSP forbids `eval`, so that check alone was a violation on every page. Jitless mode skips both and validates the same.

### `A side-effect import "first"`

Importing a setup file first in the entry isn't enough: a bundled chunk with schemas at its top level may run before the entry's first import. Being the module `zod` resolves to, this file runs first by the rules of ES modules.

### `import { z } from "zod/v4";`

The real Zod, imported by its own path: the one place that may.

### `z.config({ jitless: true });`

No `new Function`, no `eval` probe.

### `export * from "zod/v4";`

Everything Zod exports, `z` named and as the default, as `"zod"` itself would.

## src/lib/validation.ts#text
<!-- lines: all -->

### `const n = (value: number)`

A number in a message, formatted for the language the check runs in ("कम्तीमा ८").

### `/** Non-empty trimmed string. */`

`required`: text that must be there.

### /^\s*const base = z$/

A string, trimmed, at least one character, with the "required" message for a missing value and an empty one alike. With `max`, a longest length, its message naming the limit.

### `Optional text: empty string allowed`

`optionalText`: the same without the minimum.

### `const base = z.string().trim();`

Empty is allowed; `max` as before.

### `A required email address:`

`email`: required, trimmed, then checked as an address.

### `.pipe(z.email(`

The address check runs only on what passed the first steps, so an empty field says "required", not "invalid address".

## src/lib/validation.ts#password
<!-- lines: all -->

### `export const PASSWORD_MIN_LENGTH = 8;`

The shortest and the longest password, shared by the form and the server.

### `A password's strength, 0 (weak)`

The score's type: exactly the five values.

### `0 (very weak) to 4 (very strong)`

A point each for 12 characters, mixed case, a digit and a symbol; under the minimum it scores 0. Simple on purpose, with no library: the meter only guides, and the server enforces the length.

### `export const passwordStrength =`

Given the password, its score.

### `if (value.length < PASSWORD_MIN_LENGTH) return 0;`

Too short scores nothing.

### `const points =`

Each test a 0 or a 1, added.

### `return Math.min(4, Math.max(1, points))`

At least 1 once it is long enough, at most 4.

### `Minimum length plus a minimum strength`

`password`: the schema a sign-up or a new password uses.

### `const minStrength = options.minStrength ?? 2;`

"Fair" unless the caller asks for more. Then a string, required.

### `.min(PASSWORD_MIN_LENGTH,`

The length limits, each with its message.

### `.refine((value) => passwordStrength(value)`

Strong enough, or "too weak".

## src/lib/validation.ts#files
<!-- lines: all -->

### `What a file field accepts:`

The rules a file field is given.

### `Maximum size per file in bytes.`

The largest file.

### `Accepted MIME types;`

The types it takes; `image/*` takes any image.

### `Whether a file's MIME type matches`

A wildcard rule matches by prefix, any other exactly.

### `accept.some(`

`image/*` becomes `image/`, which `image/png` starts with.

### `Files picked in a FileField/ImageField`

`files`: the rules plus how many, one at most by default.

### `.array(z.instanceof(File))`

A list of `File`s, at least `min`, at most `max`.

### `.superRefine((list, ctx) => {`

Each file checked on its own, so the message names it.

### `if (file.size > maxBytes) {`

Too large: the message gives the file's name and the limit, formatted.

### `if (!acceptsType(file.type, accept)) {`

A type the field doesn't take.

## src/lib/errors.ts#field-errors
<!-- lines: all -->

### `Groups Zod issues by dotted field path`

Zod's issues to the envelope's `fieldErrors`: each field's messages under its path.

### `const fields: Record<string, string[]> = {};`

For each issue,

### `const key = issue.path`

its path joined with dots (`items.0.title`), or `_` for an issue about the whole input;

### `const list = fields[key] ?? [];`

its message added to that path's list.

### `return fields;`

The form shows each list under its field.

## src/lib/env/shared.ts
<!-- lines: all -->

### `import type { StandardSchemaV1 }`

The issue type t3-env reports, and Zod.

### `type Issue = StandardSchemaV1.Issue;`

One problem with one variable.

### `const pathOf = (issue: Issue): string => {`

An issue's path as a name (`VITE_SITE_URL`): a segment may be a key or an object holding one.

### `Builds a readable, multi-line message`

The message names each variable and what is wrong with it, never its value: a secret can't reach a log.

### `export const formatEnvIssues =`

The side, and the issues.

### `const lines = issues.map(`

One line per variable.

### /^\s*return \[$/

A heading, the lines, and where to fix them.

### `Environment variables that failed validation`

Its own error class, so the start's failure says what it is.

### `onValidationError handler for createEnv.`

Throws at once: the app doesn't start with a bad setting.

### `A postgres:// or postgresql:// URL.`

The database's URL, shared by the server's schema and Drizzle's config.

### `protocol: /^postgres(ql)?$/,`

`postgres:` or `postgresql:`; a missing value gets the caller's message, a wrong one an example.

## src/lib/env/client-schema.ts
<!-- lines: all -->

### `import { createEnv } from "@t3-oss/env-core";`

t3-env's `createEnv`, Zod, and the thrower above.

### `Client (public) environment schema.`

Every key starts with `VITE_`: Vite writes these values into the browser's JavaScript when it builds.

### `Kept separate from client-env.ts`

`vite.config.ts` checks the same schema before the build, when `import.meta.env` doesn't exist yet: it passes `process.env` instead.

### `export const clientEnvSchema = {`

The schema, one key per variable.

### `VITE_APP_TITLE: z`

The site's name: required, at most 60 characters, its message saying where it shows.

### `VITE_SITE_URL: z`

The public origin canonical and preview URLs are made on: an absolute URL.

### `// Zod runs refinements even after .url() fails`

So each refinement checks the value parses first. An origin only: no path, no trailing slash.

### `/^https?:$/.test(new URL(value).protocol)`

And `http` or `https`.

### `// The site's X (Twitter) account`

Optional, and checked when set: an X handle is `@` and at most 15 letters, digits or underscores. Every public page's card names it (`seo()` in `src/lib/seo.ts`).

### `// Observability (all optional).`

Unset, the service is off and nothing is sent. These keys only allow sending data, so they may be public.

### `VITE_SENTRY_DSN:`

Where the browser sends its errors.

### `// Development only: trace every request`

Tracing in `pnpm dev`, off by default: it slows the dev server.

### `VITE_POSTHOG_KEY:`

PostHog's project key (it starts `phc_`) and its host.

### `// Monetag ads on the`

The ad tag's script URL and zone: both or neither, and loaded only after consent.

### `// For the e2e harness only:`

Keeps the `/dev` pages in a build, for the end-to-end tests. Never in production: the build and the server refuse it there.

### `True in a production deploy:`

Vercel's production environment, or the Docker image (the Dockerfile sets `DEPLOY_TARGET`).

### `True when a production deploy would ship`

The flag on, in a production deploy.

### `The error a production build gives`

What it says: the flag would publish the `/dev` pages.

### `The client's environment, validated:`

The validated variables from those the caller gives.

### `clientPrefix: "VITE_",`

The prefix every client key must have, and the schema.

### `runtimeEnv,`

The values: `import.meta.env` in the app, `process.env` in Vite's config.

### `emptyStringAsUndefined: true,`

`VITE_SENTRY_DSN=` in `.env` means unset, not an invalid URL.

### `onValidationError: throwEnvError("client"),`

A bad value stops the start, naming the variables.

## src/lib/env/client.ts
<!-- lines: all -->

### `import { createClientEnv }`

The schema's factory.

### `Validated public environment.`

The variables Vite wrote into the build, checked once. Public by definition, so any code may import it.

## src/lib/http/csp.ts
<!-- lines: all -->

### `Content-Security-Policy for HTML pages`

The policy every HTML page is sent with.

### `Scripts: only those carrying`

Scripts run only with this response's nonce; `'strict-dynamic'` lets them load their own chunks. A `<script>` written into the page has no nonce, so it can't run.

### `PostHog and Cloudinary upload hosts. Images`

Requests go to the site and the configured services; images come from the site and the image host; frames only for the captcha.

### `with them); stylesheets themselves are same-origin.`

Inline `style` attributes are allowed (Radix positions popovers with them), stylesheets only from the site. Violations are reported; Trusted Types are tried or enforced by a setting.

### `// Relative, not`

`vite.config.ts` imports this file, and Vite's config loader resolves neither the `@/` alias nor an import without its extension.

### `import { TRUSTED_TYPES_POLICIES }`

The names of the app's Trusted Types policies.

### `The endpoint browsers send violation reports to`

The report route's path.

### `Reporting API endpoint name`

The name the policy's `report-to` uses.

### `Reporting-Endpoints header value naming`

That name bound to the report URL, absolute.

### `What the Content Security Policy needs:`

The options: the nonce first.

### `Extra origins the browser may send data to`

`connect-src`'s additions.

### `Extra origins images may load from`

`img-src`'s.

### `Origins that may be framed and serve scripts`

A captcha's origin: it is framed, and its script is loaded too.

### `Origins that may only be framed`

An embed: framed only, never trusted with scripts or requests.

### `Where dedicated workers may load from`

`worker-src`, only for a section that runs a worker; a worker runs under its own response's policy.

### `Adds upgrade-insecure-requests`

Asks the browser to fetch `http:` URLs over `https:`.

### `report-to (Reporting API, with the`

Where reports go: both directives, for browsers with and without the Reporting API.

### `Enforces Trusted Types in this policy`

Enforced, a string can't reach a script sink; only a policy's output can.

### `Trusted Types: script sinks take only`

The two directives: script sinks require a policy's value, and only the app's policies may be made.

### `Where violations are reported: report-to (Reporting API) and`

`report-uri` for the older browsers, `report-to` for the rest.

### `The Content-Security-Policy-Report-Only header`

Trusted Types tried out: violations reported, nothing blocked.

### `A URL's origin, or null`

A configured URL's origin; missing or invalid, nothing to add.

### `Whether a page asked for at`

Upgrading insecure requests on a loopback host breaks a local production build: Safari upgrades `http://localhost` too and finds nothing at `https://`.

### `export const upgradesInsecureRequests =`

Everywhere but a loopback host. The host, not the scheme: behind a proxy that ends TLS every request reads as `http`.

### `The Content Security Policy header for a page.`

The options, each with its default.

### `upgradeInsecureRequests = false,`

Off unless asked; no reports unless a URL is given; Trusted Types report-only unless enforced.

### `const framed =`

Framed origins, both kinds, once each.

### `const directives: Record<`

The directives. By default, only the site.

### `// Host sources only matter`

The nonce, `'strict-dynamic'`, and the captcha's origin for browsers that don't know `'strict-dynamic'`.

### `"style-src": ["'self'", "'unsafe-inline'"],`

Stylesheets from the site, inline style attributes allowed.

### `"img-src":`

Images from the site, `data:` and `blob:` URLs (images made in the page), and the image host. Fonts from the site.

### `"connect-src":`

Requests to the site and the services.

### `...(framed.length > 0`

`frame-src` and `worker-src` only when something needs them: absent, `default-src` covers them.

### `"object-src": ["'none'"],`

No plugins, `<base>` only to the site, forms only to the site, and no one may frame the site (clickjacking).

### `const policy = Object.entries(directives)`

Each directive as text.

### `if (upgradeInsecureRequests) policy.push`

Then the upgrade,

### `if (trustedTypes) policy.push`

Trusted Types when enforced,

### `// Browsers that know report-to ignore`

and the reports, joined with `; `.

### `Headers sent on every response`

Every response, assets and API routes too.

### `"strict-transport-security":`

HTTPS only, for two years, subdomains included.

### `"x-content-type-options": "nosniff",`

The browser trusts the content type and never guesses.

### `"referrer-policy":`

Another site gets the origin only, never the path.

### `"permissions-policy":`

The camera, the microphone, location, payment, USB and topics are off.

### `"x-frame-options": "DENY",`

No framing, for browsers without `frame-ancestors`.

### `"cross-origin-opener-policy":`

A window this site opens can't reach back into it.

### `The static 404 and 500 pages' policy`

The static error pages have one inline stylesheet and nothing else.

## src/lib/http/redirect.ts
<!-- lines: all -->

### `import { z } from "zod";`

Zod, for the search schema.

### `A made-up origin to resolve paths against`

A path is resolved against an origin that can't exist: what matters is whether the result stays on it.

### `Control characters and backslashes:`

URL parsers drop control characters and turn a backslash into a slash, so `/\evil.example` could become `//evil.example`. The lint rule is told why it may match them.

### `A return path made safe, or null`

The rules: a leading `/`, no control character or backslash, the same origin once resolved, and no path starting `//`. What comes back is the normalized path, never the raw value.

### `export function sameSitePath(`

The value.

### `if (!value.startsWith("/")`

Not a path, or holding characters a parser rewrites: refused.

### `const url = new URL(value, PROBE_ORIGIN);`

Resolved as a browser would.

### `if (url.origin !== PROBE_ORIGIN`

Another origin (`//evil.example`), or a path a later step could read as one (`/.//evil.example` resolves to `//evil.example`): refused.

### `${url.pathname}${url.search}`

The path, query and hash, as resolved.

### `A same-site return path for ?redirect=`

The sign-in pages' `?redirect=`: never another host, so signing in can't be made an open redirect.

### `export const safeRedirectPath = z`

A string of at most 2048 characters,

### `.refine((value) => sameSitePath(value) !== null)`

refused unless it is safe,

### `.transform(`

and given back normalized.

### `The search of the sign-in pages:`

Where to go after signing in, and why the visitor was sent here: a session that ended while a page was open.

### `export const redirectSearchSchema`

A search schema, so not strict: utm tags still open the page.

### `redirect: safeRedirectPath.optional()`

An unsafe redirect is dropped, not an error: the page opens and signing in lands at the default.

### `reason: z.enum(["session-ended"])`

The one reason the page explains; anything else is dropped.

### `search param, validated to a path on this site`

The type a sign-in route's search has.

## src/lib/http/cache-control.ts
<!-- lines: all -->

### `Recipe (docs/guides/recipes.md`

Browsers always ask again (`max-age=0`); the CDN serves its copy for `sMaxAge` seconds, and an old one for `staleWhileRevalidate` more while it fetches a new one.

### `Only for pages that look the same to everyone`

Never a page that reads the session, a cookie or anything per request. The nonce is per request too: a cached page gives every visitor the same one until it expires, which still works and is why only public, static pages qualify.

### `export const publicCache =`

The header's value.

## src/lib/http/body-limit.ts
<!-- lines: all -->

### `The largest request body the server reads`

Vercel's limit for a function, applied on every host so the app accepts the same everywhere. Files go to the image host directly, so the largest bodies are imports.

### `export const MAX_REQUEST_BYTES`

4.5 MB.
