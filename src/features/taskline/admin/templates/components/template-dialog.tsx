import { formOptions } from "@tanstack/react-form";
import { useId, useState } from "react";
import { z } from "zod";
import { useCrudForm } from "@/components/crud/use-crud-form";
import { FormSheet } from "@/components/dialogs/form-dialog";
import { formValidators, useAppForm } from "@/components/forms";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { optionalText, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import {
	parseTemplateJson,
	TEMPLATE_DESCRIPTION_MAX,
	TEMPLATE_NAME_MAX,
	templateDefinition,
	templateFile,
} from "../../../lib/template-definition";
import { tasklineAdminAllKeys, tasklineAdminKeys } from "../../keys";
import { tasklineAdminMutations } from "../../queries";
import type { AdminCreateTemplateInput, AdminTemplate } from "../../schema";

/** What the dialog opens for. */
export type TemplateDialogStart =
	| { mode: "new" }
	| { mode: "import" }
	| { mode: "copy"; template: AdminTemplate }
	| { mode: "edit"; template: AdminTemplate };

/** The smallest template that's valid, to write from. */
const blank = () => ({
	statuses: [
		{
			id: "00000000-0000-4000-8000-000000000001",
			name: m.taskline_status_todo(),
			category: "unstarted",
			color: "blue",
		},
		{
			id: "00000000-0000-4000-8000-000000000002",
			name: m.taskline_status_done(),
			category: "completed",
			color: "green",
		},
	],
	settings: {},
});

/** A template's file is at most this big (two hundred tasks with long descriptions fit). */
const FILE_BYTES_MAX = 2_000_000;

const pretty = (value: unknown) => JSON.stringify(value, null, 2);

const formSchema = z.object({
	name: required({ max: TEMPLATE_NAME_MAX }),
	description: optionalText({ max: TEMPLATE_DESCRIPTION_MAX }),
	definition: z.string().superRefine((text, context) => {
		const parsed = parseTemplateJson(templateDefinition, text);
		if (!parsed.ok) context.addIssue({ code: "custom", message: parsed.message });
	}),
});
type Values = z.input<typeof formSchema>;

/**
 * A template's form (loaded on click): a name, a description and the definition as JSON,
 * checked as it's typed with the schema the server uses. "Import" reads a template's file
 * into the same form, so what's in it can be seen before it's saved.
 */
export default function TemplateDialog({ start, onClose }: { start: TemplateDialogStart; onClose: () => void }) {
	const crud = useCrudForm({
		// A built-in is copied, never edited: an edit's version is the template's own.
		item: start.mode === "edit" ? { id: start.template.id, updatedAt: String(start.template.version) } : undefined,
		toInput: (value: Values): AdminCreateTemplateInput => ({
			name: value.name.trim(),
			description: value.description.trim(),
			// The form's validator has parsed it: a definition that doesn't never gets here.
			definition: templateDefinition.parse(JSON.parse(value.definition)),
		}),
		create: tasklineAdminMutations.createTemplate(),
		update: tasklineAdminMutations.updateTemplate(),
		invalidate: tasklineAdminAllKeys,
		reload: tasklineAdminKeys.templates(),
		onSaved: onClose,
	});
	const fileId = useId();
	const [fileError, setFileError] = useState<string | null>(null);
	const template = start.mode === "copy" || start.mode === "edit" ? start.template : null;
	const form = useAppForm({
		...formOptions({
			defaultValues: {
				name:
					start.mode === "copy"
						? m.taskline_template_copy_name({ name: template?.name ?? "" })
						: (template?.name ?? ""),
				description: template?.description ?? "",
				definition: pretty(template?.definition ?? blank()),
			},
			validators: formValidators(formSchema),
		}),
		...crud.formProps,
	});
	const readFile = async (file: File | undefined) => {
		if (!file) return;
		if (file.size > FILE_BYTES_MAX) {
			setFileError(m.taskline_template_error_invalid());
			return;
		}
		const parsed = parseTemplateJson(templateFile, await file.text());
		setFileError(parsed.ok ? null : parsed.message);
		if (!parsed.ok) return;
		form.setFieldValue("name", parsed.value.name);
		form.setFieldValue("description", parsed.value.description);
		form.setFieldValue("definition", pretty(parsed.value.definition));
	};
	return (
		<form.AppForm>
			<FormSheet
				title={
					start.mode === "edit"
						? m.taskline_template_edit_named({ name: start.template.name })
						: start.mode === "import"
							? m.taskline_template_import()
							: m.taskline_template_new()
				}
				description={m.taskline_template_dialog_description()}
				submitLabel={m.crud_save()}
				onClose={onClose}
				stale={crud.stale}
				data-testid="template-dialog"
			>
				{start.mode === "import" ? (
					<div className="flex flex-col gap-2">
						<Label htmlFor={fileId}>{m.taskline_template_file()}</Label>
						<Input
							id={fileId}
							type="file"
							accept=".json,application/json"
							onChange={(event) => void readFile(event.target.files?.[0])}
							data-testid="template-file"
						/>
						{fileError ? (
							<p role="alert" className="text-caption text-destructive" data-testid="template-file-error">
								{fileError}
							</p>
						) : null}
					</div>
				) : null}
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
				<form.AppField name="definition">
					{(field) => (
						<field.TextareaField
							label={m.taskline_template_definition()}
							description={m.taskline_template_definition_hint()}
							rows={18}
						/>
					)}
				</form.AppField>
			</FormSheet>
		</form.AppForm>
	);
}
