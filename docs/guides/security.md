# Security

What protects the app, and the rules that keep it that way. Most of it is enforced by tests or the build, not by convention. Reporting a vulnerability: [SECURITY.md](../../SECURITY.md).

## Threat model

What the app guards, from whom, and where. Each line names the place that holds it; the sections below say how.

| Asset | Who might want it | What stands in the way |
| --- | --- | --- |
| An account (its session, password, second factor) | Anyone on the internet; someone who can read the person's mailbox; a script injected into a page | Rate limits per client and per address, breached passwords refused, two-factor that email codes can't skip, return paths and emailed links that stay on the site, tokens hashed at rest, session tokens never sent to the browser, `HttpOnly` `Secure` cookies, the CSP |
| The admin's powers | A user, a custom role holder, a stolen admin session | `requirePermission` on every function, no self-escalation, the last admin kept, impersonation for admins only and never of an admin, optional admin two-factor, the audit log |
| One user's rows in the apps and products | Another signed-in user, a guest | Rows scoped by owner (the apps) or resolved first (`resolveProject`, `resolveExpense`…), "not found" for what isn't theirs; access matrices test every function |
| Kharcha's money records | Someone who knows a person's address | An invite is taken only by the address's verified account, or through the link in its email (0355); one person per address, merged only on proof | <!-- @kharcha -->
| What the public sees (forms, shared notes, short links, the portfolio) | Spammers, a banned account | Guests and banned accounts publish nothing, publishing takes its own permission, moderation and takedowns |
| The server itself | Anyone: floods, big bodies, slow calls out | A 4.5 MB body cap, rate limits in Postgres, deadlines on every request and call out, `createOutbound`'s host list (no SSRF) |
| Secrets (env, Lichess tokens, the realtime key) | Anyone who reads logs, Sentry, the repository or a backup | Validated env, never in the browser bundle, sealed at rest (Lichess), redacted logs, gitleaks in CI |
| Visitors' privacy | Vendors, other visitors | Analytics only after consent, no query strings or query parameters to vendors, IPs stored only as keyed hashes |

**Out of scope:** the host's network and TLS (Coolify's Traefik, Vercel), Neon's and Cloudinary's own security, a compromised developer machine, and denial of service beyond what rate limits and the body cap absorb (put a CDN or WAF in front for that).

**Trust boundaries:** the browser (everything it sends is checked again on the server), the proxy (only `TRUSTED_IP_HEADER` is believed, and only its last address), other services (answers validated with Zod, hosts fixed), and the database (rich text sanitized again on the way out).

## Headers and CSP

- **Every response** (Nitro `routeRules`, `STATIC_SECURITY_HEADERS` in `src/lib/http/csp.ts`):
  - `Strict-Transport-Security`;
  - `X-Content-Type-Options: nosniff`;
  - `Referrer-Policy: strict-origin-when-cross-origin`;
  - `Permissions-Policy` (camera, microphone, geolocation, payment, usb and topics off);
  - `X-Frame-Options: DENY`;
  - `Cross-Origin-Opener-Policy: same-origin`.
- **HTML pages in production** also get a Content-Security-Policy with a fresh nonce per request (`src/middleware/security-headers.ts`, 0081):
  - scripts only with the nonce, plus `'strict-dynamic'` for their own chunks;
  - the portfolio's Speculation Rules (0382) are an inline `<script type="speculationrules">` in the layout's head, with the nonce the router gives every head script (`'inline-speculation-rules'` is not needed);
  - no `eval`;
  - `connect-src` and `img-src` limited to the same origin plus Sentry, PostHog (its host and its assets host) and Cloudinary when they're configured; on a product's pages, what that product reaches (Taskline's and Marquee's Ably hosts while their realtime key is set, 0383 and 0243; Chaal's Lichess);
  - `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`;
  - `report-uri` and `report-to` pointing at `/api/csp-report` (with a `Reporting-Endpoints` header).
- **Trusted Types (0375):** `require-trusted-types-for 'script'`, so a string can't reach a DOM sink that runs script (`innerHTML`, `DOMParser`, a script's `src`, `new Worker()`). `CSP_TRUSTED_TYPES` says how: `report` (default, a `Content-Security-Policy-Report-Only` header), `enforce`, or `off`. Not on Marquee's ad pages when ads are configured.
  - **A sink in the app's code goes through `src/lib/trusted-types.ts`:** `trustedSafeHtml(safe)` for sanitized rich text, `parseInertHtml(html)` to read HTML without showing it, `trustedScriptUrl(url)` for a script's or a worker's URL. A new kind of sink gets a new policy there, its name in `TRUSTED_TYPES_POLICIES` and a line in the decision; never a pass-through.
  - **Library code meets the `default` policy** (`src/client.tsx`): HTML without `<` and React's `<script></script>`, script URLs from this origin and PostHog's hosts, no script text. It never throws (an exception reaches the sink even report-only).
  - **The e2e suite fails on a report-only violation** like any other: a flow that reaches a sink with a string shows it before production does.
- **Workers:** no page may start one (`worker-src` falls back to the nonce-only `script-src`) except Marquee's ad pages (Monetag's push worker, 0301) and the installable sections' (Taskline, Kharcha, Chaal and /apps: their service worker at `/app/<product>/sw.js` or `/apps/sw.js`, 0380 and 0470; Chaal's engine too, 0257): `worker-src 'self'` there. A section's worker is served with its own `default-src 'self'`, answers only navigations and `/assets/` files of this site, and opens only this site's pages. The pages it saves are the signed-in person's: signing out, deleting the account, or someone else signing in deletes them (seo.md, "Installed apps work offline").
- **A section's policy needs its own document (0507):** the browser keeps the policy of the document it loaded, and a client-side navigation sends no headers. The sections with a policy of their own are listed in `src/lib/http/policy-sections.ts` (the middleware reads the same patterns); the root's `beforeLoad` makes entering one from outside it a full load (`needsOwnDocument`). A section that gets its own origins is added there.
- **Violation reports (0139):** `/api/csp-report` takes both report formats, strips query strings, drops extension noise, allows 10 reports a minute per IP and 100 per server instance, and turns each one into a `warn` log line and a Sentry warning grouped by directive and blocked resource. A new third-party origin that shows up there needs adding to `buildCsp`'s options, not a looser policy.
- **Dev has no CSP,** because Vite and the devtools inject inline scripts. Check CSP on a production build.
- **Zod** probes `eval` when a schema is created, so the app imports `"zod"`, which resolves to `src/lib/zod.ts` (jitless). Never import `zod/v4` in app code (0086).

## Server functions and routes

- **Authorization on the server:** every protected function runs `requirePermission("<resource>:<action>")`, resolved from the database on every call; a test lists each one ([rbac.md](rbac.md)). Route guards and hidden buttons are conveniences, never the protection.
- **Input:** every function validates with its Zod schema before the handler runs (`validator(zodInput(schema))`).
- **Escalation:** users can't grant permissions they don't hold or lock out the last admin (`src/server/rbac/service.ts`, 0096).
- **CSRF:** server functions reject cross-site calls (Sec-Fetch-Site, then Origin, then Referer; `src/middleware/csrf.ts`).
- **Errors** never leak details: anything unexpected becomes `INTERNAL` with a request id, and a mapped database or service error says only what kind it was ([routing-data.md](routing-data.md), "Errors"). Server routes answer problem JSON with the same fields.
- **Server routes** (0300) all go through `defineApiRoute` or `defineCron`: a secret compared in constant time (unset: 404), the method (405), the origin for a write from our pages (403), the session (401), a rate limit in Postgres (429), a body limit, a deadline. The standard's `server-route` rule refuses a route written any other way.
- **Request bodies** (0355): the Node server reads at most 4.5 MB of any body (`MAX_REQUEST_BYTES`, set in `src/server/server-options.ts`, Nitro's `serverEntry`; Vercel has the same limit), and `defineApiRoute` refuses a declared size over the route's own limit before anything reads it.
- **Rate-limit keys** (0355): a client is its address's network (an IPv6 /64, `clientNetwork`), stored only as a keyed hash (`clientIpHash`); behind a proxy, the last address of `TRUSTED_IP_HEADER`. Unused counters go after two days (`pruneRateLimits`, in the guests' daily job).
- **`Server-Timing`** is off in production unless `SERVER_TIMING=true` (0355): a query count tells a hidden row from a missing one.
- **Calls out** (0300) go through `createOutbound`: only the service's own hosts, no redirect followed (no SSRF through a path or a query a user typed), a timeout, a size cap, and a log line without headers or query strings.
- **Push endpoints are a browser's to name** (0380), so the server posts only to the push services' hosts (`isPushEndpoint`, `src/lib/push/schema.ts`: FCM, Mozilla, Apple, `*.notify.windows.com`), https, no port or credentials: checked when a subscription is stored and again before each push. A subscription belongs to the session that made it (deleted with it), a guest can't make one, and nor can an admin impersonating someone.
- **Logs** redact secrets and personal data on the way out (field names like `password` or `token`, bearer tokens, JWTs, credentials in URLs, email addresses), so a log drain never holds them ([observability.md](observability.md)).
- **Server-only code** can't reach the browser: import protection fails the build, and `env-boundary.test.ts` scans imports. Only `VITE_` variables are public.
- **Dev-only pages and functions** answer 404 in production (`/dev` layout, `requireDev`).

## Auth (Better Auth)

- **Sessions (0300, checked against Better Auth 1.7's docs):** a signed, `HttpOnly`, `SameSite=Lax` cookie, `Secure` (with the `__Secure-` prefix) when `BETTER_AUTH_URL` is https. A session ends a week after its last use, and each day of use moves that end (`SESSION_POLICY` in `src/server/auth/auth.ts`: `expiresIn` 7 days, `updateAge` 1 day); Better Auth's `/list-sessions`, `/unlink-account` and a profile change made without the password want a sign-in from the last day (`freshAge`), so the account page lists and revokes sessions from the table (`liveSessions`, `src/server/auth/sessions.ts`): through Better Auth it failed for anyone signed in longer ago. The cookie cache is off: every request reads its session row, so a ban, a revoked session or a changed role applies on the next request. Rotating `BETTER_AUTH_SECRET` signs everyone out; Better Auth 1.7 also reads `BETTER_AUTH_SECRETS` (`2:new,1:old`: the first signs, all verify) for a rotation that keeps sessions.
- **Email:** one client (its network: an IPv4 address or an IPv6 /64) can have at most 10 auth emails an hour sent to one address, and all clients together 100 (`limitMailPerAddress`, 0355, 0357): a stranger who spends theirs doesn't stop the owner's reset; shutting the owner out takes ten networks asking all hour. Sign-up requires a verified email. An email change sends a notice to the old address. The verification link signs in only the browser that asked for it (signed up, or tried to sign in before verifying): `bindVerifyingBrowser` and `signInVerifyingBrowser` in `src/server/auth/verify-browser.ts`; opened elsewhere it verifies the address and the page asks for a log-in (0354).
- **Rate limits:** stored in the database (they hold across serverless instances) and keyed by a trusted client IP (`src/server/auth/client-ip.ts`). Sign-in is limited to 5 a minute. Behind a proxy other than Vercel, set its trusted header there.
- **Redirects (0354):** a return path goes through `sameSitePath` (`src/lib/http/redirect.ts`): no control character or backslash, the same origin once resolved, no path starting with `//`, and the normalized value is used, never the raw one. The sign-in pages' `?redirect=` uses it through `safeRedirectPath`; Better Auth's `callbackURL`, `redirectTo`, `errorCallbackURL` and `newUserCallbackURL` pass `refuseUnsafeCallbacks`; and `src/server.ts` answers a request path starting with `//` with a redirect to one slash (`collapseLeadingSlashes`) before Paraglide reads it.
- **Expired sessions:** any server function that answers UNAUTHORIZED in the browser sends the user to `/login?redirect=…&reason=session-ended` (`src/middleware/session-expiry.ts`, 0113), and the login page says "Your session ended" above the form (0300); signing in takes them back to where they were. Client route guards read a session at most a minute old (0111); server functions always check it themselves.
- **Endpoints no page calls are off** (`DISABLED_UNUSED_PATHS`, 0355): Google's tokens, session tokens, `/verify-password`, `/update-session`, `/delete-user/callback` and two-factor codes by email answer 404; `tests/server/auth-disabled-paths.test.ts` lists every endpoint left open.
- **Tokens at rest** (0355): reset, deletion and invitation tokens are stored hashed, email codes and Google's tokens encrypted with the app's secret.
- **Names and pictures** are cleaned whichever endpoint writes them (`cleanProfile`, 0355): a name is one line of at most 80 characters with nothing a mail app makes a link, a picture an https URL.
- **Admin plugin endpoints are off:** `/api/auth/admin/*` answers 404 (`src/server/auth/disabled-paths.ts`, 0112), so nothing skips the RBAC rules in `src/server/rbac/service.ts`.
- **Audit log:** role, user and publish/delete changes write an `audit_event` row in the same transaction, with the request id and client IP; a user's own sign-in changes (password, email, two-factor, passkeys, linked accounts) add the browser (0440); `/admin/audit` needs `audit:read` (0132, [rbac.md](rbac.md)).
- **Impersonation:** admins only, never of an admin, at most an hour, audited; the impersonated session can't change the account (password, email, two-factor, linked accounts, sessions, deletion: `OWNER_ONLY_PATHS`, `requireAccountOwner`; 0134).
- **Session tokens stay on the server:** the account page lists sessions by id and revokes them with `revokeMySession` (0114); `/get-session` answers without the token (`hideSessionToken`), and `/list-sessions` is off (0355).
- **Two-factor (0126):** TOTP with backup codes (Better Auth `twoFactor`), turned on from the account page; the login form asks for the code after the password. `AUTH_REQUIRE_ADMIN_2FA=true` (default off) holds back every admin permission until it's on: the session comes back with `permissions: []` and `twoFactorRequired`, so every `requirePermission` refuses and `/admin` redirects to the account page. Email-code sign-in is refused for accounts with two-factor on (`src/server/auth/hooks.ts`), and the code plugin's other endpoints are off (`DISABLED_EMAIL_CODE_PATHS`, 0354); Google sign-in relies on Google's own second factor.
- **Breached passwords (0127):** sign-up, reset, change and set-password refuse passwords found in Have I Been Pwned (only 5 hash characters leave the server). `AUTH_BREACHED_PASSWORD_CHECK=false` turns it off (the e2e harness does).
- **Bot protection (0128):** with `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` set, register, forgot-password and sign-in-code need a Turnstile token (`CAPTCHA_PATHS`, `src/server/auth/policy.ts`) and the CSP allows Cloudflare's challenge frame. Every auth form has a honeypot field (`hooks/use-turnstile.ts`).
- **Passkeys (0374):** "Sign in with a passkey" under every sign-in page's password form, a Passkeys section on the account page (list, add, remove) and an offer on `/verify-email` after sign-up (`@better-auth/passkey`, the `passkey` table). A passkey sign-in skips the TOTP step, so the plugin requires user verification (the device and its unlock) and resident keys (no address first). Adding and removing are owner-only paths (no impersonated session, no guest), adding needs a sign-in from the last day, and each emails a `security-notice`; listing and renaming are off over HTTP (`DISABLED_PASSKEY_PATHS`). The relying party is `BETTER_AUTH_URL`'s host, so a passkey made on a preview address doesn't open production. `AUTH_REQUIRE_ADMIN_2FA` still asks admins for TOTP. A passkey isn't an `account` row: it doesn't count as the last way in.
- **Account lifecycle (0129, 0130):** deleting an account always takes an emailed link to `/account/delete`; the last active admin can't be deleted; unsaved uploads are queued for cleanup. `GET /api/account/export` returns the user's own data (never hashes, tokens or 2FA secrets). Users can add a password, link and unlink Google, but never remove their last way in. Each change to how someone signs in emails a `security-notice`.
- **Rate limits for each endpoint** are in `src/server/auth/auth.ts` (`customRules`): two-factor 10 a minute, passkeys 10 (0374), account deletion 3, linking and unlinking 5, guest sign-in 30 an hour per address (`GUEST_SIGN_INS_PER_HOUR`, unlimited in dev builds; 0201).
- **Guest sessions (0185, 0186):** visitors try the apps as guests (Better Auth's `anonymous` plugin). A guest holds no permissions, `requireUser` refuses them (the apps use `requireAppsUser`), Better Auth refuses them every account change (`GUEST_REFUSED_PATHS`), no email goes to their `.invalid` address, analytics never identifies them, and they never publish anything public. Signing up or in moves their data to the account (`onLinkAccount`, then the signed `guest_claim` cookie); the daily cleanup deletes them after 7 days. See [apps.md](apps.md).

## Recipe: last login method

Not in the base (0131). A Better Auth plugin; add it to `src/server/auth/auth.ts` before `tanstackStartCookies()`, which stays last.

**Last login method** ("you last used Google" on the login page):

```ts
// src/server/auth/auth.ts
import { lastLoginMethod } from "better-auth/plugins";
plugins: [/* … */ lastLoginMethod(), tanstackStartCookies()],

// src/lib/auth-client.ts
import { lastLoginMethodClient } from "better-auth/client/plugins";
plugins: [/* … */ lastLoginMethodClient()],

// login page: "email", "email-otp" or "google"
const last = authClient.getLastUsedLoginMethod();
```

It's a cookie by default, so read it in an effect (the server-rendered page can't know it) and show a small badge that doesn't move the layout. `lastLoginMethod({ storeInDatabase: true })` keeps it on the user row instead: run `pnpm auth:schema` and `pnpm db:generate` for the new column.

## Content

- **Rich text:** sanitized on the server before storing and again before sending (`sanitizeRichText`). Pages render it only through `RichTextContent`, which accepts only the sanitizer's `SafeHtml` type and hands it to React as TrustedHTML. The editor reads its value through `parseInertHtml`, never Tiptap's string parser (0375).
- **Images:**
  - **Uploads:** they go to Cloudinary with a signature the server makes. The signature fixes where the file goes and which formats are allowed.
  - **Verification:** the server checks each asset's format and size through Cloudinary's Admin API before recording it.
  - **Linking:** only your own pending uploads can be linked to a record ([attachments.md](attachments.md)).
- **What is public:** a guest's or a banned account's forms, shared notes and short links answer "not found" (`mayPublish`, 0355). Publishing, from a list or by a save, takes the feature's publish permission (`test-crud:publish`, `portfolio:publish`).
- **JSON-LD** is escaped (`<`, `>` and `&`), so content can't close the script tag.
- **AI (0378):** with `GEMINI_API_KEY`, text and pictures go to Google Gemini's free tier, whose terms let Google use them. The portfolio sends only published content and the visitor's question; Kharcha's receipt and Taskline's task go only when their owner presses the button, whose note names Google Gemini. Each call resolves access first, then a per-caller limit and the app's `AI_DAILY_LIMIT`. The prompts treat the data as data, the model has no tools, and its answer is shown as text or fills fields the person checks before saving.
- **Forms** handled in JavaScript use `method="post"`, so a submit before hydration never puts values (passwords) in the URL (0104).

## Secrets

- **Where:** `.env` holds real secrets and is gitignored. `.env.example` lists names only.
- **Validation:** the server validates its environment at boot and refuses to start with anything missing or malformed. Production also refuses the console email provider.
- **Cron endpoints** need `Authorization: Bearer $CRON_SECRET` (constant-time compare, `defineCron`); without the variable they answer 404.

## Dependencies, secrets and code scanning

`.github/workflows/security.yml` runs on every push and pull request, and weekly (0355):
- **`pnpm audit`:** what ships has no moderate or worse advisory, the tools no high or worse. A fixed version a dependency doesn't ask for yet goes in `pnpm-workspace.yaml`'s `overrides`, with the line dropped once nothing needs it.
- **Dependency review** on a pull request: a new dependency with a moderate advisory fails it.
- **Gitleaks** over the whole history (a secret deleted later is still public), pinned by version and checksum. A finding means rotating the secret first; rewriting history comes second. `.gitleaks.toml` keeps the default rules and skips only the paths that hold made-up values on purpose (tests, the e2e harness's config, stories, `drizzle/shipped.json`'s hashes; 0356), plus the e2e server's made-up keys by their value (`e2e-…-not-for-production`, `lip_e2e_…`; 0430): a real secret never goes there.
- **CodeQL** (`security-extended`) on the TypeScript and the workflows; findings in the repository's Security tab. A real finding is fixed; a false positive is first reshaped so the line says what it means (a `startsWith` instead of a regular expression, one `statSync` instead of `existsSync` then a read), and only a query wrong everywhere in this code goes in `query-filters`, since a filter turns the query off for the whole repository (0424). `.github/codeql/codeql-config.yml` filters two: `js/file-access-to-http` and `js/http-to-file-access`, which flag exactly what the fixture recorders, the tools installer and the API tests do; no server code reads a file to send it or writes fetched data, and code that starts to needs a decision first (0425). Cloudinary upload signatures are SHA-256 (0425).
- **Install policy** (`pnpm-workspace.yaml`, 0423): `minimumReleaseAge: 1440` keeps pnpm from resolving a version less than a day old, and `trustPolicy: no-downgrade` fails an install when a version has weaker publishing evidence (trusted publisher, provenance) than an earlier release of the same package. A false positive goes in `trustPolicyExclude` as an exact version with its reason, after checking who published it (`npm view <pkg>@<version> _npmUser dist.attestations`). Both act when pnpm resolves (adding or updating a dependency), not on a frozen install of the committed lockfile.
- **Actions** are pinned to a commit, with the tag in a comment (Dependabot keeps both), and checkouts keep no token (`persist-credentials: false`).

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **Expired sessions are handled once, globally:** `src/middleware/session-expiry.ts` sends any UNAUTHORIZED server-function answer in the browser to `/login?redirect=…` (0113). Don't add per-call login redirects; FORBIDDEN stays the caller's to show (toast, or the forbidden page via `assertRoutePermission`).
- **Session tokens never go to the browser** (0114): revoke another device with `revokeMySession({ id })`.
- **Auth hardening (0126–0130):** with `AUTH_REQUIRE_ADMIN_2FA=true` an admin without two-factor gets a session with **no permissions** (`twoFactorRequired`), so don't read an empty `permissions` as "not an admin" in that case. Email-code sign-in is refused for two-factor accounts by an `after` hook (`src/server/auth/hooks.ts`); keep it when touching auth hooks. Better Auth's `setPassword` has no path, so the breached-password plugin skips it: `setOwnPassword` checks itself, through `breachCheckOutbound`, so an unreachable Have I Been Pwned answers UPSTREAM_UNAVAILABLE, not a 500 (0401). New auth endpoints get a rate limit in `customRules`. Account deletion goes through `/account/delete?token=…`, never Better Auth's GET callback.
- **Ads loosen the CSP on Marquee's ad pages only** (0301): `frame-src`, `img-src` and `connect-src` take `https:` there, `worker-src 'self'`, and Marquee's paths allow pop-ups (`same-origin-allow-popups`). `script-src` never changes. Keep ads off every other page: their hosts rotate, so a looser policy can't be narrowed to them. Monetag's push worker at `/sw.js` sees the whole site for a visitor who allowed ads ([marquee.md](marquee.md), "Ads").
- **Paraglide reads a path starting with `//` as a host** (0354): keep `collapseLeadingSlashes` first in `src/server.ts`, and resolve every return path with `sameSitePath`, never a check of its first characters (`/.//host` resolves to `//host`). A new Better Auth field that redirects or goes into an emailed link joins `CALLBACK_FIELDS` in `src/server/auth/hooks.ts`.
- **Better Auth's auto sign-in after verification stays off** (0354): it signs in any browser that opens a link. A new plugin endpoint that starts a session from an emailed code or link is either disabled (`src/server/auth/disabled-paths.ts`) or covered by `refuseEmailCodeWithTwoFactor`.
- **URLs to Sentry and PostHog lose their query** (`src/lib/observability/scrub.ts`, 0354): a reset or invitation link's token is in it. A new vendor gets the same scrubbing.
- **A new Better Auth endpoint is off until decided** (0355): `auth-disabled-paths.test.ts` fails on an upgrade that adds one; turn it off (`DISABLED_UNUSED_PATHS`) or add it to the test's open list with a reason. One that emails an address joins `MAIL_PATHS` in `src/server/auth/mail-limit.ts`.
- **A return path is resolved before it is checked** (0355): `sameSitePath` first, then any prefix test on its result; an encoded `%2e%2e` climbs out of a prefix checked on the raw text.
- **A public row joins its owner's `user` row** and asks `mayPublish` (0355), or a banned account keeps publishing.
- **CSP reports** go to `/api/csp-report` (0139). A violation in Sentry means a missing origin in `buildCsp`'s options or a real injection; never loosen `script-src` to silence it.
- **A Trusted Types report** (`require-trusted-types-for`) names the sink as what was blocked; the value's text is dropped (0375). Find the code that writes a string there and give it a policy in `src/lib/trusted-types.ts`; never widen the default policy to a pass-through.
- **Zod and the CSP:** Zod 4 probes eval when a `z.object` is created. Always import `"zod"` (aliased), never `zod/v4` in app code (0086).
