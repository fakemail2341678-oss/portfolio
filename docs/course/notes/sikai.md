# Sikai's own code, line by line

Notes on Sikai's code for its first lesson (decision 0449). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text, never by its number.

## src/routes/_sikai/route.tsx#guard
<!-- lines: all -->

### `beforeLoad:`

Before anything of the page loads, the route checks that the dev pages exist. `DEV_ROUTES` is a constant the build folds: `true` under `pnpm dev`, `false` in a production build, where this throws a 404. `routeId: rootRouteId` hands that 404 to the root, so production shows its plain 404 page and nothing of Sikai's frame.

### `staticData:`

Sikai's brand. The root reads it and puts `data-section="sikai"` on `<html>`, which scopes Sikai's stylesheet to its pages, colours the browser's bar in the cabinet's steel and links its icon. It is only there when the dev pages are.

### `loader:`

The stylesheet is a file of its own, which only Sikai's pages load. On a visit from another page of the app, the loader waits for it, so a page of the course never shows without its look.

### `head:`

Every page of Sikai has the course's name in its title and `noindex`: a dev-only page is never indexed. The links are the stylesheet and the font files the first paint needs.
