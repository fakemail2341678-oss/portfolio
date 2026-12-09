import { and, eq, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/server/db/schema";
import type { TasklineServices } from "@/server/taskline/access";
import * as projects from "@/server/taskline/projects/service";
import { claimSandbox } from "@/server/taskline/sandbox/claim";
import { seedSandbox } from "@/server/taskline/sandbox/seed";
import * as tasks from "@/server/taskline/tasks/service";
import * as workflow from "@/server/taskline/workflow/repository";
import * as workspaceRepo from "@/server/taskline/workspace/repository";
import * as workspaces from "@/server/taskline/workspace/service";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";

/**
 * The sandbox's claim and merge (src/server/taskline/sandbox/claim.ts) as an access
 * boundary: the account gains the guest's sandbox, the guest loses it, and nothing
 * outside it moves (another guest's sandbox, the team workspace). The claim's effect
 * on each module's rows is tested with the module (fields, time, automations…).
 */
let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", async (db) => {
		await db.insert(schema.user).values([
			{ id: "lead", name: "Lena Lead", email: "lead@example.com" },
			{ id: "account", name: "Anil Account", email: "account@example.com" },
			{ id: "guest", name: "Anonymous", email: "guest@anonymous.placeholder.invalid", isAnonymous: true },
			{ id: "guest-2", name: "Anonymous", email: "guest-2@anonymous.placeholder.invalid", isAnonymous: true },
		]);
		const team = await workspaceRepo.ensureTeamWorkspace(db);
		await db.transaction((tx) =>
			workspaceRepo.insertMembers(tx, [{ workspaceId: team.id, userId: "lead", displayName: "Lena Lead" }]),
		);
	});
}, 60_000);
afterAll(() => env.close());
beforeEach(async () => {
	await env.reset();
	await env.db
		.update(schema.tlWorkspace)
		.set({ settings: { projectCreation: "members" } })
		.where(eq(schema.tlWorkspace.kind, "team"));
});

const as = (id: string): TasklineServices => ({
	db: env.db,
	user: { id, isGuest: id.startsWith("guest"), permissions: [] },
});
const seed = (userId: string) => env.db.transaction((tx) => seedSandbox(tx, userId, "en"));
const claim = (from: string, to: string) => env.db.transaction((tx) => claimSandbox(tx, from, to));
const keysOf = async (userId: string, ws: string) =>
	(await projects.listProjects(as(userId), { ws })).map((row) => row.key);
const membersOf = (userId: string) => env.db.select().from(schema.tlMember).where(eq(schema.tlMember.userId, userId));

describe("the claim's access", () => {
	it("hands an account without a sandbox the guest's, and the guest loses it", async () => {
		await seed("guest");
		await claim("guest", "account");
		expect((await tasks.listTasks(as("account"), "sandbox", "WEB")).tasks).toHaveLength(10);
		expect((await workspaces.listWorkspaces(as("account"))).map((row) => row.kind)).toContain("sandbox");
		expect((await workspaces.listWorkspaces(as("guest"))).map((row) => row.kind)).not.toContain("sandbox");
		expect(await code(tasks.listTasks(as("guest"), "sandbox", "WEB"))).toBe("NOT_FOUND");
		expect(await membersOf("guest")).toEqual([]);
	});

	it("merges into the account's sandbox, and the guest keeps no way in", async () => {
		await workspaces.startSandbox(as("account"));
		await seed("guest");
		await claim("guest", "account");
		expect(await keysOf("account", "sandbox")).toEqual(["WEB", "WEB2"]);
		expect(await code(workspaces.getWorkspace(as("guest"), "sandbox"))).toBe("NOT_FOUND");
		expect(await code(tasks.listTasks(as("guest"), "sandbox", "WEB2"))).toBe("NOT_FOUND");
		expect(await membersOf("guest")).toEqual([]);
		// One member row for the account, which leads both projects.
		expect(await membersOf("account")).toHaveLength(1);
		expect((await tasks.listTasks(as("account"), "sandbox", "WEB")).project.role).toBe("lead");
		expect((await tasks.listTasks(as("account"), "sandbox", "WEB2")).project.role).toBe("lead");
	});

	it("moves nothing outside the guest's sandbox: another guest's, the team workspace", async () => {
		await projects.createProject(as("lead"), { ws: "team", key: "WEB", name: "Website" });
		const teamMembers = await env.db
			.select()
			.from(schema.tlMember)
			.innerJoin(schema.tlWorkspace, eq(schema.tlMember.workspaceId, schema.tlWorkspace.id))
			.where(eq(schema.tlWorkspace.kind, "team"));
		await seed("guest-2");
		const other = await tasks.listTasks(as("guest-2"), "sandbox", "WEB");
		await workspaces.startSandbox(as("account"));
		await seed("guest");
		await claim("guest", "account");

		const otherAfter = await tasks.listTasks(as("guest-2"), "sandbox", "WEB");
		expect(otherAfter.project.id).toBe(other.project.id);
		expect(otherAfter.tasks.map((task) => task.id).sort()).toEqual(other.tasks.map((task) => task.id).sort());
		expect(otherAfter.members).toEqual(other.members);
		expect(await keysOf("lead", "team")).toEqual(["WEB"]);
		expect(
			await env.db
				.select()
				.from(schema.tlMember)
				.innerJoin(schema.tlWorkspace, eq(schema.tlMember.workspaceId, schema.tlWorkspace.id))
				.where(eq(schema.tlWorkspace.kind, "team")),
		).toEqual(teamMembers);
		// The account doesn't join the team, and the team's lead sees no sandbox.
		expect(await code(workspaces.getWorkspace(as("account"), "team"))).not.toBe("ok");
		expect((await workspaces.listWorkspaces(as("lead"))).map((row) => row.kind)).not.toContain("sandbox");
		expect(await env.db.select().from(schema.tlWorkspace).where(eq(schema.tlWorkspace.kind, "sandbox"))).toHaveLength(
			2,
		);
	});

	it("does nothing when the guest has no sandbox, or claims it twice", async () => {
		await workspaces.startSandbox(as("account"));
		await claim("guest", "account");
		expect(await keysOf("account", "sandbox")).toEqual(["WEB"]);
		await seed("guest");
		await claim("guest", "account");
		await claim("guest", "account");
		expect(await keysOf("account", "sandbox")).toEqual(["WEB", "WEB2"]);
	});
});

describe("the merge", () => {
	it("merges workspace labels by name in any case, pointing the guest's tasks and rules at the account's", async () => {
		const target = await seed("account");
		const guest = await seed("guest");
		const [urgent] = await env.db.transaction((tx) =>
			workflow.insertLabels(tx, [{ workspaceId: target.id, projectId: null, name: "Urgent", color: "red" }]),
		);
		const [guestUrgent, later] = await env.db.transaction((tx) =>
			workflow.insertLabels(tx, [
				{ workspaceId: guest.id, projectId: null, name: "urgent", color: "gray" },
				{ workspaceId: guest.id, projectId: null, name: "Later", color: "gray" },
			]),
		);
		const [task] = (await tasks.listTasks(as("guest"), "sandbox", "WEB")).tasks;
		if (!urgent || !guestUrgent || !later || !task) throw new Error("the setup failed");
		await env.db.insert(schema.tlTaskLabel).values({ taskId: task.id, labelId: guestUrgent.id });
		// A guest's rule that names the label (the sample rules name WEB's own Bug label).
		const [rule] = await env.db.select().from(schema.tlAutomation).where(eq(schema.tlAutomation.workspaceId, guest.id));
		if (!rule) throw new Error("the setup failed");
		await env.db
			.update(schema.tlAutomation)
			.set({ actions: [{ type: "add_label", labelId: guestUrgent.id }] })
			.where(eq(schema.tlAutomation.id, rule.id));

		await claim("guest", "account");

		const workspaceLabels = await env.db
			.select()
			.from(schema.tlLabel)
			.where(and(eq(schema.tlLabel.workspaceId, target.id), isNull(schema.tlLabel.projectId)));
		expect(workspaceLabels.map((label) => label.id).sort()).toEqual([urgent.id, later.id].sort());
		const taskLabels = await env.db.select().from(schema.tlTaskLabel).where(eq(schema.tlTaskLabel.taskId, task.id));
		expect(taskLabels.map((row) => row.labelId)).toContain(urgent.id);
		expect(taskLabels.map((row) => row.labelId)).not.toContain(guestUrgent.id);
		const [moved] = await env.db.select().from(schema.tlAutomation).where(eq(schema.tlAutomation.id, rule.id));
		expect(moved?.workspaceId).toBe(target.id);
		expect(JSON.stringify(moved?.actions)).toContain(urgent.id);
		expect(JSON.stringify(moved?.actions)).not.toContain(guestUrgent.id);
		// WEB2's board: its own labels, unmerged, and the account's workspace labels (one Urgent).
		expect((await tasks.listTasks(as("account"), "sandbox", "WEB2")).labels.map((label) => label.name)).toEqual([
			"Bug",
			"Content",
			"Design",
			"Later",
			"Urgent",
		]);
	});
});
