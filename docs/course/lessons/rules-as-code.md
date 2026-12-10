# Rules as code

The standard is the one folder shape, the one naming scheme and the one way to do each thing that every feature follows, so learning one feature teaches them all (decision 0297). It is not a page to remember: it is 34 rules in `scripts/standard/`, each a function from the repository's files to the places they break it. This lesson reads what a rule is, what it reads, and the command that runs them all.

## What a rule reads

A rule never imports the app's code. It reads a tree: the list of files and a way to read each one, as text or parsed into a syntax tree.

<!-- code: scripts/standard/tree.ts#tree -->

The same rules run on the repository on disk (`pnpm standard`, the test, the editor hook), on a small tree in memory made to break each rule once (the rules' own tests), and on the files the generator would write (`generator.test.ts`), which never touch the disk.

```quiz memory-tree
Why do the rules take a `Tree` instead of reading the disk themselves?
- [ ] Reading the disk is too slow for two seconds
- [x] So the same rule runs on the repository, on a fixture made in memory, and on what `pnpm new:feature` would write
- [ ] So the rules can import the app's modules

A rule tested on a fixture is the same function that checks the repository: a test that passes there means the rule works here.
```

## What a rule is

<!-- code: scripts/standard/tree.ts#rule -->

A deviation names its place and says what to do. The message is written for whoever meets it, a person or a session: "move it to the feature's components/", not "invalid file location".

<!-- code: scripts/standard/rules.ts -->

The rules are grouped in four files by what they check: where files live (`structure.ts`), names (`names.ts`), server functions (`functions.ts`) and how code does things (`code.ts`). Every rule, as the code states it:

<!-- table: standard -->

## The command

<!-- code: scripts/standard.ts -->

```quiz one-file
`pnpm standard src/features/notes/components/note-list.tsx` reports nothing. What did it check?
- [ ] Only the rules about components
- [x] Every rule on the whole tree, then kept only the deviations in that file
- [ ] Only that file, parsed alone

A rule such as `test-name` or `file-size` needs the whole tree to judge one file (does a subject of that name exist? is the file on the list?), so every rule runs, and the answer is filtered.
```

```quiz exit-code
Click the line that makes a deviation fail a script or a CI step.
<!-- code: scripts/standard.ts -->
answer: `process.exit(1);`

The exit code is what a script, a hook or CI reads: the printed deviations are for the reader, the code 1 for the machine.
```

No deviation is allowed anywhere: until decision 0363 a list of known deviations let old code catch up, and it only got shorter until it was empty and removed. Where the one way can't apply, the code says why in a comment the rule accepts ("One way, or a reason"); the one list left is the files over the length limit ("A file's length").
