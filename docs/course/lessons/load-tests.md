# Load: a budget per endpoint, then k6

A page that renders in 40 ms for one visitor can take seconds for fifty, or leak memory over ten minutes. Two suites ask: `pnpm test:load` times the hottest public endpoints under a little concurrency against their p95 budgets, and `pnpm test:k6` runs k6's reads, writes, spike and soak against the harness. Both run against the harness's production build, never a live site. This lesson reads the first's runner and the second's budgets, scenarios and memory check.

## A small load test

`scripts/load-test.ts` lists its endpoints with a budget each (about three times the p95 measured when it was set), then asks each one 200 times, ten at once:

<!-- code: scripts/load-test.ts#run -->

```quiz p95
Why a budget on the 95th percentile and not on the average?
- [ ] The average is harder to compute
- [x] One visitor in twenty waits at least the p95; a slow tail (a lock, a cold cache, a query that grows) hides in an average of fast answers
- [ ] k6 reports nothing else

The p50 says what most visitors get, the p95 what the unlucky ones get, and the max what one got once.
```

## k6: reads, writes, a spike and a soak

k6 runs virtual users from a script (`k6-script.ts`, which k6 itself runs, not Node) and a plan `k6.ts` writes for each run. The budgets:

<!-- code: scripts/gates/k6.ts#budgets -->

The scenarios of each run, and what fails it:

<!-- code: scripts/gates/k6.ts#scenarios -->

What a reader does:

<!-- code: scripts/gates/k6-script.ts#reads -->

A writer is a guest the plan signed up beforehand, which creates a row in an app and deletes it again, calling the server functions the way the app's client does.

## A leak, over time

During the soak `k6.ts` samples the server's memory every five seconds:

<!-- code: scripts/gates/k6.ts#soak -->

```quiz soak-medians
Click the line that takes the samples to compare the end against, once the server has warmed up.
<!-- code: scripts/gates/k6.ts#soak -->
answer: `const settled =`

The first minute is the server warming (code compiled, caches filled); the second minute's median is the baseline the last minute's is compared with.
```

## Writing one

- **A new hot endpoint** (one a crawler or monitor asks for often) gets a row in `LOAD_TARGETS` and in k6's `READS`, with a budget about three times what you measure, and the measured value in a comment.
- **A budget is moved only by a decision:** a page that got slower is fixed (count its queries; `pnpm db:explain`), not given more time.
- **Never against production** without the owner's word: `--url` points `load-test.ts` elsewhere, and k6 refuses anything but the harness.
- **Run them:** the harness up (`node e2e/harness/server.ts`), then `node scripts/load-test.ts`; k6 through `pnpm gates --only=G35`, or `node scripts/gates/k6.ts --runs=reads,spike`.
