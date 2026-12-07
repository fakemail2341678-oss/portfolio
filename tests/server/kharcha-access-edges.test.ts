import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { TRASH_DAYS } from "@/features/kharcha/types";
import { khExpense, khPayment } from "@/server/db/schema";
import {
	assertGroupCan,
	assertSourceCan,
	resolveExpense,
	resolveGroup,
	resolveMe,
	resolvePayment,
} from "@/server/kharcha/access";
import * as expenses from "@/server/kharcha/expenses/service";
import * as friends from "@/server/kharcha/friends/service";
import * as groups from "@/server/kharcha/groups/service";
import * as me from "@/server/kharcha/me/service";
import * as payments from "@/server/kharcha/payments/service";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";
import { caller, insertUsers } from "./kharcha-helpers";

/**
 * Kharcha's access rules at their edges, written for the mutants Stryker left alive (Part 9
 * Task 123a, decision 0352): an id that doesn't exist, the last moment of the trash, a group
 * payment seen by a member who isn't on it, and an archived group, which is read only to
 * everyone but can still be restored by its owner, and each refusal's reason.
 */
let env: Awaited<ReturnType<typeof createTestDb>>;
const today = "2026-11-12";
const DAY = 24 * 60 * 60 * 1000;
const UNKNOWN = "0190a000-0000-7000-8000-000000000000";

const as = (id: string) => caller(env.db, id);
const meOf = (id: string) => resolveMe(env.db, { id, isGuest: false, permissions: [] });

let group = "";
let groupExpense = "";
let groupPayment = "";
let trashed = "";
let trashedPayment = "";

beforeAll(async () => {
	env = await createTestDb("admin-1", (db) => insertUsers(db, ["owner", "member", "other", "leaver"]));
	const personOf = async (id: string) => (await me.getMe(as(id))).person.id;
	const owner = await personOf("owner");
	const member = await personOf("member");
	const other = await personOf("other");
	const leaver = await personOf("leaver");
	for (const id of ["member", "other", "leaver"])
		await friends.addFriend(as("owner"), { name: id, email: `${id}@example.com` });
	group = (
		await groups.createGroup(as("owner"), {
			name: "Flat",
			kind: "home",
			color: "teal",
			currency: "NPR",
			startOn: null,
			endOn: null,
			memberIds: [member, other, leaver],
		})
	).id;
	const expense = (groupId: string | null, people: string[]) =>
		expenses.createExpense(as("owner"), {
			groupId,
			kind: "expense",
			title: "Rent",
			merchant: "",
			notes: "",
			amountMinor: 9_000,
			currency: "NPR",
			spentOn: today,
			split: { method: "equal", people },
		});
	groupExpense = (await expense(group, [owner, member, other])).id;
	trashed = (await expense(null, [owner, member])).id;
	await expenses.deleteExpense(as("owner"), trashed);
	const payment = (groupId: string | null) =>
		payments.createPayment(as("owner"), {
			groupId,
			fromId: owner,
			toId: member,
			amountMinor: 1_000,
			currency: "NPR",
			paid: null,
			method: "",
			note: "",
			paidOn: today,
		});
	groupPayment = (await payment(group)).id;
	trashedPayment = (await payment(null)).id;
	await payments.deletePayment(as("owner"), trashedPayment);
}, 60_000);

describe("Kharcha's access at its edges", () => {
	it("an expense or a payment that doesn't exist is NOT_FOUND, not a crash", async () => {
		const owner = await meOf("owner");
		expect(await code(resolveExpense(env.db, owner, UNKNOWN))).toBe("NOT_FOUND");
		expect(await code(resolvePayment(env.db, owner, UNKNOWN))).toBe("NOT_FOUND");
	});

	it("a group's payment is seen by a member who neither paid nor received it", async () => {
		const access = await resolvePayment(env.db, await meOf("other"), groupPayment);
		expect(access.group?.group.id).toBe(group);
		expect(access.can).toEqual({ edit: true, delete: true, restore: false });
	});

	it("the trash keeps a row to its last moment, then it is gone", async () => {
		const owner = await meOf("owner");
		const [expenseRow] = await env.db.select().from(khExpense).where(eq(khExpense.id, trashed));
		const [paymentRow] = await env.db.select().from(khPayment).where(eq(khPayment.id, trashedPayment));
		const expenseGone = (expenseRow?.deletedAt?.getTime() ?? 0) + TRASH_DAYS * DAY;
		const paymentGone = (paymentRow?.deletedAt?.getTime() ?? 0) + TRASH_DAYS * DAY;

		const last = await resolveExpense(env.db, owner, trashed, new Date(expenseGone));
		expect(last.can).toEqual({ edit: false, delete: false, restore: true });
		expect(await code(resolveExpense(env.db, owner, trashed, new Date(expenseGone + 1)))).toBe("NOT_FOUND");
		expect((await resolvePayment(env.db, owner, trashedPayment, new Date(paymentGone))).can.restore).toBe(true);
		expect(await code(resolvePayment(env.db, owner, trashedPayment, new Date(paymentGone + 1)))).toBe("NOT_FOUND");
		// A trashed row can only be restored: editing or trashing it again is refused, saying why.
		expect(() => assertSourceCan(last, "edit")).toThrow("Kharcha: in the trash");
		expect(() => assertSourceCan(last, "restore")).not.toThrow();
		const live = await resolveExpense(env.db, owner, groupExpense);
		expect(() => assertSourceCan(live, "restore")).toThrow("Kharcha: not in the trash");
	});

	it("an archived group is read only, and its owner can still manage it", async () => {
		await groups.archiveGroup(as("owner"), group, true);
		const owner = await resolveGroup(env.db, await meOf("owner"), group);
		expect(owner.can).toEqual({ edit: false, manage: true });
		expect(() => assertGroupCan(owner, "edit")).toThrow("Kharcha group archived: edit");
		expect(() => assertGroupCan(owner, "manage")).not.toThrow();
		const member = await resolveGroup(env.db, await meOf("member"), group);
		expect(member.can).toEqual({ edit: false, manage: false });
		expect(() => assertGroupCan(member, "manage")).toThrow("Kharcha: the group owner's");
		const expense = await resolveExpense(env.db, await meOf("member"), groupExpense);
		expect(expense.can).toEqual({ edit: false, delete: false, restore: false });
		// The group's state is the reason, not the trash.
		expect(() => assertSourceCan(expense, "delete")).toThrow("Kharcha group archived: delete");
		await groups.archiveGroup(as("owner"), group, false);
		expect((await resolveGroup(env.db, await meOf("member"), group)).can.edit).toBe(true);
	});

	it("someone who left is told so, whatever they try", async () => {
		// Someone on no expense, so nothing is left to settle.
		await groups.leaveGroup(as("leaver"), group);
		const former = await resolveGroup(env.db, await meOf("leaver"), group);
		expect(former.can).toEqual({ edit: false, manage: false });
		expect(() => assertGroupCan(former, "manage")).toThrow("Kharcha former member: manage");
		expect(() => assertGroupCan(former, "edit")).toThrow("Kharcha former member: edit");
		const expense = await resolveExpense(env.db, await meOf("leaver"), groupExpense);
		expect(() => assertSourceCan(expense, "edit")).toThrow("Kharcha former member: edit");
	});
});
