# The schemas

`schema.ts` says, in Zod, what may be saved and what is sent back. The browser and the server import the same file, so a form and the server function that receives it validate with one schema and can never disagree.

## Two kinds of schema

The file has two halves. The input schemas say what a user may send: they are strict (an unknown field is refused) and they clean what they accept (trimmed text, a slug in its pattern, a price within its range). The DTO schemas, "data transfer objects", say what the server sends back: the repository parses every row through one, so a column that isn't in it never leaves the server, and dates become ISO strings.

<!-- code: src/features/test-crud/schema.ts -->

```quiz unknown-field
A create arrives with every field of the form, plus `"isAdmin": true`. What does the input schema do?
- [ ] Drops `isAdmin` and accepts the rest
- [x] Refuses the whole input, so the call fails before the service runs
- [ ] Accepts it, and the repository leaves out the column it doesn't know

The input schemas are strict (`z.strictObject`): a field they don't name is an error, never something dropped quietly. The validator runs before the handler, so a refused input never reaches the service, and the caller gets a VALIDATION error.
```

## Why the helpers

The input schema reads almost like a sentence because each field uses a helper from `src/lib/validation.ts` (`required`, `slug`, `currency`, `tags`), and each helper carries its messages in both languages. A new feature uses the same helpers, so the same kind of field is checked the same way everywhere, and its errors read the same.
