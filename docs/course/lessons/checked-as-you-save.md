# Checked as you save

A rule that only CI checks is met an hour later, in another context. So the standard runs at three distances: as a file is saved (the editor hook, for an AI session), on demand (`pnpm standard`, two seconds), and on every push (the test, in `pnpm gates` and CI). Some rules are better said on the line, in the editor: those are Biome's. This lesson reads the hook and the two rules the standard gives Biome.

## The editor hook

`.claude/settings.json` runs this script after each Edit, Write or MultiEdit an AI session makes (a `PostToolUse` hook), with the edited file's path on stdin:

<!-- code: scripts/standard/hook.ts -->

The answer is the session's next instruction: Biome has already formatted the file, and what is left (a lint, a deviation) comes back as the reason to fix it before going on. A person's editor gets the same Biome through its extension, and `pnpm standard` before a commit.

```quiz hook-silence
The file you edited passes Biome and the standard. What does the hook print?
- [ ] "The standard holds: 34 rules, no deviation."
- [x] Nothing: no answer means go on
- [ ] `{ "decision": "approve" }`

`pnpm standard <file>` says nothing when the file is clean, and the hook prints only when there is something to fix.
```

```quiz hook-outside
Click the line that leaves a file outside the repository alone.
<!-- code: scripts/standard/hook.ts -->
answer: `return relative.startsWith("..")`

A session may edit a file anywhere (its memory, a scratch script). A path that leaves the repository's root is not the standard's business, so the hook exits without a word.
```

## Rules on the line: Biome's plugins

Biome runs GritQL plugins: a pattern of code, and the message to show where it matches. `biome.json` turns each on for the folders it holds in.

<!-- code: scripts/standard/lint/no-ensure-query-data.grit -->

<!-- code: scripts/standard/lint/no-own-formatting.grit -->

The formatting plugin holds in `src/` but `src/lib/i18n` (where the formatters are built, from `Intl`) and the vendored `src/components/ui`.

```quiz own-format
A component shows a count with `new Intl.NumberFormat(locale).format(count)`. What happens?
- [ ] Nothing: it uses Intl, as the formatters do
- [x] Biome reports it on that line: numbers are formatted by `src/lib/i18n` (`formatNumber`)
- [ ] `pnpm standard` reports it under `read-path`

Biome's check fails on the plugin's error, in the editor, the hook, `pnpm check` and CI. The formatters keep both languages' digits and separators the same on every page.
```

A rule moves to Biome when a linter can say it on the line (conventions.md, "How it is enforced"): the import boundaries per folder and `console.*` in server code are Biome's too, as `noRestrictedImports` and `noConsole`. What needs the whole tree (a test's subject, a file's place on a list, a function's guards in order) stays a rule of the standard.
