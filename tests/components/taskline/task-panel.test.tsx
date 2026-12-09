// @vitest-environment jsdom

import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRouteWithContext,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { tasklineKeys } from "@/features/taskline/keys";
import { TaskPanel } from "@/features/taskline/task/components/task-panel";
import type { TaskDetail } from "@/features/taskline/types";
import { createPreferencesStore, DEFAULT_PREFERENCES } from "@/lib/stores/preferences";
import { createDbClient } from "@/lib/tanstack-db";
import { m } from "@/paraglide/messages";
import type { RouterContext } from "@/router";
import { sampleProjectTasks, sampleTaskDetail } from "../../../.storybook/mocks/taskline";

/**
 * The task's fields (Task 48, decision 0211): each change goes to the server at once
 * (a status by `moveTask`, at the end of the new status; the rest by `patchTask`; the
 * checklist by `setChecklist`), and a reader gets them read-only. They go through the write
 * engine, one at a time per task (decision 0305): a title saved twice in a row, with a status
 * change between, sends the version the save before it returned. The functions modules
 * are replaced: they import server code that only Start's compiler strips.
 */
const calls = vi.hoisted(() => ({
	patch: vi.fn(),
	move: vi.fn(),
	checklist: vi.fn(),
	watch: vi.fn(),
	update: vi.fn(),
}));
vi.mock("@/functions/taskline/tasks", () => ({
	updateTasklineTask: async (options: unknown) => calls.update(options),
	setTasklineTaskField: async (options: unknown) => calls.patch(options),
	moveTasklineTask: async (options: unknown) => calls.move(options),
	setTasklineChecklist: async (options: unknown) => calls.checklist(options),
}));
vi.mock("@/functions/taskline/projects", () => ({}));
vi.mock("@/functions/taskline/workflow", () => ({}));
vi.mock("@/functions/taskline/workspaces", () => ({}));
vi.mock("@/functions/taskline/home", () => ({}));
vi.mock("@/functions/taskline/collab", () => ({
	followTasklineTask: async (options: unknown) => calls.watch(options),
	getTasklineUploadSettings: async () => ({ enabled: false }),
}));
vi.mock("@/functions/taskline/inbox", () => ({}));
vi.mock("@/functions/taskline/sprints", () => ({}));
vi.mock("@/functions/taskline/time", () => ({}));
vi.mock("@/functions/taskline/timeline", () => ({}));
vi.mock("@/functions/taskline/reports", () => ({}));
vi.mock("@/functions/attachments", () => ({}));

async function renderPanel(task: TaskDetail) {
	const page = () => (
		<ConfirmProvider>
			<TaskPanel
				task={task}
				project={sampleProjectTasks}
				userId="asha-1"
				ws="team"
				variant="sheet"
				onTrashed={vi.fn()}
			/>
		</ConfirmProvider>
	);
	const rootRoute = createRootRouteWithContext<Pick<RouterContext, "preferences">>()({ component: Outlet });
	const routeTree = rootRoute.addChildren([
		createRoute({ getParentRoute: () => rootRoute, path: "$", component: page }),
	]);
	const router = createRouter({
		routeTree,
		history: createMemoryHistory({ initialEntries: ["/app/taskline/team/p/WEB/board"] }),
		context: { preferences: createPreferencesStore(DEFAULT_PREFERENCES) },
	});
	await act(() => router.load());
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
	// The task as the page's query holds it: its collection reads it from there.
	queryClient.setQueryData(tasklineKeys.task("asha-1", "team", task.ref), task);
	const db = createDbClient(queryClient);
	render(
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>
				<RouterProvider router={router} />
			</DbProvider>
		</QueryClientProvider>,
	);
	return screen.findByTestId("task-panel");
}

beforeEach(() => {
	for (const call of Object.values(calls)) call.mockReset().mockResolvedValue(sampleTaskDetail);
});

describe("the task's fields", () => {
	it("saves a priority, an assignee and a type at once", async () => {
		const user = userEvent.setup();
		await renderPanel(sampleTaskDetail);
		await user.selectOptions(screen.getByTestId("task-priority"), "3");
		await waitFor(() =>
			expect(calls.patch).toHaveBeenLastCalledWith({ data: { ws: "team", ref: "WEB-4", priority: 3 } }),
		);
		await user.selectOptions(screen.getByTestId("task-assignee"), "");
		await waitFor(() =>
			expect(calls.patch).toHaveBeenLastCalledWith({ data: { ws: "team", ref: "WEB-4", assigneeId: null } }),
		);
		await user.selectOptions(screen.getByTestId("task-type"), "story");
		await waitFor(() =>
			expect(calls.patch).toHaveBeenLastCalledWith({ data: { ws: "team", ref: "WEB-4", type: "story" } }),
		);
	});

	it("jumps to the status, the assignee and the priority with S, A and P (Task 113)", async () => {
		const user = userEvent.setup();
		await renderPanel(sampleTaskDetail);
		await user.keyboard("s");
		expect(screen.getByTestId("task-status")).toHaveFocus();
		screen.getByTestId("task-status").blur();
		await user.keyboard("a");
		expect(screen.getByTestId("task-assignee")).toHaveFocus();
		screen.getByTestId("task-assignee").blur();
		await user.keyboard("p");
		expect(screen.getByTestId("task-priority")).toHaveFocus();
	});

	it("moves it to the end of another status", async () => {
		const user = userEvent.setup();
		await renderPanel(sampleTaskDetail);
		await user.selectOptions(screen.getByTestId("task-status"), "st-done");
		// "Done" holds one task at a0: the moved one goes after it.
		await waitFor(() =>
			expect(calls.move).toHaveBeenCalledWith({
				data: { ws: "team", ref: "WEB-4", statusId: "st-done", position: "a1" },
			}),
		);
	});

	it("ticks a checklist item", async () => {
		const user = userEvent.setup();
		await renderPanel(sampleTaskDetail);
		const checklist = screen.getByTestId("task-checklist");
		await user.click(within(checklist).getByRole("checkbox", { name: "Done: Read the server logs" }));
		await waitFor(() => expect(calls.checklist).toHaveBeenCalled());
		const sent = calls.checklist.mock.calls.at(-1)?.[0] as {
			data: { checklist: Array<{ text: string; done: boolean }> };
		};
		expect(sent.data.checklist.find((item) => item.text === "Read the server logs")?.done).toBe(true);
	});

	it("queues fast edits of one task: each title save sends the version the one before returned (0305)", async () => {
		const user = userEvent.setup();
		let release = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});
		calls.update.mockImplementation(async ({ data }: { data: { version: number; title: string } }) => {
			if (calls.update.mock.calls.length === 1) await held;
			return { ...sampleTaskDetail, title: data.title, version: data.version + 1 };
		});
		// A status change answers with the task's summary, which carries no version.
		const { version: _version, ...summary } = sampleTaskDetail;
		calls.move.mockResolvedValue(summary);
		await renderPanel(sampleTaskDetail);
		const title = screen.getByLabelText(m.taskline_field_title());
		const save = within(screen.getByTestId("task-form")).getByRole("button", { name: m.crud_save() });
		await user.clear(title);
		await user.type(title, "First");
		await user.click(save);
		// Shown at once, while the server has not answered.
		await waitFor(() => expect(calls.update).toHaveBeenCalledTimes(1));
		await user.selectOptions(screen.getByTestId("task-status"), "st-done");
		await user.clear(title);
		await user.type(title, "Second");
		await user.click(save);
		// The status change and the second save wait for the first save.
		expect(calls.move).not.toHaveBeenCalled();
		release();
		await waitFor(() => expect(calls.update).toHaveBeenCalledTimes(2));
		const versions = calls.update.mock.calls.map(
			([options]) => (options as { data: { version: number } }).data.version,
		);
		expect(versions).toEqual([sampleTaskDetail.version, sampleTaskDetail.version + 1]);
		expect(calls.move).toHaveBeenCalledTimes(1);
	});

	it("shows the conversation, and watches or stops watching (Task 50)", async () => {
		const user = userEvent.setup();
		await renderPanel(sampleTaskDetail);
		await user.click(screen.getByTestId("task-tab-comments"));
		const comments = screen.getAllByTestId("task-comment");
		expect(comments).toHaveLength(2);
		// Someone else's comment: the lead may delete it, not edit it; their own: both.
		expect(within(comments[0] as HTMLElement).queryByRole("button", { name: /edit/i })).toBeNull();
		expect(within(comments[1] as HTMLElement).getByRole("button", { name: /edit/i })).toBeVisible();
		const watch = screen.getByTestId("task-watch");
		expect(watch).toHaveAttribute("aria-pressed", "true");
		await user.click(watch);
		expect(calls.watch).toHaveBeenCalledWith({ data: { ws: "team", ref: "WEB-4", watching: false } });
	});

	it("is read-only for someone who may not edit", async () => {
		await renderPanel({
			...sampleTaskDetail,
			can: { view: true, comment: true, contribute: false, edit: false, manage: false, logTime: false },
		});
		expect(screen.queryByTestId("task-form")).toBeNull();
		expect(screen.queryByTestId("task-status")).toBeNull();
		expect(screen.getByTestId("task-priority")).toBeDisabled();
		expect(screen.queryByTestId("task-trash")).toBeNull();
	});
});
