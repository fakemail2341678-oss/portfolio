# A change that shows at once

Writes go through one engine, `src/lib/crud/write.ts` (decision 0304), run by the write hook. An optimistic write shows its change before the server answers, and the server still checks everything. This lesson reads the first half of the engine: the two kinds of failure, the client's id, and the change that stays open until the server has answered.

## Which writes are optimistic

<!-- doc: docs/guides/state.md#which-writes-are-optimistic -->

## Refused or unknown

<!-- code: src/lib/crud/write.ts#failure -->

Everything the engine does after a failure follows from this split. A refusal wrote nothing, so the rows go back at once and the user is told why. An unknown failure may have written, so the change stays and the write is tried again, which is safe only because sending it twice does nothing more than sending it once: a create carries its id, an edit its version.

```quiz timeout-kind
A save times out after 10 seconds: the server never answered. Which kind of failure is it, and what happens to the row on screen?
- [ ] Refused: the row goes back as it was
- [x] Unknown: the row keeps the change and the save is tried again
- [ ] Unknown: the row goes back and a toast offers Retry

A timeout is not an `AppError` under 500, so `failureKind` says unknown: the server may have written the row. The change stays, marked "saving", and `sendWithRetry` sends it again; only after the last try does the row say "Not saved" with Retry and Discard.
```

## The open change

<!-- code: src/lib/crud/write.ts#change -->

The change is a TanStack DB transaction left pending. That one choice gives the engine two things for free: the rows on screen change the moment `openChange` runs, and undoing a change undoes every later pending change on the same rows. The next lesson uses that second one: a write queued behind a refused one finds itself undone and ends without being sent.
