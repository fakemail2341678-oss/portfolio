# The standard

Notes for the lessons of "The standard, checked": what a rule reads and is, the command, where a file goes, a file's length, and the editor hook. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## scripts/standard/tree.ts#tree
<!-- lines: all -->

### `What the rules read: a sorted list`

Two things, nothing more: which files there are, and what one holds. A rule needs no file system, so it runs on anything that can answer both.

### `/** Every file, relative to the root`

Paths are written one way everywhere (`src/features/test-crud/schema.ts`, forward slashes even on Windows), so a rule compares them as plain strings. Sorted, so its deviations come out in the same order on every machine.

### `read(file: string): string;`

The text of one file. A rule that needs a syntax tree asks `parse(tree, file)` for it, which parses once per tree.

### `/** The folders the rules read.`

The source, its tests and scripts, the browser suite, the migrations and the message files: every place a rule has something to say about.

### `const SKIPPED`

Code nobody writes by hand: Paraglide's generated messages, recorded fixtures, the generator's templates (they are checked through what they generate) and drizzle-kit's snapshots.

### `/** The repository at`

The tree on disk, from the working directory unless told otherwise. The course builds on this too, with its own folders (`learnTree`).

### `const files: string[] = [];`

Every path found, filled by the walk below.

### `const walk = (dir: string) => {`

A folder, read with its entries' kinds, so the walk needs no second call per entry to tell a folder from a file.

### `try {`

A root that doesn't exist (a checkout without `e2e/`, the course's narrower tree) is simply empty, not an error.

### `for (const entry of entries) {`

Into every folder but `node_modules` and the skipped ones; every file is listed with its path from the root.

### `for (const folder of roots) walk(folder);`

Each root in turn.

### `const texts = new Map<string, string>();`

The files already read. 34 rules read many of the same files; each is read from disk once.

### `files: files.sort(),`

The list, sorted once.

### `read(file) {`

Read on demand: a rule that looks only at paths (`feature-file`, `migration-name`) reads no file at all.

### `if (text === undefined) {`

The first read of a file goes to the disk and is kept.

### `return text;`

Every later read of it is the kept text.

### `/** A tree from`

The tree the rules' tests and the generator's test build: paths and contents in an object, nothing on disk.

### `files: Object.keys(contents).sort(),`

Sorted like the disk's, so a rule can't tell the two apart.

### `read: (file) => contents[file]`

A missing file reads as empty, as a rule would treat a file with nothing in it.

## scripts/standard/tree.ts#rule
<!-- lines: all -->

### `/** One place where the code`

What a rule finds: one place, one problem.

### `/** Where it is: a path`

The key. A path, or a path and a name (`src/functions/notes.ts#listNotes`) when the place is one export of a file. `pnpm standard <file>` keeps the deviations whose key is that file or starts with it and `#`.

### `line?: number;`

The line, when the rule knows it: a rule about a file's name or place has none.

### `/** What is wrong and what to do. */`

Every message ends in what to do: the fix, not only the fault.

### `/** A rule of the standard:`

A rule is data and one function. Nothing registers it but the list in `rules.ts`.

### `id: string;`

Its name in kebab-case (`feature-file`, `read-path`): what `--list` takes, and what a test names.

### `/** The rule in one sentence`

The sentence the guide says, printed above the rule's deviations, so a reader sees the rule before the places that break it.

### `check(tree: Tree): Deviation[];`

The check itself: a tree in, every deviation out, nothing changed. An empty array means the rule holds.

## scripts/standard/rules.ts
<!-- lines: all -->

### `Every rule of the standard (docs`

Where the rules are listed once: the test, the command and the course read this list.

### `import { codeRules }`

Each file exports its group of rules as an array.

### `/** Every rule of the standard, in the order`

One flat list, in the guide's order: where files go, names, server functions, then the one way for each thing.

## scripts/standard.ts
<!-- lines: all -->

### `pnpm standard [files…] [--summary]`

The command's whole interface in its header: no arguments for everything, files for a few, a count, or one rule's places.

### `import { RULES }`

The rules, and the tree on disk to run them on.

### `const args = process.argv.slice(2);`

What follows `pnpm standard`.

### `const flag = (name: string) =>`

Whether a flag was given.

### `const listed =`

The rule `--list` names: the argument after the flag.

### `const files = args`

Every other argument is a file to check.

### `.filter((arg, index)`

Not a flag, and not the rule's id after `--list`.

### `.map((file) =>`

Written as a key is: forward slashes, no leading `./`, so `.\src\x.ts` from PowerShell matches `src/x.ts`.

### `const tree = diskTree();`

The repository, read lazily.

### `const results = RULES.map`

Every rule runs, even for one file: a rule may need the whole tree to judge one file (whether a test's subject exists, whether a file is on the length list).

### `const where = (deviation`

A deviation's place as an editor link: `path:line`.

### `const [file = ""] = deviation.key.split("#");`

The key without the export's name.

### /^\s*return .\$\{file\}/

With the line when there is one.

### `if (flag("--summary")) {`

How many deviations each rule finds, one line per rule.

### `} else if (listed) {`

One rule's sentence and its deviations, the rule found by id.

### `if (!result) {`

A wrong id lists the right ones and exits with 2, which is not a deviation.

### `console.log(result.rule.rule);`

The rule's sentence first.

### `for (const deviation of result.deviations) console.log(`

Then each place and what to do there.

### `} else {`

The plain check, and what the test, CI and the editor hook rely on.

### `const inScope = (key: string) =>`

Every deviation with no files given; else those in the files: the key is the file, or the file and an export's name.

### `let failed = false;`

Set as soon as one rule has a deviation in scope.

### `const found = result.deviations.filter`

This rule's deviations in scope; a rule with none prints nothing.

### `failed = true;`

One is enough to fail.

### `const lines = found.map`

Each as its place and message, under the rule's id and sentence.

### `if (failed) {`

A pointer to the guide, then exit code 1, which fails a script, a hook or a CI step.

### `if (files.length === 0) console.log(`

A clean run of the whole tree says so; a clean run of one file says nothing, since the editor hook reads silence as fine.

## scripts/standard/vocabulary.ts#feature
<!-- lines: all -->

### `/** The folders a feature folder may hold`

Three folders, and nothing else but other feature folders: a product's modules are feature folders inside the product's.

### `/** The files a feature folder may hold`

The files that may sit beside those folders, each with what it holds. The key is the file's name; the text is the guide's description.

### `"schema.ts":`

The Zod schemas and the types they give.

### `"search.ts":`

The one file a route imports statically; the rest are imported inside its loader, so they stay out of every page's JavaScript.

### `"keys.ts":`

The reads: the query keys, the query options and the mutations, then the TanStack DB collections.

### `"columns.tsx":`

The only two `.tsx` files that may sit beside the data: a list's columns and its filters, which the list page and its route both use.

### `"labels.ts":`

Labels for enum values, constants, types no schema gives, links to the feature's pages and the command palette's actions.

### `"load.ts":`

What a feature's routes run: their loaders and their heads, so the route file stays thin.

### `"store.ts":`

A TanStack Store, for state that is neither the server's nor the URL's.

## scripts/standard/rules/structure.ts#feature
<!-- lines: all -->

### `const FEATURES = "src/features/";`

Every rule here starts from the features folder.

### `const SUBFOLDERS`

The three subfolders as a set, to test a path's parts against.

### `/** The part of a feature file's path`

Which of the three a file sits in, at any depth: `src/features/<product>/<module>/lib/x.ts` is in `lib`.

### `return file`

The path after `src/features/`, cut into its folders.

### `.slice(0, -1)`

The file's own name left out: a file named `lib.ts` is not in a folder called `lib`.

### `.find((part) => SUBFOLDERS.has(part));`

The first of the three among its folders, or undefined.

### `/** Code files that sit directly`

The loose files: code under `src/features/` that is in none of the three, beside `schema.ts` and the rest.

### `subfolderOf(file) === undefined`

`isCode` leaves out declaration files and anything that is not TypeScript.

### `const featureFile: Rule = {`

The first rule. Its sentence is built from the lists, so a word added to `FEATURE_FILES` is in the rule's text at once.

### `file.endsWith(".ts") && !(base(file) in FEATURE_FILES)`

A loose `.ts` file whose name is not on the list.

### `message: base(file).startsWith("use-")`

A hook gets told where hooks go; anything else is pointed at `lib/` or `hooks/`.

### `const featureComponent: Rule = {`

The second rule: the loose `.tsx` files.

### `!isStory(file)`

A story beside a loose component is moved with it, so it isn't reported twice; `columns.tsx` and `filters.tsx` are on the list.

### `move it (and its stories)`

To `components/`, where `component-role` then checks its name.

### `const featureLib: Rule = {`

The third rule: what the two folders hold.

### `for (const file of tree.files) {`

Every code file under the features folder.

### `const folder = subfolderOf(file);`

Which folder it is in decides what is checked.

### `const react = file.endsWith(".tsx")`

A `.tsx` file is React by its JSX; a `.ts` file is, if it imports `react` or a subpath of it (`react/jsx-runtime`).

### `if (react)`

React in `lib/` is the deviation: the folder is for code a server, a test or a script can import without React.

### `} else if (folder === "hooks"`

In `hooks/`, only `use-<thing>` files.

### `return found;`

Both kinds of deviation, in the tree's order.

## scripts/standard/rules/structure.ts#tests
<!-- lines: all -->

### `// tests/api:`

The four folders of Vitest's projects: pure logic, the server on PGlite, components in jsdom, and the HTTP contract against a built server.

### `const isTest`

A Vitest file under `tests/`. The browser suite is `e2e/` and its files are `.spec.ts`, so neither rule reads it.

### `const testPlace: Rule = {`

A test outside the four folders is in no Vitest project, so it would never run.

### `!TEST_FOLDERS.some`

The message says what each folder is for, so the fix is a choice, not a guess.

### `/** Every name a test can be about`

What a test may be named after, gathered from the tree once.

### `for (const file of tree.files) {`

Only the source, the scripts and the browser suite have subjects.

### `names.add(stem(file)`

Each file's name without its extension and a `.stories`, `.server`, `.client` or `.config` part: `auth.server.ts` gives `auth`.

### `for (const part of file.split("/")`

Each folder too, without the router's leading `_` (`_taskline` gives `taskline`).

### `return names;`

Every name in one set.

### `const testName: Rule = {`

The second rule: a test file is named after its subject.

### `const known = subjects(tree);`

The names, and the deviations found.

### `tree.files.filter(isTest)`

Every test file.

### `// A folder of tests`

A test in a folder named after a subject (`tests/unit/standard/`) passes whatever its own name.

### `const words = stem(file)`

The test's name in words: `test-crud-service.test.ts` gives `test`, `crud`, `service`.

### `const named = words.some`

Named if its first words name a subject: `test-crud-service`, then `test-crud` (a feature), then `test`. So `<subject>-<topic>` passes, and so does a subject whose own name has dashes.

### `if (!named)`

Nothing matched: the file is named after nothing in the source.

### `return found;`

The tests named after nothing.

## scripts/standard/rules/structure.ts#size
<!-- lines: all -->

### `/** A file's length in lines`

Lines as `wc -l` and an editor count them: a final newline doesn't start one more.

### `/** Whether a file holds a layer's lines`

A line ending in a layer's marker, or a block between a layer's start and end markers: what `pnpm strip-demo` removes.

### `const SIZES_FILE`

The list's file, named in the messages.

### `const fileSize: Rule = {`

The rule's sentence names the limit and the list from their constants, so it can't say another number.

### `const files = [`

The app's source with its stories, and the scripts. Tests and browser flows are not held to it: a test file lists cases, and is read one case at a time.

### `for (const file of files) {`

Each file's length.

### `const listed = OVERSIZED_FILES[file];`

Its listed length, if it is on the list.

### `if (listed === undefined) {`

Not listed: over 500 is a deviation, and the message names the three ways to split.

### `} else if (length > listed) {`

Listed and longer than its length: it grew. It splits, as a new file would.

### `} else if (length < listed`

Listed and shorter: its length in the list comes down, unless it has a layer's lines.

### /^\s*length > FILE_SIZE_LIMIT$/

Still over 500: the new length goes in the list. At 500 or under, it leaves the list.

### `// The list describes this repository`

An entry whose file is gone (renamed, split away) is a deviation of the list itself. Only where the list's file is in the tree, so the rules' fixture, which has none, isn't told about this repository's files.

### `return found;`

Every file that grew, shrank without its entry following, or left.

## scripts/standard/sizes.ts
<!-- lines: all -->

### `The file-size limit and the files allowed`

The two halves of the rule, and how the list changes: down only, by itself; up or longer only by a decision.

### `/** The most lines a source file`

The limit, used by the rule's check, its sentence and its messages.

### `/** The files over the limit when the rule came in`

The list, as it was when the rule came in and as it has changed since: down by itself, up only by a decision. A line with a layer's marker leaves with its layer.

### `"scripts/strip-demo.ts": 763,`

The tool that removes the layers, one of three core files still over the limit. Decision 0475 raised it by three lines, the paths of the README's pictures.

### `"src/components/data-table/data-table.tsx"`

Listed at 607 when the rule came in, now 516: the lessons of the UI kit moved its row keys and its header cell to their own files.

### `"src/features/admin/lib/sections.ts"`

The admin's sections, then the products' long files, each with its layer's marker.

## scripts/standard/rules/names.ts#role
<!-- lines: all -->

### `const componentRole: Rule = {`

The rule and the one sentence it checks.

### `check: (tree) =>`

Every `.tsx` file under the features but stories and the two data files (`columns.tsx`, `filters.tsx`): the components, wherever `feature-component` puts them.

### `.filter((file) => !ROLES.has(`

The last word of the file's name (`test-crud-list` gives `list`) against the roles.

### `.map((file) => ({`

One deviation per file, keyed by its path.

### /^\s*message: /

The word it found, and where the list of roles is.

## scripts/standard/rules/names.ts#exports
<!-- lines: all -->

### `const isFunction`

A value that is a function: a helper `schema.ts` may export, as Test CRUD's `toTestCrudInput` turns the form's values into the function's input.

### `const isConstant`

A name in capitals, digits and underscores: a constant, as `TEST_CRUD_SCOPES` is.

### `const exportName: Rule = {`

The rule's sentence lists each file's suffix; the check collects the exports that break it.

### `for (const file of tree.files) {`

Only the features' files.

### `const name = base(file);`

The file's name decides what its exports are held to.

### `const suffixes = EXPORT_SUFFIXES[name];`

`keys.ts`, `queries.ts` or `collection.ts` each have their suffixes; any other file none.

### `const values =`

Only the value exports of those files and `schema.ts`: a type may be named anything (`TestCrudInput`).

### `for (const item of values) {`

Each export, checked against its file's suffixes.

### `if (suffixes.some(`

Ending in one of them passes; else the export is reported, keyed by file and name, at its line.

### `an export of`

Anything else in those files belongs in another: a helper in `lib/`, a constant in `constants.ts`.

### `} else if (`

In `schema.ts`: a value with an initializer that is not a function,

### `!isConstant(item.name) &&`

not a constant,

### `!item.name.endsWith("Schema")`

and not named as a schema is reported, at its line.

### `a schema is named <thing>Schema`

The type a schema gives is its name without the suffix, so the pair reads `testCrudInputSchema` and `TestCrudInput`.

### `return found;`

The exports that break the rule.

## scripts/standard/rules/names.ts#messages
<!-- lines: all -->

### `/** The names a message may start with`

The prefixes the tree allows, built from its folders, so a new feature's messages are allowed as soon as its folder exists.

### `for (const file of tree.files) {`

Only the paths under the features folder.

### `const [, , feature, app, ...rest]`

The parts after `src/features/`: the feature's folder, and what is below it.

### `if (feature && app)`

A folder with something in it is a feature: `test-crud` gives `test_crud`, in snake_case like the messages.

### `// The showcase apps`

A folder whose features sit one level down gives each of those a prefix too.

### `return [...names];`

Every prefix, as a list.

### `const messageName: Rule = {`

The rule: a feature's name, spelled out, or a word of the shared kit.

### `if (!tree.files.includes("messages/en.json"))`

A tree without the message files (a fixture made for another rule) has nothing to check. The English file is enough: `pnpm i18n:check` keeps the Nepali file's keys the same.

### `const features = featureWords(tree);`

The prefixes, read once.

### `const strangers = new Map`

Each unknown first word and how many keys start with it.

### `for (const key of Object.keys(`

Every key of the English messages.

### `if (key.startsWith("$")) continue;`

`$schema` is the file's own field, not a message.

### `const first = key.split("_")[0]`

The key's first word.

### `if (SHARED_MESSAGE_WORDS.has(first))`

A word of the shared kit (`crud`, `common`, `error`, …) is allowed.

### `if (features.some(`

The key is a feature's name or starts with it and an underscore; a feature's name may have several words, so it is matched whole, not by the first word.

### `strangers.set(first`

Anything else is counted under its first word.

### `return [...strangers].map(`

One deviation per first word.

### `const product = PRODUCTS.find(`

A first word that is a product's table prefix: messages written with the short prefix the product's tables use.

### `return {`

Keyed by the first word, since no file or line would help.

### `message: product`

Told to spell the product's name; any other word is told it names nothing, and where the shared words are.

## scripts/standard/hook.ts
<!-- lines: all -->

### `The editor hook (.claude/settings.json, PostToolUse`

When it runs, and what it does: format, lint, check, and hand back what is left.

### `It reads the hook's JSON from stdin`

Claude Code's hook contract: the tool's input on stdin, a decision on stdout. A failure of the hook itself must not stop the session's work.

### `echo '{"tool_input"`

How to try it by hand.

### `import { spawnSync }`

Only Node's own modules: the hook starts fast and needs nothing installed beyond the project.

### `const root = path.resolve(`

The repository's root, from this file's place, whatever folder the session is in.

### `/** What Biome reads here`

The extensions Biome formats and lints.

### `/** The standard reads the same roots`

The folders the standard's rules read; a file elsewhere has no rule to break.

### `/** Enough of an answer to act on`

A long answer is cut: the first problems are enough to start on, and the commands print the rest.

### `function editedFile()`

The edited file's path, relative to the root, or nothing.

### `const input = JSON.parse(readFileSync(0`

File descriptor 0 is stdin, read whole.

### `input.tool_input?.file_path`

The path the Edit or Write tool was given; nothing if the input has none.

### `const relative = path.relative(`

Relative to the root, with forward slashes, as the standard's keys are written.

### `return relative.startsWith("..")`

A path outside the repository (or on another drive, where `relative` stays absolute) is left alone.

### `} catch {`

Input that isn't JSON: nothing to check.

### `const run = (...args: string[]) =>`

A script run with the same Node, from the root.

### `const result = spawnSync(`

Synchronously: the hook answers once both checks are done.

### `return { failed: result.status !== 0`

Whether it failed, and everything it printed.

### `const file = editedFile();`

The file, if there is one to check.

### `if (!file || !existsSync(`

No path, a deleted file, or a file under `.claude/` (the sessions' settings, rules and skills, which no rule reads): exit quietly.

### `const problems: string[] = [];`

What is left to fix, from each tool.

### `if (LINTED.test(file)) {`

Biome first, writing its fixes (formatting, safe lints) to the file, with warnings counted as errors as the gates count them.

### `if (biome.failed)`

What Biome could not fix itself.

### `if (CHECKED.test(file)) {`

Then the standard, on this file only: every rule runs, and only this file's deviations are kept.

### `if (standard.failed)`

Its deviations, under their rules.

### `if (problems.length > 0) {`

Nothing to fix: nothing printed.

### `const reason = problems.join(`

Otherwise the session is told to stop and fix: `block` with both tools' output as the reason.

### `reason: reason.length > LIMIT`

Cut to the limit, saying where the rest is.

## scripts/standard/lint/no-ensure-query-data.grit
<!-- lines: all -->

### `language js`

The plugin matches JavaScript and TypeScript.

### `ensureQueryData($options)`

Any call of `ensureQueryData`, on any client, with any options: `$client` and `$options` match whatever is there.

### `register_diagnostic(`

An error at the client, naming the one way: a loader awaits `ensureQuery` from `src/lib/query.ts`.

## scripts/standard/lint/no-own-formatting.grit
<!-- lines: all -->

### `language js`

The plugin matches JavaScript and TypeScript.

### `or {`

Any of four patterns.

### `toLocaleString(`

A value formatted by its own methods (a number's or a date's), or a number formatter made in place; `$...` matches any arguments.

### `} as $format where {`

Whichever matched, named so the error can point at it.

### `register_diagnostic(`

An error on that expression, naming the formatters to use instead.
