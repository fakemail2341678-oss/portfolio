import { type AnyFormApi, formOptions } from "@tanstack/react-form";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { ArchiveIcon, ArchiveRestoreIcon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { formValidators, handleSaveError, StaleVersionAlert, useAppForm } from "@/components/forms";
import { Form, FormErrorSummary } from "@/components/forms/form-components";
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { updateRows } from "@/lib/crud/collection";
import { isoDate, optionalText, required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { TASKLINE_COLOR_LABELS } from "../../lib/colors";
import { projectDetailRows } from "../../projects/collection";
import { projectTasksQueryOptions, tasklineMutations } from "../../queries";
import { PROJECT_DESCRIPTION_MAX, PROJECT_NAME_MAX } from "../../schema";
import {
	PROJECT_HEALTHS,
	PROJECT_STATUSES,
	PROJECT_VISIBILITIES,
	type ProjectDetail,
	type ProjectHealth,
	type ProjectStatus,
	SANDBOX_SEGMENT,
	TASKLINE_COLORS,
} from "../../types";

const route = getRouteApi("/_taskline/app/taskline/_shell/$ws/p/$key/settings/general");

const STATUS_LABELS: Record<Exclude<ProjectStatus, "archived">, () => string> = {
	active: m.taskline_project_status_active,
	paused: m.taskline_project_status_paused,
	completed: m.taskline_project_status_completed,
};

const HEALTH_LABELS: Record<ProjectHealth, () => string> = {
	on_track: m.taskline_health_on_track,
	at_risk: m.taskline_health_at_risk,
	off_track: m.taskline_health_off_track,
};

const projectFormSchema = z.object({
	name: required({ max: PROJECT_NAME_MAX }),
	description: optionalText({ max: PROJECT_DESCRIPTION_MAX }),
	color: z.enum(TASKLINE_COLORS),
	visibility: z.enum(PROJECT_VISIBILITIES),
	startOn: z.union([z.literal(""), isoDate()]),
	targetOn: z.union([z.literal(""), isoDate()]),
	doneColumnDays: z.number().int().min(1).max(365).optional(),
	/** Task 52: sprints and the backlog, and what tasks are estimated in. */
	sprints: z.boolean(),
	estimation: z.enum(["points", "time"]),
	/** Task 53: the Time tab, a task's time and timer. */
	time: z.boolean(),
	/** Task 54: a blocked task can't be completed. */
	blockCompletionWhileBlocked: z.boolean(),
});
type ProjectFormValues = z.infer<typeof projectFormSchema>;

const toValues = (project: ProjectDetail): ProjectFormValues => ({
	name: project.name,
	description: project.description,
	color: project.color,
	visibility: project.visibility,
	startOn: project.startOn ?? "",
	targetOn: project.targetOn ?? "",
	doneColumnDays: project.settings.doneColumnDays ?? undefined,
	sprints: project.settings.sprints,
	estimation: project.settings.estimation,
	time: project.settings.time,
	blockCompletionWhileBlocked: project.settings.blockCompletionWhileBlocked,
});

/**
 * General: the project form (saved against its version), its state and health, and the archive.
 * Each shows at once through the project's one-row collection (decision 0325): the frame's name
 * and colour, the state's selects, the archive's note, with Undo for archiving.
 */
export function GeneralSettings() {
	const { session } = route.useRouteContext();
	const { ws, key } = route.useParams();
	const userId = session.user.id;
	const { data } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
	const [project = data.project] = useLiveRows(useCrudCollection(projectDetailRows(userId, ws, key)), [data.project]);
	return (
		<div className="flex flex-col gap-8" data-testid="settings-general">
			{/* Keyed by the server's version: a saved form starts again from what the server kept. */}
			<ProjectForm key={`${data.project.id}@${data.project.version}`} project={data.project} userId={userId} ws={ws} />
			<ProjectState project={project} userId={userId} ws={ws} />
		</div>
	);
}

function ProjectForm({ project, userId, ws }: { project: ProjectDetail; userId: string; ws: string }) {
	const queryClient = useQueryClient();
	const [stale, setStale] = useState(false);
	const rows = useCrudCollection(projectDetailRows(userId, ws, project.key));
	// The form's fields show at once in the frame; the description waits for the server's sanitized HTML.
	const save = useCrudMutation(tasklineMutations.updateProject(), {
		invalidate: [tasklineKeys.user(userId)],
		optimistic: (input) =>
			updateRows(rows, [project.id], (row) => {
				row.name = input.name;
				if (input.color) row.color = input.color;
				if (input.visibility) row.visibility = input.visibility;
				row.startOn = input.startOn ?? null;
				row.targetOn = input.targetOn ?? null;
				row.settings = { ...row.settings, ...input.settings };
			}),
		// Refused: the form is still here, with what was typed; the errors go on its fields.
		onFailure: (error) => {
			if (submitted.current) handleSaveError(submitted.current, error, () => setStale(true));
		},
	});
	const submitted = useRef<AnyFormApi | null>(null);
	const mark = useRowMarks(rows);
	const form = useAppForm({
		...formOptions({ defaultValues: toValues(project), validators: formValidators(projectFormSchema) }),
		onSubmit: ({ value, formApi }) => {
			submitted.current = formApi;
			save.mutate({
				ws,
				key: project.key,
				version: project.version,
				name: value.name,
				description: value.description,
				color: value.color,
				visibility: value.visibility,
				startOn: value.startOn || null,
				targetOn: value.targetOn || null,
				settings: {
					doneColumnDays: value.doneColumnDays ?? null,
					sprints: value.sprints,
					estimation: value.estimation,
					time: value.time,
					blockCompletionWhileBlocked: value.blockCompletionWhileBlocked,
				},
			});
		},
	});
	return (
		<form.AppForm>
			<Form className="flex max-w-3xl flex-col gap-6" data-testid="project-form">
				{stale ? (
					<StaleVersionAlert
						onReload={() =>
							queryClient.refetchQueries({ queryKey: tasklineKeys.project(userId, ws, project.key), type: "active" })
						}
					/>
				) : null}
				<WriteMark mark={mark(project)} />
				<FormErrorSummary />
				<FormSection title={m.taskline_settings_general()} description={m.taskline_settings_general_description()}>
					<form.AppField name="name">
						{(field) => <field.TextField label={m.taskline_project_name()} maxLength={PROJECT_NAME_MAX} />}
					</form.AppField>
					<form.AppField name="description">
						{(field) => <field.RichTextField label={m.taskline_field_description()} optional />}
					</form.AppField>
					<form.AppField name="color">
						{(field) => (
							<field.SelectField
								label={m.taskline_project_color()}
								options={TASKLINE_COLORS.map((color) => ({ value: color, label: TASKLINE_COLOR_LABELS[color]() }))}
							/>
						)}
					</form.AppField>
					{ws === SANDBOX_SEGMENT ? null : (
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
					)}
					<div className="grid gap-4 sm:grid-cols-2">
						<form.AppField name="startOn">
							{(field) => <field.DateField label={m.taskline_project_start()} optional />}
						</form.AppField>
						<form.AppField name="targetOn">
							{(field) => <field.DateField label={m.taskline_project_target()} optional />}
						</form.AppField>
					</div>
					<form.AppField name="doneColumnDays">
						{(field) => (
							<field.NumberField
								label={m.taskline_project_done_days()}
								description={m.taskline_project_done_days_hint()}
								optional
								integer
							/>
						)}
					</form.AppField>
				</FormSection>
				<FormSection title={m.taskline_settings_sprints()} description={m.taskline_settings_sprints_description()}>
					<form.AppField name="sprints">
						{(field) => (
							<field.SwitchField
								label={m.taskline_settings_sprints_on()}
								description={m.taskline_settings_sprints_on_hint()}
							/>
						)}
					</form.AppField>
					<form.AppField name="estimation">
						{(field) => (
							<field.SelectField
								label={m.taskline_settings_estimation()}
								description={m.taskline_settings_estimation_hint()}
								options={[
									{ value: "points", label: m.taskline_settings_estimation_points() },
									{ value: "time", label: m.taskline_settings_estimation_time() },
								]}
							/>
						)}
					</form.AppField>
				</FormSection>
				<FormSection title={m.taskline_settings_time()} description={m.taskline_settings_time_description()}>
					<form.AppField name="time">
						{(field) => (
							<field.SwitchField
								label={m.taskline_settings_time_on()}
								description={m.taskline_settings_time_on_hint()}
							/>
						)}
					</form.AppField>
				</FormSection>
				<FormSection
					title={m.taskline_settings_dependencies()}
					description={m.taskline_settings_dependencies_description()}
				>
					<form.AppField name="blockCompletionWhileBlocked">
						{(field) => (
							<field.SwitchField
								label={m.taskline_settings_block_completion()}
								description={m.taskline_settings_block_completion_hint()}
							/>
						)}
					</form.AppField>
				</FormSection>
				<StickyFormBar submitLabel={m.crud_save()} pendingLabel={m.crud_saving()} />
			</Form>
		</form.AppForm>
	);
}

/**
 * State and health (last write wins), and archiving: read-only for everyone until restored.
 * Each shows at once (decision 0325); archiving has Undo in place of a confirm.
 */
function ProjectState({ project, userId, ws }: { project: ProjectDetail; userId: string; ws: string }) {
	const rows = useCrudCollection(projectDetailRows(userId, ws, project.key));
	const invalidate = [tasklineKeys.user(userId)];
	const state = useCrudMutation(tasklineMutations.setProjectState(), {
		invalidate,
		optimistic: ({ status, health }) =>
			updateRows(rows, [project.id], (row) => {
				if (status !== undefined) row.status = status;
				if (health !== undefined) row.health = health;
			}),
	});
	const setArchived = (archived: boolean) =>
		updateRows(rows, [project.id], (row) => {
			row.archived = archived;
		});
	const archive = useCrudMutation(tasklineMutations.setArchived(), {
		invalidate,
		optimistic: () => setArchived(true),
		undo: () => m.taskline_archived_project(),
	});
	const restore = useCrudMutation(tasklineMutations.setArchived(), {
		invalidate,
		optimistic: () => setArchived(false),
	});
	const id = useId();
	const toggleArchive = () =>
		(project.archived ? restore : archive).mutate({ ws, key: project.key, archived: !project.archived });
	return (
		<FormSection title={m.taskline_settings_state()} description={m.taskline_settings_state_description()}>
			<div className="grid max-w-xl gap-4 sm:grid-cols-2" data-testid="project-state">
				<div className="flex flex-col gap-1.5 text-body">
					<label htmlFor={`${id}-status`} className="font-medium">
						{m.taskline_project_status()}
					</label>
					<NativeSelect
						id={`${id}-status`}
						value={project.archived ? "" : project.status}
						disabled={project.archived}
						onChange={(event) =>
							state.mutate({
								ws,
								key: project.key,
								status: event.target.value as Exclude<ProjectStatus, "archived">,
							})
						}
					>
						{project.archived ? <option value="">{m.taskline_project_archived()}</option> : null}
						{PROJECT_STATUSES.filter((status) => status !== "archived").map((status) => (
							<option key={status} value={status}>
								{STATUS_LABELS[status as Exclude<ProjectStatus, "archived">]()}
							</option>
						))}
					</NativeSelect>
				</div>
				<div className="flex flex-col gap-1.5 text-body">
					<label htmlFor={`${id}-health`} className="font-medium">
						{m.taskline_project_health()}
					</label>
					<NativeSelect
						id={`${id}-health`}
						value={project.health ?? ""}
						disabled={project.archived}
						onChange={(event) =>
							state.mutate({ ws, key: project.key, health: (event.target.value || null) as ProjectHealth | null })
						}
					>
						<option value="">{m.taskline_health_none()}</option>
						{PROJECT_HEALTHS.map((health) => (
							<option key={health} value={health}>
								{HEALTH_LABELS[health]()}
							</option>
						))}
					</NativeSelect>
				</div>
			</div>
			<div className="flex flex-col items-start gap-2 border-t pt-4">
				<p className="text-muted-foreground text-sm">
					{project.archived ? m.taskline_archived_explainer() : m.taskline_archive_explainer()}
				</p>
				<Button variant="outline" onClick={toggleArchive} data-testid="project-archive">
					{project.archived ? <ArchiveRestoreIcon aria-hidden /> : <ArchiveIcon aria-hidden />}
					{project.archived ? m.taskline_restore_project() : m.taskline_archive()}
				</Button>
			</div>
		</FormSection>
	);
}
