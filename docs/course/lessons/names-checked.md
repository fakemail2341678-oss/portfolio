# Names, checked

A name in this repository says what a thing is before you open it: a component's file ends in what it renders, an export of `queries.ts` ends in `QueryOptions` or `Mutations`, a message starts with its feature's name. Seven rules check names; this lesson reads three of them, each a different kind of check: a file's name, the exports of a file, and the keys of the message files.

## A component says what it renders

<!-- code: scripts/standard/rules/names.ts#role -->

The roles are grouped for the reader in `COMPONENT_ROLES` (screens, regions, collections, items, controls, overlays: conventions.md, "Names"), and read as one set. A new kind of thing to render is a new word there, with a line in a decision.

```quiz role
You add `src/features/test-crud/components/test-crud-stuff.tsx`. What does `pnpm standard` say?
- [ ] Nothing: it is in `components/`
- [x] `component-role`: "stuff" is not a role; end the name with what it renders
- [ ] `file-name`: it is not kebab-case

The rule reads the last word of the name only. `test-crud-summary-card.tsx` would pass: a card.
```

## What a file exports

<!-- code: scripts/standard/rules/names.ts#exports -->

`EXPORT_SUFFIXES` maps `keys.ts`, `queries.ts` and `collection.ts` to their suffixes. So `testCrudKeys`, `testCrudListQueryOptions`, `testCrudMutations` and `testCrudRows` say what they are and which file they come from, and a search for `QueryOptions` finds every read of the app.

```quiz schema-constant
Click the line that lets `schema.ts` export `TITLE_MAX = 120` without breaking the rule.
<!-- code: scripts/standard/rules/names.ts#exports -->
answer: `!isConstant(item.name) &&`

A value in capitals is a constant a schema needs (a field's limit), named as constants are. Anything else that is not a function must be a schema, called `<thing>Schema`.
```

## Messages

<!-- code: scripts/standard/rules/names.ts#messages -->

The rule reports a first word once, with how many messages use it, not every key: a wrong prefix is one mistake made many times, fixed by one rename.

```quiz message-prefix
`messages/en.json` gets `testcrud_title`. What does the rule say?
- [ ] Nothing: it names the feature
- [x] `message-name`: 1 message starts with "testcrud_", which is no feature's name and no shared word
- [ ] `message-name`: spell the product's name

The feature's folder is `test-crud`, so its messages start with `test_crud_`, spelled out. Only a product's table prefix gets the "spell the name" message.
```
