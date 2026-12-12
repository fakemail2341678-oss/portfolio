# Answers from another service

A product built on someone else's API (a film catalogue, a chess server) has two problems a feature on its own database doesn't: the other service is slow and far, and it decides how often it will answer. The core gives every such product a cache that serves an old answer while it fetches a new one and asks once for everyone waiting, and its calls out wait as long as the other side asks before trying again. This lesson reads both, then how two products build on them: what they cache and for how long, the one door every read goes through, a cooldown when the other side says "too many", and a user's token opened only for the call that needs it.

<!-- The LRU cache is shared by Marquee and Chaal (strip-demo's SHARED): the section goes with either. -->
<!-- marquee:start -->
<!-- chaal:start -->
## A cache that answers at once

The cache lives in the server's memory, one per service:

<!-- code: src/server/cache/lru.ts -->

Three things make it more than a map. An answer past its TTL is still served for a second TTL while a refresh runs in the background, so a page never waits for a refresh it doesn't need. Readers of a key that is being loaded share the one load (`inFlight`), so a burst of renders makes one call, not a hundred. And the oldest entries go first once the map is full, because a `Map` keeps the order its keys went in and a read puts its key back at the end.

```quiz one-load
Ten renders read the same key at the same moment, and the map has nothing for it. How many times does `load` run?
- [ ] Ten: each reader loads its own
- [x] Once: the first reader's promise is kept in `inFlight`, and the other nine get it
- [ ] None: the readers get null until a background load fills the map

`refresh` looks in `inFlight` first and returns the promise already running. The key leaves `inFlight` when the load settles, whatever its outcome.
```

```quiz stale-read
An entry was loaded with a TTL of 60 s and no `staleMs`. A reader asks for it 90 s later. What does it get?
- [ ] It waits for a fresh load: the TTL has passed
- [x] The old value at once, while a load refreshes it in the background
- [ ] An error: the entry is stale

The entry is past `freshUntil` (60 s) but before `staleUntil` (120 s): `read` returns it and starts `refresh` without awaiting it. Only past `staleUntil` does a reader wait.
```

```quiz failed-load
Click the line that lets the next reader try again after a load failed.
<!-- code: src/server/cache/lru.ts -->
answer: `.finally(() => inFlight.delete(key));`

A failed load never reaches `.then`, so nothing is kept in the map. `.finally` takes the failed promise out of `inFlight`, so the next reader starts a new load instead of getting the old failure.
```
<!-- chaal:end -->
<!-- marquee:end -->

## Waiting as long as the other side asks

A call out goes through `createOutbound` ("A call out to another service" read it whole). When a GET is answered 429 or 5xx, it is tried again after a wait:

<!-- code: src/server/http/outbound.ts#retry -->

The answer's `Retry-After` decides the wait when it has one, in seconds or as a date; otherwise the wait doubles from 200 ms. Either way it is capped, and `createOutbound` tries again only when the wait ends before the call's deadline: a page is waiting for it.

```quiz retry-after-past
A 503 answers with a `Retry-After` date that has already passed. How long does `retryDelay` wait?
- [ ] The backoff, 200 ms: a date in the past is ignored
- [x] 0 ms: the date gives a negative wait, and `Math.max(ms, 0)` makes it none
- [ ] The cap: a date it can't use means the longest wait

`Date.parse(header) - Date.now()` is below zero, which is still a finite number, so the header's answer is used, raised to zero.
```

<!-- marquee:start -->
## Marquee: what to keep, and for how long

Marquee's catalogue is TMDB's. Its cache is the core's, with a TTL for each class of answer and a key that says everything the answer depends on:

<!-- code: src/server/marquee/tmdb/cache.ts -->

A film's details change rarely and are kept a day; a search is kept ten minutes. The key carries the catalogue's epoch, a number in Marquee's settings: when the admin wants every answer read again, they bump it, and no key in the map is asked for again; the old entries fall out as the least recently used.

```quiz epoch-purge
The admin bumps the catalogue epoch. What happens to the entries already in the cache?
- [ ] They are deleted at once, every one
- [x] Nothing at first: no read asks for their keys again, so they fall out as the least recently used
- [ ] They are served once more and then dropped

The epoch is part of every key. After the bump, each read builds a key the map has never seen and loads it; the old entries stay until newer ones push them out.
```

## Marquee: one door for every read

Every page reads the catalogue through one service, the only place that applies the admin's takedowns and a kids' profile's cap (decision 0240), so no page can forget them:

<!-- code: src/server/marquee/catalog/service.ts#read -->

The Nepali page asks TMDB in both languages and fills what has no Nepali text from the English answer, each language cached on its own. A kids' profile's cap changes which titles pass, never what TMDB answers for a request, so it isn't in the key, and a kids' page shares the cache with everyone else's.

```quiz fill-english
Click the line that gives a Nepali page TMDB's English text where it has no Nepali.
<!-- code: src/server/marquee/catalog/service.ts#read -->
answer: `return fill(nepali, english);`

Both languages are read side by side, each through the cache, and the read's own `fill` (each kind of answer has one) takes the Nepali and fills its gaps from the English.
```

A title's page shows how the refusals come before and after the read:

<!-- code: src/server/marquee/catalog/service.ts#details -->

```quiz blocked-title
The admin took a title down. A visitor opens its page. What happens?
- [ ] TMDB is asked, and the page shows a notice that the title was taken down
- [x] NOT_FOUND, before TMDB is asked: a blocked title is the same as one that doesn't exist
- [ ] The page shows it from the cache until the entry expires

`refuseBlocked` runs first and throws NOT_FOUND. A blocked title also leaves every list the page shows through `visible`, the recommendations and similar titles included.
```
<!-- marquee:end -->

<!-- chaal:start -->
## Chaal: a cooldown instead of a retry

Lichess asks clients that get a 429 to wait a full minute before calling again. Chaal's client takes its hosts and size cap from `createOutbound` but sets its retries and its timeout to zero: its timeouts depend on the kind of call, and a 429 starts a cooldown that every instance of the server sees, stored in Postgres (`src/server/chaal/lichess/cooldown.ts`):

<!-- code: src/server/chaal/lichess/client.ts#cooldown -->

```quiz cooldown-doubles
A 429 starts a one-minute cooldown. Five minutes after it ended, Lichess answers 429 again. How long is the new cooldown?
- [ ] One minute, as every first one
- [x] Two minutes: a 429 within ten minutes of the last cooldown's end doubles it
- [ ] An hour: a second 429 jumps to the most

`nextCooldown` sees the last cooldown ended less than `REPEAT_WINDOW_MS` ago and doubles its length, up to an hour.
```

Every call checks the cooldown of its lane first, and turns each status into what the page should say:

<!-- code: src/server/chaal/lichess/client.ts#call -->

```quiz outbound-retries-zero
Why does Chaal's client pass `retries: 0` and `timeoutMs: 0` to `createOutbound`?
- [ ] Lichess forbids retries
- [x] The client does both itself: a timeout per kind of call, one retry of a GET after a 5xx, and a cooldown, not a retry, after a 429
- [ ] Streams can't have a timeout, and every Lichess call is a stream

What it keeps from `createOutbound` are the three hosts (nothing else can be called) and the cap on an answer's size. A retry after a 429 would only earn a longer wait.
```

## Chaal: a token opened only for its call

A user who connects their Lichess account gives Chaal a token that can play for them. It is stored sealed (AES-256-GCM through WebCrypto, with `CHAAL_TOKEN_KEY`, decision 0256) and opened in one place, around the call that needs it:

<!-- code: src/server/chaal/connect/service.ts#token -->

The token exists as text only inside `use`, never in a return value, never in a log line. Every refusal before it is "Reconnect" with its reason, and a 401 from Lichess during the call marks the connection revoked, so the next page offers the same.

```quiz token-revoked
Click the line that marks a connection revoked when Lichess refuses its token during a call.
<!-- code: src/server/chaal/connect/service.ts#token -->
answer: `if (error instanceof LichessAuthError) {`

The client throws `LichessAuthError` for a 401 on a call that carried a token. `withToken` catches it, marks the row revoked, logs the Lichess id (never the token) and throws it on.
```
<!-- chaal:end -->

## Checked by tests

`tests/unit/lru-cache.test.ts` checks the cache: fresh, then stale while it refreshes, then a wait for a reload; one call for concurrent readers; the least recently used going first, by count and by size; and no value kept from a failed load. `tests/unit/outbound.test.ts` checks the calls out, their retries and waits among them.

`tests/unit/marquee-tmdb.test.ts` checks the TMDB client and its cache; `tests/server/marquee-catalog.test.ts` checks the catalogue's reads with takedowns and a kids' cap. <!-- @marquee -->

`tests/unit/chaal-lichess.test.ts` checks the client's lanes, cooldowns and statuses; `tests/server/chaal-connect.test.ts` checks the connection, its sealed token and `withToken`'s refusals. <!-- @chaal -->
