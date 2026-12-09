import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrationsUntil } from "../../scripts/lib/migrations";
import { createEmptyDb } from "../utils/test-db";
import type { TestClient } from "../utils/test-postgres";

/**
 * `portfolio:write` split into create, update and delete (decision 0441): a database as it was
 * before `0072_portfolio_split_write`, with a writer role, a role that already holds one of the
 * new names, and a role without the old grant, then every migration.
 */
const MIGRATION = "0072_portfolio_split_write";
const WRITER = "aaaaaaaa-0000-4000-8000-000000000001";
const PARTLY = "aaaaaaaa-0000-4000-8000-000000000002";
const READER = "aaaaaaaa-0000-4000-8000-000000000003";
let database: Awaited<ReturnType<typeof createEmptyDb>>;
let client: TestClient;
let copy: ReturnType<typeof migrationsUntil>;

const grantsOf = async (roleId: string) =>
	(
		await client.query<{ permission: string }>(
			"select permission from role_permission where role_id = $1 order by permission",
			[roleId],
		)
	).rows.map((row) => row.permission);

beforeAll(async () => {
	copy = migrationsUntil(MIGRATION);
	database = await createEmptyDb();
	client = database.client;
	await database.migrate(copy.folder);
	await client.exec(`
		insert into role (id, key, name) values
			('${WRITER}', 'writer', 'Writer'),
			('${PARTLY}', 'partly', 'Partly'),
			('${READER}', 'reader', 'Reader');
		insert into role_permission (role_id, permission) values
			('${WRITER}', 'portfolio:read'),
			('${WRITER}', 'portfolio:write'),
			('${PARTLY}', 'portfolio:write'),
			('${PARTLY}', 'portfolio:update'),
			('${READER}', 'portfolio:read');
	`);
	await database.migrate("./drizzle");
	// Two full migration runs on PGlite; under v8 coverage they pass the 10 s hook default.
}, 30_000);

afterAll(async () => {
	await database.close();
	copy.remove();
});

describe(MIGRATION, () => {
	it("grants create, update and delete to a role that held write, and keeps the old row", async () => {
		expect(await grantsOf(WRITER)).toEqual([
			"portfolio:create",
			"portfolio:delete",
			"portfolio:read",
			"portfolio:update",
			"portfolio:write",
		]);
	});

	it("adds nothing twice to a role that already held one of the new names", async () => {
		expect(await grantsOf(PARTLY)).toEqual([
			"portfolio:create",
			"portfolio:delete",
			"portfolio:update",
			"portfolio:write",
		]);
	});

	it("leaves a role without write as it was", async () => {
		expect(await grantsOf(READER)).toEqual(["portfolio:read"]);
	});
});
