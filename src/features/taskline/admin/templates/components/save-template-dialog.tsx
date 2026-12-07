import { formOptions } from "@tanstack/react-form";
import { z } from "zod";
import { useCrudForm } from "@/components/crud/use-crud-form";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, useAppForm } from "@/components/forms";
import { formatNumber } from "@/lib/i18n/intl";
import { optionalText, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { TEMPLATE_DESCRIPTION_MAX, TEMPLATE_NAME_MAX } from "../../../lib/template-definition";
import { tasklineAdminAllKeys } from "../../keys";
import { tasklineAdminMutations } from "../../queries";

const formSchema = z.object({
	name: required({ max: TEMPLATE_NAME_MAX }),
	description: optionalText({ max: TEMPLATE_DESCRIPTION_MAX }),
	tasks: z.boolean(),
});

/** "Save as template" (loaded on click): a new template from this project, its tasks too if asked. */
export default function SaveTemplateDialog({
	projectId,
	projectName,
	onClose,
}: {
	projectId: string;
	projectName: string;
	onClose: () => void;
}) {
	const crud = useCrudForm({
		toInput: (value: z.input<typeof formSchema>) => ({
			projectId,
			name: value.name.trim(),
			description: value.description.trim(),
			tasks: value.tasks,
		}),
		create: tasklineAdminMutations.saveProjectAsTemplate(),
		invalidate: tasklineAdminAllKeys,
		messages: {
			created: (_, saved) =>
				saved.leftOut > 0
					? m.taskline_template_saved_left_out({ name: saved.name, count: formatNumber(saved.leftOut) })
					: m.taskline_template_saved({ name: saved.name }),
		},
		onSaved: onClose,
	});
	const form = useAppForm({
		...formOptions({
			defaultValues: { name: projectName, description: "", tasks: false },
			validators: formValidators(formSchema),
		}),
		...crud.formProps,
	});
	return (
		<form.AppForm>
			<FormDialog
				title={m.taskline_template_save()}
				description={m.taskline_template_save_description()}
				submitLabel={m.crud_save()}
				onClose={onClose}
				data-testid="save-template-dialog"
			>
				<form.AppField name="name">
					{(field) => (
						<field.TextField label={m.taskline_template_name()} maxLength={TEMPLATE_NAME_MAX} autoComplete="off" />
					)}
				</form.AppField>
				<form.AppField name="description">
					{(field) => (
						<field.TextareaField
							label={m.taskline_template_description()}
							maxLength={TEMPLATE_DESCRIPTION_MAX}
							optional
						/>
					)}
				</form.AppField>
				<form.AppField name="tasks">
					{(field) => (
						<field.CheckboxField
							label={m.taskline_template_save_tasks()}
							description={m.taskline_template_save_tasks_hint()}
						/>
					)}
				</form.AppField>
			</FormDialog>
		</form.AppForm>
	);
}
