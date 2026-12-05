import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, describe, expect, it } from "vitest";
import { MIGRATIONS_DIR, migrationsUntil, migrationTags } from "../../scripts/lib/migrations.ts";
import { newPglite } from "../../scripts/lib/pglite.ts";
import { DEMO_SEEDS } from "../../scripts/seed/index.ts";
import { runSeed } from "../../scripts/seed/kit.ts";
import { tableColumns, tableStates } from "../utils/table-state";

/**
 * The upgrade test (decision 0302): the newest migration, run on a database the release before
 * it filled. The migrations stop before the newest one, the seeds write their rows, the newest
 * one runs, and every row is still there with the same values in the columns that were there.
 *
 * A migration that changes rows on purpose (a backfill, a move, a drop) names the tables it
 * changes in CHANGES, and its own test checks what they hold (as kharcha-expenses-migration does).
 * If the seeds can no longer run on the schema before it, the migration took something the
 * release before still writes: that is what "additive first" forbids (docs/guides/database.md).
 */
const CHANGES: Readonly<Record<string, ReadonlyArray<string>>> = {};

describe("upgrade to the newest migration", async () => {
	const tags = migrationTags();
	const newest = tags.at(-1) ?? "";
	const client = newPglite();
	const db = drizzle({ client });
	afterAll(() => client.close());

	const tables = () => tableColumns(client);
	const state = (columnsOf: Map<string, string>) => tableStates(client, columnsOf);

	it(`${newest} keeps every row the release before wrote`, { timeout: 60_000 }, async () => {
		const before = migrationsUntil(newest);
		try {
			await migrate(db, { migrationsFolder: before.folder });
		} finally {
			before.remove();
		}
		const query = async (sql: string, params?: unknown[]) => {
			const result = await client.query<Record<string, unknown>>(sql, params);
			return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
		};
		const passwordHash = await hashPassword("upgrade-password-123");
		for (const seed of DEMO_SEEDS) await runSeed(seed, { query, passwordHash });
		const columnsBefore = await tables();
		const written = await state(columnsBefore);
		expect([...written.values()].some((table) => table.rows > 0)).toBe(true);

		await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
		const columnsAfter = await tables();
		const changed = new Set(CHANGES[newest] ?? []);
		const kept = new Map(
			[...columnsBefore].filter(([name]) => !changed.has(name) && (written.get(name)?.rows ?? 0) > 0),
		);
		for (const [name] of kept) {
			expect(columnsAfter.has(name), `${newest} dropped ${name}, which held rows: name it in CHANGES`).toBe(true);
		}
		expect(await state(kept), `${newest} changed rows: name the tables in CHANGES and test them`).toEqual(
			new Map([...kept].map(([name]) => [name, written.get(name)])),
		);
	});
});
