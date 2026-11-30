import { describe, expect, it } from "vitest";
import { convertAt } from "@/features/kharcha/money/lib/convert";
import { expenseDebts, pairBalances } from "@/features/kharcha/money/lib/ledger";
import { splitProblemMessage } from "@/features/kharcha/money/lib/problem";
import { simplify } from "@/features/kharcha/money/lib/simplify";
import {
	allocate,
	computeShares,
	MAX_AMOUNT_MINOR,
	payersProblem,
	type Split,
} from "@/features/kharcha/money/lib/split";
import { currencyLabel, money } from "@/lib/i18n/currency";

/**
 * The money core's edges, written for the mutants Stryker left alive (Part 9 Task 123a,
 * decision 0352): each refusal of a split and of the payers, the remainders' order, the
 * greedy order of simplify, debts that don't balance, the pairs left out, and the words.
 */

const problem = (amount: number, split: Split) => {
	const result = computeShares(amount, split);
	return result.ok ? null : result.problem;
};
const owed = (amount: number, split: Split) => {
	const result = computeShares(amount, split);
	return result.ok ? result.shares.map((share) => share.owed) : result.problem;
};

describe("a split's refusals", () => {
	it("an amount over the most the app keeps", () => {
		expect(problem(MAX_AMOUNT_MINOR + 1, { method: "full", person: "a" })).toEqual({ code: "invalid" });
		expect(problem(MAX_AMOUNT_MINOR, { method: "full", person: "a" })).toBeNull();
	});

	it("itemized: no lines, bad extras, bad lines, nobody on a line, someone twice", () => {
		const line = (amount: number, people: string[]) => ({ label: "x", amount, people });
		expect(problem(100, { method: "itemized", lines: [], service: 0, tax: 0 })).toEqual({ code: "empty" });
		expect(problem(100, { method: "itemized", lines: [line(100, ["a"])], service: -1, tax: 0 })).toEqual({
			code: "invalid",
		});
		expect(problem(100, { method: "itemized", lines: [line(100, ["a"])], service: 0, tax: -1 })).toEqual({
			code: "invalid",
		});
		expect(problem(100, { method: "itemized", lines: [line(0, ["a"])], service: 0, tax: 0 })).toEqual({
			code: "invalid",
		});
		expect(problem(100, { method: "itemized", lines: [line(100, [])], service: 0, tax: 0 })).toEqual({
			code: "empty",
		});
		expect(problem(100, { method: "itemized", lines: [line(100, ["a", "b", "a"])], service: 0, tax: 0 })).toEqual({
			code: "duplicate",
			person: "a",
		});
	});

	it("exact: a fraction or a negative part is refused even when the parts add up", () => {
		const parts = (a: number, b: number) => [
			{ person: "a", amount: a },
			{ person: "b", amount: b },
		];
		expect(problem(100, { method: "exact", parts: parts(50.5, 49.5) })).toEqual({ code: "invalid" });
		expect(problem(100, { method: "exact", parts: parts(-1, 101) })).toEqual({ code: "invalid" });
	});

	it("percent: a fraction of a basis point is refused, not counted as left over", () => {
		expect(
			problem(100, {
				method: "percent",
				parts: [
					{ person: "a", bp: 3 },
					{ person: "b", bp: 9_997.5 },
				],
			}),
		).toEqual({ code: "invalid" });
	});

	it("shares: a negative weight is refused; one zero weight among others is fine", () => {
		const parts = (a: number, b: number) => [
			{ person: "a", weight: a },
			{ person: "b", weight: b },
		];
		expect(problem(100, { method: "shares", parts: parts(1, -1) })).toEqual({ code: "invalid" });
		expect(owed(100, { method: "shares", parts: parts(0, 2) })).toEqual([0, 100]);
	});

	it("adjustment: a fraction, more than the amount, nothing left, and someone below zero", () => {
		const parts = (...adjusts: number[]) => adjusts.map((adjust, index) => ({ person: `p${index}`, adjust }));
		expect(problem(100, { method: "adjustment", parts: parts(1.5, 0) })).toEqual({ code: "invalid" });
		expect(problem(100, { method: "adjustment", parts: parts(150, 0) })).toEqual({ code: "unassigned", left: -50 });
		// Exactly the amount in adjustments leaves nothing to share: still a split.
		expect(owed(100, { method: "adjustment", parts: parts(100, 0) })).toEqual([100, 0]);
		// Owing exactly nothing is allowed; less than nothing is not.
		expect(owed(100, { method: "adjustment", parts: parts(-100, 0) })).toEqual([0, 100]);
		expect(problem(10, { method: "adjustment", parts: parts(-30, 0, 0) })).toEqual({
			code: "negative",
			person: "p0",
		});
	});

	it("payers: one who paid nothing is refused, even when the others cover the amount", () => {
		expect(
			payersProblem(100, [
				{ person: "a", amount: 100 },
				{ person: "b", amount: 0 },
			]),
		).toEqual({ code: "invalid" });
	});
});

describe("allocate's remainders", () => {
	it("gives a unit to the largest remainder, not the first entry", () => {
		expect(allocate(10, [1, 2])).toEqual([3, 7]);
		expect(allocate(10, [2, 1])).toEqual([7, 3]);
	});

	it("breaks a tie between remainders by entry order", () => {
		expect(allocate(2, [1, 1, 1])).toEqual([1, 1, 0]);
		expect(allocate(4, [1, 1, 1, 1, 1])).toEqual([1, 1, 1, 1, 0]);
	});
});

describe("simplify's order", () => {
	it("pairs the largest debtor with the largest creditor, ties to the first", () => {
		expect(
			simplify([
				{ person: "a", net: 100 },
				{ person: "b", net: 300 },
				{ person: "c", net: -50 },
				{ person: "d", net: -350 },
			]),
		).toEqual([
			{ from: "d", to: "b", amount: 300 },
			{ from: "c", to: "a", amount: 50 },
			{ from: "d", to: "a", amount: 50 },
		]);
	});

	it("starts from any position: the largest is found wherever it is", () => {
		expect(
			simplify([
				{ person: "a", net: -10 },
				{ person: "b", net: 10 },
				{ person: "c", net: -40 },
				{ person: "d", net: 40 },
			]),
		).toEqual([
			{ from: "c", to: "d", amount: 40 },
			{ from: "a", to: "b", amount: 10 },
		]);
	});

	it("finds the largest even when it comes first, and gives a tie to the first", () => {
		const nets = (...values: number[]) => values.map((net, index) => ({ person: `p${index}`, net }));
		expect(simplify(nets(-40, -10, 50))).toEqual([
			{ from: "p0", to: "p2", amount: 40 },
			{ from: "p1", to: "p2", amount: 10 },
		]);
		expect(simplify(nets(50, 10, -60))).toEqual([
			{ from: "p2", to: "p0", amount: 50 },
			{ from: "p2", to: "p1", amount: 10 },
		]);
		expect(simplify(nets(-20, 15, 5))).toEqual([
			{ from: "p0", to: "p1", amount: 15 },
			{ from: "p0", to: "p2", amount: 5 },
		]);
		expect(simplify(nets(-20, 10, 10))).toEqual([
			{ from: "p0", to: "p1", amount: 10 },
			{ from: "p0", to: "p2", amount: 10 },
		]);
	});

	it("suggests nothing when nobody is owed, and never pays someone whose net is zero", () => {
		expect(simplify([{ person: "a", net: 0 }])).toEqual([]);
		expect(simplify([{ person: "a", net: -5 }])).toEqual([]);
		expect(simplify([{ person: "a", net: 5 }])).toEqual([]);
		expect(
			simplify([
				{ person: "a", net: 5 },
				{ person: "b", net: 0 },
			]),
		).toEqual([]);
		expect(
			simplify([
				{ person: "a", net: 0 },
				{ person: "b", net: -5 },
			]),
		).toEqual([]);
	});
});

describe("the ledger's edges", () => {
	it("stops when the payers paid less than the shares (the server never saves such an expense)", () => {
		expect(expenseDebts("expense", [{ person: "a", amount: 100 }], [{ person: "b", owed: 150 }])).toEqual([
			{ debtor: "b", creditor: "a", amount: 100 },
		]);
	});

	it("pair balances skip others' debts and leave out a pair that comes to zero", () => {
		const balances = pairBalances(
			[
				{ debtor: "b", creditor: "c", amount: 70, currency: "NPR" },
				{ debtor: "b", creditor: "me", amount: 30, currency: "NPR" },
				{ debtor: "me", creditor: "b", amount: 30, currency: "NPR" },
				{ debtor: "c", creditor: "me", amount: 5, currency: "USD" },
			],
			"me",
		);
		expect([...balances.keys()]).toEqual(["c"]);
		expect([...(balances.get("c") ?? [])]).toEqual([["USD", 5]]);
	});
});

describe("a rate without decimals", () => {
	it("converts at a whole rate", () => {
		expect(convertAt(250, 2, 2, "3")).toBe(750);
	});
});

describe("the words", () => {
	it("says each problem", () => {
		expect(splitProblemMessage({ code: "empty" }, "NPR")).toBe("Choose at least one person.");
		expect(splitProblemMessage({ code: "invalid" }, "NPR")).toBe("One of the numbers can't be used.");
		expect(splitProblemMessage({ code: "duplicate", person: "a" }, "NPR")).toBe("Someone is listed twice.");
		expect(splitProblemMessage({ code: "unassigned", left: 12_000 }, "NPR")).toMatch(/^NPR\s?120\.00 left to assign$/);
		expect(splitProblemMessage({ code: "unassigned", left: -500 }, "NPR")).toMatch(/^NPR\s?5\.00 over the total$/);
		expect(splitProblemMessage({ code: "percent", left: 1 }, "NPR")).toBe("The percentages must add up to 100%.");
		expect(splitProblemMessage({ code: "weights" }, "NPR")).toBe("Give at least one person a share.");
		expect(splitProblemMessage({ code: "negative", person: "a" }, "NPR")).toBe(
			"An adjustment leaves someone owing less than nothing.",
		);
	});

	it("a money field says which digits the currency allows, and keeps its maximum", () => {
		const message = (code: string, value: number) => money(code).safeParse(value).error?.issues[0]?.message;
		expect(message("JPY", 10.5)).toBe("Use a whole amount: this currency has no decimals.");
		expect(message("NPR", 1.234)).toBe("Use at most 2 decimal places.");
		expect(money("NPR", { max: 10 }).safeParse(11).success).toBe(false);
		expect(money("NPR").safeParse(1_000_000).success).toBe(true);
	});

	it("a currency's label names it, or is the code alone", () => {
		expect(currencyLabel("NPR", "en")).toBe("NPR · Nepalese Rupee");
		expect(currencyLabel("NPR", "ne")).not.toBe(currencyLabel("NPR", "en"));
		expect(currencyLabel("XQQ", "en")).toBe("XQQ");
		expect(currencyLabel("not a code", "en")).toBe("not a code");
	});
});
