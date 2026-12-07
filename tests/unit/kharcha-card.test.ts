import { describe, expect, it } from "vitest";
import { expenseEffect } from "@/features/kharcha/kit/components/kharcha-card";
import type { KharchaPerson } from "@/features/kharcha/types";

/** What an expense did to the caller, in words beside its amount (the cards and the panel's split). */
const me: KharchaPerson = { id: "me", name: "Maya", color: "teal", isMe: true, hasAccount: true };
const asha: KharchaPerson = { id: "asha", name: "Asha", color: "pink", isMe: false, hasAccount: true };
const card = (kind: "expense" | "refund", paidBy: KharchaPerson, myShareMinor: number) => ({
	title: "Dinner",
	kind,
	amountMinor: 10_000,
	currency: "NPR",
	payers: [{ personId: paidBy.id, amountMinor: 10_000 }],
	people: [me, asha],
	myShareMinor,
	myPaidMinor: paidBy.isMe ? 10_000 : 0,
});

describe("expenseEffect", () => {
	it("says who owes whom for an expense", () => {
		expect(expenseEffect(card("expense", me, 5_000))).toMatchObject({ tone: "owed", amount: 5_000 });
		expect(expenseEffect(card("expense", asha, 5_000))).toMatchObject({ tone: "owe", amount: 5_000 });
	});

	it("runs the other way for a refund: whoever got it back owes the others their part (F2, decision 0360)", () => {
		// The money came back to me: Asha's half is hers, so I owe her.
		expect(expenseEffect(card("refund", me, 5_000))).toMatchObject({
			tone: "owe",
			amount: 5_000,
			words: "you owe Asha",
		});
		// It came back to Asha: she owes me my half.
		expect(expenseEffect(card("refund", asha, 5_000))).toMatchObject({ tone: "owed", amount: 5_000 });
	});
});
