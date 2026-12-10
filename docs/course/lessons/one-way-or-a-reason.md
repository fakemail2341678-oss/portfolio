# One way, or a reason

Some rules have honest exceptions: a live score polled over a server-rendered page is a `useQuery` with no `enabled`, a toast that leaves after four seconds is a `setTimeout` that is no debounce. The standard has no list of exceptions. The code says why, in a comment right above the line, and the rule accepts it: the reason sits beside the exception, where the next reader needs it. This lesson reads the words, how a rule finds the comment, and two rules that take one.

## The words

<!-- code: scripts/standard/vocabulary.ts#reasons -->

Each word is the start of a comment the rule looks for: `// useQuery: live scores over the server-rendered first paint`, `// timer: the toast leaves after four seconds`. Two of them take only certain reasons: a `write:` comment names a class of write (`WRITE_CLASSES`), and a `width:` comment starts with one of `WIDTH_REASONS` (`public`, `reading`, `auth`, `dev`, `board`).

## Finding the comment

<!-- code: scripts/standard/tree.ts#reason -->

The comment may sit above the call, above the JSX attribute or the property it is in, or above its statement, wherever a formatter keeps a comment once it rewraps the code. A key handler on an element written over several lines takes its `// keys: …` line right above the `onKeyDown` attribute, inside the tag.

```quiz short-reason
Above a `setTimeout`, you write `// timer: ok`. What does the `timer` rule say?
- [ ] Nothing: the comment has the word and a colon
- [x] It still reports the `setTimeout`: the reason's first word must have at least three characters
- [ ] It reports the comment as malformed

A reason is a reason, not a tick: `\S{3,}` refuses "ok", "-" and "x". The first word is what `reasonOf` returns, and the `width` rule checks it against its list.
```

## Reads

<!-- code: scripts/standard/rules/code.ts#read -->

`useQuery` without a gate would fetch on the client after the page arrived, which is what the loader and `useSuspenseQuery` exist to avoid ("Reads that wait", in "Data and state"). `enabled` says the read waits for something the user does; a reason says why this page reads after the first paint.

```quiz enabled-true
Click the line that keeps `useQuery({ ...options, enabled: true })` reported.
<!-- code: scripts/standard/rules/code.ts#read -->
answer: `property.initializer.kind !== ts.SyntaxKind.TrueKeyword`

`enabled: true` is the default: it gates nothing, so it can't stand in for a gate. A shorthand `enabled`, or any other value, is taken as one.
```

## Timers

<!-- code: scripts/standard/rules/code.ts#timer -->

A `setTimeout` is usually a debounce or a throttle written by hand, which TanStack Pacer does with cancellation and cleanup ("Pacing", in "Data and state"). The rule makes each one choose: Pacer, or a sentence saying why not.

```quiz comment-place
Where may a `// timer: …` comment go for `const id = setTimeout(close, 4000);`?
- [ ] Only at the end of the line
- [ ] Anywhere in the same function
- [x] Right above the statement (or above the variable it declares)

`commentsAround` looks right above the node, the statement it is in, and the JSX attribute, property or variable around it. A comment further up is about something else.
```
