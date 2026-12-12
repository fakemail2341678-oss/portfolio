# Testing the tests: mutation

Coverage says a line ran during the tests, not that a test would notice if it were wrong. Stryker checks that: it changes the code one small edit at a time (a `<` for a `<=`, a `true` for a condition, a branch emptied), runs the tests against each change, and counts the changes no test noticed. Those "survive": behaviour nothing pins down. `pnpm test:mutation` runs it on the code where a silent mistake costs most: money, lists, and who may do what. This lesson reads the config.

## What it changes

<!-- code: stryker.config.mjs#what -->

```quiz survivor
Stryker reports a survivor in `route-guard.ts`: in `assertRouteAnyPermission`, the condition before `return` was changed to `true`, and every test still passed. What does that say?
- [ ] Stryker is wrong: coverage of that file is 100%
- [x] No test runs the guard with a permission missing and checks the refusal; add one, and the mutant is killed
- [ ] The line is dead code

Every line ran (coverage), but no test fails when the check is gone. A survivor names the test to write.
```

## How it runs

<!-- code: stryker.config.mjs#run -->

```quiz break
Click the line that fails the weekly run when the score drops.
<!-- code: stryker.config.mjs#run -->
answer: `thresholds:`

`break: 85`: under 85% of mutants killed, the run fails and the weekly job goes red.
```

## Writing one

- **A survivor is a missing test,** never a reason to change the config: open `reports/mutation/mutation.html`, read the change that survived, and write the test that fails on it (usually a boundary or a refusal).
- **An equivalent mutant** (a change that can't alter behaviour, such as `>= 0` on a length) can't be killed: leave it, and say why in the test file if it keeps coming back.
- **A new file whose mistakes cost money or access** joins `mutate` (a file's lines can be named: `file.ts:37-56`), and the tests that decide it join `vitest.mutation.config.ts`.
- **Run part of it:** `pnpm test:mutation --mutate src/lib/list/params.ts`. The whole run takes about two hours (G24 of `pnpm gates --full`, weekly in CI).
