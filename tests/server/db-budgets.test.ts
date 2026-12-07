import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_SEEDS } from "../../scripts/seed/index.ts";
import { runSeed } from "../../scripts/seed/kit.ts";
import { LISTS } from "../utils/db-lists";
import { createTestDb, expectQueries } from "../utils/test-db";

/**
 * Query budgets of the lists (decision 0302): how many queries one page of each layer's lists
 * sends, on the demo seeds and a volume of 60 rows in each big list (decision 0303), so every list
 * has more than a page of 50. A page of 10 and a page of 50 must send the same number, so a list
 * that reads its related rows once per row (N+1) fails here, and none may send more than its
 * budget. A layer's new list adds its row, and its seed's volume fills it.
 *
 * The budgets are what each list sends with rows on its page (the count, the page, then each kind
 * of related row once): the media library reads where its page's files are used, in the profile,
 * the projects and the posts.
 */

describe("query budgets of the lists", () => {
	let testDb: Awaited<ReturnType<typeof createTestDb>>;
	beforeAll(async () => {
		testDb = await createTestDb();
		const query = async (sql: string, params?: unknown[]) => {
			const result = await testDb.client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		};
		const passwordHash = await hashPassword("demo-password-123");
		// The demo rows and a volume of 60 in each big list: every list has more than a page of 50.
		for (const seed of DEMO_SEEDS) await runSeed(seed, { query, passwordHash }, { volume: 60 });
	});
	afterAll(() => testDb.close());

	it.each(LISTS)("$name: within $budget queries, the same for a page of 10 and of 50", async (list) => {
		const small = await testDb.countQueries(() => list.run(testDb.db, 10));
		await expectQueries(testDb, list.budget, () => list.run(testDb.db, 50));
		const large = await testDb.countQueries(() => list.run(testDb.db, 50));
		expect(large.queries.length).toBe(small.queries.length);
	});
});
