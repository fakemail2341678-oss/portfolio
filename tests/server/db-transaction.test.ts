import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { user } from "@/server/db/schema";
import { inTransaction, isRetryableTransactionError } from "@/server/db/transaction";
import { createTestDb } from "../utils/test-db";

/** What Postgres throws when a transaction lost a race (node-postgres' error carries the SQLSTATE and a severity). */
const lostRace = (code: "40001" | "40P01") =>
	Object.assign(new Error("could not serialize access due to concurrent update"), { code, severity: "ERROR" });

describe("inTransaction (decision 0302)", () => {
	let testDb: Awaited<ReturnType<typeof createTestDb>>;
	const noWait = async () => {};
	beforeAll(async () => {
		testDb = await createTestDb();
	});
	beforeEach(() => testDb.reset());
	afterAll(() => testDb.close());

	const names = async () => (await testDb.db.select({ name: user.name }).from(user)).map((row) => row.name).sort();
	const addUser = (id: string) => ({ id, name: id, email: `${id}@example.com` });

	it("commits the work whole, or none of it", async () => {
		await inTransaction(testDb.db, async (tx) => {
			await tx.insert(user).values(addUser("one"));
			await tx.insert(user).values(addUser("two"));
		});
		await expect(
			inTransaction(testDb.db, async (tx) => {
				await tx.insert(user).values(addUser("three"));
				throw new Error("refused");
			}),
		).rejects.toThrow("refused");
		expect(await names()).toEqual(["Admin", "one", "two"]);
	});

	it("runs the work again after a lost race, from the start, and keeps one run's rows", async () => {
		let runs = 0;
		const result = await inTransaction(
			testDb.db,
			async (tx) => {
				runs++;
				await tx.insert(user).values(addUser(`run-${runs}`));
				if (runs < 3) throw lostRace(runs === 1 ? "40001" : "40P01");
				return runs;
			},
			{ sleep: noWait },
		);
		expect(result).toBe(3);
		expect(await names()).toEqual(["Admin", "run-3"]);
	});

	it("gives up after its attempts, and never runs again for another error", async () => {
		let runs = 0;
		await expect(
			inTransaction(
				testDb.db,
				async () => {
					runs++;
					throw lostRace("40001");
				},
				{ sleep: noWait, attempts: 2 },
			),
		).rejects.toMatchObject({ code: "40001" });
		expect(runs).toBe(2);

		runs = 0;
		await expect(
			inTransaction(
				testDb.db,
				async () => {
					runs++;
					throw Object.assign(new Error("duplicate key"), { code: "23505", severity: "ERROR" });
				},
				{ sleep: noWait },
			),
		).rejects.toMatchObject({ code: "23505" });
		expect(runs).toBe(1);
	});

	it("inside a transaction is a savepoint: its failure can be caught, and it never runs again itself", async () => {
		let inner = 0;
		await inTransaction(testDb.db, async (tx) => {
			await tx.insert(user).values(addUser("outer"));
			await inTransaction(tx, async (savepoint) => {
				inner++;
				await savepoint.insert(user).values(addUser("inner"));
				throw lostRace("40001");
			}).catch(() => {});
		});
		expect(inner).toBe(1);
		expect(await names()).toEqual(["Admin", "outer"]);
	});

	it("passes the isolation level on", async () => {
		const level = await inTransaction(
			testDb.db,
			async (tx) => {
				// The admin row is always there: one row to read the setting with.
				const [row] = await tx
					.select({ level: sql<string>`current_setting('transaction_isolation')` })
					.from(user)
					.limit(1);
				return row?.level;
			},
			{ isolationLevel: "serializable" },
		);
		expect(level).toBe("serializable");
	});

	it("knows a lost race through Drizzle's wrapping", () => {
		expect(isRetryableTransactionError(new Error("failed query", { cause: lostRace("40P01") }))).toBe(true);
		expect(isRetryableTransactionError(new Error("plain"))).toBe(false);
	});
});
