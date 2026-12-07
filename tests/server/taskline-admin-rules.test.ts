import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/features/rbac/types";
import * as schema from "@/server/db/schema";
import * as automations from "@/server/taskline/admin/automations";
import * as fields from "@/server/taskline/admin/fields";
import * as workspaceRepo from "@/server/taskline/workspace/repository";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";

/**
 * The team workspace's automations and custom fields from /admin/taskline (Tasks 55 and 56,
 * decisions 0220 and 0221): each change audited, the app's rules applied, every rule and field
 * the workspace's own (Part 9 Task 123). The guards are the functions' (functions-guards.test.ts).
 */

let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", (db) => workspaceRepo.ensureTeamWorkspace(db));
}, 60_000);
afterAll(() => env.close());
beforeEach(() => env.reset());

const admin = (): { db: typeof env.db; actor: Actor; imageStore: null } => ({
	db: env.db,
	actor: { id: "admin-1", isAdmin: true, permissions: ["taskline:configure"] },
	imageStore: null,
});

const audits = async (action: string) =>
	env.db.select().from(schema.auditEvent).where(eq(schema.auditEvent.action, action));

const RULE = {
	name: "Urgent on create",
	enabled: true,
	trigger: { type: "task_created" as const },
	conditions: [],
	actions: [{ type: "set_priority" as const, priority: 2 as const }],
};

describe("Taskline admin: automations", () => {
	it("creates, edits from its version, turns off and deletes a workspace rule, each audited", async () => {
		expect((await automations.listAutomations(admin())).automations).toEqual([]);

		const created = await automations.createAutomation(admin(), { automation: RULE });
		const [rule] = created.automations;
		if (!rule) throw new Error("no rule");
		expect(rule).toMatchObject({ name: "Urgent on create", enabled: true });
		expect(created.ws).toBe((await workspaceRepo.ensureTeamWorkspace(env.db)).slug);

		const renamed = await automations.updateAutomation(admin(), {
			id: rule.id,
			version: rule.version,
			automation: { ...RULE, name: "Urgent tasks" },
		});
		expect(renamed.automations[0]?.name).toBe("Urgent tasks");
		const [update] = await audits("taskline.automation.update");
		expect(update?.before).toEqual({ name: "Urgent on create" });
		// A save from the old version is refused.
		expect(
			await code(automations.updateAutomation(admin(), { id: rule.id, version: rule.version, automation: RULE })),
		).toBe("CONFLICT");

		const off = await automations.toggleAutomation(admin(), { id: rule.id, enabled: false });
		expect(off.automations[0]?.enabled).toBe(false);
		// A form opened before the switch is stale now: it would switch the rule back on (126b).
		expect(
			await code(automations.updateAutomation(admin(), { id: rule.id, version: rule.version + 1, automation: RULE })),
		).toBe("CONFLICT");
		// The same switch again changes nothing and writes no second row.
		await automations.toggleAutomation(admin(), { id: rule.id, enabled: false });
		expect(await audits("taskline.automation.update")).toHaveLength(2);

		expect((await automations.deleteAutomation(admin(), { id: rule.id })).automations).toEqual([]);
		expect(await audits("taskline.automation.create")).toHaveLength(1);
		expect(await audits("taskline.automation.delete")).toHaveLength(1);
	});

	it("refuses a rule that isn't the workspace's", async () => {
		const missing = "00000000-0000-7000-8000-000000000000";
		expect(await code(automations.toggleAutomation(admin(), { id: missing, enabled: true }))).toBe("NOT_FOUND");
		expect(await code(automations.deleteAutomation(admin(), { id: missing }))).toBe("NOT_FOUND");
	});

	it("previews how many open tasks a rule's conditions match", async () => {
		expect(await automations.previewAutomation(admin(), { conditions: [] })).toEqual({ count: 0, capped: false });
	});
});

describe("Taskline admin: custom fields", () => {
	it("creates, renames, archives and deletes a workspace field, each audited", async () => {
		expect((await fields.listFields(admin())).fields).toEqual([]);
		const created = await fields.createField(admin(), { field: { type: "text", name: "Client", required: false } });
		const [field] = created.fields;
		if (!field) throw new Error("no field");
		expect(field).toMatchObject({ name: "Client", tasks: 0 });

		const renamed = await fields.updateField(admin(), { id: field.id, name: "Customer" });
		expect(renamed.fields[0]?.name).toBe("Customer");
		const [update] = await audits("taskline.field.update");
		expect(update?.before).toEqual({ name: "Client" });
		// Nothing changed: no audit row.
		await fields.updateField(admin(), { id: field.id, name: "Customer" });
		expect(await audits("taskline.field.update")).toHaveLength(1);

		expect((await fields.deleteField(admin(), { id: field.id })).fields).toEqual([]);
		expect(await audits("taskline.field.delete")).toHaveLength(1);
	});

	it("refuses a field that isn't the workspace's", async () => {
		const missing = "00000000-0000-7000-8000-000000000000";
		expect(await code(fields.updateField(admin(), { id: missing, name: "X" }))).toBe("NOT_FOUND");
		expect(await code(fields.deleteField(admin(), { id: missing }))).toBe("NOT_FOUND");
	});
});
