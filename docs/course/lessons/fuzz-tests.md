# Fuzzing every server function

A test by example checks the inputs someone thought of. `pnpm test:fuzz` calls every server function with inputs made from its own Zod schema, plus hostile values (long strings, odd Unicode, `__proto__` keys), as an admin with every permission, and asks one thing of each answer: a result or a refusal, never a crash. This lesson reads the project, how the file makes Start run the real handlers in Vitest, what counts as a finding, and the loop over every function.

## The project

<!-- code: vitest.config.ts#fuzz -->

## Running the real handlers

Without Start's compiler, `createServerFn(…).handler(fn)` keeps no server body, so the file swaps a few modules: the session is the test's, the database a PGlite, the validator keeps its schema, Start's builder hands the handler over as its body, and the network is down.

<!-- code: tests/server/functions-fuzz.test.ts#mocks -->

```quiz network-down
Click the line that makes every outside service unreachable for the run.
<!-- code: tests/server/functions-fuzz.test.ts#mocks -->
answer: `vi.stubGlobal("fetch"`

Every call out goes through `fetch` (`createOutbound` too), so with it failing, a function that calls a service must answer `UPSTREAM_UNAVAILABLE` or a refusal; one that crashes is a finding.
```

## What counts as a finding

Between the mocks and this part the file calls a function inside Start's request storage (`call`) with a 10-second limit, so a call that never settles is a finding, not a stuck test.

<!-- code: tests/server/functions-fuzz.test.ts#finding -->

## Every function, every input

<!-- code: tests/server/functions-fuzz.test.ts#every -->

```quiz replay
The fuzz suite failed on your laptop with an input you can't see again. How do you get it back?
- [ ] Run `pnpm test:fuzz` again: it tries the same inputs
- [x] The describe's title prints the seed; `FUZZ_SEED=<seed> pnpm test:fuzz` makes the same inputs in the same order
- [ ] Read it from the coverage report

Locally the seed is random, so each run explores new inputs; on CI it is fixed (39), so a red CI run is replayed exactly. `FUZZ_RUNS` raises the inputs per function.
```

## Writing one

- **A new server function needs nothing here:** it is fuzzed by being in `src/functions` with a `zodInput` validator.
- **A finding is a bug in the function,** not in the fuzzer: an input the schema lets through and the service can't handle (fix the schema or the service), a regex that runs away, an error outside the envelope.
- **A function whose crash is its job** (`/dev/examples`' error demo) is listed in `MEANT_TO_CRASH` with the reason; nothing else may answer `INTERNAL`.
- **The inputs** come from `tests/utils/zod-arbitrary.ts`, which turns a Zod schema into a `fast-check` arbitrary and mixes in the hostile values. A new kind of schema it can't read fails there first.
- **Run it:** `pnpm test:fuzz` (G39), not part of `pnpm test`: it takes minutes.
