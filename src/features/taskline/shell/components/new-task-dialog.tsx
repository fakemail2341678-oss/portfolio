import { formOptions } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, handleSaveError, useAppForm } from "@/components/forms";
import { required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { tasklineLinks } from "../../links";
import { tasklineMutations } from "../../queries";
import { parseTaskRef, TASK_TITLE_MAX } from "../../schema";
import type { NavProject } from "../../types";

const newTaskSchema = z.object({ project: z.string().min(1), title: required({ max: TASK_TITLE_MAX }) });

/** A project's value in the picker: its workspace and key ("team/WEB"), as two workspaces may both have a WEB. */
const projectValue = (project: Pick<NavProject, "ws" | "key">) => `${project.ws}/${project.key}`;

/**
 * "New task" from the sidebar: a title in one of the caller's projects (the current
 * one first), then its page. The server decides whether they may add tasks there.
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
			try {
				const task = await create.mutateAsync({ ws, key, title: value.title.trim() });
				toast.success(m.taskline_task_created({ task: task.ref }));
				onClose();
				await navigate(tasklineLinks.task(ws, task.ref));
			} catch (error) {
				handleSaveError(formApi, error);
			}
		},
	});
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
							maxLength={TASK_TITLE_MAX}
							autoComplete="off"
							// The project is chosen already (the page's, else the first): the title is what is left to type.
							autoFocus
						/>
					)}
				</form.AppField>
			</FormDialog>
		</form.AppForm>
	);
}
