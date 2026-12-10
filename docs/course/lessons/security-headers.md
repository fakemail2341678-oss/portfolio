# Headers on every page

Every answer leaves with headers that tell the browser what it may do with it, and every HTML page with a Content-Security-Policy made for that one request: which scripts may run, where the page may connect, what may frame it. This lesson reads the middleware that writes the policy; the policy's text, `buildCsp`, was read in "Headers and safe redirects".

## Two kinds of header

The headers that are the same on every answer (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, `Cross-Origin-Opener-Policy`) are `STATIC_SECURITY_HEADERS` in `src/lib/http/csp.ts`, set by Nitro's `routeRules` in `vite.config.ts`: a static file gets them without running any of the app.

The policy can't be static. Its scripts are allowed by a nonce, a random value the page's own `<script>` tags carry and an injected one can't guess, so it must be new for every request. It is the job of a request middleware, `src/middleware/security-headers.ts`, which `src/start.ts` runs for every request ("A page, from the address to the HTML").

## A nonce per request

<!-- code: src/middleware/security-headers.ts#nonce -->

## The middleware

<!-- code: src/middleware/security-headers.ts#middleware -->

```quiz nonce-to-the-page
Click the line that hands the nonce to the rest of the request, so the router can put it on the page's scripts.
<!-- code: src/middleware/security-headers.ts#middleware -->
answer: `const result = await next(`

`next` runs everything after this middleware, the page's render included, with `context.nonce` set. `src/router.tsx` passes it to Start's `ssr.nonce`, which writes it on every inline script it renders; the header written afterwards names the same value.
```

## The header

What a section's pages add (a worker of their own, a service they connect to) goes into `section`, and the policy is built once from the base and the section:

<!-- code: src/middleware/security-headers.ts#headers -->

```quiz dev-has-no-csp
Why does `pnpm dev` send no Content-Security-Policy?
- [ ] The policy needs a production database
- [x] Vite's dev server and the devtools inject inline scripts without the nonce, so the policy would block them
- [ ] Browsers ignore the policy on localhost

That is why CSP, layout-shift and SEO checks run on a production build (`pnpm build`, then `pnpm start`), and why the e2e suite, which runs one, fails on a violation.
```

## When a page breaks the policy

The browser reports it to `/api/csp-report`, which logs a `csp violation` line and sends Sentry a warning grouped by directive and blocked resource. A new third-party origin that shows up there goes into `buildCsp`'s options for the pages that need it; `script-src` is never loosened to silence a report (security.md, "Headers and CSP").
