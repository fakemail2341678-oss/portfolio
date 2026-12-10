# Pictures of pages

axe and the review check rules; they don't see that a button lost its padding or a font fell back. The visual snapshots do: a few pages' first screen, compared pixel for pixel with a stored image, so a change to a token, a font or a shared component shows as a picture to look at. This lesson reads the spec, the script and the two projects.

## The pages and the pictures

<!-- code: e2e/visual/visual.spec.ts -->

```quiz still-page
A snapshot of the admin list fails every day at midnight and passes again the next run. What is missing?
- [ ] A longer timeout
- [x] Something on the page changes with the date: mask it (the spec masks every `<time>` and `data-live`), and when its width moves the columns, also pin its text
- [ ] `maxDiffPixels: 100`

A picture is compared with no pixel allowed, so anything that changes between runs is masked or fixed: the theme, motion, the window, the clock, the fonts.
```

## Two sets of pictures

<!-- code: scripts/test-visual.ts -->

<!-- code: playwright.config.ts#visual -->

## Writing one

- **A new snapshot** is a row in `PUBLIC` or `ADMIN`: its name, the page and the theme. Mask what changes between runs; `data-live` on an element masks it for every snapshot.
- **Take its pictures:** `pnpm test:visual --update-snapshots`, then `pnpm test:visual --linux --update-snapshots` (Docker running) for the set CI compares. Look at each new image before committing it.
- **An intended change** to the kit or a token updates the pictures in the same commit; the diff shows the old and new images side by side.
- **Keep the list short:** each picture fails on any pixel. The kit's list and form and sign-in cover the tokens, the fonts and the shared components.
