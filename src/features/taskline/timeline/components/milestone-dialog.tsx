import { formOptions } from "@tanstack/react-form";
import { z } from "zod";
import { CrudFormReturned } from "@/components/crud/use-crud-form";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, handleSaveError, useAppForm } from "@/components/forms";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { isoDate, optionalText, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { MILESTONE_DESCRIPTION_MAX, MILESTONE_NAME_MAX } from "../../schema";
import type { Milestone } from "../../types";
import type { MilestoneValues } from "../hooks/use-milestone-writes";

/**
 * A milestone's name, day and description (loaded when opened, 0168); the server checks
 * them again. The save shows at once and the dialog closes; if the server refuses it, the
 * dialog opens again with what was typed and why (`returned`, decision 0324).
 */

const milestoneFormSchema = z.object({
	name: required({ max: MILESTONE_NAME_MAX }),
	dueOn: z.union([z.literal(""), isoDate()]),
	description: optionalText({ max: MILESTONE_DESCRIPTION_MAX }),
});

export default function MilestoneFormDialog({
	milestone,
	returned,
	onSubmit,
	onClose,
}: {
	/** The milestone to edit; none: a new one. */
	milestone: Milestone | null;
	returned?: RefusedSave<MilestoneValues> | undefined;
	onSubmit: (values: MilestoneValues) => void;
	onClose: () => void;
}) {
	const form = useAppForm({
		...formOptions({
			defaultValues: returned?.values ?? {
				name: milestone?.name ?? "",
				dueOn: milestone?.dueOn ?? "",
				description: milestone?.description ?? "",
			},
			validators: formValidators(milestoneFormSchema),
		}),
		onSubmit: ({ value, formApi }) => {
			try {
				onSubmit(value);
				formApi.reset(value);
				onClose();
			} catch (error) {
				handleSaveError(formApi, error);
			}
		},
	});
	return (
		<form.AppForm>
			<FormDialog
				title={milestone ? m.taskline_milestone_edit_title({ name: milestone.name }) : m.taskline_milestone_new()}
				description={m.taskline_milestone_dialog_description()}
				submitLabel={milestone ? m.crud_save() : m.taskline_milestone_create()}
				onClose={onClose}
				data-testid="milestone-dialog"
			>
				<form.AppField name="name">
					{(field) => (
						<field.TextField label={m.taskline_milestone_name()} maxLength={MILESTONE_NAME_MAX} autoComplete="off" />
					)}
				</form.AppField>
				<form.AppField name="dueOn">
					{(field) => <field.DateField label={m.taskline_field_due()} optional />}
				</form.AppField>
				<form.AppField name="description">
					{(field) => (
						<field.TextareaField
							label={m.taskline_field_description()}
							maxLength={MILESTONE_DESCRIPTION_MAX}
							optional
						/>
					)}
				</form.AppField>
			</FormDialog>
			<CrudFormReturned crud={{ returned: returned && { error: returned.error, onStale: () => {} }, reloads: 0 }} />
		</form.AppForm>
	);
}
