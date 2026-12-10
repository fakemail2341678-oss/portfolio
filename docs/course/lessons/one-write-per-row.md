# One write at a time, and the tries

Two fast edits of one row, a status changed twice in a second, would race: both built from the version on screen, the second refused as stale. The engine queues writes per row and hands each one the version the write before it returned. This lesson reads the queue, the version chain and the tries after an unknown failure.

## A lock per row

<!-- code: src/lib/crud/write.ts#order -->

The rows are the change's mark keys. A write on rows nobody is writing runs at once; a write on a row that is busy waits for the write before it, whatever that write ends with. A bulk write waits for every row it touches, which is why this is a lock per row and not a queue per row.

## The version chain

<!-- code: src/lib/crud/write.ts#chain -->

The server refuses an edit whose version is older than the row's (decision 0122): someone else changed it. The chain keeps the user's own fast edits from looking like that. The first edit answers with the row's new version, and the edit queued behind it sends that version instead of the one its page still shows.

```quiz chain-forward
Click the line that keeps a write from ever sending an older version than the one it already had.
<!-- code: src/lib/crud/write.ts#chain -->
answer: `if ((theirs as typeof mine) > mine)`

The previous answer's version replaces the write's own only when it is newer. ISO timestamps compare in order as text, and `version` counters as numbers, so one comparison serves both.
```

## Trying again

<!-- code: src/lib/crud/write.ts#retry -->

Four tries over about seven seconds, never while offline and never after a refusal. A write that loses the network for a minute waits for it to come back and is then sent; the tries are for a server that answered badly or not at all.
