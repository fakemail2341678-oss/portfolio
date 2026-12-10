# What the code imports

Every package this repository depends on, and what the code takes from each: how many files import it, how many names, and which names most. The tables in this module are counted from the code each time the course is built, so they say what the code does today, not what it did when the lesson was written. This lesson reads the scan behind them; the lessons after it take the packages a family at a time.

## Every package, by use

`package.json` lists the packages; the table counts their imports in `src`, `tests`, `scripts`, `e2e` and the configs the course reads. A package with no import is still used: by a command (`biome`, `knip`, `drizzle-kit`), by a config (`babel-plugin-react-compiler` through its preset), by a stylesheet (`tailwindcss`, the fonts) or by the type checker (the `@types/` packages). What each one is for is the table at `/dev/docs`.

<!-- table: imports -->

```quiz unimported
`tailwindcss` shows no import at all. How does the app use it?
- [ ] It doesn't: knip would remove it
- [x] The stylesheet imports it (`@import "tailwindcss"` in `src/styles/app.css`), and its Vite plugin, a package of its own, compiles the CSS
- [ ] Through `cn`, which calls it at render time

The scan reads TypeScript and JavaScript only. `cn` calls `tailwind-merge`, which only knows Tailwind's class names; it doesn't load Tailwind.
```

## How the tables are counted

<!-- code: scripts/learn/imports.ts#scan -->

A line `<!-- table: imports:<package> -->` in a lesson shows one package's names: each with the module it comes from when the package has several (`@tanstack/react-start/server`), whether the code takes it as a value or only as a type, how many files import it and the first of them, the app's own code before the tests. A package `package.json` doesn't list, or one nothing imports, fails the build of the course.

```quiz preprocess
The feature generator holds whole files as template strings, imports included. Why don't those count?
- [ ] The generator's folder is left out of the scan
- [x] TypeScript's pre-processor reads tokens, so an `import` inside a string is part of the string, not a statement
- [ ] The scan only counts files under `src`

`scripts` is scanned like the rest; the pre-processor's scanner is what tells code from text.
```

## Reading the tables

- **Most files is not most important.** `lucide-react` is in hundreds of files, one icon each; `@tanstack/react-router-ssr-query` is in one, and every page depends on it.
- **"type" means it leaves no code.** A name taken only as a type is erased by the build: the package is in the type checker's work, not the browser's.
- **A whole module** shows as `* as …`, a default import as `default`, and an import made for its effect as `import "…"`.
