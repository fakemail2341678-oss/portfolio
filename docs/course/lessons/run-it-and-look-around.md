# Run it and look around

Before reading any code, get the repository running on your machine with demo data, sign in to the admin, and learn where each kind of code lives. The rest of the course walks through one feature, Test CRUD, so this lesson ends by opening it.

## Run it

Four commands take a fresh clone to a running app with a database of its own:

1. `pnpm install` installs the packages.
2. `pnpm setup:local` writes `.env` with a fresh secret, compiles the messages and makes a local database.
3. `pnpm db:seed all --password "<a password>"` writes the demo data: the roles, the demo users, 30 Test CRUD items, then each product's own data.
4. `pnpm dev:local` serves the app at `http://localhost:3000` on that local database (PGlite, kept in `.data/pglite`).

If something fails, `pnpm diagnose` checks Node, `.env`, the database and the ports, and prints the fix for each thing that is wrong. `pnpm dev` does the same as `dev:local` on the database `DATABASE_URL` names, `pnpm dev:offline` runs with an in-memory database and every outside service turned off, and `pnpm dev:pg` runs on Postgres 17 in Docker, the version production runs, when you need the real thing.

## What runs at which address

One app serves everything, in English at `/…` and in Nepali at `/ne/…`:

- `/` is the portfolio, the public site.
- `/apps` holds the small apps (Notes, Links, Habits, Forms), open to visitors through guest sessions.
- `/app/taskline`, `/app/marquee`, `/app/chaal` and `/app/kharcha` are the products, each with its own design.
- `/admin` is the admin area, where Test CRUD lives at `/admin/test-crud`.
- `/dev` holds the pages that exist only under `pnpm dev`: the demo, `/dev/examples` (one working page per shared module), `/dev/docs` (the documentation) and this course at `/dev/learn`. A production build answers 404 at every one of them.

On any page, the TanStack devtools' "This page" panel (the button at the bottom right) names the route's file, its feature, what its loader reads, what it checks and its guide, for the page and every layout around it. Open it on `/admin/test-crud` when you reach the module on Test CRUD.

## Where code lives

Every feature is split the same way, by where the code runs and what it may import:

- `src/routes` holds the file routes: one file per page or layout, kept thin (a loader, a search schema, a head, one component).
- `src/features/<name>` holds one feature's code for the browser and its shared schemas: components, Query options, the URL contract.
- `src/functions` holds the server functions, the only door from the browser into the server.
- `src/server` holds the code that runs only on the server: each module's service (its rules) and repository (its SQL), the database schema, the HTTP plumbing.
- `src/components`, `src/hooks` and `src/lib` hold the shared kit, which never imports a feature.
- `messages/` holds every string in English and Nepali, `drizzle/` the migrations, `tests/` and `e2e/` the tests.

`pnpm standard` checks that every file sits where its kind belongs and is named the one way; any deviation fails it. The full map is the documentation's "File structure" lesson.

## Why Test CRUD

Test CRUD is a list of items with a title, a slug, a body, a price, tags and images, an admin list with filters, a form that saves optimistically, and a public page. It does nothing useful on purpose: it is the reference every feature copies, and `pnpm new:feature` generates new features from templates shaped like it. Sign in with a demo admin, open `/admin/test-crud`, change a filter, edit an item, then come back for the next lesson, which follows that page load from the address bar to the HTML.
