# The primitives

Under the kit is `src/components/ui/`: about forty primitives from shadcn/ui, copied into the repository rather than installed, so they are ours to read and change. Each wraps an element or a Radix primitive with the design system's classes and a `data-slot` naming the part. The kit builds on them; a feature uses them directly only where the kit has nothing. This lesson reads the three shapes they come in: a component with variants, a wrapper around Radix, and a family of plain parts.

<!-- doc: docs/guides/design-system.md#tokens -->

## A component with variants

<!-- code: src/components/ui/button.tsx -->

```quiz button-link
A list's header needs a link to the create page that looks like the main button. Which is right?
- [ ] `<Button onClick={() => navigate({ to })}>`
- [x] `<Button asChild><Link to={to}>…</Link></Button>`
- [ ] `<Link to={to} className="button">`

`asChild` puts the button's classes on the link itself: one element, still a link, so it opens in a new tab and works before hydration. `NewButton` does exactly this.
```

## A wrapper around Radix

<!-- code: src/components/ui/tooltip.tsx -->

Radix brings the behaviour: the focus, the keys, the ARIA, the placement. The wrapper brings the look. `dialog.tsx`, `popover.tsx`, `dropdown-menu.tsx` and the rest are the same shape, with more parts.

## A family of plain parts

<!-- code: src/components/ui/card.tsx -->

## Ours to change

The copies differ from shadcn where this repository needed it: the sidebar keeps its state in the preference store and renders no `<main>`, the screen-reader text is in the message files, the chart sets its colours inline instead of injecting a `<style>`, and the progress bar passes its value on. design-system.md's pitfalls list each one; an update from shadcn keeps them.
