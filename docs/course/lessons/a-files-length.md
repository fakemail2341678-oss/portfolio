# A file's length

A file in `src/` or `scripts/` has at most 500 lines (decision 0439). A longer file does several things, and a reader has to hold all of them; split, each part is read alone. The files that were longer when the rule came in are on a list with their lengths, and the list only shrinks. This lesson reads the rule and the list.

## The rule

<!-- code: scripts/standard/rules/structure.ts#size -->

The rule holds a listed file to its length both ways: it may not grow, and when it shrinks, its line in the list must come down with it. So the room a split makes can't be spent again later.

```quiz shrink
You move 6 lines out of `src/components/data-table/data-table.tsx`, which is listed at 516. What does `pnpm standard` say?
- [ ] Nothing: the file is shorter than its listed length
- [x] `file-size`: 510 lines, lower its length in `scripts/standard/sizes.ts` to 510
- [ ] `file-size`: remove it from the list

Still over 500, so it stays on the list, at its new length. At 500 or under, the message says to remove it.
```

```quiz layer-lines
Click the line that lets a listed file with a layer's lines be shorter than its listed length.
<!-- code: scripts/standard/rules/structure.ts#size -->
answer: `!hasLayerLines(text)`

`pnpm strip-demo` removes a layer's lines, so in a stripped copy such a file is shorter than the list says. Holding it to its length would fail every stripped checkout.
```

## The list

<!-- code: scripts/standard/sizes.ts -->

Each entry of a product ends in its layer's marker, so `pnpm strip-demo` drops the line with the product. The lesson on the data table ("The table", in "The UI kit") is one this list shaped: `data-table.tsx` sat at its listed length, so the markers the lesson needed could not go in, and the parts it shows moved to files of their own.

```quiz new-long-file
A new file of yours reaches 540 lines. What does the standard expect?
- [ ] Add it to `OVERSIZED_FILES` at 540
- [ ] Nothing until it reaches the next limit
- [x] Split it: by sub-component, a `lib/` helper or a module per area; adding a file to the list takes a decision

The list records the files that were long when the rule came in. It is not a way in for new ones.
```
