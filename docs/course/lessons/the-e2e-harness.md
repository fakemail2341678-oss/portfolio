# The harness the browser meets

Every test in the browser runs against the app as it ships: a production build, its own server, a database made for the run, and stand-ins for every outside service. `pnpm test:e2e` asks Playwright for it, Playwright starts `e2e/harness/server.ts`, and the harness builds and serves. This lesson reads Playwright's config, how the harness starts, and how it stops.

## The suite's settings

<!-- code: playwright.config.ts#suite -->

```quiz reuse-locally
You changed a component and ran `pnpm test:e2e` again while the last run's server still answers on port 3100. What does the run test?
- [ ] Your change: Playwright always starts a fresh server
- [x] The old build: locally `reuseExistingServer` takes the server on the port as it is; `pnpm gates` restarts a stale one, or stop it with `pnpm gates:clean`
- [ ] Nothing: the run fails because the port is taken

On CI it is never reused. Locally a second run starts at once, which is why the gates runner checks the server's build against the source.
```

## The server it starts

Playwright runs one command before the first test, and waits for the server to answer:

<!-- code: playwright.config.ts#server -->

The harness, in order: the ports, the build, the database.

<!-- code: e2e/harness/server.ts#start -->

Then it serves its own controls on the harness port (a fake Resend that keeps every email, rate limits reset, faults, seeded ids) and starts `.output/server/index.mjs` with only the settings it names: no `.env` reaches the server under test, and each outside service's address points at the harness's stand-in for it.

```quiz emptied-first
Click the line that refuses a real Postgres whose name doesn't say it is for tests.
<!-- code: e2e/harness/server.ts#start -->
answer: `if (!/e2e|test/i.test(name)) {`

The harness empties the database it is given before it migrates and seeds it. Pointing `E2E_DATABASE_URL` at the dev database by mistake would wipe it; the name check stops that before anything runs.
```

## Stopping cleanly

<!-- code: e2e/harness/server.ts#stop -->

## Writing one

- **A new setting for the server under test** goes in the harness's `env`, never in `.env`: the server sees nothing else. A public one (`VITE_…`) goes in `E2E_PUBLIC_ENV` in `e2e/harness/config.ts`, so changing it makes the build stale.
- **A new outside service** gets a stand-in in `e2e/harness/` served on the harness port, and its address in the server's `env`; the suite never calls the real one.
- **Keep a server up between runs:** `node e2e/harness/server.ts` in a terminal, then `pnpm test:e2e` reuses it. `E2E_SKIP_BUILD=1` serves whatever `.output` holds.
- **A run that hangs or a port that is taken:** `pnpm gates:clean` stops what a run left behind.
