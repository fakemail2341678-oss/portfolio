# Taskline's design record: Graphite in emerald

This is the look of Taskline (`/app/taskline`) as it stands after Task 113, the product's UX pass. It is written from the build: the shell in `src/features/taskline/shell`, the pages in `src/features/taskline/**` and `src/routes/_taskline/**`, and the shared kit they are built from, checked in a dev build at 390, 768, 1280 and 1920, in English and Nepali, light and dark. Taskline never had a redesign (0226): it is the app's own design system, [Graphite](../guides/design-system.md), with an emerald accent. There is no direction contract or comp; this file is the record the finish review checks against. The admin's Taskline pages at `/admin/taskline` are the admin's and are not covered here.

## Thesis

A dense, quiet work tool in the style of Linear: a neutral page, one accent, the keyboard first. The work (tasks, their status and their people) carries the colour; the chrome stays grey. Every common job has a key, and the mouse, the keyboard and a phone reach the same things.

## Colour

- **Graphite's tokens, unchanged** (`src/styles/app.css`). `TASKLINE_BRAND` (`src/features/taskline/lib/brand.ts`) puts `data-accent="emerald"` on `<html>`, so `--primary`, `--ring` and `--accent-subtle` are emerald in both themes, and portalled menus and dialogs match.
- **The work's colours** are `tasklineColor` (`src/features/taskline/lib/colors.ts`): ten named colours (gray to pink) at a middle lightness, at least 3:1 on either theme's background. They mark projects (a square), statuses (a dot) and labels (a dot in a chip). They are never text: a name is always written beside them.
- **Meaning is never colour alone:** an overdue date is red *and* says "Overdue since …"; a WIP limit exceeded shows a warning icon and words; priority is an icon with its name for screen readers.
- One emerald button per view (Save changes, Create task); the rest are `outline` or `ghost`. "Move to trash" is the only red action.

## Type

Graphite's: Inter (`cv11`, `ss01`) and Noto Sans Devanagari, metric-matched fallbacks, tabular numerals in tables, counts and dates. References (`WEB-12`) and keys are mono, `text-caption`.

## Layout

- **The shell** (`TasklineShell`): a 16 rem sidebar (collapses to icons; a sheet on phones) with Home, Inbox, My timesheet, Projects, New task (with its key, C), Search (Ctrl/⌘ K) and the recent projects; a topbar with breadcrumbs, search, language and theme.
- **Pages are full width** (`Page width="full"`, 0309). A project page is its header (name, key, visibility, people), the view tabs, then the view.
- **The filters** (`TaskFilterBar`, shared by the board and the list) show the three used most (search, status, assignee); the rest fold under **More filters** (`MoreFilters`, a `<details>` in the kit's `FilterBar`), which opens by itself while one of them is applied and says how many. The view's tools ("Views", Import) end the filters' last row from `md` up. At 1920 the board's filters are one row; at 1280 two.
- **The task** is a main column (title, description, the tabs: subtasks and checklist, comments, time, activity) beside a 16 rem column of fields. The fields come first in the page (on the screen and in the Tab order), two to a row below `lg`, since changing a status or an assignee is the common job on a phone; from `lg` the grid places them in the second column.
- **Home's My work** rows keep the title a line's width on a phone; status, project and date wrap under it. From `sm` up they share one line.

## The keyboard

Registered through `useShortcuts`/`useActionShortcuts` (0311), so `?` lists them:

| Keys | Does |
| --- | --- |
| C | New task, in the page's project (the project of the task on screen too), the title focused |
| G then H, I, P, T | Home, Inbox, Projects, My timesheet |
| Ctrl/⌘ K | The palette: projects, the tasks found (Enter opens the first; an exact reference is the only answer), "Search every task", pages, preferences |
| J, K | Next and previous card on the board, in reading order |
| Alt + arrows | Move the card (board: its handle or its link focused) or the task (calendar: its handle); the focus follows it to its handle |
| S, A, P | On a task: focus its status, assignee or priority |
| Ctrl/⌘ Enter | Send the form the focus is in, rich-text fields included (Shift Enter breaks a line) |

Single-key shortcuts can be turned off in the shortcuts dialog.

## States

From the kit: `EmptyState` (empty, no matches), `StatusPage` for errors and 404s inside Taskline's frame, skeletons as tall as the rows. Writes show at once and are put back with a toast if refused (0324, 0325); a time saved since the minute clock's last tick reads "now" (`RelativeTime`).

## Don'ts

- Don't colour text with the work's colours or put meaning in a colour alone.
- Don't add a second emerald button to a view, or a filter to the first row: a new filter goes under More filters.
- Don't add a job without its key in the key map, or a key without a name (the dialog lists it).
- Don't size a control by its list's height (`h-full`, `calc(100% …)`) where the list can wrap: give it its own height. The task's tabs, at the kit's `calc(100% - 1px)`, wrapped out of their frame on a phone until Task 113.

## Departures

None from Graphite.
