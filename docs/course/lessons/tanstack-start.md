# TanStack Start

TanStack Start is the framework: it renders each page on the server, runs server functions and middleware, and builds the Node server Coolify runs and the functions Vercel runs. Most of what the code takes from it is three things: the line that keeps a file off the client, `createServerFn` and `createMiddleware`. This lesson reads its Vite plugin and what the code imports from it.

## What the code takes from it

<!-- table: imports:@tanstack/react-start -->

- **`import "@tanstack/react-start/server-only"`** heads a file that must never reach the browser: a client bundle that imports it fails the build. It is the package's most imported line.
- **`createServerFn`** is every server function ("Every kind of server call"), and **`createMiddleware`** every guard and the services they hand on.
- **`@tanstack/react-start/server`** is the request's side: its headers, its IP, its cookies. Only server code reads it, through the session and the services.
- **`createStart`** (`src/start.ts`) lists the middleware every request and every server function runs ("A page, from the address to the HTML"); **`createServerEntry`** (`src/server.ts`) and **`StartClient`** (`src/client.tsx`) are the two entries.
- **`createIsomorphicFn`** is one function with a server body and a browser body, for a value both sides read differently (a cookie).

## The plugin

<!-- code: vite.config.ts#start -->

```quiz split
Click the line that keeps code under `src/server` out of the browser's bundle.
<!-- code: vite.config.ts#start -->
answer: `files: [`

`importProtection` refuses a client bundle that imports a file it lists; the server-only import does the same for one file at a time.
```

```quiz spread
A route sets `pendingComponent` through `...withPending(Page)`. What happens?
- [ ] The splitter follows the helper and splits it as usual
- [x] The splitter reads only inline properties, so the pending component stays in the route file, which every page's JavaScript holds
- [ ] The build fails

The comment in the plugin's options says it: route options stay inline object properties. Nothing fails; the page just gets heavier, which the bundle budget then catches.
```

## Where it is documented

The guide on routes and data (routing-data.md) is the reference: loaders, streaming, server functions, errors. "Every kind of server call" reads the functions and middleware line by line.
