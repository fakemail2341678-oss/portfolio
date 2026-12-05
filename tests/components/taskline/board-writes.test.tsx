// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { projectTaskRows } from "@/features/taskline/board/collection";
import { useProjectTaskWrites } from "@/features/taskline/board/hooks/use-project-task-writes";
import { tasklineKeys } from "@/features/taskline/keys";
import { projectSprintRows } from "@/features/taskline/sprints/collection";
import { useSprintWrites } from "@/features/taskline/sprints/hooks/use-sprint-writes";
import type { ProjectTasks } from "@/features/taskline/types";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import { sampleSprintProject } from "../../../.storybook/mocks/taskline";

/**
 * Taskline's views on the write engine (decision 0324): the project's tasks and sprints are
 * collections over the project query the layout's loader filled, so the server renders
 * them; a refused move goes back at once and says why, a lost answer is tried again with
 * the change still shown, a new task shows with the id it sends, and a refused sprint plan
 * opens the dialog again with what was typed. The functions modules are replaced: they
 * import server code that only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	moveTasklineTask: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	createTasklineTask: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	createTasklineSprint: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/functions/taskline/tasks", () => ({
	moveTasklineTask: server.moveTasklineTask,
	createTasklineTask: server.createTasklineTask,
}));
vi.mock("@/functions/taskline/sprints", () => ({ createTasklineSprint: server.createTasklineSprint }));
vi.mock("@/functions/taskline/projects", () => ({}));
vi.mock("@/functions/taskline/workflow", () => ({}));
vi.mock("@/functions/taskline/workspaces", () => ({}));
vi.mock("@/functions/taskline/home", () => ({}));
vi.mock("@/functions/taskline/collab", () => ({}));
vi.mock("@/functions/taskline/inbox", () => ({}));
vi.mock("@/functions/taskline/time", () => ({}));
vi.mock("@/functions/taskline/timeline", () => ({}));
vi.mock("@/functions/taskline/reports", () => ({}));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }) }));

const USER = "asha-1";
const WS = "team";
const KEY = "WEB";
const project: ProjectTasks = sampleSprintProject;
const [first] = project.tasks;
if (!first) throw new Error("the sample project has no tasks");

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(tasklineKeys.projectTasks(USER, WS, KEY), project);
	const db = createDbClient(queryClient);
	await Promise.all([
		db.collection(projectTaskRows(USER, WS, KEY)).preload(),
		db.collection(projectSprintRows(USER, WS, KEY)).preload(),
	]);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	/** The views' writes, and the tasks as a view shows them. */
	const view = renderHook(
		() => ({
			writes: useProjectTaskWrites(USER, WS, KEY),
			tasks: useLiveRows(useCrudCollection(projectTaskRows(USER, WS, KEY)), project.tasks),
		}),
		{ wrapper },
	).result;
	return { view, wrapper };
};

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("the project's tasks", () => {
	it("are the project query's rows, as the server rendered them", async () => {
		const { view } = await setup();
		expect(view.current.tasks.map((task) => task.id)).toEqual(project.tasks.map((task) => task.id));
	});

	it("a refused move goes back at once and says why", async () => {
		const { view } = await setup();
		let refuse = (_error: unknown) => {};
		server.moveTasklineTask.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		act(() => view.current.writes.move(first, "st-done", "z0"));
		// Shown before the server answers.
		await waitFor(() => expect(view.current.tasks.find((task) => task.id === first.id)?.statusId).toBe("st-done"));
		await act(async () => refuse(new AppError("FORBIDDEN", "Not yours")));
		await waitFor(() => expect(view.current.tasks.find((task) => task.id === first.id)?.statusId).toBe(first.statusId));
		expect(server.moveTasklineTask).toHaveBeenCalledTimes(1);
		expect(toast.error).toHaveBeenCalled();
	});

	it("a lost answer is tried again, and the change stays meanwhile", async () => {
		const { view } = await setup();
		server.moveTasklineTask
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockResolvedValue({ ...first, statusId: "st-done" });
		act(() => view.current.writes.move(first, "st-done", "z0"));
		await waitFor(() => expect(server.moveTasklineTask).toHaveBeenCalledTimes(1));
		expect(view.current.tasks.find((task) => task.id === first.id)?.statusId).toBe("st-done");
		// The engine's first wait is a second; the same move goes again.
		await waitFor(() => expect(server.moveTasklineTask).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(server.moveTasklineTask.mock.calls[1]?.[0]).toEqual(server.moveTasklineTask.mock.calls[0]?.[0]);
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("a new task shows at once with the id it sends, so a create sent again finds it", async () => {
		const { view } = await setup();
		server.createTasklineTask.mockReturnValue(new Promise(() => {}));
		act(() => view.current.writes.create({ title: "Fresh", statusId: "st-todo", position: "z9" }));
		await waitFor(() => expect(view.current.tasks.some((task) => task.title === "Fresh")).toBe(true));
		const draft = view.current.tasks.find((task) => task.title === "Fresh");
		const sent = server.createTasklineTask.mock.calls[0]?.[0].data as { id: string };
		expect(draft).toMatchObject({ id: sent.id, number: 0, statusId: "st-todo" });
	});
});

describe("the project's sprints", () => {
	it("a refused plan opens the dialog again with what was typed", async () => {
		const { wrapper } = await setup();
		const refused = vi.fn();
		server.createTasklineSprint.mockRejectedValue(new AppError("CONFLICT", "Too many planned sprints"));
		const { result } = renderHook(() => useSprintWrites(USER, WS, KEY, project.today, refused), { wrapper });
		const values = { name: "Sprint 5", goal: "", startOn: "2026-11-10", endOn: "2026-11-23" };
		act(() => result.current.create(values));
		await waitFor(() => expect(refused).toHaveBeenCalledTimes(1));
		expect(refused.mock.calls[0]?.[0]).toMatchObject({ sprint: null, returned: { values } });
	});
});
