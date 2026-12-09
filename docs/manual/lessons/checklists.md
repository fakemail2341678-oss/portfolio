# Checklists

What each kind of change needs before it is done, as short lists to check against.

**A new page:** a route with search, loader, head and one feature component; the loader awaits its queries; `seo()` if public (and the sitemap), `privateHead()` otherwise; the page in `e2e/support/pages.ts`; both message files.

**A new server function:** a verb of the standard; `require…` then `with…`; `.validator(zodInput(schema))` with a `z.strictObject`; one call into a service; its row in `tests/server/functions-guards.test.ts` (and the product's access test).

**A new table:** its layer's prefix; a migration from `pnpm db:generate --name <layer>_<what>`; `pnpm db:lint`, then `pnpm db:lint --ship`; a list's query budget in `tests/server/db-budgets.test.ts`.

**A new message:** `<feature>_<part>_<name>` in `messages/en.json` and `messages/ne.json` (`pnpm i18n:translate` drafts the Nepali to review); called as `m.key()` at render time; deleted when its UI goes.

**A new shared export:** a comment above it that says what it is for (the standard's `documented-export` rule); it then appears in the reference.
