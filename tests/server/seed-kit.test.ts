import { hashPassword } from "better-auth/crypto";
import { afterAll, describe, expect, it } from "vitest";
import { SEEDS } from "../../scripts/seed/index.ts";
import { day, isProduction, refusal, runSeed, type SeedQuery, stableId } from "../../scripts/seed/kit.ts";
import { tableColumns, tableStates } from "../utils/table-state";
import { createTestDb } from "../utils/test-db";

/**
 * The seed kit's promises (decision 0303), for every seed on the real migrations: run twice, the
 * second run changes no row; `--volume` twice, the same; `reset` leaves the database as it was
 * before the seed ran. The digests compare every table's rows, so a seed that writes outside its
 * own rows, or a reset that leaves one behind, fails here.
 */
const VOLUME = 60;

describe("the seeds", async () => {
	const testDb = await createTestDb();
	afterAll(() => testDb.close());
	const query: SeedQuery = async (sql, params) => {
		const result = await testDb.client.query<Record<string, unknown>>(sql, params);
		return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
	};
	const passwordHash = await hashPassword("seed-password-123");
	const context = { query, passwordHash, admin: { email: "owner@example.com", name: "Owner" } };
	const columns = await tableColumns(testDb.client);
	const state = () => tableStates(testDb.client, columns);
	/** The tables whose rows differ between two states. */
	const changed = (a: Awaited<ReturnType<typeof state>>, b: Awaited<ReturnType<typeof state>>) =>
		[...a.keys()].filter((name) => JSON.stringify(a.get(name)) !== JSON.stringify(b.get(name)));

	it.each(SEEDS.filter((seed) => seed.reset))(
		"$name: twice is once, its volume twice is once, and reset puts everything back",
		{ timeout: 60_000 },
		async (seed) => {
			const before = await state();
			await runSeed(seed, context);
			const once = await state();
			// Marquee and Chaal have no demo rows, only volume.
			if (seed.name !== "marquee" && seed.name !== "chaal") {
				expect(changed(before, once).length, `${seed.name} wrote nothing`).toBeGreaterThan(0);
			}
			await runSeed(seed, context);
			expect(changed(once, await state()), `${seed.name}'s second run changed these tables`).toEqual([]);

			if (seed.volume) {
				await seed.volume(query, VOLUME);
				const filled = await state();
				expect(changed(once, filled).length, `${seed.name}'s volume wrote nothing`).toBeGreaterThan(0);
				await seed.volume(query, VOLUME);
				expect(changed(filled, await state()), `${seed.name}'s second volume changed these tables`).toEqual([]);
			}

			// --reset: the volume goes and the demo rows are written again (as many; rows below the
			// stable ids, a task or a share, get new ones).
			await runSeed(seed, context, { reset: true });
			const counts = (states: Awaited<ReturnType<typeof state>>) =>
				new Map([...states].map(([name, table]) => [name, table.rows]));
			expect(counts(await state()), `${seed.name} --reset wrote other rows`).toEqual(counts(once));
			await seed.reset?.(query);
			expect(changed(before, await state()), `${seed.name}'s reset left rows in these tables`).toEqual([]);
		},
	);

	it("reset finds the seed's rows by their ids: an owner's look-alikes stay (decision 0358)", async () => {
		await query(`insert into "test_crud" ("slug", "title") values ('volume-knob', 'Volume knob')`);
		// taskline:start
		await query(
			`insert into "tl_project" ("workspace_id", "key", "name") select "id", 'V2', 'Mine' from "tl_workspace" where "kind" = 'team'`,
		);
		// taskline:end
		for (const name of ["demo", "taskline"]) await SEEDS.find((seed) => seed.name === name)?.reset?.(query);
		expect((await query(`select 1 from "test_crud" where "slug" = 'volume-knob'`)).rows).toHaveLength(1);
		expect((await query(`select 1 from "tl_project" where "key" = 'V2'`)).rows).toHaveLength(1); // @taskline
		await query(`delete from "test_crud" where "slug" = 'volume-knob'`);
		await query(`delete from "tl_project" where "key" = 'V2'`); // @taskline
	});

	// portfolio:start
	// apps:start
	it("portfolio: a case study opens its product, written in its own statement (decision 0363)", async () => {
		const portfolio = SEEDS.find((seed) => seed.name === "portfolio");
		if (!portfolio) throw new Error("no portfolio seed");
		await runSeed(portfolio, context);
		const { rows } = await query(`select "app_slug" from "portfolio_project" where "slug" = 'taskline'`);
		expect(rows).toEqual([{ app_slug: "taskline" }]);
		await portfolio.reset?.(query);
	});
	// apps:end
	// portfolio:end

	it("counts days from the app's today in Nepal, as the guests' samples do, not from UTC's", () => {
		// 20:00 UTC on the 1st is 01:45 on the 2nd in Kathmandu.
		const evening = new Date("2026-01-01T20:00:00Z");
		expect(day(0, evening)).toBe("2026-01-02");
		expect(day(-12, evening)).toBe("2025-12-21");
		expect(stableId("user", "a@example.com")).toBe(stableId("user", "a@example.com"));
		expect(stableId("user", "a@example.com")).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
		);
	});

	it("admin: makes an admin who signs in, and an existing account becomes one", async () => {
		const admin = SEEDS.find((seed) => seed.name === "admin");
		if (!admin) throw new Error("no admin seed");
		expect(await admin.run(context)).toBe("owner@example.com created as an admin");
		expect(await admin.run(context)).toBe("owner@example.com exists; made an admin");
		const { rows } = await query(
			`select "id", "role", "email_verified" from "user" where "email" = 'owner@example.com'`,
		);
		expect(rows).toEqual([{ id: stableId("user", "owner@example.com"), role: "admin", email_verified: true }]);
	});

	it("refuses production without the second flag, and demo data, reset or volume with it", () => {
		const admin = SEEDS.filter((seed) => seed.name === "admin");
		const demo = SEEDS.filter((seed) => seed.name === "demo");
		const flags = { production: true, allowProduction: false, reset: false, volume: false };
		expect(isProduction({ NODE_ENV: "production" })).toBe(true);
		expect(isProduction({ VERCEL_ENV: "production" })).toBe(true);
		expect(isProduction({ NODE_ENV: "development", VERCEL_ENV: "preview" })).toBe(false);
		expect(refusal(admin, { ...flags, production: false })).toBeNull();
		expect(refusal(admin, flags)).toMatch(/--production/);
		expect(refusal(admin, { ...flags, allowProduction: true })).toBeNull();
		expect(refusal(demo, { ...flags, allowProduction: true })).toMatch(/demo data/);
		expect(refusal(admin, { ...flags, allowProduction: true, reset: true })).toMatch(/never/);
		expect(refusal(admin, { ...flags, allowProduction: true, volume: true })).toMatch(/never/);
	});
});
