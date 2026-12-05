// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { savedViewRows } from "@/features/taskline/collection";
import type { FieldEditing } from "@/features/taskline/custom-fields/components/fields-editor";
import { useSavedViews } from "@/features/taskline/hooks/use-saved-views";
import { tasklineKeys } from "@/features/taskline/keys";
import type { FieldDefinition } from "@/features/taskline/lib/fields";
import { projectFieldRows } from "@/features/taskline/settings/collection";
import { useFieldWrites } from "@/features/taskline/settings/hooks/use-field-writes";
import type { ProjectTasks, SavedViews } from "@/features/taskline/types";
import { writeMarks } from "@/lib/crud/write-marks";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";
import { sampleProjectTasks } from "../../../.storybook/mocks/taskline";

/**
 * Taskline's project writes on the write engine (decision 0325), as the lead's settings and
 * the Views menu make them: a new field shows at once with the id it sends, and a refusal
 * opens its dialog again with what was typed; a lost answer is tried again with the change
 * still shown; a delete leaves at once and waits for its Undo window; a saved view shows in
 * the menu at once and goes back, said, when refused. The functions modules are replaced: they
 * import server code that only Start's compiler strips.
 */
const server = vi.hoisted(() => ({
	createTasklineField: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	updateTasklineField: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	deleteTasklineField: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	createTasklineSavedView: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
	deleteTasklineSavedView: vi.fn<(options: { data: unknown }) => Promise<unknown>>(),
}));
vi.mock("@/functions/taskline/fields", () => ({
	createTasklineField: server.createTasklineField,
	updateTasklineField: server.updateTasklineField,
	deleteTasklineField: server.deleteTasklineField,
}));
vi.mock("@/functions/taskline/find", () => ({
	createTasklineSavedView: server.createTasklineSavedView,
	deleteTasklineSavedView: server.deleteTasklineSavedView,
}));
vi.mock("@/functions/taskline/tasks", () => ({}));
vi.mock("@/functions/taskline/sprints", () => ({}));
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
const project: ProjectTasks = sampleProjectTasks;
const own = project.fields.find((field) => field.projectId !== null);
if (!own) throw new Error("the sample project has no field of its own");
const views: SavedViews = { views: [], canSave: true, canShare: true };
const severity: FieldDefinition = {
	type: "select",
	name: "Impact",
	required: false,
	options: [{ id: "o-big", name: "Big", color: "red" }],
};

const setup = async () => {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { gcTime: Number.POSITIVE_INFINITY, retry: false } },
	});
	queryClient.setQueryData(tasklineKeys.projectTasks(USER, WS, KEY), project);
	queryClient.setQueryData(tasklineKeys.views(USER, WS, KEY, "list"), views);
	const db = createDbClient(queryClient);
	await Promise.all([
		db.collection(projectFieldRows(USER, WS, KEY)).preload(),
		db.collection(savedViewRows(USER, WS, KEY, "list")).preload(),
	]);
	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>{children}</DbProvider>
		</QueryClientProvider>
	);
	/** The fields panel's writes and dialog, the fields as it shows them, and the Views menu's store. */
	const view = renderHook(
		() => {
			const [editing, setEditing] = useState<FieldEditing>(null);
			return {
				editing,
				writes: useFieldWrites(USER, WS, KEY, project.project.id, setEditing),
				fields: useLiveRows(useCrudCollection(projectFieldRows(USER, WS, KEY)), project.fields),
				views: useSavedViews(USER, WS, KEY, "list"),
			};
		},
		{ wrapper },
	).result;
	return { view };
};

const sent = (stub: (typeof server)[keyof typeof server], call = 0) =>
	(stub.mock.calls[call]?.[0] as { data: Record<string, unknown> } | undefined)?.data;

beforeEach(() => {
	for (const stub of Object.values(server)) stub.mockReset();
	vi.mocked(toast.error).mockClear();
});
afterEach(() => writeMarks.setState(() => []));

describe("a project's fields", () => {
	it("a new one shows at once with the id it sends; refused, its dialog opens again with what was typed", async () => {
		const { view } = await setup();
		let refuse = (_error: unknown) => {};
		server.createTasklineField.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		await act(() => view.current.writes.create(severity));
		await waitFor(() => expect(view.current.fields.map((field) => field.name)).toContain("Impact"));
		const id = sent(server.createTasklineField)?.id;
		expect(view.current.fields.find((field) => field.name === "Impact")?.id).toBe(id);
		const error = new AppError("CONFLICT", "Taken", { fieldErrors: { name: ["Taken"] } });
		await act(async () => refuse(error));
		await waitFor(() => expect(view.current.fields.map((field) => field.name)).not.toContain("Impact"));
		expect(view.current.editing).toEqual({ field: null, returned: { values: severity, error } });
		// The dialog says why: no toast as well.
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("a lost answer is tried again, and the change stays meanwhile", async () => {
		const { view } = await setup();
		server.updateTasklineField
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockResolvedValue({ ...own, archived: true });
		await act(() => view.current.writes.update({ id: own.id, archived: true }));
		await waitFor(() => expect(server.updateTasklineField).toHaveBeenCalledTimes(1));
		expect(view.current.fields.find((field) => field.id === own.id)?.archived).toBe(true);
		// The engine's first wait is a second; the same change goes again.
		await waitFor(() => expect(server.updateTasklineField).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(server.updateTasklineField, 1)).toEqual(sent(server.updateTasklineField, 0));
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("a delete leaves at once and is sent only when its Undo window ends", async () => {
		const { view } = await setup();
		await act(() => view.current.writes.remove(own.id));
		await waitFor(() => expect(view.current.fields.map((field) => field.id)).not.toContain(own.id));
		expect(toast).toHaveBeenCalled();
		expect(server.deleteTasklineField).not.toHaveBeenCalled();
	});
});

describe("saved views", () => {
	it("a new one shows in the menu at once with the id it sends; refused, it goes back and says why", async () => {
		const { view } = await setup();
		let refuse = (_error: unknown) => {};
		server.createTasklineSavedView.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
		await act(() => view.current.views.save?.({ name: "Mine", search: "?q=x", shared: false }));
		await waitFor(() => expect(view.current.views.views.map((each) => each.name)).toEqual(["Mine"]));
		expect(view.current.views.views[0]?.id).toBe(sent(server.createTasklineSavedView)?.id);
		await act(async () => refuse(new AppError("CONFLICT", "Quota")));
		await waitFor(() => expect(view.current.views.views).toEqual([]));
		expect(toast.error).toHaveBeenCalled();
	});

	it("a lost answer sends the same view again, with the same id", async () => {
		const { view } = await setup();
		server.createTasklineSavedView
			.mockRejectedValueOnce(new TypeError("fetch failed"))
			.mockReturnValue(new Promise(() => {}));
		await act(() => view.current.views.save?.({ name: "Mine", search: "?q=x", shared: false }));
		await waitFor(() => expect(server.createTasklineSavedView).toHaveBeenCalledTimes(2), { timeout: 3000 });
		expect(sent(server.createTasklineSavedView, 1)).toEqual(sent(server.createTasklineSavedView, 0));
		expect(view.current.views.views.map((each) => each.name)).toEqual(["Mine"]);
	});
});
