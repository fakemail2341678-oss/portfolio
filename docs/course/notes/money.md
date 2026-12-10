# Money in whole minor units

Notes for the lesson "Money in whole minor units": the core's currency helpers, then a product's splits, debts and ledger. Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/i18n/currency.ts#money
<!-- lines: all -->

### `const digits = new Map<string, number>();`

Each currency's digits, once asked: Intl's answer never changes while the server runs.

### `Decimal places of the currency's minor unit`

What the module turns everything on: how many decimals the currency's smallest unit has.

### `export const minorDigits`

A code, never a list: any ISO 4217 code works here, not only the ones the app offers.

### `const known = digits.get(code);`

The answer kept from an earlier call, if any.

### `if (known !== undefined) return known;`

`undefined`, not a falsy check: the yen's 0 is a real answer.

### `const found =`

A currency formatter asked for its own settings: `maximumFractionDigits` is the currency's digits from the ISO data every runtime has. The `?? 2` is for a type that allows none; a currency formatter always has one.

### `digits.set(code, found);`

Kept for the next call.

### `return found;`

The digits: 2 for the rupee, 0 for the yen, 3 for the Kuwaiti dinar.

### `Minor units per major unit`

The factor between the two: 10 to the power of the digits.

### `An amount typed in major units`

Where a typed amount becomes money the server keeps. `Math.round` absorbs the float's error (12.34 × 100 is 1233.9999…), which is safe only for an amount with no more digits than the currency has: the form checks that first.

### `/** Minor units as major units, for showing`

The other way, for a field's value and for a label. A float again, so never summed.

### `(major units) has no more decimals`

The check a form runs before `toMinor`.

### `export const fitsCurrency`

The amount scaled to minor units should be whole.

### `const scaled = amount * minorUnits(code);`

12.5 rupees scales to 1250; 12.505 to 1250.5.

### `return Math.abs(Math.round(scaled) - scaled) < 1e-6;`

Whole, within a float's error: 12.34 × 100 is not exactly 1234, but close enough to be the amount a person typed.

### `Minor units as text in`

What a page prints: the amount with the currency's symbol and digits, in Nepali digits on the Nepali site.

### `export const formatMoney`

The locale is the request's, as for every message; a caller may pass another (an email in its reader's language).

### `formatCurrency(toMajor(amountMinor, code)`

The only division on the way to the screen, and the result is printed, not kept. `formatCurrency` is the core's Intl formatter for the locale.

### `A form's amount in major units`

The validator a form's amount field uses, from the currency the form has chosen.

### `export const money =`

A Zod schema built per currency. Not negative unless the caller lowers `min` (an adjustment can be).

### `const allowed = minorDigits(code);`

The digits, for the message.

### `return numberRange(`

The core's number schema with its bounds, then the currency's own rule: an amount with more decimals than the currency has is refused before it is ever rounded.

### `error: () =>`

The message is built when the check fails, never when the schema is, so it is in the request's language (a module-level message would freeze the first request's).

### `allowed === 0 ?`

"Whole amounts only" for a currency without a minor unit; otherwise how many decimals it allows, in the locale's digits.

<!-- kharcha:start -->
## src/features/kharcha/money/lib/split.ts#allocate
<!-- lines: all -->

### `divided in proportion to`

The one division every split method uses: equal parts (all weights 1), percentages (basis points), shares (their weights), and a bill's service charge and tax (each person's subtotal).

### `export function allocate(`

Integers in, integers out, as many as there are weights.

### `const sum = weights.reduce(`

The weights' total, as a BigInt.

### `if (sum === 0n)`

Nothing to divide in proportion to: everyone gets nothing. The split's own checks refuse all-zero weights before this.

### `const amount = BigInt(total);`

An amount near the cap (99,999,999,999) times a weight of 10,000 passes 2^53, where a float stops counting by ones: BigInt keeps every digit.

### `const parts = weights.map(`

Each person's exact part as a whole base and a remainder: `amount × weight ÷ sum`, divided in integers.

### `const product = amount * BigInt(weight);`

Exact, however large.

### `return { index, base: product / sum`

BigInt division rounds down: the base. The remainder says how close this person came to one more unit.

### `let left = Number(`

What the bases leave of the total: fewer units than there are people, so a `Number` again.

### `const result = parts.map(`

Everyone starts at their base.

### `const byRemainder = [...parts].sort(`

Who is next in line for a unit left: the largest remainder first, and on a tie whoever was entered first. Entry order is stored with the split, so the same split always gives the same shares.

### `for (const part of byRemainder) {`

One unit each, down the line, until none is left.

### `if (left <= 0) break;`

Every unit given.

### `result[part.index] = (result[part.index] ?? 0) + 1;`

The unit goes to this person's place in the result, which is in entry order.

### `left -= 1;`

One fewer to give.

### `return result;`

Shares in entry order that add up to `total`.

## src/features/kharcha/money/lib/ledger.ts#debts
<!-- lines: all -->

### `The debts an expense makes.`

What an expense means between people: each person's net, and the people below zero owing the people above.

### `A refund runs the other way`

A refund is entered as an expense is, and its debts are turned around.

### `export function expenseDebts(`

The expense's kind, its payers (who paid how much) and its shares (who owes how much), all in minor units.

### `const net = new Map<string, number>();`

Each person's net: what they paid minus what they owe.

### `for (const payer of payers) net.set(`

Paying counts up.

### `for (const share of shares) net.set(`

Owing counts down. Someone who paid and owes ends at the difference: a payer's own share owes nobody.

### `// Map keeps insertion order`

Entry order again, so the same expense always pairs the same people.

### `const creditors = [...net]`

The people above zero, each with what is left to be paid to them.

### `const debtors = [...net]`

The people below zero, each with what they have left to owe.

### `const debts: Debt[] = [];`

What the expense writes, and the creditor whose turn it is.

### `for (const debtor of debtors) {`

Each debtor pays down what they owe, creditor by creditor.

### `const creditor = creditors[next];`

The creditor still owed something.

### `if (!creditor) return debts;`

Nobody left to owe: the payers and the shares came out equal, as the server's checks require.

### `const amount = Math.min(`

As much as one owes and the other is owed, whichever runs out first.

### `debts.push(`

A debt of that amount: debtor to creditor, or for a refund, creditor to debtor.

### `debtor.left -= amount;`

Both sides go down by it; a creditor paid in full makes way for the next. Integers only, so a side reaches exactly zero.

### `settles what`

A payment as a debt: the money moved from `from` to `to`, so in the ledger `to` owes it back, which cancels what `from` owed.

### `export const paymentDebt`

The receiver becomes the debtor, the payer the creditor.

## src/server/kharcha/ledger.ts#write
<!-- lines: all -->

### `Rewrites the source's rows from what is stored now`

The source is an expense or a payment; its rows are rewritten from its stored payers and shares, never from what the caller says changed.

### `export async function writeLedger(`

A transaction, never the database: the rows change with the source or not at all.

### `// A member leaving locks the group's row`

Why the group's row is locked first: a member leaves only when settled, and a change being written would unsettle them.

### `const groupId =`

The source's group, or none for an expense between friends.

### `if (groupId) await tx.select(`

A key-share lock: changes of the group's money don't wait for each other, but a leave (which locks the row for update) waits for them, and they for it.

### `if ("expense" in source) {`

An expense: its old rows go, then its new ones come from its payers and shares.

### `await tx.delete(khLedger).where(eq(khLedger.expenseId`

Every row this expense wrote before.

### `if (expense.deletedAt) return [];`

In the trash: no rows, so the balances leave it out.

### `const payers = await tx`

Who paid how much, in the order they were entered.

### `const shares = await tx`

Who owes how much, in entry order too: the debts pair people by it.

### `const debts = expenseDebts(`

The money core's arithmetic, the same function the browser and the tests run.

### `await insertDebts(tx, debts, { expenseId`

The rows, with the expense's group and currency, and the debts returned to a caller that needs them (a notification names the amounts).

### `const { payment } = source;`

A payment: the same steps, with one debt.

### `await tx.delete(khLedger).where(eq(khLedger.paymentId`

Its rows go first here too, and a payment in the trash writes none.

### `const debts = [paymentDebt(`

The receiver owes it back.

### `await insertDebts(tx, debts, { paymentId`

Written with the payment's group and currency.

### `async function insertDebts(`

One insert for all of a source's debts.

### `if (debts.length === 0) return;`

A personal expense owes nobody: nothing to insert.

### `await tx.insert(khLedger).values(`

A row per debt: the source, the group, the currency, who owes whom, and the amount in minor units.
<!-- kharcha:end -->
