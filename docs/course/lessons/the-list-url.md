# The list's URL, parsed

"The URL is the state" showed a feature's `search.ts`: one call to `listSchema` and the feature's filters. This lesson reads what that call rests on, in `src/lib`: the function that builds the contract, the schema of each param, every one forgiving, and the two functions that write and read the URL the way a form without JavaScript does.

## One call makes the contract

<!-- code: src/lib/crud/schema.ts#list -->

The route validates its search with `search`, the server function its input with `input`, and the two differ in one thing: an unknown key.

```quiz strict-input
Why is `search` a `z.object` while `input` is a `z.strictObject`?
- [ ] The router can't validate a strict object
- [x] A link may carry keys the page doesn't know (utm tags), which must still open it; a server function's caller is the app's own code, so an unknown key there is a mistake
- [ ] A strict object is slower, and the URL is parsed on every navigation

A visitor's link from a newsletter adds `utm_source`, and the page must open. The server function is called with the parsed search, so a key it doesn't know means the code is wrong: it answers `VALIDATION`.
```

## Every param, forgiving

<!-- code: src/lib/list/params.ts -->

```quiz forgiving-page
Click the line that keeps a hand-edited `?page=abc` from failing the page.
<!-- code: src/lib/list/params.ts -->
answer: `export const pageParam`

`.catch(1)` turns anything that isn't a page number into the first page. Every param ends the same way, so a stale or edited URL opens the list at its defaults instead of an error page.
```

## The URL as a form writes it

<!-- code: src/lib/list/url.ts -->

`src/router.tsx` gives the router these two functions as its `stringifySearch` and `parseSearch`, so a link the app makes and a form submitted without JavaScript produce the same URL, and the same URL parses to the same search.
