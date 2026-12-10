# Two smaller frames

Not every page needs the admin's sidebar or a section's links. Two frames in the kit are for the pages around the edges: `AppHeader`, a compact header for a signed-in page outside the admin (the account page), and `AuthShell`, the frame of every page a visitor reaches without an account, from sign-in to the health page. Both are made of the parts of the last lesson, and both leave the `<main>` to what they frame.

## The account page's header

<!-- code: src/components/app-header/app-header.tsx -->

The signed-in layout (`src/routes/_authed.tsx`) renders it above its outlet. The user menu (`src/components/navigation/user-menu.tsx`) loads its dropdown on first use, as the theme toggle does.

## The sign-in pages' frame

<!-- code: src/components/auth-shell/auth-shell.tsx -->

```quiz auth-shell-main
Where does `AuthShell` put the `<main>`?
- [ ] Around its `children`
- [x] Nowhere: what it frames brings its own
- [ ] Around the header and the page together

A frame draws the header and the footer; the `<main>` belongs to what it frames, so the skip link lands on the page itself. The sign-in layout (`src/routes/_auth.tsx`) puts one around its outlet, with `<SectionPending insideMain>` so a pending page doesn't add a second.
```
