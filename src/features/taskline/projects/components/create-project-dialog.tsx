import { formOptions } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { useCrudForm } from "@/components/crud/use-crud-form";
import { FormDialog } from "@/components/dialogs/form-dialog";
import { formValidators, useAppForm } from "@/components/forms";
import { formatNumber } from "@/lib/i18n/intl";
import { isoDate, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { TASKLINE_COLOR_LABELS } from "../../lib/colors";
import { tasklineLinks } from "../../links";
import { tasklineMutations, templatesQueryOptions } from "../../queries";
import { type CreateProjectInput, PROJECT_NAME_MAX, projectKey, suggestKey } from "../../schema";
import {
	PROJECT_VISIBILITIES,
	type ProjectDetail,
	type ProjectVisibility,
	SANDBOX_SEGMENT,
	TASKLINE_COLORS,
	type TasklineColor,
} from "../../types";

const formSchema = z.object({
	name: required({ max: PROJECT_NAME_MAX }),
	key: projectKey(),
	visibility: z.enum(PROJECT_VISIBILITIES),
	color: z.enum(TASKLINE_COLORS),
	template: z.string(),
	// Empty: the server takes today in the workspace's time zone (this browser's may be another day).
	startOn: z.union([z.literal(""), isoDate()]),
});
type CreateProjectValues = z.infer<typeof formSchema>;

/**
 * "New project" (loaded on click, decision 0168): a name, the key its tasks are
 * numbered with (suggested from the name until typed), who sees it (team workspaces
 * only) and a colour. It opens with the workspace's default statuses, its creator as
 * lead; then the new project opens. Or it starts from a template (Task 57): its
 * statuses, fields, rules, milestones and sample tasks, their days counted from the start.
 * It waits for the server (decision 0325): the project's page, which opens next, is what the
 * server builds from the template.
 */
export default function CreateProjectDialog({
	ws,
	userId,
	onClose,
}: {
	ws: string;
	userId: string;
	onClose: () => void;
}) {
	const navigate = useNavigate();
	const team = ws !== SANDBOX_SEGMENT;
	// No update, so the saved answer is the new project (TItem and TUpdated are never).
	const crud = useCrudForm<CreateProjectValues, CreateProjectInput, never, ProjectDetail, never>({
		toInput: (value) => ({
			ws,
			name: value.name.trim(),
			key: value.key.trim().toUpperCase(),
			color: value.color,
			...(value.template ? { template: value.template, ...(value.startOn ? { startOn: value.startOn } : {}) } : {}),
			...(team ? { visibility: value.visibility } : {}),
		}),
		create: tasklineMutations.createProject(),
		invalidate: [tasklineKeys.user(userId)],
		onSaved: (project) => {
			onClose();
			return navigate(tasklineLinks.project(ws, project.key));
		},
	});
	// useQuery: the dialog mounts when it opens (a click, or the palette's ?create=1); the picker fills when the templates arrive.
	const { data: templates = [] } = useQuery(templatesQueryOptions(userId, ws));
	const form = useAppForm({
		...formOptions({
			defaultValues: {
				name: "",
				key: "",
				visibility: "team" as ProjectVisibility,
				color: "teal" as TasklineColor,
				template: "",
				startOn: "",
			},
			validators: formValidators(formSchema),
		}),
		...crud.formProps,
	});
	return (
		<form.AppForm>
			<FormDialog
				title={m.taskline_project_new()}
				description={m.taskline_project_new_description()}
				submitLabel={m.taskline_project_create()}
				onClose={onClose}
				data-testid="create-project-dialog"
			>
				<form.AppField
					name="name"
					listeners={{
						// Suggest a key while the key field is still untouched.
						onChange: ({ value, fieldApi }) => {
							if (!fieldApi.form.getFieldMeta("key")?.isDirty)
								fieldApi.form.setFieldValue("key", suggestKey(value), { dontUpdateMeta: true });
						},
					}}
				>
					{(field) => (
						<field.TextField label={m.taskline_project_name()} maxLength={PROJECT_NAME_MAX} autoComplete="off" />
					)}
				</form.AppField>
				<form.AppField name="key">
					{(field) => (
						<field.TextField
							label={m.taskline_project_key()}
							description={m.taskline_project_key_hint()}
							maxLength={6}
							autoComplete="off"
						/>
					)}
				</form.AppField>
				{team ? (
					<form.AppField name="visibility">
						{(field) => (
							<field.SelectField
								label={m.taskline_project_visibility()}
								options={[
									{ value: "team", label: m.taskline_visibility_team_long() },
									{ value: "private", label: m.taskline_visibility_private_long() },
								]}
							/>
						)}
					</form.AppField>
				) : null}
				<form.AppField name="template">
					{(field) => (
						<field.SelectField
							label={m.taskline_template_field()}
							options={[
								{ value: "", label: m.taskline_template_blank() },
								...templates.map((template) => ({ value: template.id, label: template.name })),
							]}
						/>
					)}
				</form.AppField>
				<form.Subscribe selector={(state) => state.values.template}>
					{(chosen) => {
						const template = templates.find((each) => each.id === chosen);
						return template ? (
							<>
								<p className="text-caption text-muted-foreground" data-testid="template-summary">
									{template.description}{" "}
									{m.taskline_template_holds({
										statuses: formatNumber(template.counts.statuses),
										tasks: formatNumber(template.counts.tasks),
									})}
								</p>
								<form.AppField name="startOn">
									{(field) => (
										<field.DateField
											label={m.taskline_template_start()}
											description={m.taskline_template_start_hint()}
										/>
									)}
								</form.AppField>
							</>
						) : null;
					}}
				</form.Subscribe>
				<form.AppField name="color">
					{(field) => (
						<field.SelectField
							label={m.taskline_project_color()}
							options={TASKLINE_COLORS.map((color) => ({ value: color, label: TASKLINE_COLOR_LABELS[color]() }))}
						/>
					)}
				</form.AppField>
			</FormDialog>
		</form.AppForm>
	);
}
