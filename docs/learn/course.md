# Learn

The course through this repository: what a developer, or an AI session, needs to work here. With `pnpm dev` it is the page `/dev/learn`, one page per lesson. Every block of code in it is taken from the real files by `learn:start <name>` and `learn:end <name>` markers, highlighted when the data is built, and explained line by line where `docs/learn/notes/` has notes for it, so it shows the code that runs (decision 0447). The guides' sections it shows are read from the guides, and its tables of packages, of the standard's rules and of every test file from the repository (decision 0386). `/dev/learn/reference` lists every export of the shared folders, built from the source with its doc comment, its first use and its live example (decision 0316). Each lesson names the guide that says more.

## Start here

Get the app running, and the commands you will use every day.

1. [Run it](lessons/run-it.md)
2. [Every script](lessons/every-script.md)

## The rules

What every change follows, and where each kind of code goes.

1. [Rules that keep the project whole](lessons/rules.md)
2. [File structure](lessons/file-structure.md)
3. [The standard: names and conventions](lessons/the-standard.md)

## How it works

A request through the layers, then a feature built step by step, and the parts every feature uses.

1. [A request, end to end](lessons/request-end-to-end.md)
2. [Build a feature](lessons/build-a-feature.md)
3. [The kit: components](lessons/the-kit.md)
4. [Tables and filters](lessons/tables-and-filters.md)
5. [Forms](lessons/forms.md)
6. [Writes](lessons/writes.md)
7. [State](lessons/state.md)
8. [Errors](lessons/errors.md)
9. [i18n](lessons/i18n.md)
10. [Auth and RBAC](lessons/auth-and-rbac.md)

## Tests

How the work is checked, and every test file there is.

1. [Tests and the gates](lessons/tests-and-gates.md)
2. [Every test file](lessons/every-test-file.md)

## Reference

What the repository is built on, its layers, and the lists to check a change against.

1. [The packages we use and why](lessons/packages.md)
2. [The products' layers](lessons/layers.md)
3. [Checklists](lessons/checklists.md)
4. [Rules for AI sessions](lessons/ai-sessions.md)
