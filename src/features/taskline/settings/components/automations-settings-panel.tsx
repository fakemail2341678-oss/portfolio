import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { deletedMessage, useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { FormSection } from "@/components/page/form-layout";
import { Badge } from "@/components/ui/badge";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import { m } from "@/paraglide/messages";
import { AutomationRuns } from "../../automations/components/automation-runs-list";
import {
	type AutomationEditing,
	AutomationSentence,
	AutomationsEditor,
} from "../../automations/components/automations-editor";
import type { AutomationOptions } from "../../automations/lib/describe";
import { tasklineKeys } from "../../keys";
import { automationPreviewSource } from "../../lib/automation-preview";
import { projectAutomationsQueryOptions, projectTasksQueryOptions, tasklineMutations } from "../../queries";
import { projectAutomationRows } from "../collection";

const route = getRouteApi("/_taskline/app/taskline/_shell/$ws/p/$key/settings/automations");

/**
 * Automations (Task 56): the project's own rules (its lead's: the builder, on and off,
 * delete), the workspace's that run on its tasks too (read-only here: the admin's),
 * and its rules' latest runs. Every change shows at once (the write hook over the project's
 * rules, decision 0325): a refused save opens the builder again, a delete has Undo.
 */
export function AutomationsSettings() {
	const { session } = route.useRouteContext();
	const { ws, key } = route.useParams();
	const userId = session.user.id;
	const { data: project } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
	const { data } = useSuspenseQuery(projectAutomationsQueryOptions(userId, ws, key));
	const rows = useCrudCollection(projectAutomationRows(userId, ws, key));
	const automations = useLiveRows(rows, data.automations);
	const [editing, setEditing] = useState<AutomationEditing>(null);
	const invalidate = [tasklineKeys.user(userId)];
	const said = (error: Error) => toast.error(m.common_toast_failed(), { description: errorMessage(error) });
	const create = useCrudMutation(tasklineMutations.createAutomation(), {
		invalidate,
		optimistic: ({ id, automation }) => {
			if (!id) return;
			insertRows(rows, [
				{
					id,
					projectId: project.project.id,
					...automation,
					version: 1,
					lastRun: null,
					createdAt: new Date().toISOString(),
				},
			]);
		},
		onFailure: (error, { automation }) => setEditing({ automation: null, returned: { values: automation, error } }),
	});
	const update = useCrudMutation(tasklineMutations.updateAutomation(), {
		invalidate,
		optimistic: ({ id, automation }) => updateRows(rows, [id], (row) => Object.assign(row, automation)),
		onFailure: (error, { id, automation }) => {
			const before = rows.get(id);
			if (before) setEditing({ automation: before, returned: { values: automation, error } });
			else said(error);
		},
	});
	const toggle = useCrudMutation(tasklineMutations.toggleAutomation(), {
		invalidate,
		optimistic: ({ id, enabled }) =>
			updateRows(rows, [id], (row) => {
				row.enabled = enabled;
			}),
	});
	const remove = useCrudMutation(tasklineMutations.deleteAutomation(), {
		invalidate,
		optimistic: ({ id }) => deleteRows(rows, [id]),
		undo: ({ id }) => deletedMessage(rows, [id], (automation) => automation.name),
	});
	const now = useMinuteClock(Date.parse(project.readAt));
	const options: AutomationOptions = {
		scope: "project",
		statuses: project.statuses,
		labels: project.labels,
		members: project.members,
		fields: project.fields,
		sprints: project.sprints,
	};
	return (
		<div className="flex flex-col gap-8">
			<FormSection
				title={m.taskline_settings_automations()}
				description={m.taskline_settings_automations_description()}
			>
				<AutomationsEditor
					automations={automations}
					options={options}
					now={now}
					data-testid="project-automations"
					editing={editing}
					onEditing={setEditing}
					writes={{
						create: async (automation) => create.mutate({ ws, key, id: newId(), automation }),
						update: async (input) => update.mutate({ ws, key, ...input }),
						toggle: async (input) => toggle.mutate({ ws, key, ...input }),
						remove: async (id) => remove.mutate({ ws, key, id }),
						preview: automationPreviewSource(userId, ws, key),
						shows: true,
					}}
				/>
				{data.workspace.length > 0 ? (
					<div className="flex flex-col gap-2 border-t pt-4">
						<h3 className="font-medium text-body">{m.taskline_automations_workspace()}</h3>
						<p className="text-muted-foreground text-sm">{m.taskline_automations_workspace_note()}</p>
						<ul className="flex flex-col gap-3">
							{data.workspace.map((automation) => (
								<li key={automation.id} className="flex flex-col gap-1">
									<span className="flex flex-wrap items-center gap-2">
										<span className="font-medium">{automation.name}</span>
										{automation.enabled ? null : <Badge variant="secondary">{m.taskline_automation_off()}</Badge>}
									</span>
									<AutomationSentence automation={automation} options={{ ...options, scope: "workspace" }} />
								</li>
							))}
						</ul>
					</div>
				) : null}
			</FormSection>
			<AutomationRuns runs={data.runs} ws={ws} now={now} heading="h2" />
		</div>
	);
}
