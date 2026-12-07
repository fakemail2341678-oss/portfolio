import { formOptions } from "@tanstack/react-form";
import { z } from "zod";
import { useCrudForm } from "@/components/crud/use-crud-form";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, useAppForm } from "@/components/forms";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { PROJECT_HEALTH } from "../../labels";
import { tasklineMutations } from "../../queries";
import { PROJECT_HEALTHS, type ProjectHealth } from "../../types";

const formSchema = z.object({
	health: z.enum(PROJECT_HEALTHS),
	body: z.string(),
});

/**
 * "Post an update" (loaded on click): how the project is doing, which also sets its health, and
 * what to say about it. It waits for the server (decision 0325): the list shows the update's
 * HTML as the server sanitized it, which the browser can't make (as a comment, 0324).
 */
export default function ProjectUpdateDialog({
	ws,
	projectKey,
	userId,
	health,
	onClose,
}: {
	ws: string;
	projectKey: string;
	userId: string;
	health: ProjectHealth | null;
	onClose: () => void;
}) {
	const crud = useCrudForm({
		toInput: (value: z.infer<typeof formSchema>) => ({ ws, key: projectKey, health: value.health, body: value.body }),
		create: tasklineMutations.postProjectUpdate(),
		invalidate: [tasklineKeys.user(userId)],
		onSaved: onClose,
		messages: { created: () => m.taskline_update_posted() },
	});
	const form = useAppForm({
		...formOptions({
			defaultValues: { health: health ?? ("on_track" as ProjectHealth), body: "" },
			validators: formValidators(formSchema),
		}),
		...crud.formProps,
	});
	return (
		<form.AppForm>
			<FormDialog
				title={m.taskline_update_new()}
				description={m.taskline_update_new_description()}
				submitLabel={m.taskline_update_post()}
				onClose={onClose}
				data-testid="project-update-dialog"
			>
				<form.AppField name="health">
					{(field) => (
						<field.SelectField
							label={m.taskline_project_health()}
							options={PROJECT_HEALTHS.map((each) => ({ value: each, label: PROJECT_HEALTH[each].label() }))}
						/>
					)}
				</form.AppField>
				<form.AppField name="body">{(field) => <field.RichTextField label={m.taskline_update_body()} />}</form.AppField>
			</FormDialog>
		</form.AppForm>
	);
}
