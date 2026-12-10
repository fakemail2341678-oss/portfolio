# Headers and safe redirects

Some of the app's safety is in what it tells the browser. Every page's response carries a Content Security Policy that lets only the page's own scripts run; every response carries headers that close the browser's riskier defaults; and the sign-in pages take a return address only if it stays on the site. This lesson reads the values, in `src/lib/http/`; `src/middleware/security-headers.ts` sends them (security.md).

## The Content Security Policy

<!-- code: src/lib/http/csp.ts -->

```quiz injected-script
An attacker gets a `<script>` tag into a page's HTML. Why doesn't it run?
- [ ] `default-src 'self'` blocks every inline script
- [x] `script-src` allows only scripts carrying this response's nonce, which changes on every request and which the attacker can't know
- [ ] `frame-ancestors 'none'` stops it

The nonce is new for every response, so a tag written into the page has none that matches. `'strict-dynamic'` lets a trusted script load its own chunks, so the app's code splitting still works.
```

## A return path that stays on the site

<!-- code: src/lib/http/redirect.ts -->

```quiz same-origin-check
Click the line that refuses `//evil.example`, a path a browser reads as another host.
<!-- code: src/lib/http/redirect.ts -->
answer: `url.origin !== PROBE_ORIGIN`

Resolved against a made-up origin, `//evil.example` becomes `http://evil.example/`: another origin, refused. A path that resolves to one starting `//` (`/.//evil.example`) is refused on the same line. A backslash never gets this far: the function's first line refuses it.
```

## A page the CDN may keep

<!-- code: src/lib/http/cache-control.ts -->

A recipe (recipes.md, "Caching public pages", tried at `/dev/examples/caching`): only a page that looks the same to every visitor may use it.

## The largest body

<!-- code: src/lib/http/body-limit.ts -->

`src/server/server-options.ts` gives it to the server as `maxRequestBodySize`, so nothing that reads a body gets a larger one; on Vercel the platform's own limit is the same.
