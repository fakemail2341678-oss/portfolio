# The service

The service is where Test CRUD's rules live: who may do what to which item, what is audited, what happens after a save commits. A server function calls exactly one service function and nothing else, so every rule is here, in plain functions that tests call directly.

## The shape of a service function

Each one takes the call's services first (`db`, `actor`, `imageStore`, built by `withServices`) and its parsed input second. A write resolves access before it touches a row, runs its change and its audit record in one transaction (`withAudit`), and does anything outside the database (deleting images from Cloudinary, an analytics event) only after the commit.

<!-- code: src/server/test-crud/service.ts -->

## Own records

Two of the rules come from decision 0444: a user may hold `test-crud:update-own` instead of `test-crud:update`, and then edits only the items they created. The server function lets both permissions in (`requireAnyPermission`); the service checks each item's creator (`assertOwnRecords`). Each row it sends back says what the actor may do to it (`canEdit`, `canDelete`), so the list offers only that. The UI only hides; the service decides.

`tests/server/test-crud-service.test.ts` runs every rule here against PGlite, with real actors and real permissions.
