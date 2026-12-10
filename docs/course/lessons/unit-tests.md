# Unit tests

`pnpm test` is three Vitest projects, and `unit` is the lightest: pure logic in Node, with no DOM and no database. This lesson reads what every project shares, the `unit` project, the environment every test starts from, then two tests of it: Test CRUD's schemas checked by example, and the list's parameters checked by property, over every input a library can think of.

## What every project shares

`vitest.config.ts` holds every Vitest project of the repository, the ones `pnpm test` runs and the ones that run alone (`test:postgres`, `test:fuzz`, `test:api`, `test:storybook`). The three of `pnpm test` start from the same options.

<!-- code: vitest.config.ts#shared -->

## The unit project

<!-- code: vitest.config.ts#unit -->

```quiz isolate-false
A file in `tests/unit` replaces a module with `vi.mock` and expects the real one back in the next file. Why can't it?
- [ ] `vi.mock` is not allowed in `tests/unit`
- [x] The unit project runs without isolation: the files of one worker share one module graph, so a module stays as the last file left it; such a file calls `vi.resetModules()`, or belongs in another project
- [ ] Mocks last for the whole run in every project

The other projects keep each file's modules apart, at the cost of importing them again. The unit project's files keep nothing between them, and not importing again halved their time.
```

## Every test starts from a valid environment

<!-- code: tests/setup/env.ts#baseline -->

The rest of the file deletes the optional services' variables (email, Cloudinary, Sentry, PostHog and the rest) whatever the developer's `.env` holds, so a laptop runs the tests as CI does. A test that needs one sets it with `vi.stubEnv`; `unstubEnvs` puts it back after the test.

## A test by example

The reference feature's schemas, one behaviour per `it`: what they accept, what they refuse and in which words, in both languages.

<!-- code: tests/unit/test-crud-schema.test.ts -->

```quiz nepali-locale
Click the line that makes the schema answer in Nepali.
<!-- code: tests/unit/test-crud-schema.test.ts -->
answer: `overwriteGetLocale(() => "ne")`

Messages are read when a check fails, in the locale Paraglide gives then. The `afterEach` at the top puts English back, so no other test inherits Nepali.
```

## A test by property

Where a rule has a domain to explore (parsing, ordering, a matrix of grants), a property test states what holds for every input and lets `fast-check` look for the smallest one that breaks it.

<!-- code: tests/unit/list-properties.test.ts#forgiving -->

## Writing one

- **Name it for its subject:** `tests/unit/<subject>[-<topic>].test.ts`, where the subject is the feature, module or file it tests (`test-crud-schema`, `list-properties`).
- **Import what it tests at the top, nothing heavy inside a test:** a module imported at the top loads before the timeout starts.
- **One behaviour per `it`,** its title a sentence of what holds ("refuses any other id"). Assert the message a user reads, so a changed text fails here first.
- **A string a user reads in two languages** is checked in both: `overwriteGetLocale(() => "ne")`, and English back in `afterEach`.
- **Keep nothing between files.** No module-level state another file could see; a `vi.mock` here needs `vi.resetModules()`.
- **A rule with a domain gets a property** (`*-properties.test.ts`); behaviour with a few cases keeps its examples.
- Run it alone with `pnpm test tests/unit/<file>`; `pnpm gates` runs the files the change touches.
