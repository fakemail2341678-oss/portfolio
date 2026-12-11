import { formOptions, useStore } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { errorMessage } from "@/components/errors/error-page";
import { formValidators, handleSaveError, useAppForm } from "@/components/forms";
import { required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { parseQuickAdd, QUICK_ADD_MAX, quickAddLine } from "../../lib/quick-add";
import { tasklineLinks } from "../../links";
import { quickAddQueryOptions, tasklineMutations } from "../../queries";
import { LABELS_PER_TASK_MAX, parseTaskRef } from "../../schema";
import type { NavProject } from "../../types";
import { QuickAddPanel } from "./quick-add-panel";

const newTaskSchema = z.object({ project: z.string().min(1), title: required({ max: QUICK_ADD_MAX }) });

/** A project's value in the picker: its workspace and key ("team/WEB"), as two workspaces may both have a WEB. */
const projectValue = (project: Pick<NavProject, "ws" | "key">) => `${project.ws}/${project.key}`;

/**
 * "New task" from the sidebar: a title in one of the caller's projects (the current
 * one first), then its page. The server decides whether they may add tasks there.
 * The title is a quick-add line (decision 0479): "Fix login @asha #bug due fri p1" sets
 * the assignee, labels, due date and priority too, shown under it before it is created.
 */
export default function NewTaskDialog({
	userId,
	projects,
	current,
	onClose,
}: {
	userId: string;
	projects: ReadonlyArray<NavProject>;
	/** The page's workspace and project: its key, or on a task's page its reference ("OPS-3"). */
	current: { ws: string; key?: string; ref?: string } | null;
	onClose: () => void;
}) {
	const navigate = useNavigate();
	const currentKey = current?.key ?? (current?.ref ? parseTaskRef(current.ref)?.key : undefined);
	const here = current && currentKey ? projectValue({ ws: current.ws, key: currentKey }) : null;
	// Waits for the server (decision 0324): the dialog goes to the new task's page, whose
	// address is the reference the server numbers. A refusal shows on the form.
	const create = useCrudMutation(tasklineMutations.createTask(), {
		invalidate: [tasklineKeys.user(userId)],
		onFailure: () => {},
	});
	const queryClient = useQueryClient();
	const several = new Set(projects.map((project) => project.ws)).size > 1;
	const form = useAppForm({
		...formOptions({
			defaultValues: {
				project:
					here && projects.some((project) => projectValue(project) === here)
						? here
						: projectValue(projects[0] ?? { ws: "", key: "" }),
				title: "",
			},
			validators: formValidators(newTaskSchema),
		}),
		onSubmit: async ({ value, formApi }) => {
			const [ws = "", key = ""] = value.project.split("/");
			// Read against the project's names if they came; else the line is the title, as before.
			const names = queryClient.getQueryData(quickAddQueryOptions(userId, ws, key).queryKey);
			const draft = names ? parseQuickAdd(value.title, names, LABELS_PER_TASK_MAX) : null;
			const title = draft ? draft.title : value.title.trim();
			if (!title) {
				formApi.setFieldMeta("title", (meta) => ({
					...meta,
					isBlurred: true,
					errorMap: { ...meta.errorMap, onServer: m.taskline_quick_add_no_title() },
				}));
				return;
			}
			try {
				const task = await create.mutateAsync({
					ws,
					key,
					title,
					assigneeId: draft?.assigneeId ?? undefined,
					labelIds: draft?.labelIds,
					dueOn: draft?.dueOn ?? undefined,
					priority: draft?.priority ?? undefined,
				});
				toast.success(m.taskline_task_created({ task: task.ref }));
				onClose();
				await navigate(tasklineLinks.task(ws, task.ref));
			} catch (error) {
				handleSaveError(formApi, error);
			}
		},
	});
	const project = useStore(form.store, (state) => state.values.project);
	const line = useStore(form.store, (state) => state.values.title);
	const [ws = "", key = ""] = project.split("/");
	// useQuery: asked for once the dialog is open with a project chosen; until it comes, the line is a plain title.
	const names = useQuery({ ...quickAddQueryOptions(userId, ws, key), enabled: Boolean(ws && key) });
	const draft = names.data ? parseQuickAdd(line, names.data, LABELS_PER_TASK_MAX) : null;
	// Nothing is written: the AI's reading becomes the line, which the member can still edit.
	const read = useCrudMutation(
		{
			...tasklineMutations.draftTask(),
			onSuccess: (answer) => {
				if (names.data) form.setFieldValue("title", quickAddLine(answer, names.data));
			},
		},
		{
			invalidate: [],
			onFailure: (error) => toast.error(m.taskline_quick_add_failed(), { description: errorMessage(error) }),
		},
	);
	return (
		<form.AppForm>
			<FormDialog
				title={m.taskline_new_task()}
				description={m.taskline_new_task_description()}
				submitLabel={m.taskline_create_task()}
				onClose={onClose}
				data-testid="new-task-dialog"
			>
				<form.AppField name="project">
					{(field) => (
						<field.SelectField
							label={m.taskline_field_project()}
							options={projects.map((project) => ({
								value: projectValue(project),
								label: several
									? `${project.name} (${project.key}, ${project.workspaceKind === "sandbox" ? m.taskline_crumb_sandbox() : m.taskline_crumb_team()})`
									: `${project.name} (${project.key})`,
							}))}
						/>
					)}
				</form.AppField>
				<form.AppField name="title">
					{(field) => (
						<field.TextField
							label={m.taskline_field_title()}
							description={m.taskline_quick_add_description()}
							maxLength={QUICK_ADD_MAX}
							autoComplete="off"
							// The project is chosen already (the page's, else the first): the title is what is left to type.
							autoFocus
						/>
					)}
				</form.AppField>
				{draft && names.data ? (
					<QuickAddPanel
						draft={draft}
						names={names.data}
						reading={read.isPending}
						onReadWithAi={() => read.mutate({ ws, key, text: line.trim() })}
					/>
				) : null}
			</FormDialog>
		</form.AppForm>
	);
}
