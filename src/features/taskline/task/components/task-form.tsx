import { type AnyFormApi, formOptions } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { z } from "zod";
import { WriteMark } from "@/components/crud/write-mark";
import { formValidators, handleSaveError, StaleVersionAlert, useAppForm } from "@/components/forms";
import { Form } from "@/components/forms/form-components";
import { optionalText, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "../../schema";
import type { TaskDetail } from "../../types";
import { useTaskMark, useTaskSave } from "../hooks/use-task-writes";

const taskFormSchema = z.object({
	title: required({ max: TASK_TITLE_MAX }),
	description: optionalText({ max: TASK_DESCRIPTION_MAX }),
});

/** The title and the description, saved with the version the edit started from. */
export function TaskForm({
	task,
	projectKey,
	userId,
	ws,
}: {
	task: TaskDetail;
	projectKey: string;
	userId: string;
	ws: string;
}) {
	const queryClient = useQueryClient();
	const [stale, setStale] = useState(false);
	// The form a refused save goes back to: its errors show on its fields (the text stays as typed).
	const submitted = useRef<AnyFormApi | null>(null);
	const save = useTaskSave(userId, ws, projectKey, task, (error) => {
		if (submitted.current) handleSaveError(submitted.current, error, () => setStale(true));
	});
	const mark = useTaskMark(userId, ws, task);
	const form = useAppForm({
		...formOptions({
			defaultValues: { title: task.title, description: task.description },
			validators: formValidators(taskFormSchema),
		}),
		// Optimistic (decision 0305): the task shows the text at once, so no toast says it was saved.
		onSubmit: ({ value, formApi }) => {
			submitted.current = formApi;
			save(value);
		},
	});
	return (
		<form.AppForm>
			<Form className="flex flex-col gap-4" data-testid="task-form">
				{stale ? (
					<StaleVersionAlert
						onReload={() =>
							queryClient.refetchQueries({ queryKey: tasklineKeys.task(userId, ws, task.ref), type: "active" })
						}
					/>
				) : null}
				<form.AppField name="title">
					{(field) => (
						<field.TextField label={m.taskline_field_title()} maxLength={TASK_TITLE_MAX} autoComplete="off" />
					)}
				</form.AppField>
				<form.AppField name="description">
					{(field) => <field.RichTextField label={m.taskline_field_description()} optional />}
				</form.AppField>
				<div className="flex items-center gap-2">
					<form.SubmitButton pendingLabel={m.crud_saving()}>{m.crud_save()}</form.SubmitButton>
					<WriteMark mark={mark} />
				</div>
			</Form>
		</form.AppForm>
	);
}
