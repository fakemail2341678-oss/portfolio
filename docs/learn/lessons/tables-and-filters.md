# Tables and filters

`DataTable` takes the rows, the columns (`columns.tsx`) and a `tableId` for the user's saved preferences (page size, hidden columns, density). `<FilterBar>` is a GET form, so filters work without JavaScript; `defineFilters` declares the chips once. Feeds (newest first, "More", no total) use the cursor contract: `feedSchema`, `useFeed`, `<FeedList>`. Read `docs/guides/tables-filters.md` and `docs/guides/search-filters-masking.md`; `/dev/examples/data-table`, `/dev/examples/filters` and `/dev/examples/feed` show them.
