# Design system: Graphite

Graphite is the look of everything except the portfolio: the admin area, the sign-in pages, the account page, `/dev` and, later, the apps. It is Linear-style: dense, neutral, one accent colour, keyboard first.

The portfolio at `/` has its own scoped system, "Himal" (`src/styles/himal.css`, [portfolio.md](portfolio.md)). <!-- @portfolio -->

Decisions: 0164 (tokens and presets), 0165 (the command palette), 0166 (the dashboard), 0168–0172 (the component kit).

## Tokens

All in `src/styles/app.css`: custom properties on `:root` (light) and `.dark`, mapped to Tailwind utilities in `@theme inline`.

**A product's design is a stylesheet of its own** (decision 0433). `app.css` is linked on every page, so it holds only what every page needs: Graphite, Tailwind's utilities, and each product's `<name>.tailwind.css` (its `@theme` keys, `@utility` blocks and variants, which Tailwind must compile with the rest). The product's tokens, faces and plain rules are `src/styles/<name>.css`, linked by its section layout: `head()` returns `stylesheetLink(css)` and the loader awaits `loadStylesheet(css)` (`src/lib/stylesheet.ts`), so a client-side visit doesn't paint before the sheet applies. A variable that `<name>.css` reads with `var()` sits in a `@theme inline static` block, or Tailwind drops it as unused. Storybook's preview imports every product's sheet.

| Token | Use | Utility |
| --- | --- | --- |
| `--background` | The page | `bg-background` |
| `--surface-1` | Sidebar, muted panels, the sign-in brand panel | `bg-surface-1` |
| `--surface-2` | Cards, popovers, menus (`--card` and `--popover` point here) | `bg-surface-2`, `bg-card` |
| `--foreground`, `--muted-foreground` | Text, secondary text | `text-foreground`, `text-muted-foreground` |
| `--border`, `--input` | Hairlines, control borders | `border`, `border-input` |
| `--accent` | Hover and selected backgrounds (shadcn's name) | `bg-accent` |
| `--primary`, `--primary-foreground` | The brand accent and text on it | `bg-primary`, `text-primary` |
| `--accent-subtle` | A tint of the accent (selected tiles, avatars) | `bg-accent-subtle` |
| `--ring` | Focus rings (the accent) | `ring-ring` |
| `--success`, `--warning`, `--info`, `--danger` | Status: text, icons or a solid fill | `text-success`, `bg-danger` |
| `--<status>-foreground`, `--<status>-subtle` | Text on the solid fill; a tinted background | `bg-success-subtle` |
| `--chart-1…5` | Chart series (chart 1 is the accent) | `fill-chart-1` |
| `--elevation-xs…lg` | Shadows (stronger in dark mode, with a faint top highlight) | `shadow-xs` … `shadow-lg` |

Neutrals are a cool graphite (hue 265, almost no chroma). Dark mode is near-black (`oklch(0.165 …)`, `#0d0e11`), never `#000`. `--danger` is `--destructive`; `--destructive-foreground` is now text *on* destructive (it used to be red text and was unused).

**Type scale** (`@theme`): `text-display` (30 px, page titles on dashboards), `text-title` (22 px, `PageHeader`'s h1), `text-heading` (15 px, section headings), `text-body` (14 px), `text-caption` (12 px). Each sets its line height, and the headings their weight and tracking. The app's `cn` (`src/lib/utils.ts`) knows them, so `cn("text-title", "text-muted-foreground")` keeps both.

**Inter** gets `cv11` (single-storey a) and `ss01` (open digits) on `body`. Tables and anything with `data-figures` (stat cards) use tabular numerals.

## Presets

Three preferences, each an attribute on `<html>`, rendered by the server from a cookie (`preferenceHtmlProps` in `components/layout/theme.tsx`), so there is no flash:

| Preset | Attribute | Values | Sets |
| --- | --- | --- | --- |
| Accent | `data-accent` | `indigo` (default), `violet`, `emerald`, `amber`, `rose` | `--primary`, `--primary-foreground`, `--accent-subtle`, `--chart-2…5` (light and dark) |
| Radius | `data-radius` | `sharp` (4 px), `default` (8 px), `round` (14 px) | `--radius`; `rounded-sm…xl` scale from it |
| Density | `data-density` | `comfortable` (default), `compact` | `--control-height` (36 / 32 px), `--row-padding` (8 / 5 px) |

- **Where they're set:** `/admin/settings/appearance` (each a `TilePicker`, `src/components/forms/tile-picker.tsx`), per browser, like the theme. The store (`useAppearance()` in `src/lib/stores/use-stores.ts`) re-renders `<html>`'s attributes at once, and the cookie makes the next request render them.
- **Controls follow density:** `Button` (default, `sm`, `icon`, `icon-sm`), `Input`, `InputGroup`, `NativeSelect`, `Select` and the filter bar use `h-(--control-height)`; table cells use `py-(--row-padding)`. Use the same variables in a new control.
- **A section's own accent:** a route's `staticData.brand` (`src/lib/section-brand.ts`) puts its accent on `<html>` for every page below it, whatever the visitor picked, and swaps the icons and manifest (Taskline, 0208). On `<html>`, menus and dialogs that portal to `<body>` and the tokens derived from `--primary` follow too. A section with no brand whose ground isn't Graphite's sets `staticData.themeColors` for the browser's frame (the portfolio: Himal's ground, 0468); a manifest's `theme_color` is `manifestThemeColor()` of the same colours.
- **A section's own default theme:** a brand's `defaultScheme: "dark"` makes "system" resolve to dark in that section, on the server, while an explicit Light or Dark still wins; `id` becomes `<html data-section>` for a stylesheet scoped to the whole document, and `themeColors` sets the browser UI's colour (Marquee, 0232).
- **Text size and motion** (decision 0477) are the reader's, not Graphite's: every signed-in user sets them in the account page's Display section (`DisplaySection`, a product's own account page included), and they hold on every page, the portfolio and the products included. The same cookie path renders them on `<html>`: `data-text-size` (`default`, `large`, `larger`) sets the root font size to 100, 112.5 or 125 % (a percentage, so it adds to the browser's own setting), and everything in rem grows with it; `data-motion` (`system`, `reduce`) applies app.css's reduced-motion rules whatever the device says. The `motion-reduce:` and `motion-safe:` variants follow both (`@custom-variant` in app.css), and a script that moves something asks `prefersReducedMotion()` (`src/lib/motion.ts`), never `matchMedia` alone. `tests/unit/motion.test.ts` keeps the two rule sets the same.
- **Scoped accents:** accent selectors match any element, so `<span data-accent="rose" class="bg-primary">` draws a rose swatch inside an indigo page. Only the tokens a preset sets change in such a scope.

## Contrast is tested

`tests/unit/styles-tokens.test.ts` reads `app.css`, applies the rules the way `<html class="dark" data-accent="…">` matches them, resolves `var()`, converts oklch to sRGB and checks every text pair at 4.5:1 in every accent × theme: foreground on every surface, muted text, primary text and fills, sidebar pairs, and each status (foreground on fill, colour on subtle and on surfaces). The browser review sees only the default preset; this test covers the other nine.

## Shells

Each layout renders its own frame (one header per section, 0161):

| Layout | Frame | Where |
| --- | --- | --- |
| `_admin` | `AdminShell`: sidebar, topbar, command palette | `features/admin/components/` (the topbar and user menu: `components/navigation/`, 0318) |
| `_auth`, `_public` | `AuthShell`: the page on the left, contour art on the right (one column on phones) | `components/auth-shell/` |
| `_authed` (account; the apps later) | `AppHeader`: brand, admin link when permitted, language, theme, user menu | `components/app-header/` |
| `dev` | `SiteHeader` with the demo's links, and the footer | `components/layout/site-header.tsx` |
| `_taskline` <!-- @taskline --> | A product of its own (0208): `TasklinePublicFrame` and `TasklineAuthFrame` for visitors, `TasklineShell` (built like the admin shell) for the app; its accent, icons and manifest through `staticData.brand` | `features/taskline/shell/` |

**Admin shell:**
- **Sidebar:** shadcn's `Sidebar` (`components/ui/sidebar.tsx`), collapsing to icons on desktop (labels move into tooltips) and a sheet on phones, chosen by CSS, not by JavaScript (see the pitfalls). Its open state is the `sidebar` preference cookie, not shadcn's own cookie, and its container is sticky rather than fixed, so a banner above it (impersonation) pushes it down. `SidebarInset` is a `<div>`: each page renders its own `<main>`.
- **Sections** come from `ADMIN_SECTIONS` (`features/admin/lib/sections.ts`; Test CRUD's and each generated feature's from `FEATURE_SECTIONS` in `feature-sections.ts`, decision 0454): `group`, `keywords` for the palette, `permission` (`null` for personal pages any admin-area user may open, like Appearance), and `tab` for a tab of the section before it (Permissions beside Roles: the palette lists it, the sidebar doesn't). Ctrl/⌘ B toggles the sidebar.
- **The sidebar's order** (0320): the Dashboard alone at the top, then Portfolio, **Products**, Apps, Content (Test CRUD and every feature `pnpm new:feature` makes), Access and System. Each product (`ADMIN_PRODUCT_ICONS`) is one entry of Products: its name links to its overview, its chevron opens its other sections beneath, and it is open by itself while one of its pages is current. Collapsed to icons, a product is its icon, marked while any of its pages is current. A product's sections are named plainly inside it ("Members", "Settings"), not "Team members" or "Workspace settings".
- **The palette** lists the pages under their sidebar groups and matches a group's name too, so "Marquee settings" finds Marquee's Settings.
- **The dashboard** (`/admin`, 0320): **Needs attention** first, a row per count of things waiting (unread messages, expired Taskline invitations, open Marquee reports, failed Lichess calls), each linking to where it is dealt with; then **At a glance** (users, roles, Test CRUD), then the recent audit events beside the quick actions. A layer adds an attention item in two marked places: its entry in `ADMIN_ATTENTION` (`features/admin/lib/attention.ts`) and its counter in `ATTENTION_COUNTERS` (`src/server/admin/attention.ts`), the counter in its own server code with the read permission of the page it links to; `tests/server/admin-dashboard.test.ts` holds the two lists to the same ids.
- **Topbar:** the trigger, the breadcrumbs (taken out of `PageHeader`), the palette button with its `Kbd` hint, language, theme, and the user menu on phones (the sidebar's footer has it on desktop).
- **Command palette:** see [conventions.md](conventions.md), "The command palette and view transitions". Every palette is `CommandPalette` around its own groups, ending with `PreferenceCommands`; a palette that opens the shortcuts dialog lists `ShortcutsCommand` (`components/navigation/command-palette.tsx`, 0313). A palette whose items come from a server search passes `selected` and `onSelectedChange` and selects the answer's first item itself: cmdk keeps the selection it made while the typing went on (Taskline's, 0326).
- **User menus:** each shell's menu is its own trigger and items around the kit's `UserMenuLabel`, `AccountMenuItem`, `LanguageMenuItems`, `AdminMenuItem`, `ThemeMenuItems` and `SignOutMenuItem` (`components/navigation/user-menu-items.tsx`, 0313). The menu itself is its own module (`*-user-dropdown-menu.tsx`, `ThemeMenu` for the theme toggle), and the trigger renders through `DeferredMenu` (`components/navigation/deferred-menu.tsx`, 0432): the button alone until it is hovered, focused or pressed, so a page that only has these menus doesn't load the Radix menu stack (about 28 kB gzip). A new menu on every page of a section does the same; a menu on a page that already loads the stack (a table, a form) imports the kit's dropdown directly. A product's sign-in and sign-up pages are the auth feature's `ProductSignInPage` and `ProductSignUpPage` in its frame.

**Brand:** `BrandMark` (three contour rings in the accent) and `BrandName` (`components/brand/brand.tsx`). `ContourArt` (`components/brand/contour-art.tsx`) draws a seeded topographic ridge as a server-rendered SVG (`aria-hidden`, same output for a seed everywhere); the portfolio redesign can reuse it.

**Building blocks:** see Components below.

## Page anatomy

Every app and admin page has the same parts, in this order (0309): the **header** (`PageHeader`: the h1, a description, the primary action top right, `PageTabs` along its bottom), the **toolbar** (search, `FilterBar`, saved views), the **content**, **pagination**, and the five states from the kit (empty, loading, error, not found, forbidden: `EmptyState`, the skeletons, `StatusPage`).

**The width policy:** an app or admin page fills its content area at every size up to 1920 and beyond.

| Page | Width | Layout |
| --- | --- | --- |
| A list or a dashboard | `<Page width="full">` | `CrudListPage`, or the dashboard's own grid; fluid |
| A form | `full` | `FormLayout` (`CrudForm` takes `rail`): the form fills the main column, its `FormSection`s put each heading beside its fields, `FormRail`s beside it from `xl` |
| A record | `full` | `DetailLayout`: a main column and an `aside` |
| Settings | `full` | `SettingsLayout`: the sections' navigation and the current one |
| Public pages: a landing page, a gallery, a published form | `wide` or `default` | a centred column like the site's |
| Signing in and long reading (a shared note, an about page) | `narrow` | |

- **A reading measure limits a block of text, never the page:** `max-w-prose` on a paragraph, a description (`PageHeader`'s is `max-w-2xl`), a rich text body.
- **The frames follow:** the admin and Taskline shells fill beside their sidebars; the apps' header (`AppsLayout`) and its guest banner span the window with the pages' padding. Chaal's frame, three Marquee pages and the account pages (`/account`, `/account/delete`, Taskline's account) are still centred columns: the `page-width` list, for Tasks 110 and 116–119.
- **The rule:** `page-width` (conventions.md, "One way for each thing") fails a `Page` narrower than `full` and a centred column of 36rem and up (`mx-auto` with `max-w-xl` or more) unless a `// width: <reason>` comment above it starts with one of `WIDTH_REASONS`: `public`, `reading`, `auth`, `dev`, `board` (a board the screen's height limits). A small centred block (an empty state's `max-w-sm`) is a block, not a page, and needs no reason.

## Loading

- **The navigation line** (`components/layout/navigation-progress.tsx`): a thin line across the top while a client-side navigation loads (loaders, lazy chunks), shown after 150 ms, growing toward the end and filling when the page is ready. Decorative (`aria-hidden`), transform only. Each section's frame mounts it: `AdminShell`, `AuthShell`, `AppHeader`, `SiteHeader`, `AppsLayout` in the accent, the portfolio in ink (0201).
- **The pending page** (`components/errors/pending-page.tsx`, the router's `defaultPendingComponent`, after the router's 1 s pending delay): a spinner and "Loading…" in an `<output>`. A layout says how it fits with `<SectionPending>`: `insideMain` when it renders `<main>` around its outlet (`_auth`), or `component` for its own view (the portfolio's printed range). A list route's own `pendingComponent` (a table skeleton, `CrudListPage`) still wins.
- **Buttons that start something slow** show the `Spinner` in place of their icon with a label that says what's happening ("Starting…", the apps' "Try it now").

## Components

The admin kit (Task 37, decision 0168): everything an admin page needs, so a feature supplies data, columns, fields and actions. Every component has a story (both Storybook passes, axe on), and `/dev/examples/components` and `/dev/examples/fields` show them all on real pages.

**Page** (`components/page/`):

| Component | Use |
| --- | --- |
| `Page`, `PageHeader` | The `<main>` with its width (`full`, `wide`, `default`, `narrow`: "Page anatomy" above) and the page's h1, description, actions; `tabs` takes `PageTabs` |
| `PageTabs` + `PageTab` | Route tabs: links (`createLink`), `aria-current` on the matching route; spread `linkOptions` into `PageTab` (the roles section) |
| `DetailLayout` | A record: main column plus an `aside` (sticky from `lg`) |
| `SettingsLayout` + `SettingsNavLink` | Settings pages: side navigation (a row that scrolls sideways when the page is under 42rem wide: a container query, so a tablet beside a shell's sidebar gets the row too, 0363) and the section (Appearance) |
| `FormLayout`, `FormRail` | A form's page: the form fills the width, the rail (help, facts, activity) beside it from `xl` |
| `FormSection`, `FormCard`, `StickyFormBar` | Long forms: named sections (heading beside the fields once the section is 48rem wide, a container query), cards with a footer, Save/Cancel stuck to the bottom |
| `PageSection`, `StatGrid` | A titled part of a page: a `<section>` named by its `<h2>` (`hideTitle` for screen readers only, `panel` for the bordered box of a chart or a short list, `actions` on the title's line), and a row of `StatCard`s (three, or two then four columns). The admin overviews are built from them (0313) |
| `SwitchCard`, `ActionCard` | Beside a settings form: a switch that changes a whole product at once (state, hint, `alarm` colours; Marquee's playback, Chaal's maintenance), and an action that asks first, then runs, with a line of state (a cache purge) (0313) |
| `EmptyState` | `variant="empty"` (nothing yet: `primaryAction` creates the first) or `"no-matches"` (filters hide everything: clear them), plus `secondaryAction` |

**Push on this device** (`components/forms/push-switch.tsx`, 0380): `PushSwitch` takes a product's worker path, its `PushSettings` (the server's key and this sign-in's devices; no key, it renders nothing) and the product's two writes. It reads the browser after hydration ("checking" in the same space first), then says on, off, blocked or not possible here (an iPhone's Safari outside an installed app); turning it on asks the browser's permission, so only on a click.

**Data display** (`components/data-display/`): `StatCard` (with `trend` for a sparkline), `StatusBadge` and `StatusOf` with a feature's `defineStatuses({ draft: { tone, label } })` map (`TEST_CRUD_STATUS`), `DescriptionList`, `UserAvatar` and `UserCell`, `RelativeTime` (see below), `CopyButton`, `Timeline` and `ActivityFeed` (audit events with avatars; the dashboard), `ScrollRegion` (a hand-written wide table's horizontal scroll as a focusable, named region, as DataTable's own: axe's scrollable-region-focusable fails a scroll with nothing focusable in it), `Rail`, `RailItem` and `RailSkeleton` (a horizontal rail of links with scroll-snap and previous and next buttons for fine pointers; Marquee's, decision 0233), `FeedList` (a feed's rows, virtualized against the window, the first page server-rendered and "More" a link without JavaScript; tables-filters.md, "Feeds", decision 0307).

**Charts** (`components/charts/`, decision 0171): `AreaChart`, `BarChart`, `DonutChart` take `label`, `data`, `index` (the category field) and `series` (`{ key, label, color? }`; colours default to `--chart-1…5`). Recharts loads with `React.lazy` in the browser only; the server renders a skeleton in a box of fixed aspect ratio, so nothing shifts, and a visually hidden table with the same numbers for screen readers (the drawing is `aria-hidden`). `Sparkline` is plain SVG, server-rendered.

**One rule for overlays** (0310). Pick by what the user is doing, not by taste:

| The user | Use |
| --- | --- |
| answers yes or no about an action (delete, leave with changes) | `useConfirm()`; `destructive` for what cannot be taken back. A delete that can be taken back skips the confirm and offers Undo |
| fills a short form: a few fields, no sections, the list behind not needed | `FormDialog` |
| fills a longer form, or edits a record while the list stays in sight | `FormSheet` (from the inline end, full width on phones) |
| fills a form with sections or a rail, or one people link to | a page: `FormLayout` and `CrudForm` |
| reads one record from a list (a masked `?view=`) | `QueryDialog` |

**Toasts** (0310) say what happened to a write the page does not show itself: `toast.success` briefly when it is done, `toast.error` with the reason when it was refused, and `undoToast(message, onUndo)` (`components/crud/undo-toast.ts`, "Undo" for `UNDO_MS`) for every change that can be taken back: `useCrudMutation`'s held deletes, a restore after the fact (Kharcha's payments), a change kept on the page (Chaal's analysis). A write that failed for good shows Retry and Discard and stays until answered (the write engine's). The `Toaster` gives the description the muted ink, so it passes contrast whatever Sonner's theme. Story: `Feedback/Toasts`.

**Empty states** always offer the next step the user can take: `empty` creates the first one (`NewButton`, which hides itself without the permission), `no-matches` clears the filters (`ClearFiltersButton`; `CrudListPage` adds it). With no step to offer, the description says why the list is empty.

**Skeletons** are the final layout with placeholders in it, never a picture of it: `DataTableSkeleton` is a table with the real header and row heights, `PageHeaderSkeleton` the header's lines. `Skeleton` stops pulsing under reduced motion.

**Dialogs** (`components/dialogs/`): `useConfirm()` returns `confirm(options) => Promise<boolean>`; the shells mount its `ConfirmProvider` (`AdminShell`, the `/dev` layout; Storybook's providers too), so pages keep no confirm state. `FormDialog` and `FormSheet` hold a form ([forms.md](forms.md)). `QueryDialog` loads one record (a masked `?edit=`/`?view=`): placeholders, then the record or the error.

**CRUD** (`components/crud/`, [crud.md](crud.md)): `CrudListPage` and `CrudListPending` (an admin list assembled), `useCrudCollection` and `useLiveRows` (a list's TanStack DB collection and its rows), `useCrudMutation` (writes, optimistic through that collection on every cached page), `useCrudForm` + `CrudForm` (create and edit forms), `NewButton`, `RecordLink`.

**Table** (`components/data-table/`, decision 0169): `DataTable` on TanStack Table v9 with its toolbar (saved views, CSV export, the View menu with density and columns), `RowAction`s with permissions and a context menu, Up and Down between rows, a sticky header on long pages and a pinned first column on phones; `Pagination` with First and Last ([tables-filters.md](tables-filters.md), 0310).

**Hooks** (`src/hooks/`):

- **Shortcuts** (TanStack Hotkeys, 0299; `/dev/examples/shortcuts`): `useShortcuts(group, [{ keys: "Mod+K", name: m.command_title(), run }])` registers each shortcut with a name and a group. `keys` is "Mod+K" (Ctrl or ⌘), a single key ("N", "Shift+?", "Escape") or a sequence (`["G", "H"]`). A single key or a Shift/Alt combination is skipped while a field has the focus; a key press another handler already took is left alone (`ShortcutsProvider` at the root sets both). `enabled: false` keeps a shortcut silent and off the list.
- **The label:** `useShortcutLabel("Mod+K")` for the `Kbd` hint: "Ctrl K" on the server, "⌘ K" on a Mac after hydration, in a fixed-width `Kbd` so the swap shifts nothing.
- **The key map and the dialog:** see "Keyboard" below. `<ShortcutsList extra={…} />` (`src/components/dialogs/shortcuts-list.tsx`) lists what is registered right now, under its groups' headings; `ShortcutsDialog` wraps it for every shell. Two mounted components must not bind one key: the package warns in the console, and the browser review fails on a console message.
- **Not a shortcut:** a widget's own keyboard model (arrows in a grid, Enter in a field) stays an `onKeyDown` with a `// keys: <reason>` comment.
- **Pacing** (TanStack Pacer, 0299): see [state.md](state.md), "Pacing".
- `useMediaQuery` (the server value first: for things that open on interaction, not for first-paint layout).

**Primitives added in Task 37** (`components/ui/`, story `UI/Primitives`): tabs, scroll-area (`label` makes the viewport a focusable region), hover-card, accordion, collapsible, toggle, toggle-group, chart, progress, alert (`info`, `success`, `warning`, `destructive` in the status tones), spinner, button-group, context-menu. Tabs, toggles and the like use `--control-height`.

**RelativeTime is hydration-safe:** pass `now`, the time the data was read (a loader's `generatedAt`, or the newest row's time). The server and the first browser render both use it; after hydration a shared one-minute clock takes over. A time less than a minute ahead of that clock (something saved since its last tick) reads "now", not "in 20 seconds" (0326).

## Keyboard

One key map (`SHORTCUT_KEYS` in `src/lib/shortcuts.ts`, decision 0311): the same key does the same job in every shell. A section adds keys of its own (a board's arrows, a player's), never another key for one of these jobs.

| Job | Keys | Bound by |
| --- | --- | --- |
| Command palette | Ctrl/⌘ K | the shell (`useShellShortcuts`); in Marquee its search |
| Search | / | the shell, where search is not the palette (Marquee) |
| Shortcuts dialog | ? and Ctrl/⌘ / | the shell |
| Go to | G then H (home), G then a letter | the shell: home everywhere, plus Taskline G I, Kharcha G S and G P, Chaal G P and G W |
| Send the form you are in | Ctrl/⌘ Enter | the shell (`requestSubmit` on the focused form) |
| Create | C | `CrudListPage` (follows the page's `NewButton`), Kharcha's shell (a new expense) |
| Next and previous row | J and K | `CrudListPage` (`focusAdjacentRow`; Up and Down work from inside a row) |
| Open, delete the focused row | E, Ctrl/⌘ Backspace | `CrudListPage` (the row's first link; its Delete, with the same confirm) |
| Save | Ctrl/⌘ S | `CrudForm` |
| Close | Esc | the overlay itself (Radix), listed, never registered |

- **Every shell:** the admin, the apps, the account pages, Taskline, Marquee, Chaal and Kharcha call `useShellShortcuts` (a frame without a palette renders `<ShellShortcuts home={…} />`) and show `ShortcutsDialog` (`src/components/dialogs/shortcuts-dialog.tsx`): the bound shortcuts, the section's widget keys, Esc, and the single-key switch. The kit titles it and adds the arrows and Enter of lists, palettes and menus; a product passes its description, its widgets' rows and its look's classes (0313). The portfolio gets it with its redesign (Tasks 120–122).
- **A job in a component:** `useActionShortcuts({ create: run })` takes the key from the map and the name from `shortcuts_action_<job>`; pass `{ run, name }` for a more exact name.
- **Single-key shortcuts can be turned off** (WCAG 2.1.4): the switch in every shortcuts dialog sets the `single-keys` cookie, the server renders with it, and `useShortcuts` then leaves out every shortcut of character keys alone (`isCharacterShortcut`: C, /, ?, G H). Ctrl/⌘ shortcuts, Esc, the arrows and the function keys stay, so Ctrl/⌘ / still opens the dialog.

## Accessibility (WCAG 2.2 AA)

The browser review runs axe with the WCAG 2.2 AA tags on every page; the stories run it with `target-size` on too (axe leaves it off by default, 0311).

- **Focus order and return:** the skip link is the first Tab on every page. Dialogs, sheets and alert dialogs give the focus back to where it was when they opened (`useReturnFocus` in their `Content`): Radix returns it to the trigger, and an overlay opened by a shortcut has none, so it fell to `<body>`.
- **Target size (2.5.8):** a control is at least 24px square or has 24px of clear space; a list of links or a row of buttons is not a sentence, so its items get `min-h-6` (the form's error summary, Chaal's engine lines).
- **Reduced motion:** animations and transitions finish at once (`app.css`, 0137); a spinner or a pulse stops (`motion-reduce:animate-none`).
- **Forced colours** (Windows contrast themes): the focus ring is a box-shadow, which the system drops, so `app.css` gives a focused control a real outline in `Highlight`, outlines the highlighted item of a menu, a list box, the palette, the active tab and an on toggle, and keeps the edges and the state of switches, checkboxes, radios, sliders and progress bars in system colours. A new control whose state is only a fill needs the same.

## Theming a new project

1. **Presets first:** change the defaults in `DEFAULT_PREFERENCES` (`src/lib/stores/preferences.ts`) and the matching `:root` values (the default accent, `--radius`, `--control-height`, `--row-padding`). Remove presets you don't offer from `ACCENTS` and their blocks in `app.css`.
2. **A new accent:** add it to `ACCENTS`, add a light block and a `.dark` block like the others (keep dark accents light, with dark text on them), a label message, and run the contrast test.
3. **Your own neutrals:** change `:root` and `.dark`, then run `pnpm exec vitest run tests/unit/styles-tokens.test.ts` and update `THEME_COLORS` in `src/routes/__root.tsx` to the new `--background` values (hex).
4. **Fonts:** Inter and Noto Sans Devanagari have metric-matched fallbacks in `app.css`. A new face needs its own fallback ([i18n.md](i18n.md), "Fonts are never inlined").

## Pitfalls already solved

- **An overlay opened by a shortcut lost the focus on close:** Radix's dialog returns it to its trigger and has none then. `useReturnFocus` (0311) remembers the focused element when the overlay opens; keep it in a new overlay's `Content`.
- **Mod+Backspace in a field deletes a word:** the list's Delete is registered with `ignoreInputs`, so a field keeps it; any other Ctrl/⌘ shortcut fires in fields.

- **shadcn's sidebar writes its own cookie and renders a `<main>`:** our copy doesn't (the preference store persists `sidebar`; pages own `<main>`). Keep that when updating `ui/sidebar.tsx`.
- **No `isMobile` state after hydration:** shadcn's `useIsMobile` sets state in an effect and swaps the sidebar for the sheet. That update made React hydrate the rest of the page at once, and a route rendering its error (the editor's 403 on `/admin/audit` at 390 px) threw again: "recovered" React error #520 in the browser review. Our sidebar renders both forms (CSS shows one), the trigger is two buttons (`md:hidden` opens the sheet, `max-md:hidden` collapses), the keyboard shortcut checks the screen when pressed, and content inside the sheet knows it from a context. Don't bring `use-mobile.ts` back.
- **`CommandDialog`'s hidden title sat outside the dialog** (shadcn renders it before `DialogContent`), so it was page content outside every landmark (axe `region` on every admin page). It is inside the content now.
- **Hard-coded English in shadcn primitives:** `sidebar.tsx`, `sheet.tsx` and `breadcrumb.tsx` use messages for their screen-reader text; a newly added primitive needs the same pass. `BreadcrumbPage` drops shadcn's `role="link" aria-disabled` (a link that can't be focused).
- **An `aria-label` that hides visible text** fails axe's `label-content-name-mismatch`: the user menu's avatar initials are `aria-hidden`, and its name is in an `sr-only` span.
- **shadcn's chart injected a `<style>` per chart** (`ChartStyle`, `dangerouslySetInnerHTML`): our `ui/chart.tsx` sets each series' `--color-<key>` as an inline style on the container instead, and the per-theme `theme` option is gone (`var(--chart-n)` already follows the theme and accent).
- **shadcn's `Progress` dropped its `value`** from the Radix root (only the indicator used it), so the bar had no `aria-valuenow`. Ours passes it on.
- **Recharts makes a pie a tab stop** (`rootTabIndex` 0) inside our `aria-hidden` drawing (axe `aria-hidden-focus`): `DonutChart` sets `rootTabIndex={-1}`; cartesian charts set `accessibilityLayer={false}`.
- **A chart's hidden table widened the page:** `sr-only` text doesn't wrap and a table is never narrower than its content, so a long category name in `ChartFrame`'s screen-reader table made phones scroll sideways. The table sits in an `sr-only` div, which clips it.
- **Radix menus and popovers in the kit are non-modal or named:** a modal `ContextMenu` aria-hides the page while it closes (axe), so table rows use `modal={false}`; a `PopoverContent` is a `dialog` and needs an `aria-label` (saved views, the async combobox).
- **Inactive tab text** was `text-foreground/60` (4.49:1 on `--muted`): tabs use `text-muted-foreground`.
- **A scroll frame is `relative`:** `sr-only` text is absolutely positioned, so inside an `overflow-x-auto` frame that isn't positioned it lays out against an outer ancestor and widens the whole page on phones (the DataTable's frame; shadcn's `table-container` had it). For the same reason the kit doesn't bleed past its container with negative margins (`StickyFormBar` spans its form).
- **Platform-specific text after hydration** (`⌘` vs `Ctrl`) renders the server's value first (`useSyncExternalStore` with a server snapshot) in a fixed-width `Kbd`, so the swap never shifts layout.
- **Confirms are `await useConfirm()(…)`** (0168): the shells mount `ConfirmProvider` (`AdminShell`, the `/dev` layout). A new shell that asks for confirmation mounts one too; there is no `ConfirmDialog` any more.
