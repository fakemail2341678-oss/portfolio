# State

Each kind of state has one home. Pick it from what the data is and who changes it.

| Need | Where it lives |
| --- | --- |
| Server data on a page | TanStack Query: the loader's `ensureQuery`, the component's `useSuspenseQuery` |
| A list's rows you write to | A TanStack DB collection (`collection.ts`) over the Query data |
| A list's filters, sort and page | The URL (search params) |
| A form's values | TanStack Form |
| UI preferences (theme, density, tables) | The preferences store (TanStack Store), kept in cookies so the server renders with them |

`useQuery` is only for data asked for after an interaction (`enabled`) or live data over a server-rendered first paint (a `// useQuery: <reason>` comment). Read `docs/guides/state.md`.
