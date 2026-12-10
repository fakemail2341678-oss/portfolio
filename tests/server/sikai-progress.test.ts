import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SikaiData } from "@/features/sikai/schema";
import * as schema from "@/server/db/schema";
import { claimGuest } from "@/server/guests/service";
import { getProgress, type SikaiServices, setRead } from "@/server/sikai/service";
import { createTestDb } from "../utils/test-db";

/**
 * Sikai's progress (decision 0451) over the real course and PGlite: the cards a learner marks
 * read, each learner's own, a lesson outside the course refused, and a guest's marks handed to
 * the account it signs up as.
 */
vi.mock("virtual:sikai", async () => {
	const { buildSikai } = await import("../../scripts/learn/learn");
	const sikai: SikaiData = buildSikai();
	return { default: sikai };
});

let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", (db) =>
		db.insert(schema.user).values([
			{ id: "member", name: "Member", email: "member@example.com", role: "user" },
			{ id: "other", name: "Other", email: "other@example.com", role: "user" },
			{ id: "guest", name: "Guest", email: "g@anonymous.placeholder.invalid", isAnonymous: true },
		]),
	);
}, 60_000);
afterAll(() => env.close());
beforeEach(() => env.reset());

const as = (id: string, isGuest = false): SikaiServices => ({ db: env.db, learner: { id, isGuest } });
const at = (iso: string) => new Date(iso);
const readOf = async (id: string) => (await getProgress(as(id))).read;

describe("marking cards read", () => {
	it("keeps each card once, newest first, with the first time it was marked", async () => {
		await setRead(as("member"), { lesson: "how-this-course-works", read: true }, at("2026-12-10T08:00:00Z"));
		await setRead(as("member"), { lesson: "the-table", read: true }, at("2026-12-10T09:00:00Z"));
		// Sent again (a retry after a lost answer): still one row, still the first time.
		await setRead(as("member"), { lesson: "the-table", read: true }, at("2026-12-10T10:00:00Z"));
		expect(await readOf("member")).toEqual([
			{ id: "the-table", readAt: "2026-12-10T09:00:00.000Z" },
			{ id: "how-this-course-works", readAt: "2026-12-10T08:00:00.000Z" },
		]);
		expect(await readOf("other")).toEqual([]);
	});

	it("marks a card unread, and unmarking it twice changes nothing more", async () => {
		await setRead(as("member"), { lesson: "the-table", read: true });
		await setRead(as("member"), { lesson: "the-table", read: false });
		await setRead(as("member"), { lesson: "the-table", read: false });
		expect(await readOf("member")).toEqual([]);
	});

	it("refuses a lesson the course doesn't have, and hides a row whose lesson left it", async () => {
		await expect(setRead(as("member"), { lesson: "no-such-lesson", read: true })).rejects.toMatchObject({
			code: "NOT_FOUND",
		});
		await env.db.insert(schema.sikaiProgress).values({ ownerId: "member", lesson: "a-removed-lesson" });
		expect(await readOf("member")).toEqual([]);
	});
});

describe("a guest who signs up", () => {
	it("hands its read cards to the account, the account's own time winning", async () => {
		await setRead(as("guest", true), { lesson: "the-table", read: true }, at("2026-12-10T09:00:00Z"));
		await setRead(as("guest", true), { lesson: "the-schemas", read: true }, at("2026-12-10T09:30:00Z"));
		await setRead(as("member"), { lesson: "the-table", read: true }, at("2026-12-01T09:00:00Z"));
		expect(await claimGuest(env.db, "guest", "member")).toBe(true);
		expect(await readOf("member")).toEqual([
			{ id: "the-schemas", readAt: "2026-12-10T09:30:00.000Z" },
			{ id: "the-table", readAt: "2026-12-01T09:00:00.000Z" },
		]);
		expect(await readOf("guest")).toEqual([]);
	});
});
