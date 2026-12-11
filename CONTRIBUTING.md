# Contributing

Thanks for looking. This file is the short way in; [CLAUDE.md](CLAUDE.md) is the long one (the rules every change keeps), and [docs/guides/](docs/guides/) has a guide per area.

## Set up

1. **On Windows, clone to a short path**, about 90 characters at most (`C:\dev\portfolio`). pnpm's nested `node_modules/.pnpm` folders add about 170 characters, and past about 260 in total Node misreads ES modules: tests and builds fail with `ERR_REQUIRE_CYCLE_MODULE` (decision 0029).
2. **Node 24 and pnpm 10:** `.nvmrc` has the Node version; `corepack enable` picks up the pnpm pinned in `package.json`.
3. `pnpm install`, then **`pnpm diagnose` first** whenever something doesn't start: it checks Node, `.env`, the database and its migrations, and the ports, and prints the fix.
4. `pnpm setup:local` writes `.env` with a generated secret, compiles the messages and creates a local database with an admin and demo data. `pnpm dev:local` runs the app on it at http://localhost:3000, with no outside service needed (`pnpm dev:offline` keeps everything in memory).
5. **Or skip steps 1 to 4 in a dev container:** open the repository in a GitHub Codespace, or in VS Code with "Dev Containers: Reopen in Container". `.devcontainer/` brings Node 24, pnpm and Docker (for `pnpm dev:pg`), runs `pnpm install` and `pnpm setup:local`, and forwards port 3000. In a Codespace, `setup:local` points the site URLs in `.env` at the forwarded address, so signing in works.

## Make a change

- **Read the guide for the area first**, and its "Pitfalls already solved". **Test CRUD** (`src/features/test-crud`) shows the one way to build a feature; `pnpm new:feature` generates one in that shape ([crud.md](docs/guides/crud.md)).
- **Follow the standard** ([conventions.md](docs/guides/conventions.md)): `pnpm standard` checks the folders, names and patterns in two seconds, and any deviation fails.
- **Both languages:** every string a person sees goes in `messages/en.json` and `messages/ne.json`. `pnpm i18n:translate` drafts missing Nepali; read what it wrote.
- **A schema change needs a migration:** `pnpm db:generate --name <layer>_<what>`, then `pnpm db:lint --ship` (never edit one that has shipped).
- **Docs move with the code:** update the area's guide in the same change, and add a decision at the bottom of the newest file in [docs/decisions/](docs/decisions/README.md) for any choice that isn't obvious, then `pnpm docs:index`.

## Check it

`pnpm gates` runs every gate (typecheck, Biome, knip, the unit, component and server tests, Storybook, the e2e flows and the browser review, the builds, the messages and the bundle budget), narrowed to what changed. It must be green with no warnings. Never skip a gate or weaken a test to pass one: fix the code. [testing.md](docs/guides/testing.md) explains each suite and what to do when one fails.

## Send it

- **One change per pull request**, with commits in the repository's style: `feat(kharcha): …`, `fix(taskline): …`, `docs: …`, `test(pwa): …`.
- **Fill in the template:** what changed and why, the decision it adds (if any), and what you ran.
- **Bugs and ideas** go in an issue (the forms ask for what is needed). **A security problem never goes in an issue:** report it privately through the repository's Security tab ("Report a vulnerability").

By contributing, you agree that your work is licensed under the [MIT License](LICENSE).
