---
name: gates
description: Run this repository's 44 gates (typecheck, lint, knip, tests, Storybook, e2e, builds, i18n, bundle budget, security scans, load, mutation and the rest) the right way. Use before calling any work done, and when a gate fails or hangs.
---

# Running the gates

Guide: `docs/guides/testing.md` ("The 44 gates", "pnpm gates"). A task is done when every gate is green with no warnings.

## The command

```bash
pnpm gates            # the quick gates, each narrowed to what changed, with a table of scopes and times
pnpm gates --full     # all 44, each whole: when the owner says "run the gates"
pnpm gates --failed   # what the last run reported FAILED or not run
pnpm gates:clean      # stops what a killed run left behind (servers, browsers)
```

`pnpm gates` runs, cheapest first: G1 typecheck, G2 check (Biome, warnings fail), G3 knip, G4 the standard, G5 db:lint, G6 schema (when it changed), G7 i18n:check, G9 commit messages, one Vitest run for G8 and G10–G14 (the tests that import a changed file, plus the ones that read the source as files), G16 story tests (the stories near a change), G21 build, G22 bundle budget, G17 build-storybook, one Playwright run for G18–G20 (the changed layers' flows and pages). It never stops at a failure. `--only=G12,server` and `--skip=e2e` choose gates by id or name. `--full` adds the rest of the 44; a gate not built yet reports "not built", G28 and G30 "CI only".

## Rules

- **Never skip a gate, and never weaken a test to pass one.** A failure is fixed in the code, or reported with its output.
- **Narrowed by default.** Run a full suite only where the rule above says. Running one gate alone is fine while fixing it (`pnpm typecheck`, `pnpm check:fix`, `pnpm exec vitest run <file>`, `pnpm test:storybook <path>`).
- **No worker flags.** Worker counts come from the free memory (`scripts/lib/workers.ts`); `GATE_WORKERS` forces a count only when the owner asks.
- **Before timing anything, or a long e2e run:** the machine is unlocked, cool and idle. Locked or hot it ran three times slower and hung Chrome.
- **Long runs go in the foreground or in shards,** within the tool's time limit; never poll a background run in a loop. After a stopped run: `pnpm gates:clean`.
- **A stale e2e server tests the old build.** `pnpm gates` restarts one whose build hash differs; when running `pnpm test:e2e` by hand, stop the server on port 3100 first (`pnpm diagnose` says if one runs).
- **One rerun at most** for an e2e failure that looks like the machine, then treat it as real.
- **The standard:** `pnpm standard` is the fast check of the rules alone (two seconds). Any deviation fails; fix the code.

## When a gate fails

| Gate | First look |
| --- | --- |
| `typecheck` | messages changed? it compiles them first; then the first error only |
| `check` | `pnpm check:fix`, then what is left needs a code change (a suppression needs its reason) |
| `knip` | a file reached only by a string path belongs in `knip.json`'s `entry`; do not delete on knip's word alone |
| G8, G10–G15 (Vitest) | the table names the failing files per gate; run the one file; a guard test names the list to update; G15 alone is a coverage floor |
| G6 schema | the schema changed without a migration: name it with `pnpm db:generate --name <layer>_<what>` |
| G29 secrets | a real secret: rotate it first, then remove it |
| `test:storybook` | an axe violation is a real accessibility bug |
| G18–G20 (e2e) | the review prints the page, the variant and the check (axe, overflow, console, CSP, CLS) |
| bundle budget | `node scripts/check-bundle.ts --routes=<text>`; a static import of a feature's `queries.ts` in a route is the usual cause |
