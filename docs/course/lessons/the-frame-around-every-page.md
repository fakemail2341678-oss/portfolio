# The frame around every page

Before a page draws a thing, the root route has put a frame around it: `<html>` in the user's theme from the first byte, a skip link as the first tab stop, the defaults every keyboard shortcut follows, and a mark the tests wait for. Each section then draws its own header from the same parts: the language switcher, the theme toggle, the loading line. This lesson reads those parts in `src/components/layout/`.

## The theme from the first byte

<!-- code: src/components/layout/theme.tsx -->

The root route (`src/routes/__root.tsx`) spreads `preferenceHtmlProps(…)` on `<html>`, renders `<SystemThemeScript />` in `<head>`, and renders `<ThemeSync />` in the body. `<html>` also carries `suppressHydrationWarning`, for that one element only: the script may have added `dark` before React hydrated.

```quiz system-dark
A user chose "system", and their system is dark. Who adds the `dark` class first?
- [ ] The server, from the preference cookie
- [x] The inline script in `<head>`, before the body paints
- [ ] `ThemeSync`, after hydration

The server knows only "system", not the screen's mode. The script runs before the first paint, so the page never flashes light; `ThemeSync` keeps the class right afterwards.
```

## The first tab stop

<!-- code: src/components/layout/skip-link.tsx -->

`Page` spreads `MAIN_CONTENT` on its `<main>` and provides `InsideMain` (the lesson "The page's frame").

## The keys' defaults, and the hydration mark

<!-- code: src/components/layout/shortcuts-provider.tsx -->

<!-- code: src/components/layout/hydration-mark.tsx -->

`DbScope` and `PacingProvider`, the folder's two other providers, were read in "Collections and DbScope" and "Pacing". `ShellShortcuts` binds a frame's shell keys and the shortcuts dialog for frames with no command palette, and `observability.tsx` holds the consent banner and its button.

## A section's header

The site header is the `/dev` pages' frame; the admin, the apps, the account and the portfolio each have their own. All of them are made of the same parts.

<!-- code: src/components/layout/site-header.tsx -->

<!-- code: src/components/layout/language-switcher.tsx -->

```quiz switcher-link
Why is each language a plain `<a>`, not the router's `Link`?
- [ ] A `Link` can't point at another locale
- [x] A full load has the server render the other language, its `lang` and its fonts
- [ ] Plain links load faster

A client-side navigation would keep this document's `<html lang>`, its fonts and the messages it already loaded. A full load is also what works without JavaScript.
```

<!-- code: src/components/layout/theme-toggle.tsx -->

<!-- code: src/components/layout/navigation-progress.tsx -->
