# The URL is the state

Everything that decides which rows the list shows, the page, the sort, the search and every filter, lives in the address. Reload the page, share the link or press Back, and the list is the same. Two files make that work: `search.ts`, the contract between the address and the server, and `filters.tsx`, the controls that change the address.

## The contract

`listSchema` builds three schemas from one description: what the address may hold (forgiving: a bad value falls back to its default, because links get edited and carry tracking tags), what the server function accepts (strict), and their defaults. The route parses the address with the first, the server function validates with the second.

<!-- code: src/features/test-crud/search.ts -->

Route files import this file and never `schema.ts`: whatever a route file imports is in the JavaScript of every page, and the form schemas pull in rich-text and phone validation.

## The filters

The filter controls sit in `<FilterBar>`, which is a plain HTML form that submits to the same address: the filters work before the JavaScript has loaded, and without it. With it, each change is a client navigation that updates the address.

<!-- code: src/features/test-crud/filters.tsx -->

The chips under the bar are built from the same names, one per applied filter, each removable on its own.
