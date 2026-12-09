import { formatMoney } from "@/lib/i18n/currency";
import { m } from "@/paraglide/messages";
import type { ExpenseKind, KharchaPerson } from "../../types";
import type { SplitDraft } from "./split-model";

/** "Asha paid NPR 6,840.00", "You got NPR 500.00 back": the split step's header line. */
export function paidWords(
	name: string,
	amountMinor: number,
	currency: string,
	kind: ExpenseKind,
	personId: string,
	people: ReadonlyArray<KharchaPerson>,
): string {
	const amount = formatMoney(amountMinor, currency);
	const me = people.find((person) => person.id === personId)?.isMe === true;
	if (kind === "refund")
		return me ? m.kharcha_split_you_got_back({ amount }) : m.kharcha_split_got_back({ name, amount });
	return me ? m.kharcha_split_you_paid({ amount }) : m.kharcha_split_paid({ name, amount });
}

/** What each method asks for, in a line under the methods. */
export function methodHelp(method: SplitDraft["method"], amountMinor: number, currency: string): string {
	switch (method) {
		case "equal":
			return m.kharcha_split_help_equal();
		case "exact":
			return amountMinor > 0
				? m.kharcha_split_help_exact({ amount: formatMoney(amountMinor, currency) })
				: m.kharcha_split_need_amount();
		case "percent":
			return m.kharcha_split_help_percent();
		case "shares":
			return m.kharcha_split_help_shares();
		case "adjustment":
			return m.kharcha_split_adjust_help();
		case "itemized":
			return m.kharcha_split_help_itemized();
		case "full":
			return m.kharcha_split_help_full();
	}
}

/** Where the amounts go in the "Assigned X of Y" sentence: word joiners around a letter, which no translation writes. */
export const SLOT_ASSIGNED = "⁠A⁠";
/** The total's place in the same sentence. */
export const SLOT_TOTAL = "⁠T⁠";
const SLOTS = new RegExp(`(${SLOT_ASSIGNED}|${SLOT_TOTAL})`);

/**
 * "Assigned X of Y" (or "Total Y" when the assigned amount can't be said) in pieces, in its
 * order: the words, and `SLOT_ASSIGNED` and `SLOT_TOTAL` where the amounts go.
 */
export function assignedPieces(assigned: number | null): string[] {
	const sentence =
		assigned === null
			? m.kharcha_split_total({ total: SLOT_TOTAL })
			: m.kharcha_split_assigned({ assigned: SLOT_ASSIGNED, total: SLOT_TOTAL });
	return sentence.split(SLOTS).filter((piece) => piece !== "");
}
