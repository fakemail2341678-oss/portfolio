# Small helpers and hooks

The last of the shared code: helpers every part of the app calls, and the hooks that keep the server's HTML and the browser's first render the same while still following the browser afterwards. Each is short; each has a reason it exists, which is what this lesson is about.

## Class names

<!-- code: src/lib/utils.ts -->

## Slugs

<!-- code: src/lib/slug.ts -->

## The version an edit started from

<!-- code: src/lib/concurrency.ts -->

## Order keys

<!-- code: src/lib/fractional-index.ts -->

```quiz order-key-write
A list of 500 items is reordered by moving the last item to the top. How many rows does the move write?
- [x] One: the moved item gets a key before the first item's
- [ ] 500: every position shifts by one
- [ ] Two: the moved item and the one it swapped with

Between any two keys there is always another, so a move changes only the moved item's key. Numbered positions would renumber the whole list.
```

## The browser's answer, after hydration

<!-- code: src/hooks/use-media-query.ts -->

## One clock for the page

<!-- code: src/hooks/use-minute-clock.ts -->

```quiz clock-server
Click the line that makes the server and the browser's first render print the same time.
<!-- code: src/hooks/use-minute-clock.ts -->
answer: `() => renderedAt`

`useSyncExternalStore`'s third argument is the server's snapshot, used during hydration too. `renderedAt` is when the data was read, which the server's HTML used; the browser's clock takes over after.
```

## Focus goes back where it was

<!-- code: src/hooks/use-return-focus.ts -->

## Back to this page

<!-- code: src/hooks/use-return-to.ts -->
