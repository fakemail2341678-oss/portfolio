# The filter bar

A list's filters are part of its URL (MUST 3): `?status=published&q=report` is a page anyone can bookmark, share or open without JavaScript. The kit's filter bar (`src/components/filters/`) is built for that: one GET form of native controls, which the browser can submit by itself, and which JavaScript turns into URL changes as you type. This lesson reads the bar, two of its controls, and the chips that show and remove what is applied.

## The bar

<!-- code: src/components/filters/filter-bar.tsx -->

```quiz typing-kept
Click the line that keeps a search field's text from being replaced while the user is still typing.
<!-- code: src/components/filters/filter-bar.tsx -->
answer: `element === document.activeElement`

When the URL changes, `syncControls` writes its values back into the form. The field being typed in is passed over: its text is newer than the URL, which only catches up at the next pause.
```

## The controls

<!-- code: src/components/filters/filters.tsx#controls -->

`BooleanFilter` is a `SelectFilter` with any, yes and no. `MultiSelectFilter` puts checkboxes in a native `<details>`, so it opens without JavaScript, and sends `?tags=a&tags=b`. `NumberRangeFilter` and `DateRangeFilter` send two params (`priceMin`, `priceMax`). Each control's `name` is a param of the feature's `listSchema`, which validates what comes back: Test CRUD's `filters.tsx` (in "The URL is the state") uses them.

## What is applied

<!-- code: src/components/filters/active-filters.tsx#chips -->

The chips come from the feature's filter definitions (`defineFilters` in `src/lib/crud/filters.ts`), which know each param's label and how to remove it. `CrudListPage` puts the bar in the table's `toolbar` and the chips in `activeFilters`; a feature gives it the controls. `/dev/examples/filters` shows every control, with the URL beside it.
