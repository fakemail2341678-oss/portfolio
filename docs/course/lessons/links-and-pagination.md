# Links, pagination and menus

Most of what moves a user around a list is a link that changes the URL: a sort, a page, a filter's chip. The kit has one component for that, `SearchLink`, and pagination is built from it, so it works before the page hydrates and without JavaScript. The other half of `src/components/navigation/` is the frame's menus, and the trick that keeps a menu's code out of the pages that only show its button. This lesson reads the link, the pagination and the deferred menu.

## A link to this page, changed

<!-- code: src/components/navigation/search-link.tsx -->

Every sort header, chip and pagination step in the kit is one of these. A feature writes `<SearchLink patch={{ status: "draft", page: undefined }}>` and gets a real `href` to the page it is on, with the other params kept. The route's `validateSearch` still runs on the result, so a value back at its default leaves the URL.

## Pagination

<!-- code: src/components/navigation/pagination.tsx -->

```quiz pagination-disabled
Click the line that makes a step that leads nowhere plain text instead of a link.
<!-- code: src/components/navigation/pagination.tsx -->
answer: `<span aria-disabled="true"`

On the first page, Previous is a `<span>`: there is nothing to follow, so no dead link for the keyboard to stop on. `aria-disabled` says why it is there, and the muted colour still passes contrast.
```

A list never builds these props by hand: `useListPage` returns them from the page the server answered (its page, page count and total), and `CrudListPage` renders them under the table. Its rows-per-page picker keeps the size in the table's preferences and writes `?pageSize=`, back on page 1.

## A menu that loads when used

<!-- code: src/components/navigation/deferred-menu.tsx -->

The theme toggle and the user menu are deferred menus: they are on every page, and most visitors never open them. The rest of the folder is the frame's: `Topbar`, `SegmentNav` (a few views as links that keep the choice in the URL), the user menu's items, `useCloseOverlay` (a dialog kept in the URL closes by going back, when the page beneath it is the one before it), and the command palette (Ctrl or ⌘ K), a dialog every product fills with its own groups (decision 0313).
