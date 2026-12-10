# Zod and the environment

Zod 4 checks every input, in the browser and on the server, from one schema per feature. The code takes almost nothing from it but `z`, and that is the point: one import, one way to write a schema. The environment's schema is Zod too, through `@t3-oss/env-core`. This lesson shows the two packages' tables and the one file that configures Zod for every other.

## Zod: one name

<!-- table: imports:zod -->

`z` comes from `zod` in every file but one: `src/lib/zod.ts` imports `zod/v4`, turns the jitless mode on and re-exports it all, and a Vite alias makes every `import … from "zod"` (the app's and its libraries') resolve to that file ("Validation in both languages"). Jitless, because Zod otherwise compiles object schemas with `new Function`, which the Content-Security-Policy forbids.

```quiz zod-import
A new file needs Zod. Which import is right?
- [x] `import { z } from "zod";`
- [ ] `import { z } from "zod/v4";`
- [ ] `import { z } from "@/lib/zod";`

The alias sends `zod` to `src/lib/zod.ts`, configured before any schema exists. `zod/v4` would skip the configuration; importing the file by its path is what its own comment says never to do. CLAUDE.md's MUST 7 and NEVER 8 say the same.
```

## A schema for each use

- **A server function's input** is `z.strictObject`: a key the schema doesn't name is refused, not ignored.
- **A URL's search** is `z.object` and never strict: links carry `utm_` tags, and a strict schema would answer them with an error.
- **A form** validates with the feature's schema, through `formOptions` ("The form kit"), so the browser and the server refuse the same values.

## The environment

<!-- table: imports:@t3-oss/env-core -->

`createEnv` checks the environment's variables against their schemas when the server starts: one for the server's secrets (`src/server/env.ts`), one for what the browser may see, each `VITE_` variable ("The environment"). A missing or malformed variable stops the server with its name, instead of failing later on the first request that reads it.

```quiz env-where
Where does a new secret, an API key read only by the server, get its schema?
- [ ] In the browser's schema, so both sides can check it
- [x] In `src/server/env.ts`, without the `VITE_` prefix
- [ ] Nowhere: read `process.env` where it is used

Only `VITE_` variables reach the browser's bundle; a secret must never have the prefix. Reading `process.env` directly skips the check at start.
```
