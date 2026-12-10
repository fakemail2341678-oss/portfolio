# The standard's rules

Notes for the lessons of "The standard, checked" that read rules of the code: a server function's shape, and the comments that say why the one way doesn't apply. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## scripts/standard/rules/functions.ts#chain
<!-- lines: all -->

### `type ServerFunction = {`

What a rule needs to know of one server function: its name and where it is.

### `/** Each guard as written`

The middleware's entries as text, arguments and all, so a rule can read the permission a guard names.

### `/** The validator's callee`

What validates the input: `zodInput`, another call's name, or nothing.

### `/** The schema the validator is given`

The schema as written, which `list-contract` checks is a contract's input.

### `/** The reason a`

The comment a `list…` function gives instead of a contract, if any.

### `the handler is one expression`

The handler's shape: one call, statements of its own, or no handler.

### `/** Whether the handler reads`

Whether it reads its input, which then needs a validator.

### `function readChain(`

One declaration's initializer, read as a server function's chain, or undefined if it isn't one.

### `const found = {`

Starting from nothing: no guards, no validator, no handler.

### `let node: ts.Expression = initializer;`

From the outside in: `a.b().c()` is the call `c` whose expression holds `a.b()`, so each step down is one call earlier in the chain.

### `const callee = node.expression;`

The call's callee (`….handler`) and its first argument (the handler itself).

### `callee.text === "createServerFn"`

The chain's start: everything above was a server function's chain.

### `!ts.isPropertyAccessExpression(callee)`

Any other call in the chain means it is something else. Otherwise the step's name: `middleware`, `validator`, `handler`, …

### `if (step === "middleware"`

The guards: each element of the array, as written.

### `} else if (step === "validator"`

The validator, by either of its names in Start's versions.

### `found.validator =`

The name of the function called (`zodInput`), or "other" for anything that is not a call.

### `found.input =`

The call's first argument as written: the schema.

### `} else if (step === "handler" && first) {`

The handler: an arrow or a function, and its body.

### `// A block is a call only as`

A block counts as one call only when its one statement returns a call.

### `const returnsCall =`

One statement, a `return`, of a call or an awaited call.

### `found.handler =`

A block that is anything else is "block"; an expression body, or the return of a call, is "call".

### `const parameter =`

The handler's first parameter, as declared.

### `both read the input`

Destructuring `data`, or naming the context and reading `.data` from it in the body.

### `node = callee.expression;`

One call earlier.

### /^\s*return undefined;$/

The walk ran out without reaching `createServerFn`.

### `const functionFiles`

The files of `src/functions/`, but `_lib/` (helpers the functions share).

### `const functions = new WeakMap`

The functions found, kept per tree: six rules ask for them, and the files are read once.

### `/** Every server function declared as`

Each `const name = createServerFn(…)…` at a file's top.

### `let found = functions.get(tree);`

The kept answer, if this tree was read before.

### `for (const file of functionFiles(tree)) {`

Each functions file, parsed.

### `for (const statement of source.statements) {`

Only its top-level `const` (or `let`) statements.

### `for (const declaration of`

Each name declared, with a value.

### `const chain = readChain(`

Read as a chain; a value that isn't one (a schema, a helper) is skipped.

### `const listReason = reasonOf(`

The `// list: …` comment above it, if any.

### `found.push({ name: declaration.name.text`

The function, its file, its line and what the chain held.

### `functions.set(tree, found);`

Kept for the next rule.

### /^\s*return found;$/

Every server function of the tree.

### `const each = (tree: Tree`

How each function rule is written: a question per function, its answer a message or nothing.

### `const message = problem(fn);`

The rule's question, asked of one function.

### `return message ?`

A message becomes a deviation at the function's line, keyed by its file and name.

## scripts/standard/rules/functions.ts#verb
<!-- lines: all -->

### `const functionVerb: Rule = {`

The rule, asked of each function.

### `const verb = fn.name.match`

The name's first word: the lowercase letters before the first capital (`setTestCrudStatus` gives `set`).

### `if (STANDARD_VERBS.has(verb)`

A verb of the standard, or a domain verb a decision added (`join`, `invite`, `submit`, …).

### `const use = FOLDED_VERBS[verb];`

A word another verb already says, mapped to that verb.

### `return use`

Told which verb to use; any other word is told how to add it.

## scripts/standard/rules/functions.ts#guards
<!-- lines: all -->

### `const guardName`

A guard without its arguments: `requirePermission("a:b")` gives `requirePermission`.

### `/** One permission as a guard names it`

A permission as a pattern: a quoted resource, a colon, an action, in lowercase words joined by dashes.

### `const functionGuards: Rule = {`

The rule, asked of each function.

### `const names = fn.guards.map(guardName);`

The guards' names, in order.

### `if (names.length === 0)`

No guard at all: even a public function names its provider.

### `const unknown = names.filter`

A name in neither list is not a guard of the standard.

### `const firstWith`

Where the first provider is,

### `const lastRequire`

and where the last refusal is.

### `if (firstWith !== -1`

A refusal after a provider: refuse first, then provide.

### `const permission = fn.guards.find`

The permission guard, if there is one, as written.

### `// requireAnyPermission names two or more`

Its arguments must be one permission, or two and more for `requireAnyPermission` (the action, then its own-records scope).

### `if (permission && !new RegExp(`

Anything else is not a permission: a variable, a typo, a capital.

### `return undefined;`

The guards hold.

## scripts/standard/vocabulary.ts#reasons
<!-- lines: all -->

### `Where the one way does not apply`

One comment shape for every rule that allows an exception.

### `export const REASON_WORDS = {`

The words, by the rule that reads each.

### `live data over a server-rendered first paint`

A read after the first paint. The word is the hook's own name, so the comment reads `// useQuery: …`.

### `that is not a debounce`

A timer that is none of Pacer's jobs.

### `/** A key handler that is`

A key handler that is how a widget works (arrows in a list, Enter in a field), not a shortcut to register.

### `not yet on the write hook`

A raw write, with its class: what kind of write it is decides whether it waits for the server.

### `server function under neither contract`

A list that is small by nature, so pages and cursors would only add weight.

### `/** A centred column or a`

A page narrower than its content area, and which kind of page it is.

### `} as const;`

Kept as literal types, so a rule's message names the exact word.

## scripts/standard/tree.ts#reason
<!-- lines: all -->

### `/** The comments right above a node`

The comments just before a node, after the previous code ended.

### `const ranges = ts.getLeadingCommentRanges`

TypeScript's list of the comments between the end of the code before and the node.

### `return ranges`

Each comment's text, joined.

### `/gm, "")`

Without its comment marks (`//`, `/**`, `*`, `*/`) at each line's start,

### `/g, " ")`

as one line, so a reason wrapped over two comment lines is read whole.

### `/** The statement a node sits in`

From a call up to the statement around it,

### `let current = node;`

starting at the node,

### `while (current.parent`

stopping at a statement or at the file's top level.

### `/** The comments above a node, the JSX`

Every place a reason may be written for one node.

### `const places: ts.Node[]`

The node and its statement,

### `for (let current: ts.Node`

and, on the way up to the statement, a JSX attribute, an object's property or a declared variable.

### `if (ts.isStatement(current)) break;`

Nothing beyond the statement: a comment above the function would excuse everything in it.

### `return places.map(`

Each place's comments.

### `Whether the code gives its reason`

The question the rules ask.

### `export function hasReason(`

A reason found is a reason given.

### `/** The reason the code gives in a comment`

The reason's first word, for a rule that checks it against a list.

### `const marker = new RegExp(`

The word, a colon, and a first word of three characters or more. The word must start the comment or follow a space, a `*` or a `/`, so `nouseQuery:` is no `useQuery:`.

### `for (const comment of commentsAround`

Each place in turn: the first that has one answers.

### `if (found?.[1])`

The first word, without a trailing full stop or comma.

### `return undefined;`

No reason given.

## scripts/standard/rules/code.ts#read
<!-- lines: all -->

### `Whether a useQuery's options say`

Whether the read is gated, read from the options as written.

### `function gatedByEnabled(`

One `useQuery` call and its file.

### `const options = call.arguments[0];`

Its options; without them it is not gated.

### `if (!ts.isObjectLiteralExpression(options))`

Options built by a function: the text is searched for `enabled`, since what the function does with it can't be read here.

### `return options.properties.some(`

An object written in place: one of its properties must gate the read.

### `if (ts.isShorthandPropertyAssignment(property))`

`{ enabled }`: a variable, so a real gate.

### `if (!ts.isPropertyAssignment(property)`

A spread or a method gates nothing that can be seen.

### `property.initializer.kind !== ts.SyntaxKind.TrueKeyword`

`enabled:` with anything but `true`.

### `const readPath: Rule = {`

The rule's sentence names both ways: the loader's read, or a gated or explained `useQuery`.

### `calls(tree, sourceFiles(tree)`

Every call in the app's source (`calls` walks each file's syntax tree).

### `if (!isNamed(call, "useQuery")) return;`

Only `useQuery`; `useSuspenseQuery` is the way.

### `if (gatedByEnabled(call, source)`

Gated, or with its reason: accepted.

### `found.push({`

Anything else is reported at its line, with both ways out.

### `return found;`

Every ungated read without a reason.

## scripts/standard/rules/code.ts#timer
<!-- lines: all -->

### `const TIMERS`

The two timers. `requestAnimationFrame` and `queueMicrotask` are not on it: neither is a hand-written debounce.

### `const timer: Rule = {`

Pacer first, a reason otherwise.

### `calls(tree, sourceFiles(tree)`

Every call in the app's source.

### `const name = calleeName(call);`

Its name, whether called bare or as `window.setTimeout`.

### `if (!TIMERS.has(name)`

A timer with a `// timer:` reason is accepted.

### `found.push({`

Any other is reported, with the way out.

### `return found;`

Every timer without a reason.
