# A server function's shape

Every server function is written the same way: a literal `createServerFn(…)` chain, its guards in `.middleware([…])` (who may call it first, then what it is given), `.validator(zodInput(schema))` when it takes data, and a handler that is one call into a service ("Who may call", in "Every kind of server call"). Six rules check that shape, and they share one reader of the chain. This lesson reads the reader and two of the rules.

## Reading the chain

<!-- code: scripts/standard/rules/functions.ts#chain -->

The chain is read backwards, from `.handler(…)` to `createServerFn()`, because that is how the syntax tree nests it: the outermost call is the last one written. A chain that ends in anything else is not a server function, and `function-literal` catches the `createServerFn(` written somewhere else: TanStack Start finds the functions by reading the file, so one built by a helper would not be a server function at all.

```quiz handler-block
A handler is `async ({ data }) => { const row = await load(data.id); return update(row, data); }`. What does `function-handler` say?
- [ ] Nothing: it ends in a return of a call
- [x] The handler has statements of its own: move them into the service
- [ ] The handler reads data with no validator

Only `{ return <call> }` alone counts as one call. Two statements are logic, and the service is where logic is tested and shared.
```

## The verb

<!-- code: scripts/standard/rules/functions.ts#verb -->

One word per meaning: `get` reads one thing, `list` many under a contract, `set<Field>` changes one field (conventions.md, "Server function verbs"). A name that uses a word the standard folds into another is told which.

```quiz folded-verb
You call a new function `fetchTestCrudStats`. What does `function-verb` say?
- [ ] Nothing: `fetch` is a common verb
- [x] "fetch" is said by a standard verb: use get
- [ ] "fetch" is not a verb of the standard: add it to `DOMAIN_VERBS`

`fetch` is in `FOLDED_VERBS`, which maps a word to the verb that already says it. A word on neither list may join `DOMAIN_VERBS`, by a decision.
```

## The guards

<!-- code: scripts/standard/rules/functions.ts#guards -->

`require…` refuses, `with…` provides: the words come from the vocabulary (`REQUIRE_GUARDS`, `WITH_GUARDS`), built from the layers that have guards of their own. A function with no guard is reported too: a public function says so with a `with…Public` provider, so "public" is written, never assumed.

```quiz refuse-first
Click the line that fails `.middleware([withServices, requirePermission("test-crud:read")])`.
<!-- code: scripts/standard/rules/functions.ts#guards -->
answer: `if (firstWith !== -1`

`withServices` would build the call's services for a caller about to be refused. The order is checked by the standard and again by `tests/server/functions-guards.test.ts`.
```
