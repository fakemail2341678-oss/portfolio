# The UI's packages

The screen is built from a few packages, each wrapped once by the kit: Radix's primitives under `src/components/ui`, variants with `cva`, toasts, the command palette, dates, one-time codes, charts, drag and drop, the rich text editor and icons. A feature imports the kit's component, and the kit's file is the one place that imports the package, so a package can be replaced in one file. This lesson shows each package's part.

## The primitives

<!-- table: imports:radix-ui -->

One Radix primitive per file of `src/components/ui` ("The primitives"): Radix gives the behaviour and the accessibility (focus, keys, ARIA), the file gives the look. `Slot` is the one used elsewhere: a component with `asChild` renders its child in its place, so a `Link` can look like a button.

<!-- table: imports:class-variance-authority -->

`cva` names a component's variants (a button's `variant` and `size`) and their classes; `VariantProps` types the props from them. `clsx` and `tailwind-merge` meet in `cn`, which joins class names and lets the last of two conflicting Tailwind classes win.

```quiz slot
A link must look exactly like the kit's button. What does the code write?
- [x] `<Button asChild><Link to="…">…</Link></Button>`
- [ ] `<Link className="…the button's classes…">`
- [ ] `<Button onClick={() => navigate(…)}>`

`asChild` renders the `Link` through Radix's `Slot`, with the button's classes and the link's behaviour; a button that navigates on click is no link to a browser or a screen reader.
```

## Toasts, the palette, dates and codes

<!-- table: imports:sonner -->

<!-- table: imports:cmdk -->

<!-- table: imports:react-day-picker -->

<!-- table: imports:input-otp -->

`toast` is in many files because a write's outcome is a toast (the undo of a delete is `undoToast`, in the kit). `cmdk` is the command palette and the comboboxes; `react-day-picker` the calendar under the date fields and the date range filter; `input-otp` the sign-in and two-factor codes.

## Charts, dragging, rich text

<!-- table: imports:recharts -->

<!-- table: imports:@dnd-kit/react -->

<!-- table: imports:@tiptap/react -->

Recharts is loaded lazily, inside the chart components, so a page without a chart never downloads it ("Charts"). dnd-kit runs the sortable lists. Tiptap is the rich text field's editor, also loaded only when the field shows; what it writes is cleaned on the server by `sanitize-html` before it is saved ("Rich text").

## Icons

`lucide-react` is imported by more files than any package but React and the router, one icon or a few each: the first table of the module counts them. Each icon is its own import, so the bundle holds only the icons used.

```quiz icons-bundle
Why does the browser not download all of Lucide's icons?
- [ ] The kit copies the icons it needs into `src`
- [x] Each icon is a named export the bundler can keep or drop on its own, and only the imported ones are kept
- [ ] Lucide loads icons from a CDN at run time

Tree shaking: an export nobody imports is left out of the bundle.
```
