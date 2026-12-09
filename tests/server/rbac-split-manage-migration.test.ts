import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrationsUntil } from "../../scripts/lib/migrations";
import { createEmptyDb } from "../utils/test-db";
import type { TestClient } from "../utils/test-postgres";

/**
 * `roles:manage`, `media:write` and `messages:manage` split by verb (decision 0442): a database as
 * it was before `0073_core_roles_split_manage`, with roles holding the old grants, one that already
 * holds a new name, and one without any, then every migration (0073 and 0074 with them).
 */
const FIRST = "0073_core_roles_split_manage";
const MANAGER = "bbbbbbbb-0000-4000-8000-000000000001";
const LIBRARIAN = "bbbbbbbb-0000-4000-8000-000000000002";
const PARTLY = "bbbbbbbb-0000-4000-8000-000000000003";
const READER = "bbbbbbbb-0000-4000-8000-000000000004";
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
	copy = migrationsUntil(FIRST);
	database = await createEmptyDb();
	client = database.client;
	await database.migrate(copy.folder);
	await client.exec(`
		insert into role (id, key, name) values
			('${MANAGER}', 'manager', 'Manager'),
			('${LIBRARIAN}', 'librarian', 'Librarian'),
			('${PARTLY}', 'partly', 'Partly'),
			('${READER}', 'reader', 'Reader');
		insert into role_permission (role_id, permission) values
			('${MANAGER}', 'roles:read'),
			('${MANAGER}', 'roles:manage'),
			('${LIBRARIAN}', 'media:write'),
			('${LIBRARIAN}', 'messages:manage'),
			('${PARTLY}', 'roles:manage'),
			('${PARTLY}', 'roles:grant'),
			('${PARTLY}', 'media:write'),
			('${PARTLY}', 'media:delete'),
			('${READER}', 'media:read'),
			('${READER}', 'messages:read');
	`);
	await database.migrate("./drizzle");
	// Two full migration runs on PGlite; under v8 coverage they pass the 10 s hook default.
}, 30_000);

afterAll(async () => {
	await database.close();
	copy.remove();
});

describe("the roles, media and messages splits (0073, 0074)", () => {
	it("grants create, update, delete and grant to a role that held roles:manage, and keeps the old row", async () => {
		expect(await grantsOf(MANAGER)).toEqual([
			"roles:create",
			"roles:delete",
			"roles:grant",
			"roles:manage",
			"roles:read",
			"roles:update",
		]);
	});

	it("grants upload, update and delete for media:write, archive and delete for messages:manage", async () => {
		expect(await grantsOf(LIBRARIAN)).toEqual([
			"media:delete",
			"media:update",
			"media:upload",
			"media:write",
			"messages:archive",
			"messages:delete",
			"messages:manage",
		]);
	});

	it("adds nothing twice to a role that already held one of the new names", async () => {
		expect(await grantsOf(PARTLY)).toEqual([
			"media:delete",
			"media:update",
			"media:upload",
			"media:write",
			"roles:create",
			"roles:delete",
			"roles:grant",
			"roles:manage",
			"roles:update",
		]);
	});

	it("leaves a role without the old grants as it was", async () => {
		expect(await grantsOf(READER)).toEqual(["media:read", "messages:read"]);
	});
});
