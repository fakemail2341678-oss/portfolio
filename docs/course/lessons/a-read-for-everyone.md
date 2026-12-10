# What a service gets, and a read for everyone

After the guards, a `with…` middleware hands the handler what its service works with. This lesson reads that bag, `Services`, then the one kind of function that has no user to put in it: a public read.

## The services of a call

`withServices` (read in "A request, end to end") calls `servicesFor` with the signed-in user. Here is what it builds:

<!-- code: src/server/services.ts -->

A service never reaches for the database or the user on its own: it takes them as its first argument. That is what lets a test call it with PGlite and any actor it likes, without a server or a request.

```quiz no-actor
A public read's service gets `PublicServices`. What can it not do that `create` in Test CRUD does?
- [ ] Read the database
- [ ] Return images, since it has no image store
- [x] Record who acted in the audit log, since there is no actor

`PublicServices` keeps `db` and `imageStore` and leaves out `actor`. The type makes a public read that writes an audit row, or checks a permission, fail to compile.
```

## A public read

The public pages of Test CRUD, at `/dev/test-crud`, read through two functions that need no sign-in:

<!-- code: src/functions/test-crud-public.ts -->

They start with `requireDev` only because the pages they serve are dev-only; a public function of a real feature starts with its `with…Public` middleware alone. The standard checks it: a function with no middleware at all fails the `function-guards` rule ("a public function says so with a with…Public provider"), so a function can't become public by forgetting its guard.

## The public services

<!-- code: src/middleware/services.ts#public -->

What is public is the service's choice, and Test CRUD's makes it in its repository: `isPublished` is part of every public query, so a draft never leaves the database, and a draft's slug answers NOT_FOUND exactly as a missing slug does. A public reader can't tell the two apart.

## Products

A product's public functions use its own middleware, `with<Product>Public`, which reads the session without requiring one: a product's public page can show more to a signed-in reader, and the service decides what.
