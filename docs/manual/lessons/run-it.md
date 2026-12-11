# Run it

From a fresh clone to the app running on your machine, with a local database and the demo data.

1. `pnpm install`, then `pnpm setup:local`: it writes `.env` with a fresh secret, compiles the messages and makes a local database.
2. `pnpm dev:local` serves the app at `http://localhost:3000` on a local PGlite database kept in `.data/pglite` (`pnpm dev` uses `DATABASE_URL` from `.env`, `pnpm dev:offline` an in-memory database with every outside service off, `pnpm dev:pg` Postgres 17 in Docker).
3. `pnpm diagnose` checks Node, `.env`, the database and the ports, and prints the fix for what fails.
4. Open `/dev` for the demo, `/dev/examples` for one working page per module, `/admin` for the admin (`pnpm db:seed all` writes the demo accounts).
5. On any page, the TanStack devtools' "This page" panel (the button at the bottom right) names the route's file, its feature, what its loader reads, what it checks and its guide, for the page and each layout around it.

In a GitHub Codespace or VS Code's dev container (`.devcontainer/devcontainer.json`: Node 24, pnpm, Docker inside for `dev:pg`, `node_modules` in a volume), step 1 has already run when the container opens; in a Codespace, `setup:local` also points `VITE_SITE_URL` and `BETTER_AUTH_URL` at the forwarded port 3000.

The `/dev` pages exist only under `pnpm dev` (and in the e2e harness's build): a production build answers 404 there.
