# Reads that wait

A page's data is read by its loader and `useSuspenseQuery`, never in an effect. Some reads are not the page's data: they are asked for after the user acts, or only where something else already loaded them. Those use `useQuery`, and the standard asks each one to say why: an `enabled` that holds it back until it is needed, or a `// useQuery: <reason>` comment above it. This lesson reads one of each.

## A read the root already made

The session is read once per request, by the root route's `beforeLoad`, and put in the cache. Every component that needs it reads it from there:

<!-- code: src/hooks/use-session.ts -->

Here `enabled` doesn't wait for a click. It says where the query may run at all: only where the root put the session in the cache. On the portfolio, which skips the lookup, the hook answers null and costs no request (decision 0161).

## A read the user asks for

The async combobox field reads its options from the server as you type:

<!-- code: src/components/forms/fields/use-async-options.ts -->

Two things hold this read back. `enabled: open` asks nothing until the dropdown opens, so a form with ten such fields loads with no requests. And the key is the debounced text, so typing a word asks once, after the pause, not once per letter (`useDebouncedValue`, Pacer's, the module's last lesson).

```quiz closed-field
A form shows the async combobox field, closed, and the user never opens it. How many searches does the field send?
- [x] None
- [ ] One, for the empty text, so the options are ready
- [ ] One per letter typed elsewhere on the form

`enabled: open` keeps the query from running until the dropdown opens. A disabled query never fetches, and its `data` stays undefined, which the hook reads as no options.
```

## The rule

`useQuery` without `enabled` and without the comment fails the standard (`pnpm standard`), and so does a read of the page's data in an effect (CLAUDE.md, NEVER 1). The browser review fails a page that calls a server function before it is idle: what the first paint shows must be in the HTML already.
