# Answers from another service

Notes for the lesson "Answers from another service": the core's cache of upstream answers and the wait before a call is tried again, then the products' caches, their one door to the catalogue, a cooldown and a token. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

<!-- The LRU cache is shared by Marquee and Chaal (strip-demo's SHARED): its notes go with either, as its lesson section does. -->
<!-- marquee:start -->
<!-- chaal:start -->
## src/server/cache/lru.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server code: a client bundle that imported it would fail the build.

### `import { errorFields, log }`

A refresh that fails in the background has nobody waiting for it, so it is logged.

### `The server's in-process cache of upstream answers`

The doc comment: one cache shape for every product that reads another service, each product with its own instance and its own keys. A key that carries an epoch lets a product purge everything by moving to new keys.

### `type Entry =`

What the map holds per key: the value, the end of its fresh time, the end of its stale time, and its size.

### `How long an answer stays fresh`

A fixed time, or one the answer chooses: a "not found" can be kept shorter than a found.

### `A read's own rules.`

Two options a read may pass.

### `How much room the value takes`

For a cache of texts: the room counts characters, not entries.

### `How long past its TTL it may be served`

The stale window, by default as long as the TTL.

### `export type LruCache = {`

What a product gets: four functions.

### `: fresh from the map; stale`

`read`'s three cases: fresh from the map; stale from the map while it reloads; otherwise awaited from `load`.

### `Whatever the map holds for`

`peek`: the value however old, or null. What a product serves when it may not call upstream at all (a cooldown).

### `what it holds is known to have changed`

`forget`: a write that changes the upstream answer drops the key, and `size` counts entries for the admin's pages.

### `export type LruOptions`

The cache's own limits: how many entries.

### `The room all values together may take`

And how much room, for values with a `sizeOf`.

### `Named in the log line`

Which cache a failed background refresh was in.

### `export function createLruCache({`

Every limit has a default: 2,000 entries, no limit on room, the real clock.

### `max = 2_000,`

The entries kept.

### `maxSize = Number.POSITIVE_INFINITY`

No limit on room unless a cache sets one.

### `now = Date.now,`

The clock, which a test replaces to move time.

### `label = "cache",`

The name for the log.

### `}: LruOptions = {}): LruCache {`

No options at all is allowed.

### `const entries = new Map<string, Entry>();`

The map, in least recently used order: a `Map` iterates its keys in the order they went in, and a read moves its key to the end.

### `const inFlight = new Map`

The loads running now, by key: what makes concurrent readers share one call.

### `let held = 0;`

The room the entries take together.

### `const remove = (key: string) => {`

Drops a key and gives back its room.

### `held -= entries.get(key)`

Its size, or nothing when the key isn't there.

### `const refresh = <T>(`

Loads a key's value, once however many ask, and keeps it.

### `const running = inFlight.get(key);`

A load of this key already running?

### `if (running) return running`

Then this caller waits for that one.

### `const started = load()`

Otherwise this call starts it.

### `.then((value) => {`

Only a value that arrived is kept: a failed load keeps nothing.

### `const ttlMs = typeof ttl`

The TTL, fixed or chosen by the value.

### `const size = options.sizeOf`

The value's room, or nothing.

### `remove(key);`

An older value of the key goes first, so its room is given back and the key goes to the end of the order.

### `entries.set(key, {`

The new entry.

### `freshUntil: now()`

Fresh for the TTL.

### `staleUntil: now()`

Then servable for the stale window, which is the TTL again unless the read says otherwise.

### `held += size;`

Its room counted.

### `for (const oldest of entries.keys()) {`

From the least recently used key on, entries go while the map has too many or takes too much room.

### `if (entries.size <= max`

Within both limits: stop.

### `remove(oldest);`

Otherwise the oldest goes.

### `return value;`

What every waiting reader gets.

### `.finally(() => inFlight.delete(key));`

Whatever the outcome, the load is no longer running: the next reader of a missing key starts a new one.

### `inFlight.set(key, started);`

The running load, for the readers who come while it runs.

### `return started;`

The promise, shared.

### `return {`

The cache's four functions.

### `size: () => entries.size,`

How many entries it holds.

### `forget: remove,`

Dropping a key is `remove`.

### `peek: <T>(key: string) => (entries.has`

The value however old, without touching the order.

### `read: async <T>`

The read every product's cache calls.

### `const entry = entries.get(key);`

What the map holds for the key.

### `if (entry && now() < entry.staleUntil)`

Within its stale time: it can be served.

### `// Reinserted:`

Deleted and set again, the key goes to the end of the order: the most recently used.

### `if (now() >= entry.freshUntil)`

Past its fresh time: a refresh starts in the background.

### `refresh(key, ttlMs, load, options).catch`

Not awaited. If a refresh of the same key is already running, this joins it.

### `log("warn"`

A failed refresh is logged with the key; the stale value is still served, and the next read past its fresh time tries again.

### `return entry.value as T;`

The value, at once, fresh or stale.

### `return refresh(key, ttlMs, load, options);`

Nothing servable: the reader waits for the load.
<!-- chaal:end -->
<!-- marquee:end -->

## src/server/http/outbound.ts#retry
<!-- lines: all -->

### `const DEFAULT_TIMEOUT_MS`

A call's whole time, its retries included, unless the service says otherwise: 8 seconds.

### `const DEFAULT_MAX_BYTES`

The largest answer read: 5 MB.

### `const BACKOFF_MS = 200;`

The first wait when the answer doesn't say how long.

### `// timer:`

The comment the standard asks of every timer: what this one waits for.

### `const defaultSleep`

A wait as a promise. A test passes its own `sleep`, so retries take no time.

### `How long to wait before the next attempt`

What the answer asks for, or a wait that doubles.

### `const retryDelay =`

The answer, which attempt comes next, and the cap.

### `const header = response.headers.get`

`Retry-After`, which a 429 or a 503 may carry.

### `if (header !== null`

Only a header with something in it.

### `const seconds = Number(header);`

Its first form: a number of seconds.

### `const ms = Number.isFinite(seconds)`

Seconds as milliseconds, or its second form, an HTTP date, as the time until then.

### `if (Number.isFinite(ms))`

A value it could read: no less than zero, no more than the cap.

### `return Math.min(BACKOFF_MS`

No usable header: 200 ms, then 400, then 800, up to the cap.

<!-- marquee:start -->
## src/server/marquee/tmdb/cache.ts
<!-- lines: all -->

### `import "@tanstack/react-start/server-only";`

Server code only.

### `import { createLruCache }`

The core's cache, underneath.

### `The server's cache of TMDB answers`

The doc comment: the core's cache with a TTL per class of answer, and keys that carry the catalogue's epoch.

### `const MINUTE = 60_000;`

Units, so the TTLs read as times.

### `export const TMDB_TTL =`

How long each class stays fresh: the configuration a week, a title's details a day, a list an hour, a search ten minutes.

### `export type TmdbCacheClass`

A class is one of those names: a read says which it is.

### `export type TmdbKey = {`

Everything an answer depends on: the path and its parameters, the language, the region, the cap and the epoch.

### `export const tmdbCacheKey =`

The key as text, the same for the same request however its parameters were ordered.

### `JSON.stringify([path`

An array, so no part can run into the next; the parameters sorted by name.

### `export type TmdbCache = {`

What Marquee's services get: a read by key and class, and the size.

### `export function createTmdbCache(`

One per server, made with the services; a test makes its own with a fake clock.

### `const lru = createLruCache(`

The core's cache, labelled for the log.

### `size: lru.size,`

The count, as is.

### `read: (tmdbKey, cacheClass, load) =>`

The key built, the class's TTL looked up, and the core's read does the rest.

## src/server/marquee/catalog/service.ts#read
<!-- lines: all -->

### `Every catalogue read goes through here`

The doc comment: the one place that applies takedowns, the kids' cap and the epoch. CLAUDE.md says the same: Marquee reads TMDB only through this service.

### `export type CatalogServices`

The TMDB client, the cache, and Marquee's controls (settings, takedowns, certificates).

### `What an answer depends on, beside its path.`

The scope: language, region and cap. The cap changes which requests are made and which titles pass, never TMDB's answer to a request.

### `export type CatalogScope`

The page's language, its region and the profile's cap.

### `const TMDB_LOCALE`

The site's two languages as TMDB's.

### `async function read<T>(`

A read: the cache class, the path, the parameters, a mapper from TMDB's answer to Marquee's shape, and how to fill a Nepali answer from an English one.

### `const { cacheEpoch: epoch }`

The epoch from the settings, which are themselves cached briefly.

### `const inLocale =`

One language's answer through the cache.

### `services.cache.read({ path`

The key with `cap: null`: every profile shares the answer.

### `map(await services.tmdb.get(`

On a miss, TMDB in that language, mapped by its schema to the shape the pages use. The mapped value is what is cached, not TMDB's raw answer.

### `if (scope.locale === "en")`

An English page needs one language.

### `const [nepali, english]`

A Nepali page asks for both at once.

### `return fill(nepali, english);`

The Nepali answer, its gaps filled from the English.

## src/server/marquee/catalog/service.ts#details
<!-- lines: all -->

### `A title's details, with its recommendations`

The title page's read.

### `export async function titleDetails(`

The services, the scope, and which title.

### `await refuseBlocked(`

A title the admin took down is NOT_FOUND before TMDB is asked.

### `const details = await read(`

The details through the one read: class `details`, the title's path, the parameters that bring credits and ratings along, the mapper and the Nepali fill.

### `refuseAdult(media, details);`

An adult title is NOT_FOUND: lists leave them out, but TMDB still answers their own address.

### `refuseOverCap(scope, details);`

Over a kids' profile's cap, NOT_FOUND as well.

### `return {`

The details, with the two lists on the page passed through `visible`: takedowns, and the cap, apply to them too.
<!-- marquee:end -->

<!-- chaal:start -->
## src/server/chaal/lichess/client.ts#cooldown
<!-- lines: all -->

### `The next cooldown after a 429`

How long the next wait is.

### `export function nextCooldown(`

The last cooldown of this key, if any, and now.

### `const repeat =`

A repeat: the last cooldown ended less than ten minutes ago.

### `const ms = repeat`

Then twice the last, up to an hour; otherwise a minute.

### `return { until: now + ms, ms };`

When it ends, and its length, for the next doubling.

### `export const waitError`

What a call on a key in cooldown gets: RATE_LIMITED, with the reason the page turns into "Lichess asked us to wait".

## src/server/chaal/lichess/client.ts#call
<!-- lines: all -->

### `One attempt (and the retry of a GET after a 5xx)`

The one function every Lichess call goes through, inside its lane.

### `const call = async (`

The request, the `accept` header, a fresh abort signal per attempt, and three options: this is the retry, a stream, a resource that may be someone else's.

### `const key = cooldownKey(`

The cooldown's key: the public lane's, or a connection's own.

### `const cooldown = await cooldowns.read(key);`

From Postgres, read at most every five seconds, so every instance sees a cooldown another one started.

### `if (cooldown && cooldown.until`

In a cooldown: fail at once, and Lichess isn't asked.

### `const started = now();`

For the call's time.

### `let response: Response;`

The answer, or the failure below.

### `response = await fetcher(`

Through `createOutbound`'s fetch: only Lichess's hosts, no redirects, a cap on the size.

### `} catch (error) {`

No answer at all.

### `note(request, 0, started);`

Counted as status 0, for the admin's health page.

### `throw unavailable(request.endpoint, "request failed"`

UPSTREAM_UNAVAILABLE: the page says Lichess can't be reached.

### `note(request, response.status, started);`

Every answer counted and logged with its endpoint, status, time and lane; never its token.

### `if (response.ok) return response;`

A 2xx: the caller reads it.

### `// Nothing more is read from a refused answer`

Its body is cancelled so its connection is freed.

### `// What isn't the asker's to read`

Lichess says 401 to an anonymous caller and 403 to someone else: for a private resource, both are NOT_FOUND here.

### `if (response.status === 401) {`

A 401 with a token: the token is no good, and `LichessAuthError` tells the connection's service. Without a token: the call needed one.

### `if (response.status === 429) {`

Too many calls: the key's cooldown starts, longer for a repeat, and the call fails as one in cooldown would.

### `if (response.status === 404)`

Not on Lichess: NOT_FOUND.

### `if (response.status >= 500) {`

Lichess failing: a GET is tried once more; anything else, or a second failure, is UPSTREAM_UNAVAILABLE.

### `throw new AppError("BAD_REQUEST"`

Any other status: the request was wrong.

## src/server/chaal/connect/service.ts#token
<!-- lines: all -->

### `is written: not on every call`

At most every five minutes: a write per call would be a write per page.

### `with the user's token, for a feature`

The doc comment: every reason a call with a token is refused, and what a 401 during it does.

### `export async function withToken<T>(`

The services, the user, the feature the call is for, and the work that gets the token.

### `const [row, settings, blocks]`

The connection, Chaal's settings and the blocks, read side by side.

### `requireNoMaintenance(settings);`

Refused while Chaal is in maintenance.

### `requireFeature(settings, feature);`

Refused when the admin turned this feature off.

### `if (!row) throw reconnect(`

No connection: the page offers "Connect".

### `// A block revokes the connection it names`

A user or Lichess account the admin blocked is refused, even with a connection made a moment before the block.

### `const now = clock(deps)();`

The service's clock, so a test can expire a token.

### `if (row.revokedAt`

Revoked, or past its expiry.

### `const missing = missingScopes(`

The scopes this feature needs that the token wasn't granted: the user reconnects to grant them.

### `if (!deps.vault)`

No `CHAAL_TOKEN_KEY` on this server: connecting is off.

### `let token: string;`

The token, in this function only.

### `token = await deps.vault.open(`

Opened for its purpose, `"token"`: a sealed OAuth cookie can't be opened as one.

### `// Sealed with a key that was removed`

A token no key here can open is useless: the connection is marked revoked and the user reconnects.

### `const result = await use(token, row);`

The call that needed it. The token goes no further than `use`.

### `if (!row.lastUsedAt`

When the connection was last used, written at most every five minutes.

### `// What the call did is done`

A failure to note the time is logged, never thrown: the call already happened.

### `return result;`

What `use` returned, never the token.

### `if (error instanceof LichessAuthError) {`

Lichess refused the token during the call: the connection is marked revoked and the refusal logged with the Lichess id.

### `throw error;`

The error goes on to the caller as it was.
<!-- chaal:end -->
