# A product's functions

A product's functions don't ask for permissions: whether someone may change a row depends on the row (is it their own? are they in its group?), and no role can say that. So a product has its own pair of middleware, a guard that says who is calling and a provider that hands over the services, and its service decides the rest. This lesson reads Sikai's pair, then follows one write of a product from its guards to the email after the commit.

## A guard and a provider

Sikai keeps each learner's marks and answers, so it has the smallest pair in the repository:

<!-- code: src/middleware/sikai.ts -->

Every product's pair has these names: `require<Product>User` refuses, `with<Product>Services` provides, and a function lists them in that order. The standard knows the names (`scripts/standard/vocabulary.ts`), so a function with an unknown guard, or a provider before its guard, fails it.

```quiz pair-order
A function lists `.middleware([withSikaiServices, requireSikaiUser])`. What does the standard say?
- [ ] Nothing: Start runs `requireSikaiUser` first anyway, since the provider lists it
- [x] It fails: a guard must come before any provider
- [ ] It fails: `requireSikaiUser` is not a guard the standard knows

The `function-guards` rule refuses a `with…` before a `require…` in the list ("refuse first"), even where the run order would come out right: the list is read by people, and it should say what runs.
```

<!-- kharcha:start -->
## Kharcha's gate and services

Kharcha, the expenses app, lets in anyone with a session, guests included, and its provider hands the service more than Sikai's does:

<!-- code: src/middleware/kharcha.ts -->

## Kharcha's payment functions

Each function is the same chain as Test CRUD's, with the product's pair in place of a permission:

<!-- code: src/functions/kharcha/payments.ts -->

## The service resolves access first

Whether this caller may record this payment is answered inside the transaction, before anything is written:

<!-- code: src/server/kharcha/payments/service.ts#create -->

The refusals follow the product's rule (decision 0277): what the caller can't see is NOT_FOUND, so a stranger can't tell a group that exists from one that doesn't; what they can see but not change is FORBIDDEN.

```quiz after-commit
Click the line that sends the email about the payment.
<!-- code: src/server/kharcha/payments/service.ts#create -->
answer: `deliverAfter(`

The notification row is written in the transaction (`produce`), so it commits or rolls back with the payment. The email goes after the commit: `inTransaction` may run its work again after a lost race, and an email can't be taken back.
```

## The access matrix

`tests/server/kharcha-access.test.ts` calls every Kharcha operation as each kind of caller (the owner, a friend, a member, a former member, a stranger, a guest and an admin) and expects what each gets: a result, NOT_FOUND or FORBIDDEN. A new service function adds its operation to the test's `OPERATIONS`, a rule of CLAUDE.md ("Products resolve access first"); every product has its matrix (`tests/server/<product>-access.test.ts`).
<!-- kharcha:end -->

## Checked by tests

Sikai's functions have their rows in `tests/server/functions-guards.test.ts` like every function, and `tests/server/sikai-progress.test.ts` checks that a learner's marks are their own.
