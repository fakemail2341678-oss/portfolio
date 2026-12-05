import "@tanstack/react-start/server-only";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { newOptionId } from "@/features/taskline/lib/fields";
import { storedRecurrence } from "@/features/taskline/lib/recurrence";
import { workspaceSettings } from "@/features/taskline/lib/settings";
import type { TaskFieldValues, TasklineColor, TaskPriority, TaskType } from "@/features/taskline/types";
import { internalError } from "@/lib/errors";
import { generateKeysBetween } from "@/lib/fractional-index";
import { addDays, todayInZone, weekdayOf } from "@/lib/i18n/date-only";
import { APP_TIME_ZONE, formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import {
	type TlMemberRow,
	type TlWorkspaceRow,
	tlActivity,
	tlAutomation,
	tlAutomationRun,
	tlComment,
	tlField,
	tlImport,
	tlInvitation,
	tlLabel,
	tlMember,
	tlMilestone,
	tlNotification,
	tlProject,
	tlProjectMember,
	tlProjectUpdate,
	tlSavedView,
	tlSprint,
	tlSprintSnapshot,
	tlStar,
	tlTask,
	tlTaskDependency,
	tlTaskLabel,
	tlTaskWatcher,
	tlTimeEntry,
	tlWorkspace,
} from "@/server/db/schema";
import type { Tx } from "@/server/db/types";
import type { GuestData } from "@/server/guests/data";
import type { WorkspaceAccess } from "./access";
import { type ActivityEntry, recordActivity } from "./activity";
import * as projects from "./projects/repository";
import { insertProjectWithWorkflow } from "./projects/service";
import { reserveTaskNumbers } from "./rev";
import { richText } from "./rules";
import * as tasks from "./tasks/repository";
import * as workflow from "./workflow/repository";
import * as workspaces from "./workspace/repository";

/**
 * The sandbox (decision 0203): a private workspace per user, seeded with sample work
 * and three placeholder teammates (members with no account), in the language the
 * user started in. Guests get one when they start (the `GUEST_DATA` entry, 0186);
 * an account can start one. When a guest signs up or in, the claim hands it over.
 */

const SAMPLE_KEY = "WEB";

type SampleTask = {
	title: (t: { locale: Locale }) => string;
	/** Index into the default statuses: 0 backlog, 1 to do, 2 in progress, 3 done, 4 canceled. */
	status: number;
	/** -1: the sandbox's owner; 0–2: a teammate; null: nobody. */
	assignee: number | null;
	priority: TaskPriority;
	labels?: number[];
	due?: number;
	type?: TaskType;
	/** Index of a sample task above: this one is its subtask. */
	parent?: number;
	checklist?: Array<(t: { locale: Locale }) => string>;
	/** Task 52: its estimate, and its sprint (0 the completed one, 1 the active one, 2 the planned one; none: the backlog). */
	points?: number;
	sprint?: 0 | 1 | 2;
	/** Task 53: its estimate, in hours. */
	estimate?: number;
	/** Task 54: its start (days from today), and its milestone (0 the design sign-off, 1 the launch). */
	start?: number;
	milestone?: 0 | 1;
	/** Task 58: a done task's past, in days from today, so the reports have real cycle and lead times. */
	history?: { created: number; started: number; completed: number };
};

const TEAMMATES = [
	{ name: m.taskline_seed_asha, title: m.taskline_seed_title_designer },
	{ name: m.taskline_seed_bikash, title: m.taskline_seed_title_engineer },
	{ name: m.taskline_seed_sita, title: m.taskline_seed_title_product },
];

const LABELS: ReadonlyArray<{ name: (t: { locale: Locale }) => string; color: TasklineColor }> = [
	{ name: (t) => m.taskline_seed_label_design({}, t), color: "violet" },
	{ name: (t) => m.taskline_seed_label_bug({}, t), color: "red" },
	{ name: (t) => m.taskline_seed_label_content({}, t), color: "teal" },
];

const TASKS: ReadonlyArray<SampleTask> = [
	{ title: (t) => m.taskline_seed_task_try({}, t), status: 1, assignee: -1, priority: 2, points: 1 },
	{
		title: (t) => m.taskline_seed_task_copy({}, t),
		status: 1,
		assignee: 2,
		priority: 3,
		labels: [2],
		due: 3,
		points: 3,
		sprint: 1,
		estimate: 4,
		start: -1,
		milestone: 1,
	},
	{
		title: (t) => m.taskline_seed_task_navigation({}, t),
		status: 2,
		assignee: 0,
		priority: 3,
		labels: [0],
		due: 1,
		type: "story",
		points: 5,
		sprint: 1,
		estimate: 12,
		start: -5,
		milestone: 1,
	},
	{
		title: (t) => m.taskline_seed_task_mobile_menu({}, t),
		status: 3,
		assignee: 0,
		priority: 2,
		parent: 2,
		points: 2,
		sprint: 1,
		estimate: 3,
		start: -5,
		due: -2,
		milestone: 1,
		history: { created: -9, started: -5, completed: -3 },
	},
	{
		title: (t) => m.taskline_seed_task_contrast({}, t),
		status: 1,
		assignee: 1,
		priority: 2,
		parent: 2,
		points: 2,
		start: 0,
		due: 2,
		milestone: 1,
	},
	{
		title: (t) => m.taskline_seed_task_contact_form({}, t),
		status: 2,
		assignee: 1,
		priority: 4,
		labels: [1],
		due: -1,
		type: "bug",
		checklist: [
			(t) => m.taskline_seed_check_reproduce({}, t),
			(t) => m.taskline_seed_check_logs({}, t),
			(t) => m.taskline_seed_check_test({}, t),
		],
		points: 3,
		sprint: 1,
		estimate: 6,
		start: -3,
	},
	{
		title: (t) => m.taskline_seed_task_launch_date({}, t),
		status: 1,
		assignee: -1,
		priority: 2,
		due: 7,
		points: 2,
		sprint: 2,
		start: 6,
		milestone: 1,
	},
	{ title: (t) => m.taskline_seed_task_analytics({}, t), status: 0, assignee: null, priority: 1, points: 5 },
	{ title: (t) => m.taskline_seed_task_blog({}, t), status: 0, assignee: 2, priority: 0, labels: [2] },
	{
		title: (t) => m.taskline_seed_task_logo({}, t),
		status: 3,
		assignee: 0,
		priority: 2,
		labels: [0],
		points: 8,
		sprint: 0,
		estimate: 10,
		start: -14,
		due: -9,
		milestone: 0,
		history: { created: -21, started: -14, completed: -13 },
	},
];

/**
 * Task 54: the milestones (the design signed off, done; the launch ahead), in days from
 * today, and which sample tasks block which: the logo blocks the navigation, the
 * navigation and the copy block the launch date, and the copy blocks the contrast
 * check, which starts before the copy is due (the timeline warns about it).
 */
const MILESTONES = [
	{ name: m.taskline_seed_milestone_design, due: -9, completed: true },
	{ name: m.taskline_seed_milestone_launch, due: 8, completed: false },
] as const;
const DEPENDENCIES: ReadonlyArray<readonly [blocker: number, blocked: number]> = [
	[9, 2],
	[2, 6],
	[1, 6],
	[1, 4],
];

/**
 * The sample sprints (Task 52), in days from today: a completed one (its commitment
 * included the copy task, carried over), the active one, and the next. The burndown's
 * days are made up: the work in each sprint was done by `doneOn`.
 */
const SPRINTS = [
	{ start: -22, end: -9, committed: { points: 11, tasks: 2 }, doneOn: -13 },
	{ start: -8, end: 5, committed: { points: 13, tasks: 4 }, doneOn: -3 },
	{ start: 6, end: 19, committed: null, doneOn: null },
] as const;

/** The sample tasks that carry a part of their own: the contact form's automation run, the blog post's recurrence. */
const CONTACT_FORM_TASK = 5;
const BLOG_TASK = 8;

/**
 * The user's sandbox, created and seeded if they have none (in the caller's
 * transaction), or the one they have.
 *
 * A guest's start waits for it, so it sends one statement per table (decision 0391):
 * the ids are made here, and each task is inserted with its sprint, milestone, field
 * values and recurrence. Row by row it took 144 statements, which over a distant
 * database outlasted the request (a guest who pressed "Try" got a 504).
 */
export async function seedSandbox(tx: Tx, userId: string, locale: Locale): Promise<TlWorkspaceRow> {
	const existing = await workspaces.sandboxOf(tx, userId);
	if (existing) return existing;
	const t = { locale };
	const workspace = await workspaces.insertSandbox(tx, userId, m.taskline_sandbox_name({}, t));
	const account = await workspaces.userIdentity(tx, userId);
	// A guest's name is "Guest" whatever they speak (auth.ts); the claim puts the account's name here.
	const ownerName = account?.isAnonymous ? m.guest_label({}, t) : (account?.name ?? "");
	const [owner, ...teammates] = await workspaces.insertMembers(tx, [
		{ workspaceId: workspace.id, userId, displayName: ownerName },
		...TEAMMATES.map((mate) => ({
			workspaceId: workspace.id,
			userId: null,
			displayName: mate.name({}, t),
			title: mate.title({}, t),
		})),
	]);
	if (!owner) throw internalError("Sandbox owner insert returned no row");
	const access: WorkspaceAccess = {
		workspace,
		settings: workspaceSettings.parse(workspace.settings),
		member: owner,
		sandboxOwner: true,
		admin: null,
		canCreateProject: true,
	};
	const created = await insertProjectWithWorkflow(
		tx,
		access,
		{
			key: SAMPLE_KEY,
			name: m.taskline_seed_project({}, t),
			descriptionHtml: `<p>${m.taskline_seed_project_description({}, t)}</p>`,
			descriptionText: m.taskline_seed_project_description({}, t),
			color: "teal",
		},
		locale,
	);
	const project = created.project;
	if (teammates.length > 0) {
		await tx
			.insert(tlProjectMember)
			.values(teammates.map((mate) => ({ projectId: project.id, memberId: mate.id, role: "member" as const })));
	}
	const statuses = await workflow.listStatuses(tx, project.id);
	const labels = await workflow.insertLabels(
		tx,
		LABELS.map((label) => ({
			workspaceId: workspace.id,
			projectId: project.id,
			name: label.name(t),
			color: label.color,
		})),
	);
	const today = todayInZone(APP_TIME_ZONE);
	const scope = { workspaceId: workspace.id, projectId: project.id };
	// What a task points at is made before the tasks.
	const fields = await seedFields(tx, scope, t);
	const milestoneIds = await seedMilestones(tx, project.id, today, t);
	const sprintRows = await seedSprints(tx, project.id, today, t);

	const memberFor = (index: number | null) => (index === null ? null : index === -1 ? owner.id : teammates[index]?.id);
	const positions = new Map<string, string[]>();
	for (const status of statuses) {
		const count = TASKS.filter((task) => statuses[task.status]?.id === status.id).length;
		positions.set(status.id, generateKeysBetween(null, null, count));
	}
	const fallback = statuses[0];
	const planned = fallback
		? TASKS.map((sample) => ({ sample, status: statuses[sample.status] ?? fallback, id: crypto.randomUUID() }))
		: [];
	const ids = planned.map((task) => task.id);
	const firstNumber = await reserveTaskNumbers(tx, project.id, planned.length);
	// Each new task went after the last one in the backlog: the same keys, made at once.
	const ranks = await tasks.endRanks(tx, project.id, planned.length);
	const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
	const rows = planned.map(({ sample, status, id }, index) => {
		const closed = status.category === "completed" || status.category === "canceled";
		const past = sample.history;
		return {
			id,
			workspaceId: workspace.id,
			projectId: project.id,
			number: firstNumber + index,
			title: sample.title(t),
			type: sample.type ?? "task",
			statusId: status.id,
			position: positions.get(status.id)?.shift() ?? "a0",
			rank: ranks[index] ?? "a0",
			priority: sample.priority,
			assigneeId: memberFor(sample.assignee) ?? null,
			reporterId: owner.id,
			parentId: sample.parent === undefined ? null : (planned[sample.parent]?.id ?? null),
			startOn: sample.start === undefined ? null : addDays(today, sample.start),
			dueOn: sample.due === undefined ? null : addDays(today, sample.due),
			checklist: (sample.checklist ?? []).map((text, at) => ({
				id: crypto.randomUUID(),
				text: text(t),
				done: at === 0,
			})),
			completedAt: past ? daysFromNow(past.completed) : closed ? new Date() : null,
			...(past ? { createdAt: daysFromNow(past.created) } : {}),
			points: sample.points ?? null,
			estimateMinutes: sample.estimate === undefined ? null : sample.estimate * 60,
			sprintId: sample.sprint === undefined ? null : (sprintRows[sample.sprint]?.id ?? null),
			milestoneId: sample.milestone === undefined ? null : (milestoneIds[sample.milestone] ?? null),
			fields: fieldValues(fields, teammates, index),
			// Task 56: the blog post repeats every month.
			...(index === BLOG_TASK ? { recurrence: storedRecurrence({ freq: "monthly", interval: 1 }, today) } : {}),
		};
	});
	await tasks.insertTasks(tx, rows);
	await tasks.linkTasks(
		tx,
		planned.flatMap(({ sample, id }) =>
			(sample.labels ?? []).flatMap((at) => (labels[at] ? [{ taskId: id, labelId: labels[at].id }] : [])),
		),
		rows.flatMap((task) =>
			[...new Set([owner.id, task.assigneeId])].flatMap((memberId) =>
				memberId ? [{ taskId: task.id, memberId }] : [],
			),
		),
	);
	// The owner's activity (the tasks they made, the sprints) at once; Task 58's done tasks have their past.
	const sprintDays = sprintHistory(sprintRows, today);
	await recordActivity(
		tx,
		created,
		...rows.flatMap((task, index) =>
			planned[index]?.sample.history
				? []
				: [{ kind: "task.created" as const, taskId: task.id, data: { title: task.title } }],
		),
		...sprintDays.activity,
	);
	const [toDo, inProgress] = [statuses[1]?.id, statuses[2]?.id];
	const histories = rows.flatMap((task, index): Array<typeof tlActivity.$inferInsert> => {
		const past = planned[index]?.sample.history;
		if (!past) return [];
		// Task 58: its life so far, with the days it happened (to do, in progress, done).
		const entry = { ...scope, taskId: task.id, actorId: task.assigneeId };
		const [from, to] = [toDo ?? task.statusId, inProgress ?? task.statusId];
		return [
			{ ...entry, kind: "task.created" as const, data: { title: task.title }, at: daysFromNow(past.created) },
			{ ...entry, kind: "task.moved" as const, data: { from, to }, at: daysFromNow(past.started) },
			{ ...entry, kind: "task.moved" as const, data: { from: to, to: task.statusId }, at: daysFromNow(past.completed) },
		];
	});
	if (histories.length > 0) await tx.insert(tlActivity).values(histories);
	if (sprintDays.snapshots.length > 0) await tx.insert(tlSprintSnapshot).values(sprintDays.snapshots);
	await seedConversation(tx, { workspaceId: workspace.id, project, owner, teammates, tasks: rows, t });
	await seedTime(tx, { ...scope, owner, teammates, taskIds: ids, today, t });
	await seedDependencies(tx, ids);
	await seedAutomations(tx, { ...scope, owner, teammates, labelIds: labels.map((label) => label.id), taskIds: ids, t });
	// Task 51: a view Asha shared with the project (the list, due this week, soonest first).
	const asha = teammates[0];
	if (asha) {
		// Task 57: her update on how WEB is doing, which sets its health.
		const update = m.taskline_seed_update({}, t);
		await tx.insert(tlProjectUpdate).values({
			projectId: project.id,
			authorId: asha.id,
			health: "on_track",
			bodyHtml: `<p>${escapeHtml(update)}</p>`,
			bodyText: update,
		});
		await tx.insert(tlSavedView).values({
			...scope,
			memberId: asha.id,
			name: m.taskline_seed_view_due({}, t),
			view: "list",
			search: "?due=week&sort=due",
			shared: true,
		});
	}
	// Task 52: sprints on; Task 57: the health Asha's update set.
	await tx
		.update(tlProject)
		.set({ settings: { sprints: true }, ...(asha ? { health: "on_track" as const } : {}) })
		.where(eq(tlProject.id, project.id));
	return workspace;
}

/** A sample sprint as inserted: its id, name and state, for its tasks and its days. */
type SeededSprint = { id: string; name: string };

/**
 * The project's sprints (Task 52): a completed sprint with its numbers, the active one,
 * and the next one planned. Their tasks are inserted with them; their days and activity
 * are `sprintHistory`'s.
 */
async function seedSprints(tx: Tx, projectId: string, today: string, t: { locale: Locale }): Promise<SeededSprint[]> {
	const goals = [m.taskline_seed_sprint_goal_1, m.taskline_seed_sprint_goal_2, m.taskline_seed_sprint_goal_3];
	const rows = SPRINTS.map((plan, index) => {
		const state = index === 0 ? "completed" : index === 1 ? "active" : "planned";
		const startOn = addDays(today, plan.start);
		return {
			id: crypto.randomUUID(),
			projectId,
			name: m.taskline_sprint_default_name({ number: formatNumber(index + 1, {}, t.locale) }, t),
			goal: goals[index]?.({}, t) ?? "",
			state,
			startOn,
			endOn: addDays(today, plan.end),
			startedAt: state === "planned" ? null : new Date(`${startOn}T03:00:00Z`),
			completedAt: state === "completed" ? new Date(`${addDays(today, plan.end)}T12:00:00Z`) : null,
			committedPoints: plan.committed?.points ?? null,
			committedTasks: plan.committed?.tasks ?? null,
			completedPoints: state === "completed" ? 8 : null,
			completedTasks: state === "completed" ? 1 : null,
		} satisfies typeof tlSprint.$inferInsert;
	});
	await tx.insert(tlSprint).values(rows);
	return rows;
}

/**
 * The burndown's days of the completed and the active sprint (the commitment until
 * `doneOn`, then what's done in it: the logo, or the mobile menu), and the activity
 * saying one completed and the other started.
 */
function sprintHistory(
	seeded: ReadonlyArray<SeededSprint>,
	today: string,
): { snapshots: Array<typeof tlSprintSnapshot.$inferInsert>; activity: ActivityEntry[] } {
	const snapshots: Array<typeof tlSprintSnapshot.$inferInsert> = [];
	const activity: ActivityEntry[] = [];
	for (const [index, plan] of SPRINTS.entries()) {
		const sprint = seeded[index];
		if (!sprint || !plan.committed || plan.doneOn === null) continue;
		const done = index === 0 ? { points: 8, tasks: 1 } : { points: 2, tasks: 1 };
		const last = Math.min(plan.end, -1);
		for (let day = plan.start - 1; day <= last; day++) {
			const finished = day >= plan.doneOn;
			snapshots.push({
				sprintId: sprint.id,
				day: addDays(today, day),
				scopePoints: plan.committed.points,
				scopeTasks: plan.committed.tasks,
				donePoints: finished ? done.points : 0,
				doneTasks: finished ? done.tasks : 0,
				scopeMinutes: 0,
				doneMinutes: 0,
			});
		}
		activity.push({
			kind: index === 0 ? "sprint.completed" : "sprint.started",
			data: { sprintId: sprint.id, name: sprint.name, points: index === 0 ? done.points : plan.committed.points },
		});
	}
	return { snapshots, activity };
}

/**
 * Task 53: a week of time on the sample tasks, by the owner and the teammates, on the
 * workspace's working days before today (and some today), with a few notes; the
 * logo's time was billable. Days and minutes are relative, so every sandbox reads the same.
 */
const SAMPLE_TIME: ReadonlyArray<{
	task: number;
	who: -1 | 0 | 1 | 2;
	/** Working days back: 0 is the latest (today, on a working day). */
	day: number;
	minutes: number;
	note?: (t: { locale: Locale }) => string;
	billable?: boolean;
}> = [
	{ task: 0, who: -1, day: 0, minutes: 30 },
	{ task: 2, who: 0, day: 0, minutes: 120, note: (t) => m.taskline_seed_time_note_design({}, t) },
	{ task: 5, who: 1, day: 0, minutes: 90, note: (t) => m.taskline_seed_time_note_fix({}, t) },
	{ task: 6, who: -1, day: 1, minutes: 60, note: (t) => m.taskline_seed_time_note_call({}, t) },
	{ task: 1, who: 2, day: 1, minutes: 150 },
	{ task: 2, who: 0, day: 1, minutes: 240 },
	{ task: 3, who: 0, day: 2, minutes: 180 },
	{ task: 5, who: 1, day: 2, minutes: 210, note: (t) => m.taskline_seed_time_note_review({}, t) },
	{ task: 1, who: -1, day: 3, minutes: 45, note: (t) => m.taskline_seed_time_note_review({}, t) },
	{ task: 9, who: 0, day: 4, minutes: 300, billable: true },
	{ task: 9, who: 0, day: 5, minutes: 240, billable: true },
	{ task: 6, who: -1, day: 4, minutes: 90 },
];

async function seedTime(
	tx: Tx,
	{
		workspaceId,
		projectId,
		owner,
		teammates,
		taskIds,
		today,
		t,
	}: {
		workspaceId: string;
		projectId: string;
		owner: TlMemberRow;
		teammates: TlMemberRow[];
		taskIds: string[];
		today: string;
		t: { locale: Locale };
	},
): Promise<void> {
	const working = workspaceSettings.parse({}).workingDays;
	const days: string[] = [];
	for (let day = today; days.length < 7; day = addDays(day, -1)) if (working.includes(weekdayOf(day))) days.push(day);
	const values = SAMPLE_TIME.flatMap((sample) => {
		const memberId = sample.who === -1 ? owner.id : teammates[sample.who]?.id;
		const taskId = taskIds[sample.task];
		const onDay = days[sample.day];
		if (!memberId || !taskId || !onDay) return [];
		return [
			{
				workspaceId,
				projectId,
				taskId,
				memberId,
				onDay,
				minutes: sample.minutes,
				note: sample.note?.(t) ?? "",
				billable: sample.billable ?? false,
			},
		];
	});
	if (values.length > 0) await tx.insert(tlTimeEntry).values(values);
}

/** Task 54: the project's milestones, before their tasks (which are inserted with them): their ids, in order. */
async function seedMilestones(tx: Tx, projectId: string, today: string, t: { locale: Locale }): Promise<string[]> {
	const keys = generateKeysBetween(null, null, MILESTONES.length);
	const rows = MILESTONES.map((sample, index) => ({
		id: crypto.randomUUID(),
		projectId,
		name: sample.name({}, t),
		description: index === 1 ? m.taskline_seed_milestone_launch_description({}, t) : "",
		dueOn: addDays(today, sample.due),
		completedAt: sample.completed ? new Date(`${addDays(today, sample.due)}T12:00:00Z`) : null,
		position: keys[index] ?? "a0",
	}));
	await tx.insert(tlMilestone).values(rows);
	return rows.map((row) => row.id);
}

/** Task 54: the dependencies between the sample tasks. */
async function seedDependencies(tx: Tx, taskIds: string[]) {
	const pairs = DEPENDENCIES.flatMap(([blocker, blocked]) => {
		const blockerId = taskIds[blocker];
		const blockedId = taskIds[blocked];
		return blockerId && blockedId ? [{ blockerId, blockedId }] : [];
	});
	if (pairs.length > 0) await tx.insert(tlTaskDependency).values(pairs);
}

const escapeHtml = (text: string) =>
	text.replace(
		/[&<>"']/g,
		(char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
	);

/**
 * Task 50: a short conversation on the second task (a teammate mentions the owner, who
 * then sees it in their inbox) and an assignment notice for the first. Seeded notices
 * are never emailed.
 */
async function seedConversation(
	tx: Tx,
	{
		workspaceId,
		project,
		owner,
		teammates,
		tasks: seeded,
		t,
	}: {
		workspaceId: string;
		project: { id: string; key: string; name: string };
		owner: TlMemberRow;
		teammates: TlMemberRow[];
		/** The sample tasks as inserted: the first two are the conversation's. */
		tasks: ReadonlyArray<{ id: string; number: number; title: string }>;
		t: { locale: Locale };
	},
): Promise<void> {
	const [asha, , sita] = teammates;
	const [firstTask, secondTask] = seeded;
	if (!asha || !sita || !firstTask || !secondTask || !owner.userId) return;
	const projectId = project.id;
	const [first, second] = [firstTask.id, secondTask.id];
	const ownerName = owner.displayName || m.taskline_seed_you({}, t);
	const mention = `<span data-type="mention" class="mention" data-id="${owner.id}" data-label="${escapeHtml(ownerName)}">@${escapeHtml(ownerName)}</span>`;
	const comments = [
		{ author: asha, html: `<p>${m.taskline_seed_comment_scope({}, t)}</p>`, mentions: [] as string[], minutes: 90 },
		{
			author: asha,
			html: `<p>${mention} ${m.taskline_seed_comment_mention({}, t)}</p>`,
			mentions: [owner.id],
			minutes: 60,
		},
		{ author: sita, html: `<p>${m.taskline_seed_comment_reply({}, t)}</p>`, mentions: [] as string[], minutes: 30 },
	];
	const now = Date.now();
	await tx.insert(tlComment).values(
		comments.map((comment) => {
			const safe = richText(comment.html);
			return {
				projectId,
				taskId: second,
				authorId: comment.author.id,
				bodyHtml: safe.html,
				bodyText: safe.text,
				mentions: comment.mentions,
				createdAt: new Date(now - comment.minutes * 60_000),
			};
		}),
	);
	const { key, name } = project;
	await tx.insert(tlNotification).values([
		{
			userId: owner.userId,
			workspaceId,
			projectId,
			taskId: second,
			actorId: asha.id,
			kind: "mentioned",
			data: {
				actor: asha.displayName,
				ref: tasks.taskRef(key, secondTask.number),
				title: secondTask.title,
				project: name,
				excerpt: `@${ownerName} ${m.taskline_seed_comment_mention({}, t)}`,
			},
			email: "none",
			createdAt: new Date(now - 60 * 60_000),
		},
		{
			userId: owner.userId,
			workspaceId,
			projectId,
			taskId: first,
			actorId: asha.id,
			kind: "assigned",
			data: {
				actor: asha.displayName,
				ref: tasks.taskRef(key, firstTask.number),
				title: firstTask.title,
				project: name,
			},
			email: "none",
			createdAt: new Date(now - 120 * 60_000),
		},
	]);
}

/** `base`, or the first of `base2`, `base3`… (shortened to six characters) not in `taken`. */
export function freeProjectKey(base: string, taken: ReadonlySet<string>): string {
	if (!taken.has(base)) return base;
	for (let suffix = 2; ; suffix++) {
		const candidate = `${base.slice(0, 6 - String(suffix).length)}${suffix}`;
		if (!taken.has(candidate)) return candidate;
	}
}

/**
 * Task 55: the project's own fields (an area to choose, a reviewer, a sign-off box) in
 * the guest's language, with values on most tasks: the panel, the list's columns and
 * the filters have something to show.
 */
async function seedFields(
	tx: Tx,
	scope: { workspaceId: string; projectId: string },
	t: { locale: Locale },
): Promise<SeededFields> {
	const options = [
		{ id: newOptionId(), name: m.taskline_seed_option_design({}, t), color: "violet" as const },
		{ id: newOptionId(), name: m.taskline_seed_option_content({}, t), color: "amber" as const },
		{ id: newOptionId(), name: m.taskline_seed_option_engineering({}, t), color: "blue" as const },
	];
	const ids = { area: crypto.randomUUID(), reviewer: crypto.randomUUID(), signedOff: crypto.randomUUID() };
	await tx.insert(tlField).values([
		{ id: ids.area, ...scope, name: m.taskline_seed_field_area({}, t), type: "select", options, position: "a0" },
		{ id: ids.reviewer, ...scope, name: m.taskline_seed_field_reviewer({}, t), type: "member", position: "a1" },
		{ id: ids.signedOff, ...scope, name: m.taskline_seed_field_signed_off({}, t), type: "checkbox", position: "a2" },
	]);
	return { ...ids, optionIds: options.map((option) => option.id) };
}

/** The project's fields as inserted: their ids, and the area's options. */
type SeededFields = { area: string; reviewer: string; signedOff: string; optionIds: string[] };

/** A sample task's field values (most have an area, every third a reviewer, the done ones are signed off). */
function fieldValues(fields: SeededFields, teammates: ReadonlyArray<{ id: string }>, index: number): TaskFieldValues {
	const values: TaskFieldValues = {};
	const option = fields.optionIds[index % fields.optionIds.length];
	if (option && index < 8) values[fields.area] = option;
	const mate = teammates[index % teammates.length];
	if (mate && index % 3 === 0) values[fields.reviewer] = mate.id;
	if (TASKS[index]?.status === 3) values[fields.signedOff] = true;
	return values;
}

/**
 * Task 56: three of WEB's own rules in the guest's language (a parent closes when its
 * subtasks are done; new bugs go to Bikash with the Bug label, with one run already in
 * the log, on the contact form; a reminder two days before a task is due). The blog
 * post's recurrence is set as it is inserted.
 */
async function seedAutomations(
	tx: Tx,
	{
		workspaceId,
		projectId,
		owner,
		teammates,
		labelIds,
		taskIds,
		t,
	}: {
		workspaceId: string;
		projectId: string;
		owner: TlMemberRow;
		teammates: ReadonlyArray<{ id: string }>;
		labelIds: ReadonlyArray<string>;
		taskIds: ReadonlyArray<string>;
		t: { locale: Locale };
	},
) {
	const bikash = teammates[1];
	const bug = labelIds[1];
	const scope = { workspaceId, projectId, createdById: owner.id };
	const [, bugs] = await tx
		.insert(tlAutomation)
		.values([
			{
				...scope,
				name: m.taskline_seed_automation_subtasks({}, t),
				trigger: { type: "subtasks_done" },
				conditions: [],
				actions: [{ type: "set_status", category: "completed" }],
			},
			{
				...scope,
				name: m.taskline_seed_automation_bugs({}, t),
				trigger: { type: "task_created" },
				conditions: [{ type: "task_type", in: ["bug"] }],
				actions: [
					...(bikash ? [{ type: "assign" as const, to: bikash.id }] : []),
					...(bug ? [{ type: "add_label" as const, labelId: bug }] : []),
				],
			},
			{
				...scope,
				name: m.taskline_seed_automation_due({}, t),
				trigger: { type: "due_soon", days: 2 },
				conditions: [{ type: "assignee", is: "any" }],
				actions: [{ type: "notify", to: "assignee", message: m.taskline_seed_automation_due_message({}, t) }],
			},
		])
		.returning({ id: tlAutomation.id });
	const contactForm = taskIds[CONTACT_FORM_TASK];
	if (bugs && contactForm) {
		await tx.insert(tlAutomationRun).values({
			automationId: bugs.id,
			taskId: contactForm,
			outcome: "ok",
			detail: { applied: 2 },
			at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
		});
	}
}

/** Points every id an automation names (a member, a label) at another: uuids, so a text replace is exact. */
async function replaceInAutomations(tx: Tx, from: string, to: string): Promise<void> {
	await tx.execute(
		sql`update ${tlAutomation} set trigger = replace(trigger::text, ${from}, ${to})::jsonb, conditions = replace(conditions::text, ${from}, ${to})::jsonb, actions = replace(actions::text, ${from}, ${to})::jsonb where position(${from} in trigger::text || conditions::text || actions::text) > 0`,
	);
}

/** Points every reference to one member at another (the claim's merge). */
async function remapMember(tx: Tx, from: string, to: string): Promise<void> {
	await tx.update(tlTask).set({ assigneeId: to }).where(eq(tlTask.assigneeId, from));
	await tx.update(tlTask).set({ reporterId: to }).where(eq(tlTask.reporterId, from));
	await tx.update(tlProject).set({ leadId: to }).where(eq(tlProject.leadId, from));
	await tx.update(tlActivity).set({ actorId: to }).where(eq(tlActivity.actorId, from));
	await tx.update(tlInvitation).set({ invitedById: to }).where(eq(tlInvitation.invitedById, from));
	await tx.update(tlProjectMember).set({ memberId: to }).where(eq(tlProjectMember.memberId, from));
	// Stars and watchers have the pair as their key: keep one row per pair.
	await tx.execute(
		sql`insert into ${tlStar} (member_id, project_id) select ${to}, project_id from ${tlStar} where member_id = ${from} on conflict do nothing`,
	);
	await tx.delete(tlStar).where(eq(tlStar.memberId, from));
	await tx.execute(
		sql`insert into ${tlTaskWatcher} (task_id, member_id) select task_id, ${to} from ${tlTaskWatcher} where member_id = ${from} on conflict do nothing`,
	);
	await tx.delete(tlTaskWatcher).where(eq(tlTaskWatcher.memberId, from));
	// Task 50: comments' authors and mentions, and who caused notifications.
	await tx.update(tlComment).set({ authorId: to }).where(eq(tlComment.authorId, from));
	await tx.execute(
		sql`update ${tlComment} set mentions = array_replace(mentions, ${from}::uuid, ${to}::uuid) where ${from}::uuid = any(mentions)`,
	);
	await tx.update(tlNotification).set({ actorId: to }).where(eq(tlNotification.actorId, from));
	// Saved views (Task 51): the guest's projects are distinct from the account's, so names can't collide.
	await tx.update(tlSavedView).set({ memberId: to }).where(eq(tlSavedView.memberId, from));
	// Time (Task 53): one timer runs per member, so the guest's stops first (what it counted is kept).
	await tx.execute(
		sql`update ${tlTimeEntry} set ended_at = now(), minutes = least(720, greatest(1, round(extract(epoch from now() - started_at) / 60)::int)) where member_id = ${from} and started_at is not null and ended_at is null`,
	);
	await tx.update(tlTimeEntry).set({ memberId: to }).where(eq(tlTimeEntry.memberId, from));
	// Automations (Task 56): who made a rule, and the members its conditions and actions name.
	await tx.update(tlAutomation).set({ createdById: to }).where(eq(tlAutomation.createdById, from));
	// Project updates (Task 57): who posted them.
	await tx.update(tlProjectUpdate).set({ authorId: to }).where(eq(tlProjectUpdate.authorId, from));
	await replaceInAutomations(tx, from, to);
	// Custom fields (Task 55): a person field's value is a member id.
	await tx.execute(
		sql`update ${tlTask} set fields = (select jsonb_object_agg(e.key, case when e.value = to_jsonb(${from}::text) and e.key in (select id::text from ${tlField} where type = 'member') then to_jsonb(${to}::text) else e.value end) from jsonb_each(${tlTask.fields}) as e) where exists (select 1 from jsonb_each(${tlTask.fields}) as e where e.value = to_jsonb(${from}::text))`,
	);
}

/**
 * Hands a guest's sandbox to an account (decision 0186's claim). With no sandbox of
 * its own the account simply takes it over. Otherwise the guest's projects, teammates
 * and history move into the account's sandbox: a project whose key is taken there
 * gets a suffix (WEB → WEB2), workspace labels merge by name, and what the guest did
 * becomes the account's. Quotas don't apply: nothing the guest made is lost.
 */
export async function claimSandbox(tx: Tx, fromUserId: string, toUserId: string): Promise<void> {
	const guest = await workspaces.sandboxOf(tx, fromUserId);
	if (!guest) return;
	const guestMember = await workspaces.memberOf(tx, guest.id, fromUserId);
	const accountName = (await workspaces.userName(tx, toUserId)) ?? "";
	const target = await workspaces.sandboxOf(tx, toUserId);
	// The guest's inbox is the account's now (Task 50).
	await tx.update(tlNotification).set({ userId: toUserId }).where(eq(tlNotification.userId, fromUserId));
	await tx.update(tlImport).set({ userId: toUserId }).where(eq(tlImport.userId, fromUserId));
	if (!target) {
		await tx.update(tlWorkspace).set({ ownerId: toUserId }).where(eq(tlWorkspace.id, guest.id));
		if (guestMember) {
			await tx
				.update(tlMember)
				.set({ userId: toUserId, displayName: accountName })
				.where(eq(tlMember.id, guestMember.id));
		}
		return;
	}
	const accountMember =
		(await workspaces.memberOf(tx, target.id, toUserId)) ??
		(await workspaces.insertMembers(tx, [{ workspaceId: target.id, userId: toUserId, displayName: accountName }]))[0];
	if (guestMember && accountMember) await remapMember(tx, guestMember.id, accountMember.id);
	// The teammates (everyone but the guest) move with their work.
	await tx
		.update(tlMember)
		.set({ workspaceId: target.id })
		.where(and(eq(tlMember.workspaceId, guest.id), guestMember ? ne(tlMember.id, guestMember.id) : undefined));
	const taken = await projects.projectKeys(tx, target.id);
	const moving = await tx.select().from(tlProject).where(eq(tlProject.workspaceId, guest.id));
	for (const project of moving) {
		const key = freeProjectKey(project.key, taken);
		taken.add(key);
		await tx.update(tlProject).set({ workspaceId: target.id, key }).where(eq(tlProject.id, project.id));
	}
	await tx.update(tlTask).set({ workspaceId: target.id }).where(eq(tlTask.workspaceId, guest.id));
	await tx.update(tlActivity).set({ workspaceId: target.id }).where(eq(tlActivity.workspaceId, guest.id));
	await tx.update(tlNotification).set({ workspaceId: target.id }).where(eq(tlNotification.workspaceId, guest.id));
	await tx.update(tlSavedView).set({ workspaceId: target.id }).where(eq(tlSavedView.workspaceId, guest.id));
	await tx.update(tlTimeEntry).set({ workspaceId: target.id }).where(eq(tlTimeEntry.workspaceId, guest.id));
	await tx
		.update(tlLabel)
		.set({ workspaceId: target.id })
		.where(and(eq(tlLabel.workspaceId, guest.id), sql`${tlLabel.projectId} is not null`));
	// Task 56: the projects' own automations go with them (a sandbox has no workspace rules).
	await tx
		.update(tlAutomation)
		.set({ workspaceId: target.id })
		.where(and(eq(tlAutomation.workspaceId, guest.id), sql`${tlAutomation.projectId} is not null`));
	await mergeWorkspaceLabels(tx, guest.id, target.id);
	// Task 55: the projects' own fields go with them (a sandbox has no workspace fields of its own to merge).
	await tx
		.update(tlField)
		.set({ workspaceId: target.id })
		.where(and(eq(tlField.workspaceId, guest.id), sql`${tlField.projectId} is not null`));
	// What's left (the guest's own member row) goes with the workspace.
	await tx.delete(tlWorkspace).where(eq(tlWorkspace.id, guest.id));
}

/** Workspace-wide labels: one the target has by name (any case) takes the guest's tasks; the rest move. */
async function mergeWorkspaceLabels(tx: Tx, fromWorkspaceId: string, toWorkspaceId: string): Promise<void> {
	const guestLabels = await tx
		.select()
		.from(tlLabel)
		.where(and(eq(tlLabel.workspaceId, fromWorkspaceId), isNull(tlLabel.projectId)));
	if (guestLabels.length === 0) return;
	const existing = await tx
		.select()
		.from(tlLabel)
		.where(and(eq(tlLabel.workspaceId, toWorkspaceId), isNull(tlLabel.projectId)));
	const byName = new Map(existing.map((label) => [label.name.toLowerCase(), label.id]));
	const moving: string[] = [];
	for (const label of guestLabels) {
		const same = byName.get(label.name.toLowerCase());
		if (!same) {
			moving.push(label.id);
			continue;
		}
		await tx.execute(
			sql`insert into ${tlTaskLabel} (task_id, label_id) select task_id, ${same} from ${tlTaskLabel} where label_id = ${label.id} on conflict do nothing`,
		);
		await replaceInAutomations(tx, label.id, same);
		await tx.delete(tlLabel).where(eq(tlLabel.id, label.id));
	}
	if (moving.length > 0) {
		await tx.update(tlLabel).set({ workspaceId: toWorkspaceId }).where(inArray(tlLabel.id, moving));
	}
}

/**
 * Taskline's entry in `GUEST_DATA` (src/server/guests/data.ts): a guest's sandbox and its claim.
 * Only a guest started from Taskline's landing gets it as they start (decision 0391); one started
 * elsewhere starts it from Home, or the case study's demo link does.
 */
export const TASKLINE_GUEST_DATA: GuestData = {
	slug: "taskline",
	section: "taskline",
	seedGuestData: async (tx, userId, locale) => {
		await seedSandbox(tx, userId, locale);
	},
	claim: claimSandbox,
};
