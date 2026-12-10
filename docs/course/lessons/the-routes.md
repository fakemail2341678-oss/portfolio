# The routes

Test CRUD's admin pages are four route files under `src/routes/_admin/admin/test-crud/`. A route file is thin on purpose: whatever it holds is in the JavaScript of every page, so it holds only what the router must know before the page loads, and renders one component from the feature.

## The section's layout

`route.tsx` wraps every page of the section. It asks for the permission to read and names the section's breadcrumb.

<!-- code: src/routes/_admin/admin/test-crud/route.tsx -->

## The list

`index.tsx` is the list at `/admin/test-crud`, the page the lesson "A page, from the address to the HTML" followed.

<!-- code: src/routes/_admin/admin/test-crud/index.tsx -->

## A new item

`new.tsx` checks the permission to create and loads what the image field needs; the form starts empty, so there is nothing else to read.

<!-- code: src/routes/_admin/admin/test-crud/new.tsx -->

## An item

`$id.tsx` is one item's edit page. `$id` in the file name is a path parameter.

<!-- code: src/routes/_admin/admin/test-crud/$id.tsx -->

## What a route file may hold

Its search schema, `beforeLoad`, `loader`, `head`, `staticData`, and components written inline in the route's options, so the router can split them into their own chunk. No hooks but the router's, no logic: `pnpm standard` checks it.
