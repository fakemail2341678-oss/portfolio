import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isPermission } from "@/features/rbac/lib/permissions";
import { migrationsUntil } from "../../scripts/lib/migrations";
import { DEFAULT_ROLES } from "../../scripts/seed/core.ts";
import { createEmptyDb } from "../utils/test-db";
import type { TestClient } from "../utils/test-postgres";

/**
 * The default roles (decision 0443): `0075_core_default_roles` makes Editor, Viewer and Moderator
 * with DEFAULT_ROLES' permissions on a new database, and leaves a role an owner already made under
 * one of those keys or names as it was.
 */
const FIRST = "0075_core_default_roles";
const OWN_EDITOR = "cccccccc-0000-4000-8000-000000000001";
const OWN_VIEWER = "cccccccc-0000-4000-8000-000000000002";

const grantsOf = async (client: TestClient, key: string) =>
	(
		await client.query<{ permission: string }>(
			`select rp.permission from role_permission rp join role r on r.id = rp.role_id
			 where r.key = $1 order by rp.permission`,
			[key],
		)
	).rows
		.map((row) => row.permission)
		// A layer a project stripped leaves its grants as inert rows; the catalog no longer has them.
		.filter(isPermission);

const presetOf = (key: string) => [...(DEFAULT_ROLES.find((role) => role.key === key)?.permissions ?? [])].sort();

describe("the default roles on a new database", async () => {
	const database = await createEmptyDb();
	beforeAll(async () => {
		await database.migrate("./drizzle");
	}, 30_000);
	afterAll(() => database.close());

	it("makes Editor, Viewer and Moderator as custom roles, each with its preset", async () => {
		const { rows } = await database.client.query<{ key: string; name: string; system: boolean }>(
			`select key, name, system from role where key = any($1::text[]) order by key`,
			[DEFAULT_ROLES.map((role) => role.key)],
		);
		expect(rows).toEqual(
			[...DEFAULT_ROLES]
				.sort((a, b) => a.key.localeCompare(b.key))
				.map((role) => ({ key: role.key, name: role.name, system: false })),
		);
		for (const role of DEFAULT_ROLES) {
			expect(await grantsOf(database.client, role.key), role.key).toEqual(presetOf(role.key));
		}
	});
});

describe("the default roles on a database that has its own", () => {
	let database: Awaited<ReturnType<typeof createEmptyDb>>;
	let copy: ReturnType<typeof migrationsUntil>;

	beforeAll(async () => {
		copy = migrationsUntil(FIRST);
		database = await createEmptyDb();
		await database.migrate(copy.folder);
		// The owner's "editor" by key, and a "viewer" role under another key.
		await database.client.exec(`
			insert into role (id, key, name) values
				('${OWN_EDITOR}', 'editor', 'Writer'),
				('${OWN_VIEWER}', 'readers', 'VIEWER');
			insert into role_permission (role_id, permission) values
				('${OWN_EDITOR}', 'test-crud:read'),
				('${OWN_VIEWER}', 'users:read');
		`);
		await database.migrate("./drizzle");
	}, 30_000);

	afterAll(async () => {
		await database.close();
		copy.remove();
	});

	it("keeps a role with the same key or name as it was, and makes the rest", async () => {
		const { rows } = await database.client.query<{ id: string; key: string; name: string }>(
			"select id, key, name from role where system = false order by key",
		);
		expect(rows.map((row) => [row.key, row.name])).toEqual([
			["editor", "Writer"],
			["moderator", "Moderator"],
			["readers", "VIEWER"],
		]);
		expect(await grantsOf(database.client, "editor")).toEqual(["test-crud:read"]);
		expect(await grantsOf(database.client, "readers")).toEqual(["users:read"]);
		expect(await grantsOf(database.client, "moderator")).toEqual(presetOf("moderator"));
	});
});
