# The server functions

A server function is the only way the browser reaches the server's code. Test CRUD has eight, and each is the same four lines: what kind of call, the guards, the validator, one call into the service.

## Eight functions, one shape

Reads are `GET` and writes are `POST`. The guards run in a fixed order: refuse first (`requirePermission`), then provide (`withServices`), so a refused call builds nothing. The validator parses the input with a schema from `schema.ts` or `search.ts`. The handler is one call into the service, with its return type written out.

<!-- code: src/functions/test-crud.ts -->

```quiz own-delete
Click the line that lets in a user who may delete only the items they created.
<!-- code: src/functions/test-crud.ts -->
answer: `"test-crud:delete-own"`

`requireAnyPermission` lets the call in with either permission: `test-crud:delete` for any item, or `test-crud:delete-own` for one's own. It only lets the call in: the service then refuses an item the user didn't create (decision 0444).
```

## Checked by tests

`tests/server/functions-guards.test.ts` holds a row for every server function in the repository, Test CRUD's eight included: it calls each one signed out and without the permission, and expects UNAUTHORIZED and FORBIDDEN. It also checks the order of the guards. A new server function without its row fails that test.
