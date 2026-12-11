import { fakeText } from "@tanstack/ai/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, todayInZone } from "@/lib/i18n/date-only";
import { APP_TIME_ZONE } from "@/lib/i18n/intl";
import * as schema from "@/server/db/schema";
import type { TasklineServices } from "@/server/taskline/access";
import * as projects from "@/server/taskline/projects/service";
import * as quickAdd from "@/server/taskline/tasks/quick-add";
import * as workflow from "@/server/taskline/workflow/service";
import * as workspaceRepo from "@/server/taskline/workspace/repository";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";

/**
 * Quick add on PGlite (decision 0479): the names the dialog reads a line against, and the
 * AI's reading turned into ids of the project, over a fake model. Who may call each is in
 * taskline-access.test.ts.
 */
let env: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	env = await createTestDb("admin-1", async (db) => {
		await db.insert(schema.user).values([
			{ id: "lead", name: "Lena Lead", email: "lead@example.com" },
			{ id: "asha", name: "Asha Rai", email: "asha@example.com" },
		]);
	});
	const team = await workspaceRepo.ensureTeamWorkspace(env.db);
	await env.db.transaction((tx) =>
		workspaceRepo.insertMembers(tx, [
			{ workspaceId: team.id, userId: "lead", displayName: "Lena Lead" },
			{ workspaceId: team.id, userId: "asha", displayName: "Asha Rai" },
		]),
	);
	await env.db
		.update(schema.tlWorkspace)
		.set({ settings: { projectCreation: "members" } })
		.where(eq(schema.tlWorkspace.id, team.id));
	await projects.createProject(as("lead"), { ws, key: "WEB", name: "Website" });
	await workflow.createLabel(as("lead"), { ws, key: "WEB", name: "Bug" });
}, 60_000);
afterAll(() => env.close());

const as = (id: string): TasklineServices => ({ db: env.db, user: { id, isGuest: false, permissions: [] } });
const ws = "team";
const today = todayInZone(APP_TIME_ZONE);

/** The lead with a fake model that answers `answer` once. */
const withAi = (answer: object) => {
	const ai = fakeText();
	ai.setResponses([{ text: JSON.stringify(answer) }]);
	return { ...as("lead"), ai };
};

describe("quickAddContext", () => {
	it("gives the active members, the labels and today", async () => {
		const names = await quickAdd.quickAddContext(as("lead"), ws, "WEB");
		expect(names.members.map((member) => member.name).sort()).toEqual(["Asha Rai", "Lena Lead"]);
		expect(names.labels.map((label) => label.name)).toContain("Bug");
		expect(names.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(typeof names.ai).toBe("boolean");
	});
});

describe("draftTask", () => {
	it("turns the model's names into the project's ids", async () => {
		const names = await quickAdd.quickAddContext(as("lead"), ws, "WEB");
		const due = addDays(today, 3);
		const draft = await quickAdd.draftTask(
			withAi({
				title: "  Fix   login ",
				assignee: "asha rai",
				labels: ["bug", "Nope"],
				dueOn: due,
				priority: "urgent",
			}),
			{ ws, key: "WEB", text: "Fix login for Asha, a bug, in 3 days, urgent" },
		);
		expect(draft).toEqual({
			title: "Fix login",
			assigneeId: names.members.find((member) => member.name === "Asha Rai")?.id,
			labelIds: [names.labels.find((label) => label.name === "Bug")?.id],
			dueOn: due,
			priority: 4,
		});
	});

	it("drops a name that matches no one, a past or far date, and keeps the line as the title when the model gives none", async () => {
		for (const dueOn of [addDays(today, -1), addDays(today, 800), "next friday"]) {
			const draft = await quickAdd.draftTask(
				withAi({ title: "", assignee: "Someone Else", labels: [], dueOn, priority: null }),
				{ ws, key: "WEB", text: "Plan the launch" },
			);
			expect(draft).toEqual({ title: "Plan the launch", assigneeId: null, labelIds: [], dueOn: null, priority: null });
		}
	});

	it("is refused without a model", async () => {
		expect(
			await code(quickAdd.draftTask({ ...as("lead"), ai: null }, { ws, key: "WEB", text: "Plan the launch" })),
		).toBe("NOT_FOUND");
	});
});
