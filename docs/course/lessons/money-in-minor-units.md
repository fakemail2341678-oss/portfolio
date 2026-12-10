# Money in whole minor units

0.1 + 0.2 is 0.30000000000000004 in JavaScript, and a sum of prices kept that way drifts by a paisa here and there until two totals that should agree don't. The answer is old: keep money as whole numbers of the currency's smallest unit (1250 paisa, not 12.50 rupees), add only those, and turn them into rupees at the edges, where a person types or reads an amount. This lesson reads the core's helpers for those edges, then a product that splits bills with them.

## The edges: typed in rupees, kept in paisa

The core's currency module (decision 0278) knows each currency's minor unit and the conversions both ways:

<!-- code: src/lib/i18n/currency.ts#money -->

A currency's digits come from Intl, which every runtime has: no table of currencies to keep up. The conversions are the only place a float meets money, and each is exact for an amount with the currency's digits: `toMinor(12.5, "NPR")` is 1250, and a form's `money(code)` refuses an amount with more digits before it gets that far.

```quiz minor-digits
What does `toMinor(1500, "JPY")` return?
- [ ] 150000: every currency has 100 minor units
- [x] 1500: the yen has no minor unit, so `minorUnits("JPY")` is 1
- [ ] 15: the amount is read as sen

`minorDigits` asks Intl how many fraction digits the currency has: 0 for JPY, so `10 ** 0` is 1 and the amount stays as it is.
```

```quiz never-add-major
Click the line that says where an amount in major units may go, and where it may not.
<!-- code: src/lib/i18n/currency.ts#money -->
answer: `/** Minor units as major units, for showing and for a form's field. Never add these up: sums stay in minor units. */`

`toMajor` divides, which makes a float again. Its result is for a form's field or a label; a total is always added in minor units, and `formatMoney` divides only once, to print it.
```

A sum of minor units is exact while it stays below 2^53. A product that adds many amounts caps each one so that its largest sum stays there.

<!-- kharcha:start -->
## Kharcha: one bill, exact shares

Kharcha splits an expense among people. Three people sharing 100 rupees can't each owe 33.333…: the shares must be whole paisa, and they must add up to the amount, or the balances drift. One function divides every kind of split (equal parts, percentages, weights, a bill's lines):

<!-- code: src/features/kharcha/money/lib/split.ts#allocate -->

Each person gets the floor of their part, and the paisa left over go one each to the largest remainders, ties to whoever was entered first. The products go through BigInt, so an amount near the cap times a weight never loses a digit, and the same input always gives the same shares, in the browser's split editor and on the server alike.

```quiz allocate-ties
`allocate(100, [1, 1, 1])` divides 100 paisa among three people entered as A, B and C. What are the shares?
- [ ] [33, 33, 33]: the paisa left over is dropped
- [x] [34, 33, 33]: the paisa left over goes to the first of the tied remainders
- [ ] [33, 33, 34]: the last person rounds up

Each base is 33 with a remainder of 1. One unit is left, and the sort puts equal remainders in entry order, so A gets it. The shares add up to 100.
```

## Kharcha: who owes whom

The shares say what each person owes of the expense; the payers say who paid it. The debts come from the difference:

<!-- code: src/features/kharcha/money/lib/ledger.ts#debts -->

```quiz refund-direction
A refund of 300 paisa: A received it, and A and B share it equally. What does `expenseDebts("refund", …)` write?
- [ ] B owes A 150
- [x] A owes B 150
- [ ] Nothing: a refund only lowers a total

A's net is 300 − 150 = 150 and B's is −150, as for an expense. For a refund the debt runs the other way: A holds money that lowers B's spending, so A owes it to B.
```

## Kharcha: the ledger, written in the same transaction

On the server, the debts become rows of `kh_ledger`, and a balance is a sum over those rows in SQL, per currency, never converted. One function writes them, and every write path of an expense or a payment calls it in its own transaction:

<!-- code: src/server/kharcha/ledger.ts#write -->

Rewriting from what is stored, instead of patching the rows by what changed, means an edit, a trash and a restore all go through the same few lines: the rows are always what the money core says they are.

```quiz ledger-rewrite
Click the line that makes a trashed expense leave the balances.
<!-- code: src/server/kharcha/ledger.ts#write -->
answer: `if (expense.deletedAt) return [];`

Its old rows were just deleted, and a source in the trash writes none. Restoring it calls `writeLedger` again, which writes them back from the payers and shares, still stored.
```

```quiz ledger-lock
Why does `writeLedger` lock the group's row with `for("key share")` before writing?
- [ ] To keep two expenses of the group from being written at the same time
- [x] So a member can't leave the group while a change to its money is being written
- [ ] To bump the group's version

Leaving takes a stronger lock on the same row and checks the member is settled. A key-share lock lets changes of the group's money run side by side but makes the leave wait for them, or them for it, so nobody leaves owing what a change was writing.
```
<!-- kharcha:end -->

## Checked by tests

`tests/unit/currency.test.ts` checks each currency's digits from Intl, the conversions both ways, an amount's decimals against its currency, and the formatting in both languages.

`tests/unit/kharcha-money.test.ts` checks every split method, `allocate`'s ties and its amounts past 2^53, the debts of one payer and of several, a refund, a payment; and, over random expenses with fast-check, that shares and payers add up, that the same input gives the same output, and that every currency's nets sum to zero. <!-- @kharcha -->
