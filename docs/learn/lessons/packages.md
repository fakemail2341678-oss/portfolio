# The packages we use and why

The libraries this repository is built on, and what each one does here.

| Package | For |
| --- | --- |
| TanStack Start and Router | Server rendering, file routes, server functions, typed search params |
| TanStack Query | Server data, cached and dehydrated into the page |
| TanStack DB | Optimistic writes over a list's rows |
| TanStack Form | Forms, validated by the same Zod schemas as the server |
| TanStack Store | UI preferences |
| TanStack Pacer | Debounce, throttle, queues: no hand-written timers (`// timer: <reason>` otherwise) |
| TanStack Hotkeys | Every shortcut, registered with a name so the shortcuts dialog lists it |
| Drizzle and Postgres (Neon; PGlite in tests and `dev:local`) | Tables, migrations, queries |
| Better Auth | Sign-in, sessions, two-factor |
| Zod | Every input, on both sides |
| Paraglide | Messages, compiled per message so a page ships only its own |
| Tailwind and shadcn/ui | Styles and the base components under the kit |

The versions and the services are in `docs/guides/architecture.md`; `/dev/stack` lists them.

## Every package

Every package of `package.json`, read from it: its version range, whether it is a dependency or a dev dependency, and what it is for here. A new package needs its line in `scripts/learn/packages.ts` (`PACKAGE_USES`), or the Learn page's test fails.

<!-- table: packages -->
