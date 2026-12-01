import { describe, expect, it } from "vitest";
import {
	assignedOf,
	buildSplit,
	giveRest,
	newDraft,
	restField,
	type SplitDraft,
	withPeople,
} from "@/features/kharcha/expenses/lib/split-model";

/** The split step's remainder and its "Assigned X of Y" (Task 115a), on the comp's dinner: NPR 6,840 among four. */
const people = ["me", "asha", "bikash", "sita"];
const amount = 684_000;
const exact = (values: Record<string, string>): SplitDraft => ({ ...newDraft(people, "me", "exact"), exact: values });

describe("giveRest", () => {
	it("gives what is left to the person named, and the split then adds up", () => {
		const draft = exact({ me: "1710", asha: "1890", bikash: "1620", sita: "1480" });
		const built = buildSplit(draft, amount, "NPR", "expense");
		expect(restField(draft, built)).toBe("exact");
		expect(assignedOf(built, amount)).toBe(670_000);
		const given = giveRest(draft, built, "sita", "NPR");
		expect(given?.exact.sita).toBe("1620");
		const after = given ? buildSplit(given, amount, "NPR", "expense") : null;
		expect(after?.ok).toBe(true);
		expect(after && assignedOf(after, amount)).toBe(amount);
	});

	it("takes an amount over the total back off, never below zero", () => {
		const draft = exact({ me: "3000", asha: "3000", bikash: "1000", sita: "500" });
		const built = buildSplit(draft, amount, "NPR", "expense");
		expect(giveRest(draft, built, "sita", "NPR")?.exact.sita).toBe("0");
		expect(giveRest(draft, built, "bikash", "NPR")?.exact.bikash).toBe("340");
	});

	it("gives percents in percent, and the payers' rest to what someone paid", () => {
		const percent = { ...newDraft(people, "me", "percent"), percent: { me: "25", asha: "25", bikash: "25" } };
		const built = buildSplit(percent, amount, "NPR", "expense");
		expect(giveRest(percent, built, "sita", "NPR")?.percent.sita).toBe("25");
		expect(assignedOf(built, amount)).toBe(513_000);

		const paid = { ...newDraft(people, "me"), several: true, paid: { me: "5000", asha: "1000" } };
		const unpaid = buildSplit(paid, amount, "NPR", "expense");
		expect(restField(paid, unpaid)).toBe("paid");
		expect(giveRest(paid, unpaid, "asha", "NPR")?.paid.asha).toBe("1840");
		expect(assignedOf(unpaid, amount)).toBeNull();
	});

	it("gives nothing where there is no remainder, or to another kind of field", () => {
		const equal = newDraft(people, "me");
		const built = buildSplit(equal, amount, "NPR", "expense");
		expect(giveRest(equal, built, "sita", "NPR")).toBeNull();
		const short = exact({ me: "1000" });
		expect(giveRest(short, buildSplit(short, amount, "NPR", "expense"), "sita", "NPR", "percent")).toBeNull();
		const weights = { ...newDraft(people, "me", "shares"), shares: {} };
		const none = buildSplit(weights, amount, "NPR", "expense");
		expect(restField(weights, none)).toBeNull();
		expect(assignedOf(none, amount)).toBeNull();
	});
});

describe("Task 126c's review (decision 0360)", () => {
	it("an edited expense's draft offers the group's other members without putting them on it (F1)", () => {
		const onIt = ["me", "asha", "bikash"];
		for (const method of ["equal", "exact", "percent", "shares", "adjustment", "itemized"] as const) {
			const draft = newDraft(onIt, "me", method);
			const filled: SplitDraft = {
				...draft,
				exact: { me: "1000", asha: "1000", bikash: "1000" },
				percent: { me: "50", asha: "25", bikash: "25" },
				lines: [{ ...draft.lines[0], key: "l", label: "Dinner", amount: "3000", people: onIt }],
			} as SplitDraft;
			const before = buildSplit(filled, 300_000, "NPR", "expense");
			// Sita joined the group since: she is offered, not charged.
			const offered = withPeople(filled, [...onIt, "sita"], "me", false);
			expect(offered.people).toContain("sita");
			expect(offered.outside).toEqual(["sita"]);
			expect(buildSplit(offered, 300_000, "NPR", "expense"), method).toEqual(before);
		}
		// Given something, she is on it.
		const exactly = withPeople({ ...newDraft(onIt, "me", "exact") }, [...onIt, "sita"], "me", false);
		const typed = { ...exactly, exact: { me: "750", asha: "750", bikash: "750", sita: "750" } };
		const built = buildSplit(typed, 300_000, "NPR", "expense");
		expect(built.ok && built.shares.map((share) => share.person)).toEqual(["me", "asha", "bikash", "sita"]);
		// People picked by hand still join every method.
		expect(withPeople(newDraft(onIt, "me"), [...onIt, "sita"], "me").included).toContain("sita");
	});

	it("an amount with more decimals than the currency's is a problem, never rounded (F6)", () => {
		const built = buildSplit(
			exact({ me: "1710.004", asha: "1890", bikash: "1620", sita: "1620" }),
			amount,
			"NPR",
			"expense",
		);
		expect(built.ok).toBe(false);
		expect(
			buildSplit(exact({ me: "1710", asha: "1890", bikash: "1620", sita: "1620" }), amount, "NPR", "expense").ok,
		).toBe(true);
		const percent = {
			...newDraft(people, "me", "percent"),
			percent: { me: "25.004", asha: "25", bikash: "25", sita: "25" },
		};
		expect(buildSplit(percent, amount, "NPR", "expense").ok).toBe(false);
	});
});
