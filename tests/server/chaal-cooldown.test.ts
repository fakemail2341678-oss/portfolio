import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createChaalControls } from "@/server/chaal/controls";
import { createDbCooldowns } from "@/server/chaal/lichess/cooldown";
import * as schema from "@/server/db/schema";
import { createTestDb } from "../utils/test-db";

/**
 * Chaal's shared cooldowns (PLAN 13.5, "One request at a time"): what one instance starts after a
 * 429, every instance reads from the database, the public lane's in `ch_settings` and a
 * connection's in its row, each read trusted for 5 s (Part 9 Task 123).
 */

let env: Awaited<ReturnType<typeof createTestDb>>;
let clock = 0;
const now = () => clock;

beforeAll(async () => {
	env = await createTestDb("admin-1", async (db) => {
		await db.insert(schema.user).values({ id: "u1", name: "u1", email: "u1@example.com" });
		await db.insert(schema.chConnection).values({ userId: "u1", lichessId: "u1", username: "U1", token: "sealed" });
	});
});
beforeEach(async () => {
	await env.reset();
	clock = 1_000_000;
});

/** A second instance: its own memory, the same database. */
const instance = () => createDbCooldowns(env.db, createChaalControls(env.db, now), now);

describe("Chaal cooldowns", () => {
	it("has none until one starts", async () => {
		const store = instance();
		expect(await store.read("public")).toBeNull();
		expect(await store.read("conn:u1")).toBeNull();
		expect(await store.read("conn:nobody")).toBeNull();
		expect(await store.read("other")).toBeNull();
	});

	it("shares the public lane's cooldown through the settings row", async () => {
		const cooldown = { until: clock + 60_000, ms: 60_000 };
		await instance().start("public", cooldown);
		expect(await instance().read("public")).toEqual(cooldown);
		// Started again (doubled), the row is updated, not inserted twice.
		await instance().start("public", { until: clock + 120_000, ms: 120_000 });
		expect(await instance().read("public")).toEqual({ until: clock + 120_000, ms: 120_000 });
	});

	it("keeps a connection's cooldown on its row, and trusts a read for five seconds", async () => {
		const reader = instance();
		expect(await reader.read("conn:u1")).toBeNull();
		await instance().start("conn:u1", { until: clock + 30_000, ms: 30_000 });
		const [row] = await env.db.select().from(schema.chConnection).where(eq(schema.chConnection.userId, "u1"));
		expect(row?.cooldownMs).toBe(30_000);
		// The first reader cached "none" a moment ago; another instance's start shows after the TTL.
		expect(await reader.read("conn:u1")).toBeNull();
		clock += 5_000;
		expect(await reader.read("conn:u1")).toEqual({ until: 1_000_000 + 30_000, ms: 30_000 });
	});

	it("applies a cooldown this instance starts at once, the later of its own and the stored one", async () => {
		const store = instance();
		await store.start("conn:u1", { until: clock + 10_000, ms: 10_000 });
		expect(await store.read("conn:u1")).toEqual({ until: clock + 10_000, ms: 10_000 });
		await env.db
			.update(schema.chConnection)
			.set({ cooldownUntil: new Date(clock + 50_000), cooldownMs: 50_000 })
			.where(eq(schema.chConnection.userId, "u1"));
		clock += 5_000;
		expect(await store.read("conn:u1")).toEqual({ until: 1_000_000 + 50_000, ms: 50_000 });
		// A key of another kind is kept in memory only.
		await store.start("lane:x", { until: clock + 1, ms: -5 });
		expect(await store.read("lane:x")).toEqual({ until: clock + 1, ms: -5 });
	});
});
