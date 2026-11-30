import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getAppsUsage } from "@/server/apps/usage";
import * as schema from "@/server/db/schema";
import { seedGuest } from "@/server/guests/service";
import { createTestDb } from "../utils/test-db";

/**
 * /admin/apps' numbers (decision 0187): guests, and per app the accounts and guests with data in
 * it and its rows by kind, counts only (Part 9 Task 123).
 */

let env: Awaited<ReturnType<typeof createTestDb>>;
const NOW = new Date("2026-11-29T00:00:00Z");

beforeAll(async () => {
	env = await createTestDb("admin-1", async (db) => {
		await db.insert(schema.user).values([
			{ id: "member", name: "Member", email: "member@example.com" },
			{ id: "guest-1", name: "Guest", email: "g1@anonymous.placeholder.invalid", isAnonymous: true },
			{ id: "guest-2", name: "Guest", email: "g2@anonymous.placeholder.invalid", isAnonymous: true },
		]);
		await seedGuest(db, "guest-1", "en");
	});
}, 60_000);
afterAll(() => env.close());

describe("getAppsUsage", () => {
	it("counts the guests, and for each app who has data and how many rows", async () => {
		const usage = await getAppsUsage({ db: env.db }, NOW);
		expect(usage.guests).toBe(2);
		expect(usage.generatedAt).toBe(NOW.toISOString());
		expect(usage.apps.map((app) => app.slug)).toEqual(expect.arrayContaining(["notes", "links", "habits", "forms"]));
		const notes = usage.apps.find((app) => app.slug === "notes");
		// The seeded guest has sample notes; nobody else has any.
		expect(notes).toMatchObject({ accounts: 0, guests: 1 });
		expect(Object.values(notes?.rows ?? {}).some((rows) => rows > 0)).toBe(true);
		expect(usage.accounts).toBe(0);
	});

	it("counts an account once, however many apps it uses", async () => {
		await env.db.insert(schema.note).values({ ownerId: "member", title: "Mine" });
		await env.db.insert(schema.habit).values({ ownerId: "member", name: "Walk", color: "teal" });
		const usage = await getAppsUsage({ db: env.db }, NOW);
		expect(usage.apps.reduce((total, app) => total + app.accounts, 0)).toBe(2);
		expect(usage.accounts).toBe(1);
	});
});
