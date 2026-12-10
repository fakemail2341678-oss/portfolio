# Pacing

Some work must not run every time its cause fires: a search on every key, a reload on every event, twenty uploads at once. TanStack Pacer is the one way to pace it (decision 0299): debounce, throttle and queues, with the app's defaults set once. This lesson reads the defaults, the paced reload and the freshness built on it, and the job queue.

## The defaults

<!-- code: src/components/layout/pacing-provider.tsx -->

The root route wraps the app in it. The guide's table (state.md, "Pacing") says which tool fits which need: `useDebouncedValue` for a search while typing (the combobox in "Reads that wait"), `useThrottledCallback` for scroll and resize, the write engine's retryer for a lost answer.

## A reload that events ask for

<!-- code: src/hooks/use-paced-refresh.ts -->

## Freshness without websockets

<!-- code: src/hooks/use-rev-refresh.ts -->

A product polls its `rev` with `poll` (the module's first lesson), and this hook reloads when it moved. The poll, the tab coming back and a realtime message can all find the same move within a second; the paced reload turns them into one read.

```quiz ten-events
Ten realtime messages arrive within half a second, and each calls the function `usePacedRefresh` returned. How many reloads run?
- [ ] One, when the burst ends
- [x] Two: one at once, and one when the second is up
- [ ] Ten, one per message

The throttle runs the first call at once (`leading`) and the last one after the wait (`trailing`); the calls in between are dropped. The trailing call is what makes sure the last change is never missed.
```

## Work that must not all start at once

<!-- code: src/lib/job-queue.ts -->

Uploads go three at a time through one queue. A delay that is not pacing (the Undo window, a toast that leaves, a clock) stays a `setTimeout` with a `// timer: <reason>` comment, and a limit every server must share stays in Postgres: Pacer's limits are in one tab's memory.
