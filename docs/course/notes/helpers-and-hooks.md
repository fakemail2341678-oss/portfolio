# Shared libraries: small helpers and hooks

Notes for the module "Shared libraries and hooks", its last lesson: class names, slugs, the version an edit started from, order keys, and the hooks that keep the first render the server's. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/utils.ts
<!-- lines: all -->

### `import type { ClassValue } from "clsx";`

`clsx` joins class names, `tailwind-merge` resolves Tailwind's conflicting ones.

### `tailwind-merge with Graphite's type scale`

Out of the box it can't tell that `text-title` is a size and `text-muted-foreground` a colour, both custom, and would keep only the last.

### `const twMerge = extendTailwindMerge({`

The type scale's names, registered as font sizes.

### `Joins class names and merges`

`cn("px-2", isActive && "bg-accent", className)`: falsy parts dropped, and a caller's `px-4` wins over the component's `px-2`.

## src/lib/slug.ts
<!-- lines: all -->

### `URL slugs: lowercase ASCII words`

What a slug may be: lowercase letters and digits, words joined by one hyphen.

### `The longest slug`

80 characters.

### `Lowercase ASCII slug from a title`

A title to a slug. A Nepali title gives `""`: the form then asks for one.

### `.normalize("NFKD")`

Accents split from their letters, then removed: "é" becomes "e".

### `.toLowerCase()`

Lowercase, every run of anything else one hyphen.

### `.replace(/^-+|-+$/g, "")`

No hyphen at either end.

### `.slice(0, max)`

At most `max` characters, and no hyphen the cut left at the end.

## src/lib/concurrency.ts
<!-- lines: all -->

### `Optimistic concurrency (decision 0122):`

An edit sends the `updatedAt` it started from; the repository writes only while the row still has it, and otherwise refuses. The form then says the row changed, with a way to reload it.

### `import { z } from "zod";`

Zod, and the error class.

### `an edit started from (what toISOString()`

The version: the ISO timestamp the client was sent.

### `The row changed (or was edited elsewhere)`

The refusal: a `CONFLICT` whose reason is `stale`, so the client can tell it from other conflicts.

### `Whether an error says the row changed`

What the form checks to show its "changed by someone else" alert.

## src/lib/fractional-index.ts
<!-- lines: all -->

### `import { generateNKeysBetween`

The package's two functions; its single one renamed, since this file exports a checked one by that name.

### `Fractional indexing (decision 0188):`

An order key is a string, and there is always another between two: a move writes one row. Keys compare by code unit, in JavaScript and in Postgres (`COLLATE "C"`), never by a locale's rules.

### `The algorithm is David Greenspan's`

The package does the maths; this file adds what a server accepts and what a move does when two tabs crossed.

### `generateKeyBetween(null, null)`

The first key, one after the last, one between two.

### `Longest key accepted from a client`

A key grows about a character each time a gap is halved; 64 is far more than real use.

### `A head letter, then base-62 digits.`

The characters a key may hold.

### `is a well-formed order key`

What a server checks before storing a key a client sent.

### `if (value.length > MAX_ORDER_KEY_LENGTH) return false;`

Too long.

### `try {`

The package can make a key after any well-formed key, and throws on any other:

### `generateKeyBetween(value, null);`

so trying is the test.

### `} catch {`

It threw: not a key.

### `What the package leaves to its caller.`

The package reads a key's structure, not its characters, and swaps crossed neighbours without a word; here both are errors.

### `const checkNeighbours =`

Given the two neighbours,

### `for (const key of [a, b]) {`

each present one must be made of the allowed characters,

### `if (a !== null && b !== null && a >= b) throw`

and the first must sort before the second.

### `A key that sorts after`

`null` leaves a side open; neighbours out of order or malformed throw.

### `export function generateKeyBetween(`

A key between two, after the check.

### `keys in order between`

Several in a row, for seeded rows.

### `Code-unit order for order keys`

The comparison, written out so a reader knows it isn't a locale's.

### `The key for an item placed between two neighbours`

What a drag and drop calls. Two tabs moving at once can leave neighbours equal or crossed: then the key goes after the first, and the move still succeeds.

### `export function keyBetweenNeighbours(`

Either neighbour may be missing.

### `const a = before ?? null;`

Missing is open on that side.

### `if (a !== null && b !== null && a >= b) return`

Crossed: after the first.

### `return generateKeyBetween(a, b);`

Otherwise between the two.

## src/hooks/use-media-query.ts
<!-- lines: all -->

### `import { useSyncExternalStore } from "react";`

React's hook for a value that lives outside React.

### `Whether a CSS media query matches`

`useMediaQuery("(min-width: 768px)")`.

### `The server and hydration render`

The server knows no screen, so it and the first browser render use `serverValue`; the real answer follows. For what appears on interaction only: deciding the first paint this way would draw the page twice. Layout is CSS's.

### `export function useMediaQuery(`

The query, and what the server assumes.

### `(onChange) => {`

Subscribe: the media query list tells React when the answer changes, and stops when the component goes.

### `() => window.matchMedia(query).matches,`

The browser's answer.

### `() => serverValue,`

The server's, used during hydration too.

## src/hooks/use-minute-clock.ts
<!-- lines: all -->

### `import { useSyncExternalStore }`

The same hook, for a clock.

### `One clock for the whole page`

A minute is the smallest step anyone reads ("5 minutes ago"), and one timer serves every reader.

### `const MINUTE = 60_000;`

A minute in milliseconds.

### `let now = 0;`

The time every reader sees.

### `const listeners = new Set`

The readers.

### `let timer:`

The one timer, while anyone reads.

### `const subscribe = (listener: () => void) => {`

A reader joins.

### `if (!timer) {`

The first one starts the timer:

### `// timer: the clock:`

the comment the standard asks of a timer, saying why there is one.

### `timer = setInterval(() => {`

Each minute, the new time, and every reader told.

### `return () => {`

A reader leaves.

### `listeners.delete(listener);`

Removed.

### `if (listeners.size === 0 && timer) {`

The last one stops the timer.

### `const clientNow = () => {`

The snapshot React reads.

### `// Rounded to the minute`

The same value for a minute: React compares snapshots, and a new number on every read would render forever.

### `The current time in milliseconds, hydration-safe:`

The server and the first browser render use `renderedAt`, when the data was read, so both print the same; after hydration the browser's clock, each minute.

### `export function useMinuteClock(`

When the page's data was read.

### `return useSyncExternalStore(subscribe, clientNow`

The shared clock, and `renderedAt` for the server.

## src/hooks/use-return-focus.ts
<!-- lines: all -->

### `import { useRef } from "react";`

A ref, to remember an element.

### `type AutoFocusEvent = Event;`

Radix's focus events are plain events.

### `Focus goes back where it was when an overlay closes`

Radix returns focus to an overlay's trigger; one opened by a shortcut or by code has none, so focus fell to the page and the next Tab started at the top. Spread on a Radix `Content`; the caller's handlers still run.

### `<DialogPrimitive.Content`

How a component uses it.

### `export function useReturnFocus({`

The caller's own two handlers,

### `}: {`

both optional.

### `const returnTo = useRef`

Where to go back to.

### `return {`

The two handlers to spread.

### `onOpenAutoFocus: (event: AutoFocusEvent) => {`

When it opens:

### `const active = document.activeElement;`

the element that had focus, unless that was the page itself; then the caller's handler.

### `onCloseAutoFocus: (event: AutoFocusEvent) => {`

When it closes: the caller's handler first.

### `const to = returnTo.current;`

The element, and forget it.

### `// Without an element to go back to`

Nothing to go back to (Safari doesn't focus a clicked button), or the caller already decided, or the element is gone: Radix's default, the trigger.

### `event.preventDefault();`

Otherwise Radix's default is stopped and focus goes back where it was.

## src/hooks/use-return-to.ts
<!-- lines: all -->

### `import { useLocation }`

The router's location.

### `Where a "Log in" or "Sign up" link brings`

The page's path and query without its hash: the server never sees the hash, so a link that kept it would differ between the server's HTML and the browser's.

### `export function useReturnTo(): string {`

The address to come back to.

### `return useLocation({`

Selected, so the component renders again only when it changes.
