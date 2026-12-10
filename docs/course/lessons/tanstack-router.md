# TanStack Router

The router turns `src/routes` into typed routes: every link, search param and loader is checked by TypeScript. It is the most imported package after React. This lesson reads the router's options, one request's router, and what the code takes from it.

## What the code takes from it

<!-- table: imports:@tanstack/react-router -->

- **`createFileRoute`** is every route file, **`Link`** every link: both typed, so a link to a page that isn't there fails the type check.
- **`getRouteApi`** reads a route's search, params and loader data from a component without importing the route file: the components live in `src/features`, the routes stay thin.
- **`notFound`** and **`redirect`** are thrown from a loader or `beforeLoad`; the router answers them with the 404 page or the new address.
- **`stripSearchParams`** keeps a list's default values out of the URL ("The URL is the state").
- **`createRouter`, `createMemoryHistory` and `RouterProvider`** are the tests' and stories': a router in memory around one component.

## One router per request

<!-- code: src/router.tsx#router -->

<!-- table: imports:@tanstack/react-router-ssr-query -->

```quiz module-level
Why is the router, with its Query cache, made inside `getRouter()` rather than once in the module?
- [ ] So the tests can replace it
- [x] On the server the module is loaded once for every request: one shared cache would let one visitor's data render on another's page
- [ ] Because the route tree is generated after the module loads

The comment at the top of `getRouter` says so; the cache and the preferences store are made per request for the same reason.
```

```quiz preload
Click the line that makes a link start loading its page before it is clicked.
<!-- code: src/router.tsx#router -->
answer: `defaultPreload: "intent",`

On hover or focus, the link runs the page's loader; Query keeps what it fetched, so the click finds it fresh.
```

## Where it is documented

routing-data.md and search-filters-masking.md: the routes, their search, route masking (a dialog's URL over the page beneath it).
