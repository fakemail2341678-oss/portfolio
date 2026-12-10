# Calls from elsewhere, and too many

A server function is an address any page on the internet could post to, with the visitor's cookies attached. Two checks stand between it and a stranger: a call from another site is refused before it reaches any function, and a call made too often is refused by a count in Postgres. Both need to know who is calling, and the client's address is the one part of that a request can lie about.

## Another site's call

<!-- code: src/middleware/csrf.ts -->

`src/start.ts` lists it in `requestMiddleware`, so it runs on every request and refuses before the function's own middleware. A server route (`defineApiRoute`) makes the same check itself for a write that comes from our pages ("A server route").

```quiz pages-not-affected
A link on another site opens one of the app's pages. Does the CSRF middleware refuse it?
- [ ] Yes: the request comes from another site
- [x] No: its filter lets through everything but a server function's call
- [ ] Only when the visitor is signed in

Opening a page changes nothing, and links from elsewhere are how visitors arrive. What could change something is a server function, and a call to one from another site is refused with 403.
```

## Who is calling

A rate limit counts per client, so it needs an address the client can't choose:

<!-- code: src/server/auth/client-ip.ts#trusted -->

The address is then counted as its network (`clientNetwork`): an IPv4 address is one client, an IPv6 one its `/64`, the block one connection is given, or one machine could use a new address for every request. Stored, it is a keyed hash (`clientIpHash`), never the address.

```quiz last-address
Behind Coolify's proxy, `TRUSTED_IP_HEADER` holds `203.0.113.9, 198.51.100.4`. Which address is the client?
- [ ] `203.0.113.9`, the first
- [x] `198.51.100.4`, the last
- [ ] Neither: a list is refused

The proxy adds the address it saw at the end, after whatever the client sent; the first could be anything the client wrote in the header itself.
```

## A count in Postgres

Better Auth limits its own endpoints. For the app's public functions (a contact form, a search, anything that sends email) the recipe is `enforceRateLimit` (recipes.md, "Rate limiting server functions"), a fixed window kept in Better Auth's `rate_limit` table, so every instance of the server shares the count:

<!-- code: src/server/http/rate-limit.ts#consume -->

<!-- code: src/server/http/rate-limit.ts#enforce -->

```quiz one-statement
Click the line that makes two calls at the same moment count as two, never as one.
<!-- code: src/server/http/rate-limit.ts#consume -->
answer: `.onConflictDoUpdate({`

The read and the write are one statement: the insert finds the key taken and updates it, under the row's lock, and returns the new count. A select, then an update, would let two calls both read the old count.
```

The key says what is protected: the client's address for a public form (`trustedClientIp`, never a raw `X-Forwarded-For`), the user's id for a signed-in action, the address an email goes to for a message to someone. Counters nobody used for two days are deleted by the guests' daily job (`pruneRateLimits`).
