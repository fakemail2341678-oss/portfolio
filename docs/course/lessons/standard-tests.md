# The standard's tests

The standard (one folder shape, one naming scheme, one way to do each thing) is code: 34 rules, each a function from the tree of files to the places it is broken. Its tests in `tests/unit/standard` run those rules on the whole repository, test each rule on a fixture made for it, and check that the generator still writes Test CRUD. This lesson reads the three.

## Every rule, on the whole tree

<!-- code: tests/unit/standard/standard.test.ts -->

`pnpm standard` runs the same rules without Vitest, in two seconds, and the editor hook runs it on each file you save.

## Each rule, on a fixture

`fixture.ts` is a small tree in memory: a feature in the standard's shape ("widgets"), which no rule may flag, and one of each deviation ("gadgets" and the files around it). `EXPECTED` says what each rule must find there, counted by key.

<!-- code: tests/unit/standard/rules.test.ts#rules -->

```quiz rule-needs-fixture
Click the line that fails when a rule has no deviation in the fixture.
<!-- code: tests/unit/standard/rules.test.ts#rules -->
answer: `expect(Object.keys(EXPECTED).sort())`

A rule with nothing to find in the fixture is never shown to work: it could find nothing anywhere and pass.
```

## The generator writes Test CRUD

<!-- code: tests/unit/standard/generator-test-crud.test.ts -->

```quiz drift-both-ways
You change a line in Test CRUD's repository and not in the template. What fails?
- [ ] Nothing: the test reads only the templates
- [x] `generator-test-crud.test.ts`: the template's line is no longer found in Test CRUD's file, in order; change the template too, or list the line in `generator-test-crud.json` with the reason
- [ ] `standard.test.ts`, under the file-size rule

The reference feature and the generator stay one: a fix to one reaches the other, or says why not.
```

## Writing one

- **A test that reads the source** (a guard as a test) belongs here or in `tests/unit` when it checks a rule of the whole tree; prefer a rule of the standard, so `pnpm standard` reports it too.
- **A new rule** is a function in `scripts/standard/rules/` from a tree to deviations, each naming the file, the line and what to do. Give it its deviation in `fixture.ts`, its count in `EXPECTED`, and keep the conforming feature clean.
- **A rule changes only by a decision** in `docs/decisions/`; a failing test means the code deviates, so fix the code.
- **A change to Test CRUD** that the generator should make too changes the template in the same commit; one that only Test CRUD has goes in `generator-test-crud.json` with its reason.
