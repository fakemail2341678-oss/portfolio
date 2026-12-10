# The environment

The app reads its settings from environment variables, and reads none of them raw: each side has a schema, checked when it starts, so a missing or malformed variable stops the start with its name and what it should be, never its value. This lesson reads the shared half and the client's in `src/lib/env/`; `src/server/env.ts` does the same for the server's variables, and only server code may import it.

## Naming the problem, never the value

<!-- code: src/lib/env/shared.ts -->

## The public variables

<!-- code: src/lib/env/client-schema.ts -->

```quiz vite-prefix
Why must every variable in the client's schema start with `VITE_`?
- [ ] Vite reads no other variables at all
- [x] Vite writes these values into the browser's JavaScript at build time; a variable without the prefix never reaches the browser, so a server secret can't end up there by mistake
- [ ] The prefix marks which variables are optional

Whatever the client reads is public: it is in the bundle anyone can download. The prefix is the line between the two.
```

```quiz dev-routes-production
Click the line that is true when a production deploy would publish the `/dev` pages.
<!-- code: src/lib/env/client-schema.ts -->
answer: `env.VITE_DEV_ROUTES === "true" &&`

`vite.config.ts` and the server's start both check it and refuse: the flag is for the end-to-end harness only, and a production deploy is Vercel's production environment or the Docker image.
```

## One import for the browser

<!-- code: src/lib/env/client.ts -->

`vite.config.ts` calls `createClientEnv` with the variables it loaded, before any code is built, so a bad value fails the build too, not only the page.
