import { describe, expect, it } from "vitest";
import {
	commentLine,
	inThreadOrder,
	lineDebts,
	predictedComment,
	predictedLine,
	predictGroup,
	type SentExpense,
	toggleReaction,
} from "@/features/kharcha/threads/lib/predict";
import type { GroupView, KharchaPerson, ThreadItem } from "@/features/kharcha/types";

/**
 * What the browser shows while an expense is on its way (decision 0305): the expense's line
 * and the group's balances, from the money core. tests/server/kharcha-settle.test.ts holds
 * the same predictions to what the server writes.
 */

const person = (id: string, name: string): KharchaPerson =>
	({ id, name, isMe: id === "maya", hasAccount: true }) as KharchaPerson;
const people = new Map([
	["maya", person("maya", "Maya")],
	["asha", person("asha", "Asha")],
	["bikash", person("bikash", "Bikash")],
]);
const at = "2026-11-18T10:00:00.000Z";

const sent = (overrides: Partial<SentExpense> = {}): SentExpense => ({
	id: "e-new",
	groupId: "g-trip",
	kind: "expense",
	title: "",
	merchant: "Thakali kitchen",
	amountMinor: 300_000,
	currency: "NPR",
	spentOn: "2026-11-18",
	payers: [{ person: "maya", amount: 300_000 }],
	shares: [
		{ person: "maya", owed: 100_000 },
		{ person: "asha", owed: 100_000 },
		{ person: "bikash", owed: 100_000 },
	],
	...overrides,
});
const line = (overrides: Partial<SentExpense> = {}) =>
	predictedLine(sent(overrides), { me: "maya", people, category: null, receipts: 0, at });

const group = (simplify: boolean, nets: GroupView["nets"] = []): GroupView =>
	({
		id: "g-trip",
		members: ["maya", "asha", "bikash"].map((id) => ({ person: people.get(id) })),
		settings: { simplify },
		nets,
		balances: [],
	}) as unknown as GroupView;

describe("predictedLine", () => {
	it("is the line the server will send: the merchant for a missing title, the caller's share and payment", () => {
		const made = line();
		expect(made).toMatchObject({ type: "expense", id: "e-new", day: "2026-11-18", at });
		expect(made.expense).toMatchObject({
			title: "Thakali kitchen",
			payers: [{ personId: "maya", amountMinor: 300_000 }],
			myShareMinor: 100_000,
			myPaidMinor: 300_000,
			fixes: [],
		});
		expect(made.expense.people.map((each) => each.id)).toEqual(["maya", "asha", "bikash"]);
	});

	it("makes the ledger's debts: each person owes the payer their share, a refund the other way", () => {
		expect(lineDebts(line().expense)).toEqual([
			{ debtor: "asha", creditor: "maya", amount: 100_000, currency: "NPR" },
			{ debtor: "bikash", creditor: "maya", amount: 100_000, currency: "NPR" },
		]);
		expect(lineDebts(line({ kind: "refund" }).expense)).toEqual([
			{ debtor: "maya", creditor: "asha", amount: 100_000, currency: "NPR" },
			{ debtor: "maya", creditor: "bikash", amount: 100_000, currency: "NPR" },
		]);
	});
});

describe("predictGroup", () => {
	it("moves every net and the caller's balance, and suggests the fewest payments", () => {
		const next = predictGroup(group(true), [], [line()], "maya");
		expect(next.nets).toEqual([
			{
				currency: "NPR",
				people: [
					{ personId: "maya", netMinor: 200_000 },
					{ personId: "asha", netMinor: -100_000 },
					{ personId: "bikash", netMinor: -100_000 },
				],
				suggested: [
					{ from: "asha", to: "maya", amount: 100_000 },
					{ from: "bikash", to: "maya", amount: 100_000 },
				],
			},
		]);
		expect(next.balances).toEqual([{ currency: "NPR", amountMinor: 200_000 }]);
	});

	it("pair by pair, nets a new debt against the old one between the same two", () => {
		const before = group(false, [
			{
				currency: "NPR",
				people: [
					{ personId: "maya", netMinor: -50_000 },
					{ personId: "asha", netMinor: 50_000 },
				],
				suggested: [{ from: "maya", to: "asha", amount: 50_000 }],
			},
		]);
		const next = predictGroup(before, [], [line()], "maya");
		expect(next.nets[0]?.suggested).toEqual([
			{ from: "asha", to: "maya", amount: 50_000 },
			{ from: "bikash", to: "maya", amount: 100_000 },
		]);
		expect(next.balances).toEqual([{ currency: "NPR", amountMinor: 150_000 }]);
	});

	it("an edit moves the balances by the difference; settled, a currency leaves", () => {
		const old = line();
		const before = predictGroup(group(true), [], [old], "maya");
		const emptied = line({
			amountMinor: 0,
			payers: [],
			shares: [],
		});
		const next = predictGroup(before, [old], [emptied], "maya");
		expect(next.nets).toEqual([]);
		expect(next.balances).toEqual([]);
	});

	it("returns the group as it is when nothing is on its way", () => {
		const items: ThreadItem[] = [line()];
		const before = group(true);
		expect(predictGroup(before, items, items, "maya")).toBe(before);
	});
});

describe("inThreadOrder", () => {
	it("keeps the server's lines in order and puts the lines being created last, newest last", () => {
		const server = [line({ id: "a" }), line({ id: "b" })];
		// useLiveRows gives created lines first, newest first.
		const live = [line({ id: "new-2" }), line({ id: "new-1" }), ...server];
		expect(inThreadOrder(live, server).map((item) => item.id)).toEqual(["a", "b", "new-1", "new-2"]);
	});
});

describe("comments and reactions (decision 0328)", () => {
	const sent = {
		id: "c-1",
		body: "Boat at six",
		mentions: [{ id: "asha", handle: "Asha" }],
		author: people.get("maya"),
	};

	it("a new comment is its author's to edit and delete, with no reactions, on the day it is written", () => {
		const author = sent.author;
		if (!author) throw new TypeError("Maya is a person");
		const comment = predictedComment({ ...sent, author }, at);
		expect(comment).toEqual({
			id: "c-1",
			author,
			body: "Boat at six",
			mentions: [{ id: "asha", handle: "Asha" }],
			createdAt: at,
			editedAt: null,
			reactions: [],
			can: { edit: true, delete: true, react: true },
		});
		expect(commentLine(comment, "2026-11-18")).toEqual({ type: "comment", id: "c-1", day: "2026-11-18", at, comment });
	});

	it("a reaction counts once per person, in the order of REACTIONS, and leaves at zero", () => {
		const author = sent.author;
		if (!author) throw new TypeError("Maya is a person");
		const comment = predictedComment({ ...sent, author }, at);
		toggleReaction(comment, "🎉", true);
		toggleReaction(comment, "👍", true);
		toggleReaction(comment, "👍", true);
		expect(comment.reactions).toEqual([
			{ emoji: "👍", count: 1, mine: true },
			{ emoji: "🎉", count: 1, mine: true },
		]);
		comment.reactions[0] = { emoji: "👍", count: 3, mine: true };
		toggleReaction(comment, "👍", false);
		toggleReaction(comment, "🎉", false);
		expect(comment.reactions).toEqual([{ emoji: "👍", count: 2, mine: false }]);
	});
});
