# The UI kit: the frames and the brand

Notes for the module "The UI kit", part 2: what the root renders around every page (`src/components/layout/`), the two smaller frames (`app-header/`, `auth-shell/`) and the brand (`brand/`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/components/layout/theme.tsx
<!-- lines: all -->

### `import { ScriptOnce }`

`ScriptOnce` is the router's inline script for the server's HTML; three icons; the preference types from the Store.

### `const DARK_QUERY =`

The media query for the system's dark mode, used by the script and by the sync below, written once.

### `Attributes for <html>: the theme`

The theme and the presets are attributes on `<html>`, read from the preference cookies on the server. The CSS keys off them, so the first byte is already in the right colours.

### `export const preferenceHtmlProps`

The root route spreads this on `<html>`, with the four preferences from the Store (the lesson "Preferences in the Store").

### `className: theme === "dark"`

An explicit "dark" is the `dark` class from the server. "light" and "system" get none here.

### `"data-theme": theme,`

The theme as chosen (the script below reads "system" from it), then the accent, the radius and the density, each a set of CSS variables in `app.css`.

### `Inline, render-blocking script`

"system" depends on the screen the page lands on, which the server can't know. A script in `<head>` runs before the body paints, so a dark system never flashes light.

### `export function SystemThemeScript()`

`ScriptOnce` writes the script into the server's HTML only, carries the CSP nonce (the strict CSP refuses an inline script without it), and removes itself once run.

### `(function(){var d=document.documentElement;`

The script: if the theme is "system" and the system is dark, add `dark`. Plain ES5 in a string: it runs before any bundle has loaded.

### `Keeps <html class="dark"> in sync`

After hydration, React owns `<html>`: this keeps the class right when the preference changes, and when the system switches while the page is open.

### `export function ThemeSync(`

It takes the theme in force: the preference as the section resolves it (a section can force its own).

### `// Layout effect:`

A layout effect runs before the browser paints: React rewrites `className` when the theme leaves "dark", and the effect puts the class back before the frame shows.

### `const root = document.documentElement;`

`<html>`, and the system's dark-mode query.

### `const apply = () =>`

Dark when chosen, or when "system" and the system is dark; otherwise not.

### `apply();`

Applied at once. For any theme but "system", that is all.

### `media.addEventListener("change", apply);`

For "system", follow the system while the page is open, and stop listening when the theme changes or the component goes. The component draws nothing.

### `Icon and name of each theme`

One icon per theme, for every place the choice is offered: the header's toggle, the user menu, the palette, the appearance settings.

### `Each theme preference's label`

The labels as message functions, not strings: a module-level constant may hold `m.theme_light` but must never call it, or the server would freeze the first request's locale.

### `Whether a string is a theme preference.`

A type guard: a menu's value is a `string`, and this narrows it to a theme before it is stored.

## src/components/layout/skip-link.tsx
<!-- lines: all -->

### `import { createContext } from "react";`

A context, and the messages.

### `Spread on every page's <main>`

The target the skip link jumps to.

### `export const MAIN_CONTENT`

The id the link points at, and `tabIndex: -1`: the element can take the focus from the link, and the Tab key still passes it by.

### `True below a page's <main>`

The context that says "inside `<main>` already", so a status page drawn there becomes a section instead of a second `<main>` (the lesson "When a page fails").

### `export const InsideMain`

False by default; `Page` provides true.

### `The first tab stop of every page`

The skip link: the first thing Tab reaches, so a keyboard user jumps past the header and the sidebar to the page.

### `export function SkipLink()`

Rendered once, by the root.

### /^\s*href=\{/

A plain link to the fragment `#main-content`: it works before hydration, and without JavaScript.

### `className="sr-only`

Hidden but read by screen readers (`sr-only`); on focus it shows, fixed at the top corner (`start-3`: left in a left-to-right page), above everything.

### `data-testid="skip-link"`

A test id, then the text: "Skip to content".

## src/components/layout/shortcuts-provider.tsx
<!-- lines: all -->

### `import { HotkeysProvider }`

TanStack Hotkeys' provider, and the context for the single-key preference.

### `The app's defaults for every keyboard shortcut`

Every shortcut is registered with `useShortcuts` (decision 0299); its defaults are set here, once.

### `a key press another handler already took`

A field's Enter, a menu's arrows, a dialog's Escape: the widget that handled the key called `preventDefault()`, and no shortcut answers it too.

### `the event keeps travelling`

No `stopPropagation`: a listener further out still sees the key.

### `the single-key preference`

A shortcut of one character key (C, J, K) can get in the way of a screen reader's or a voice user's keys: the user can turn single keys off (WCAG 2.1.4), and this context carries the choice.

### `Two mounted components must not bind one key`

Why that is a rule: both would answer, and the package's warning in the console fails the browser review.

### `export function ShortcutsProvider({`

The preference and how to store a change, from the root, which has them from the Store.

### `singleKeys?: boolean;`

The props' types.

### `return (`

The preference's context outermost, so `useShortcuts` can read it.

### `<HotkeysProvider defaultOptions=`

`ignoreDefaultPrevented` and `stopPropagation: false` are the two rules above, as the package's options.

## src/components/layout/hydration-mark.tsx
<!-- lines: all -->

### `import { useEffect } from "react";`

Only an effect.

### `once React has hydrated the root`

A mark the end-to-end tests wait for: an effect runs only after hydration, so the mark means "React is in charge and the shortcuts are bound".

### `The route's Suspense boundaries may hydrate after it`

Not the whole page, though: a page's parts may hydrate later, so a test also waits for the control it uses. Waiting for the network to be idle isn't enough on a slow machine (decisions 0392 and 0413).

### `export function HydrationMark()`

Rendered once, by the root, after everything else.

### `document.documentElement.dataset.hydrated`

`data-hydrated=""` on `<html>`, once (empty dependencies). It draws nothing.

## src/components/layout/site-header.tsx
<!-- lines: all -->

### `import { Link, type LinkProps }`

The router's `Link`, the session hooks, the client's environment, the admin check, the messages.

### `import { LanguageSwitcher }`

The header's three parts from this folder.

### `const navLink =`

One class for every link in the header: muted, the foreground on hover, a focus ring for the keyboard, and the full colour for the current section (the router sets `data-status="active"` on an active `Link`).

### `A section link in the header.`

A section's link: where it goes, and its label as a message function, called at render time in the current locale.

### `The app header. There is no global header`

Each section draws its own frame (decision 0161): a header here would be wrong for the portfolio, the admin and the apps alike.

### `export function SiteHeader({`

The section's links (none by default), and where signing out lands.

### `links?: ReadonlyArray<SiteHeaderLink>;`

The props' types.

### `Where signing out lands`

A section can send a signed-out user somewhere other than the home page (decision 0396): `/dev` sends them to its sign-in.

### `// Filled by the root route's beforeLoad`

The session is read once per request, on the server, before anything renders: the header knows who is signed in on the first byte, with no flash of "Log in".

### `const signOut = useSignOut(`

Signs out, then goes to `signedOutTo`.

### `const admin = session && canEnterAdmin`

Whether to offer "Admin": a signed-in user with a permission of the admin area.

### `return (`

A `<header>` outside `<main>`: the page's banner landmark.

### `<NavigationProgress />`

The loading line, at the top of the window.

### `{/* Wraps onto two rows`

The bar wraps on a narrow screen instead of scrolling sideways.

### `{/* Brand name from config`

The brand, from the environment, the same in both languages, linking home.

### `{links.length > 0 || admin ? (`

A `<nav>` only when it holds something: an empty landmark is noise to a screen reader.

### `<nav aria-label={m.nav_label()}`

Named, because a page has more than one navigation (the language switcher is one too).

### `{links.map((link) => (`

The section's links.

### `<Link key={link.to}`

`activeOptions.exact`: a link to `/dev` is active on every page under it unless it asks for an exact match.

### `{admin ? (`

"Admin", for those who may enter it. The admin layout checks again on the server: the link is a courtesy.

### `<div className="ml-auto`

The rest, pushed to the end of the bar.

### `<LanguageSwitcher />`

The language and the theme, on every frame.

### `{session ? (`

Signed in: the account page and "Log out".

### `<Link to="/account"`

The account page.

### `<button type="button" onClick={signOut}`

Signing out is an action, so a button, styled like the links beside it.

### `<Link to="/login"`

Signed out: "Log in".

## src/components/layout/language-switcher.tsx
<!-- lines: all -->

### `import { useRouterState }`

The router's state, `cn`, the messages, and Paraglide's runtime: the current locale, the list of locales, and `localizeHref`.

### `const languageNames`

Each language's name, as a message function. Each name is written in its own language in both message files ("English", "नेपाली").

### `Links to the current page in each locale`

What the switcher links to: this page, with its search, in each language.

### `Plain <a> elements (not router <Link>) on purpose`

Why not a `Link`: the server must render the other language, its `<html lang>` and its fonts. A full load does that, and works without JavaScript.

### `export function LanguageSwitcher(`

A class from the frame that places it.

### `// The router location is already de-localized`

The path without `/ne` (the router's rewrite took it off) and the search string: the page as the app knows it.

### `const current = getLocale();`

The locale this page renders in.

### /^ {2}return \($/

A `<nav>` of its own, named "Language".

### `<ul className=`

A list of links, one per locale.

### `{locales.map((locale) => {`

For each locale, whether it is the current one, and its link.

### `href={localizeHref(href, { locale })}`

The same page in that locale: `/ne/work?tag=x` for Nepali, `/work?tag=x` for English.

### `hrefLang={locale}`

`hrefLang` tells what the link leads to; `lang` tells a screen reader how to say the link's text ("नेपाली" in a Nepali voice on an English page).

### `aria-current={active`

The current language is marked for screen readers, not only drawn bold.

### `className={cn(`

The link's classes.

### `"rounded-md px-2 py-1`

Every link: padding, the hover background, the focus ring.

### `active ? "font-semibold`

The current one bold, the other muted.

### `// On non-Nepali pages`

On an English page, "नेपाली" is drawn with the system's Devanagari face: loading a web font for one word would cost every English page 121 kB.

### `{languageNames[locale]()}`

The name, called at render time.

## src/components/layout/theme-toggle.tsx
<!-- lines: all -->

### `import { DeferredMenu }`

`DeferredMenu` (the lesson "Links, pagination and menus"), the button, the theme from the Store, the messages and the theme's icons and labels.

### `const loadThemeMenu =`

The menu's module, loaded when the button is first used: the dropdown's code isn't in the page's first JavaScript.

### `Light / dark / system picker`

The header's theme button.

### `export function ThemeToggle()`

No props: it reads and sets the theme through the Store.

### `const { theme } = useTheme();`

The theme preference.

### `const Icon = THEME_ICONS[theme];`

Its icon: sun, moon or screen.

### `return (`

The deferred menu: the trigger renders now, the menu once asked for.

### `load={loadThemeMenu}`

How to load the menu, and its props (none).

### `trigger={`

The button that is drawn now, a ghost icon button.

### `aria-label={`

An icon button's name says the current choice ("Theme: Dark"): the icon alone says nothing to a screen reader.

### `<Icon aria-hidden />`

The icon, hidden from screen readers since the label says it.

## src/components/layout/navigation-progress.tsx
<!-- lines: all -->

### `import { useRouterState }`

The router's state, two hooks, `cn`.

### `Loads quicker than this`

150 ms: a page that loads faster than that never shows the line.

### `How long the finished line stays`

The full line stays 240 ms, then goes.

### `type Phase =`

Three states: nothing, growing, full.

### `A thin line across the top of the window`

The line, and why it is only decoration: the pending page says "Loading…" in words when a load lasts.

### `Each section's frame mounts it`

Every frame mounts one, in its own colour.

### `export function NavigationProgress(`

A class, for a frame's own colour.

### `const loading = useRouterState`

Whether the router is loading: a loader, a lazy chunk.

### `const [phase, setPhase]`

The phase, starting at nothing.

### `useEffect(() => {`

Runs when loading starts or stops.

### `// timer: the bar shows only`

Loading: show the line after 150 ms. A load that ends sooner clears the timer, and nothing shows. The `// timer:` comment is the standard's required reason for a `setTimeout` outside Pacer.

### `setPhase((current) =>`

Loading stopped: if the line was showing, fill it; if not, stay at nothing.

### `// timer: the finished bar`

Then, 240 ms later, hide it.

### `if (phase === "idle") return null;`

Nothing at all while idle.

### /^\s*return \($/

The line: one element, hidden from screen readers.

### `aria-hidden`

Its phase as an attribute: the CSS animates by it.

### `className={cn(`

Its classes, the frame's last.

### `"nav-progress pointer-events-none`

Fixed at the top, above everything, 2 px high, scaled from the left in the accent. The animation in `app.css` moves only `transform`, which costs no layout; under reduced motion it stands still.

## src/components/app-header/app-header.tsx
<!-- lines: all -->

### `import { Link, useNavigate }`

The parts it is made of: the brand, the layout's language, theme and progress, the shell's keys, the user menu, a button, the session.

### `The compact header of signed-in pages`

The account page's frame: smaller than the site header, with a user menu in place of the links.

### `export function AppHeader()`

No props: what it shows depends on the session.

### `const session = useSession();`

The session, from the root's `beforeLoad`.

### `const navigate = useNavigate();`

For the "home" key.

### `const admin = session && canEnterAdmin`

Whether the user may enter the admin area.

### `return (`

A fragment: the progress line and the keys sit beside the header, not inside it.

### `<NavigationProgress />`

The loading line.

### `<ShellShortcuts home=`

The frame's shell keys (decision 0311): G H goes to its home, the account page, and ? opens the shortcuts dialog.

### `<header className="sticky`

Sticky at the top, translucent with a blur where the browser can blur.

### `<div className="mx-auto flex h-12`

A 3 rem bar, centred.

### `<Link to="/" className="me-auto`

The brand, linking home, and pushing the rest to the end (`me-auto`: the end in either direction of writing).

### `{admin ? (`

"Admin" in a named navigation, for those who may enter.

### `<LanguageSwitcher />`

Language and theme, as on every frame.

### `<UserMenu signedOutTo="/login" />`

The user menu: the account, and signing out, which lands on the sign-in page.

## src/components/auth-shell/auth-shell.tsx
<!-- lines: all -->

### `import { Link }`

The brand and its art, the layout's parts, the consent button, the messages.

### `The frame of the sign-in pages`

The frame of every page a visitor reaches without an account: sign in, sign up, reset a password, verify an email, the health page.

### `export function AuthShell(`

What it frames goes in as children, and brings its own `<main>`: the sign-in layout puts one around its outlet.

### `return (`

A grid of two columns on a wide screen.

### `<div className="grid flex-1 lg:grid-cols`

The page's column a little narrower than the art's. `minmax(0, …)` lets a column shrink below its content's width.

### `<div className="flex min-h-dvh flex-col">`

The page's column, at least the screen's height: the header, the page, the footer at the bottom.

### `<NavigationProgress />`

The loading line.

### `<header className="flex h-14`

A slim header: the brand on one side, language and theme on the other.

### `<Link to="/" className="rounded-md`

The brand, linking home, with a focus ring.

### `<div className="flex items-center gap-1">`

The language switcher and the theme toggle.

### `<div className="flex flex-1 flex-col">{children}</div>`

The page, taking the room between the header and the footer.

### `<footer className=`

The footer: what the site is built with, and the cookie-consent settings, reachable from every page.

### /^\s*<div$/

The art's panel, hidden below `lg`: on a phone the page is one column.

### `<ContourArt className=`

The contour art filling the panel, in the accent (`text-primary`: the art draws in `currentColor`).

### `{/* A soft fade`

A gradient from the panel's colour at the bottom, so the lines fade out instead of stopping at an edge.

## src/components/brand/brand.tsx
<!-- lines: all -->

### `import { clientEnv }`

The client's environment (the product's name) and `cn`.

### `The product mark: three contour rings`

The mark is the contour art in small: three rings. It is decoration; the name or the link carries the meaning.

### `export function BrandMark(`

A class for its size and place.

### `<svg viewBox="0 0 24 24"`

A 24-unit square, hidden from screen readers, 1.5 rem by default, in the accent colour.

### `<rect width="24"`

A rounded tile in the accent's subtle tint, under the rings.

### `d="M12 4.6c4.4`

The outer ring: a slightly irregular circle, as a contour is, at 45% strength.

### `d="M12.2 7.4c`

The middle ring, stronger.

### `d="M12.3 10.1c`

The summit: a filled dot. The colours are `currentColor` and a theme token, so the mark follows the theme and the accent.

### `Mark plus the product name`

The mark and the name together: what a header shows.

### `export function BrandName(`

A class from the header that places it.

### `<span className={cn("flex min-w-0`

A row that may shrink (`min-w-0`), in the heading's face.

### `<BrandMark />`

The mark.

### `<span className="truncate">`

The name from `VITE_APP_TITLE`, cut with an ellipsis on a narrow screen instead of pushing the header wider.

## src/components/brand/contour-art.tsx
<!-- lines: all -->

### `import { cn } from "@/lib/utils";`

Only `cn`: the art is plain SVG and arithmetic.

### `Generative contour lines, like a topographic map`

What it draws, and the two properties that matter in a server-rendered app: the same seed draws the same lines everywhere, so the server's SVG and the browser's agree; and it is pure SVG, with no script and no image to load.

### `Used by the sign-in pages' brand panel`

Where it is used.

### `const WIDTH = 600;`

The drawing's own units, 600 by 800; the SVG scales to its box.

### `const POINTS = 28;`

Each ring is drawn through 28 points.

### `mulberry32: a tiny seeded PRNG`

A random number generator that takes a seed. `Math.random()` would draw different art on the server and in the browser, and hydration would fail.

### `const random = (seed: number) => {`

The state, as an unsigned 32-bit integer (`>>> 0`).

### `return () => {`

Each call steps the state by a fixed odd constant.

### `let t = state;`

Then mixes its bits with shifts, XORs and 32-bit multiplications (`Math.imul`).

### `return ((t ^ (t >>> 14))`

A number from 0 to just under 1, like `Math.random()`.

### `type Point = readonly`

A point, x and y.

### `type Wobble =`

A ring's distortion: a few sine waves, each with its strength, its count around the ring, and its start.

### `Whole units: invisible at this scale`

Coordinates are rounded to whole units: a fraction of a unit can't be seen at this size, and short numbers keep the HTML small.

### `A closed ring around`

A ring: an ellipse turned by `rotation`, bent by the wobble. Rings of one hill share the wobble, so they bend together and never cross.

### `const ring = (center`

28 points around the ring.

### `(index / POINTS) * Math.PI * 2`

Each point's angle, evenly around the circle.

### `const bend = wobble.reduce`

The radius's factor at that angle: 1, plus each wave's value there.

### `const [x, y] =`

The point on the bent ellipse, before turning.

### `return [`

Turned by `rotation` and moved to the centre: the usual rotation of a point.

### `A smooth closed path through the points`

A smooth curve through the points, from Catmull-Rom splines as cubic Béziers (SVG's `C`).

### `const smoothPath =`

Takes the points, returns the path's `d`.

### `const at = (index: number)`

A point by index, wrapping around both ends: the ring is closed.

### `let d =`

Start at the first point (`M`).

### `for (let index = 0; index < points.length`

One curve per pair of neighbours.

### `const [p0, p1, p2, p3]`

The curve from `p1` to `p2`, shaped by the points on either side.

### `const c1 = [`

The two control points: a sixth of the way along the neighbours' direction, the conversion from Catmull-Rom to Bézier.

### `d +=`

The curve to `p2`, rounded. After the last, `Z` closes the path.

### `One contour line's path`

A line: its path, and whether it is an index contour.

### `The contour lines for a seed, in drawing order.`

All the lines for a seed. Exported so a test can check that a seed always gives the same lines.

### `const next = random(seed);`

The generator for this seed.

### `const between = (min: number, max: number)`

A random number in a range.

### `const wobble = (strength: number)`

A hill's wobble: three waves, at 2, 3 and 5 bumps around the ring, weaker as they get finer.

### `const spacing = 22;`

22 units between contours.

### `const middle: Point =`

The ridge's middle, somewhere near the centre of the frame.

### `const angle = between(`

The ridge's direction, up to about 35° either way.

### `const half = between(`

Half the distance between the two summits.

### `const summits: Point[]`

The two summits, on either side of the middle along the ridge.

### `const lines: ContourLine[] = [];`

The lines, the contour count so far, and how far out the summits' rings reach.

### `// Each summit's own rings`

First, each summit's own rings.

### `const shape = wobble(0.09);`

A summit's rings wobble more than the outer ones.

### `const rings = Math.floor(`

How many fit before the two summits' rings would meet: fewer for the second, so the two hills differ.

### `reach = Math.max(`

How far the larger summit's rings reach.

### `for (let n = 1; n <= rings; n++)`

Ring after ring, `spacing` apart; every fifth is an index contour.

### `level = Math.max(level, rings);`

The count carries on from the summit with the most rings.

### `// Then the rings around both`

Then the rings around both summits.

### `const shape = wobble(0.035);`

A gentler wobble: the land smooths out away from the peaks.

### `// Out to the frame's farthest corner`

The distance from the middle to the farthest corner: rings beyond it would never show.

### `for (let gap = spacing;`

Ring after ring until they pass the frame, counting levels.

### `const rx = (half + reach + gap)`

Ellipses along the ridge: longer by `half`, so they hug both summits.

### `lines.push({ d: smoothPath(ring(middle`

Each turned to the ridge's angle, every fifth an index contour.

### `Decorative contour-line art drawn from a seed`

The component: a seed (8848 by default, Everest's height in metres) and a class.

### `export function ContourArt(`

An SVG of the drawing's size.

### `viewBox={`

The drawing's units.

### `preserveAspectRatio="xMidYMid slice"`

Cover the box, cropping what doesn't fit, as `object-fit: cover` does for an image.

### `fill="none"`

Lines only, in `currentColor`, hidden from screen readers, never catching the pointer.

### `{contourLines(seed).map((line, index) => (`

A path per line.

### `// The lines are fixed for a seed`

The key is the index. Biome flags that, and the suppression gives its reason: the list never changes order, so the index is a stable key.

### `d={line.d}`

The line's path.

### `strokeWidth={line.index ? 1.4 : 0.7}`

Index contours heavier and stronger, as on a survey map.

### `vectorEffect="non-scaling-stroke"`

The stroke keeps its width in screen pixels however the SVG is scaled.
