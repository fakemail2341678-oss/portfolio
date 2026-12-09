import { describe, expect, it } from "vitest";
import {
	buildSplit,
	methodOfKey,
	newDraft,
	restField,
	restReceiver,
	type SplitDraft,
} from "@/features/kharcha/expenses/lib/split-model";
import {
	assignedPieces,
	methodHelp,
	paidWords,
	SLOT_ASSIGNED,
	SLOT_TOTAL,
} from "@/features/kharcha/expenses/lib/split-words";
import { KHARCHA_COLORS, type KharchaPerson } from "@/features/kharcha/types";
import { formatMoney } from "@/lib/i18n/currency";

/** The split step's pure parts (Task 28): who "Give it to" names, the method keys, and its sentences. */
const people = ["me", "asha", "bikash", "sita"];
const amount = 684_000;
const exact = (values: Record<string, string>, outside: string[] = []): SplitDraft => ({
	...newDraft(people, "me", "exact"),
	exact: values,
	outside,
});

describe("restReceiver", () => {
	it("is nobody while there is no remainder", () => {
		const draft = exact({ me: "1710", asha: "1890", bikash: "1620", sita: "1620" });
		const built = buildSplit(draft, amount, "NPR", "expense");
		expect(restField(draft, built)).toBeNull();
		expect(restReceiver(draft, null, "asha")).toBeNull();
	});

	it("is the last person with nothing typed yet, ahead of the row focused last", () => {
		const draft = exact({ me: "1710", asha: "1890" });
		expect(restReceiver(draft, "exact", "me")).toBe("sita");
		// A field with only spaces counts as nothing typed.
		expect(restReceiver(exact({ me: "1710", asha: "1890", bikash: " ", sita: "100" }), "exact", "me")).toBe("bikash");
	});

	it("is the row focused last once everyone has a number, else the last person", () => {
		const draft = exact({ me: "1710", asha: "1890", bikash: "1620", sita: "1480" });
		expect(restReceiver(draft, "exact", "asha")).toBe("asha");
		expect(restReceiver(draft, "exact", null)).toBe("sita");
		// Someone no longer on the split is never the target.
		expect(restReceiver(draft, "exact", "gone")).toBe("sita");
	});

	it("never picks someone only offered (outside), who isn't on it", () => {
		const draft = exact({ me: "1710", asha: "1890", bikash: "1620" }, ["sita"]);
		expect(restReceiver(draft, "exact", "asha")).toBe("asha");
	});
});

describe("methodOfKey", () => {
	it("maps Digit1 to Digit7 to the methods in their order", () => {
		expect(methodOfKey("Digit1")).toBe("equal");
		expect(methodOfKey("Digit2")).toBe("exact");
		expect(methodOfKey("Digit6")).toBe("itemized");
		expect(methodOfKey("Digit7")).toBe("full");
	});

	it("ignores every other key", () => {
		for (const code of ["Digit0", "Digit8", "Numpad1", "KeyA", "Equal", ""]) expect(methodOfKey(code)).toBeNull();
	});
});

describe("the split step's sentences", () => {
	const everyone: KharchaPerson[] = [
		{ id: "me", name: "Amrit", color: KHARCHA_COLORS[0], isMe: true, hasAccount: true },
		{ id: "asha", name: "Asha", color: KHARCHA_COLORS[1], isMe: false, hasAccount: true },
	];
	const money = formatMoney(amount, "NPR");

	it("says who paid, in the caller's own words for themself, and a refund as money back", () => {
		expect(paidWords("Asha", amount, "NPR", "expense", "asha", everyone)).toBe(`Asha paid ${money}`);
		expect(paidWords("You", amount, "NPR", "expense", "me", everyone)).toBe(`You paid ${money}`);
		expect(paidWords("Asha", amount, "NPR", "refund", "asha", everyone)).toBe(`Asha got ${money} back`);
		expect(paidWords("You", amount, "NPR", "refund", "me", everyone)).toBe(`You got ${money} back`);
	});

	it("asks for the amount before exact amounts can be explained", () => {
		expect(methodHelp("exact", amount, "NPR")).toContain(money);
		expect(methodHelp("exact", 0, "NPR")).toBe("Type the amount to see each share.");
		expect(methodHelp("equal", 0, "NPR")).toBe("Tick who shares it. Each owes the same.");
	});

	it("cuts the assigned sentence where the amounts go, in its order", () => {
		expect(assignedPieces(670_000)).toEqual(["Assigned ", SLOT_ASSIGNED, " of ", SLOT_TOTAL]);
		expect(assignedPieces(null)).toEqual(["Total ", SLOT_TOTAL]);
	});
});
