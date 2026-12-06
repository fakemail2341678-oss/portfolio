import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/i18n/currency";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { SPLIT_METHOD_LABELS } from "../../groups/labels";
import type { Debt } from "../../money/lib/ledger";
import { splitProblemMessage } from "../../money/lib/problem";
import type { ExpenseKind, KharchaPerson } from "../../types";
import { type BuiltSplit, buildSplit, type SplitDraft } from "../lib/split-model";

/**
 * The split in the expense dialog (Task 115a): its method and the sentence it makes ("You
 * paid NPR 3,000.00; Asha owes you NPR 1,000.00."), hatched with what is wrong once it no
 * longer adds up, and Edit split, which opens the split as its own step (`SplitDialog`).
 * A live region, so a change of amount that breaks the split is heard.
 */
export function SplitField({
	draft,
	people,
	amountMinor,
	currency,
	kind,
	onEdit,
}: {
	draft: SplitDraft;
	/** Everyone on it, the caller among them (`isMe`). */
	people: ReadonlyArray<KharchaPerson>;
	amountMinor: number;
	currency: string;
	kind: ExpenseKind;
	onEdit: () => void;
}) {
	const built = amountMinor > 0 ? buildSplit(draft, amountMinor, currency, kind) : null;
	const nameOf = personName(people);
	return (
		<div className="flex flex-col gap-2" data-testid="kharcha-split-field">
			<div className="flex items-center justify-between gap-3">
				<span className="font-medium text-sm">{m.kharcha_split_title()}</span>
				<Button type="button" variant="outline" size="sm" onClick={onEdit} data-testid="kharcha-split-open">
					{m.kharcha_split_edit()}
				</Button>
			</div>
			<output
				className={cn(
					"flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md border px-3 py-2 text-sm",
					built && !built.ok ? "kh-hatch border-kh-owe font-medium" : "border-kh-hair bg-kh-page",
				)}
				data-testid="kharcha-split-summary"
				data-ok={built?.ok ? "true" : "false"}
			>
				<span className="rounded-full border border-kh-hair bg-kh-ground px-2 py-0.5 text-caption">
					{SPLIT_METHOD_LABELS[draft.method]()}
				</span>
				<span>{splitStatus(built, currency, kind, nameOf, people)}</span>
			</output>
		</div>
	);
}

/** A person's name as the split says it: "You" for the caller. */
export const personName = (people: ReadonlyArray<KharchaPerson>) => (personId: string) => {
	const found = people.find((each) => each.id === personId);
	return found?.isMe ? m.kharcha_you_subject() : (found?.name ?? m.kharcha_someone());
};

/**
 * A label about one person, in the second person for the one signed in: "Your amount", not
 * "You's amount" (a screen reader says these names aloud, G44).
 */
export const personLabel =
	(people: ReadonlyArray<KharchaPerson>) =>
	(personId: string, yours: () => string, theirs: (input: { name: string }) => string) =>
		people.find((each) => each.id === personId)?.isMe ? yours() : theirs({ name: personName(people)(personId) });

/** What the split says now: the amount still to type, what is wrong with it, or its sentence. */
export function splitStatus(
	built: BuiltSplit | null,
	currency: string,
	kind: ExpenseKind,
	nameOf: (personId: string) => string,
	people: ReadonlyArray<KharchaPerson>,
): string {
	if (!built) return m.kharcha_split_need_amount();
	if (built.ok) return splitSentence(built, currency, kind, nameOf, people);
	if (built.where === "payers" && built.problem.code === "unassigned") {
		return built.problem.left > 0
			? m.kharcha_split_payers_left({ amount: formatMoney(built.problem.left, currency) })
			: m.kharcha_split_payers_over({ amount: formatMoney(-built.problem.left, currency) });
	}
	return splitProblemMessage(built.problem, currency);
}

/** "You paid NPR 3,000.00; Asha owes you NPR 1,000.00; Bikash owes you NPR 1,000.00." */
export function splitSentence(
	built: Extract<BuiltSplit, { ok: true }>,
	currency: string,
	kind: ExpenseKind,
	nameOf: (personId: string) => string,
	people: ReadonlyArray<KharchaPerson>,
): string {
	const isMe = (personId: string) => people.find((person) => person.id === personId)?.isMe === true;
	const money = (minor: number) => formatMoney(minor, currency);
	const paid = built.payers.map((payer) =>
		kind === "refund"
			? isMe(payer.person)
				? m.kharcha_split_you_got_back({ amount: money(payer.amount) })
				: m.kharcha_split_got_back({ name: nameOf(payer.person), amount: money(payer.amount) })
			: isMe(payer.person)
				? m.kharcha_split_you_paid({ amount: money(payer.amount) })
				: m.kharcha_split_paid({ name: nameOf(payer.person), amount: money(payer.amount) }),
	);
	const owed = built.debts.map((debt: Debt) =>
		isMe(debt.creditor)
			? m.kharcha_split_owes_you({ name: nameOf(debt.debtor), amount: money(debt.amount) })
			: isMe(debt.debtor)
				? m.kharcha_split_you_owe({ name: nameOf(debt.creditor), amount: money(debt.amount) })
				: m.kharcha_split_owes({ from: nameOf(debt.debtor), to: nameOf(debt.creditor), amount: money(debt.amount) }),
	);
	return m.kharcha_split_sentence({
		parts: [...paid, ...(owed.length > 0 ? owed : [m.kharcha_split_nobody_owes()])].join(m.kharcha_split_join()),
	});
}
