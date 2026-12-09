import { hashPassword, verifyPassword } from "better-auth/crypto";
import { afterAll, describe, expect, it } from "vitest";
import { permissionsForUser } from "@/server/rbac/repository";
import { listPublishedTestCrud } from "@/server/test-crud/repository";
import { DEFAULT_ROLES, DEMO_ITEM_COUNT, seedDemo } from "../../scripts/seed/core.ts";
import { createTestDb } from "../utils/test-db";

/** `pnpm db:seed demo`'s data, run against the real migrations. */
describe("demo seed", async () => {
	const testDb = await createTestDb();
	const query = async (sql: string, params?: unknown[]) => {
		const result = await testDb.client.query<Record<string, unknown>>(sql, params);
		return { rows: result.rows, rowCount: result.affectedRows ?? 0 };
	};
	afterAll(() => testDb.close());

	it("gives users the default roles, creates items, and running it again changes nothing", async () => {
		const passwordHash = await hashPassword("demo-password-123");
		expect(await seedDemo(query, { passwordHash })).toEqual({ created: DEMO_ITEM_COUNT });
		expect(await seedDemo(query, { passwordHash })).toEqual({ created: 0 });

		// Each demo user can sign in with email + password (a verified "credential" account).
		const { rows } = await query(
			`select u."email", u."email_verified", a."password" from "user" u join "account" a on a."user_id" = u."id"
			 where a."provider_id" = 'credential' order by u."email"`,
		);
		expect(rows.map((row) => row.email)).toEqual(["editor@example.com", "member@example.com", "viewer@example.com"]);
		for (const row of rows) {
			expect(row.email_verified).toBe(true);
			expect(await verifyPassword({ hash: String(row.password), password: "demo-password-123" })).toBe(true);
		}
	});

	it("gives each user the permissions of their role (the member only the baseline)", async () => {
		const idOf = async (email: string) =>
			String((await query(`select "id" from "user" where "email" = $1`, [email])).rows[0]?.id);
		const permissions = async (email: string) =>
			permissionsForUser(testDb.db, { id: await idOf(email), role: "user", banned: false });

		expect(await permissions("editor@example.com")).toEqual([
			"test-crud:read",
			"test-crud:create",
			"test-crud:update",
			"test-crud:publish",
			"attachments:upload",
			"portfolio:read", // @portfolio
			"portfolio:create", // @portfolio
			"portfolio:update", // @portfolio
			"portfolio:delete", // @portfolio
			"portfolio:publish", // @portfolio
			"media:read", // @portfolio
			"media:upload", // @portfolio
			"media:update", // @portfolio
			"media:delete", // @portfolio
		]);
		expect(await permissions("viewer@example.com")).toEqual([
			"test-crud:read",
			"users:read",
			"roles:read",
			"portfolio:read", // @portfolio
			"media:read", // @portfolio
		]);
		expect(await permissions("member@example.com")).toEqual([]);
	});

	it("makes a deleted default role again, and leaves an edited one as the admin left it", async () => {
		const grants = async (key: string) =>
			(
				await query(
					`select rp."permission" from "role_permission" rp join "role" r on r."id" = rp."role_id"
					 where r."key" = $1 order by rp."permission"`,
					[key],
				)
			).rows.map((row) => String(row.permission));
		await query(`delete from "role" where "key" = 'viewer'`);
		await query(
			`delete from "role_permission" where "permission" = 'test-crud:publish'
			 and "role_id" = (select "id" from "role" where "key" = 'editor')`,
		);
		const viewer = [...(DEFAULT_ROLES.find((role) => role.key === "viewer")?.permissions ?? [])].sort();

		await seedDemo(query, { passwordHash: await hashPassword("demo-password-123") });
		expect(await grants("viewer")).toEqual(viewer);
		expect(await grants("editor")).not.toContain("test-crud:publish");
	});

	it("leaves enough published items to page through", async () => {
		const page = await listPublishedTestCrud(testDb.db, { q: "", sort: "-published", page: 1, pageSize: 12 }, null);
		expect(page.total).toBe(20);
		expect(page.pageCount).toBe(2);
	});
});
