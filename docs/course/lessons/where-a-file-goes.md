# Where a file goes

Every feature has the same shape, so a file's place says what it is: `queries.ts` holds the reads, `components/` the components, `lib/` the code without React. Three rules check a feature folder and two check the tests. This lesson reads the words they check against, then the rules.

## The words

The lists a rule checks names against are in one file, `scripts/standard/vocabulary.ts`. A new word there changes the standard, so it comes with a line in a decision.

<!-- code: scripts/standard/vocabulary.ts#feature -->

Each file's description is the guide's table too (conventions.md, "A feature folder"): the list is the one source, and the rule's sentence is built from it.

## A feature folder

<!-- code: scripts/standard/rules/structure.ts#feature -->

A product is a folder of feature folders (`src/features/<product>/<module>/`), so `subfolderOf` looks for `components`, `hooks` or `lib` anywhere in the path: a module's `lib/` is a `lib/` like any other, and a file in the product's folder itself is a loose file like a feature's.

```quiz loose-helper
You add `src/features/test-crud/format-title.ts`, a helper with no React. What does `pnpm standard` say?
- [ ] Nothing: a `.ts` file with no React may sit anywhere
- [x] `feature-file`: not a file of the standard; move it to the feature's `lib/`
- [ ] `feature-lib`: lib/ holds no React

Only the files of the list sit beside the folders. A helper goes to `lib/`, where the rule checks it has no React.
```

```quiz lib-react
Click the line that refuses a component in a feature's `lib/` even when it imports nothing from React.
<!-- code: scripts/standard/rules/structure.ts#feature -->
answer: `const react = file.endsWith(".tsx")`

A `.tsx` file holds JSX, and JSX is React, imported or not (the compiler adds the import). So the extension alone is enough; a `.ts` file is read for an import from `react` or one of its subpaths.
```

## Tests

<!-- code: scripts/standard/rules/structure.ts#tests -->

A test's name ties it to what it tests, so finding the tests of a file is a search for its name. "The standard's tests" in "Tests in Vitest" reads the tests of these rules.

```quiz test-subject
`tests/unit/helpers.test.ts` tests `src/lib/slug.ts`. Which rule fails it, and why?
- [ ] `test-place`: unit tests go in `tests/server`
- [x] `test-name`: no file or folder of the source is called `helpers`; name it `slug.test.ts`
- [ ] Neither: any name ending in `.test.ts` passes

The subjects are every file's stem and every folder's name in `src`, `scripts` and `e2e`. A word that names nothing there fails.
```
