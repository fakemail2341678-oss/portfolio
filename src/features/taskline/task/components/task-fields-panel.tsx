import { TagIcon } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { m } from "@/paraglide/messages";
import { RepeatField } from "../../automations/components/repeat-field";
import { endPosition } from "../../board/lib/moves";
import { TaskFieldEditors } from "../../custom-fields/components/task-field-editor";
import { PRIORITY_LABELS, TYPE_LABELS } from "../../labels";
import {
	POINTS_MAX,
	type ProjectTasks,
	TASK_PRIORITIES,
	type TaskDetail,
	type TaskPriority,
	type TaskType,
} from "../../types";
import type { useTaskWrites } from "../hooks/use-task-writes";
import { assignableMembers, dateOf, pointsOf, toggledLabels, typesOffered } from "../lib/fields";
import { EstimateField } from "./estimate-field";
import { LabelChip, StatusName } from "./task-badge";

/** The fields: each change saves at once (last write wins, and it's in the history). */
export function TaskFieldsPanel({
	task,
	project,
	userId,
	ws,
	editable,
	writes,
	heading: Heading,
}: {
	task: TaskDetail;
	project: ProjectTasks;
	userId: string;
	ws: string;
	editable: boolean;
	writes: ReturnType<typeof useTaskWrites>;
	heading: "h2" | "h3";
}) {
	const id = useId();
	// S, A and P: straight to the fields changed most, past the title, description and tabs.
	const focusField = (name: string) => () => document.getElementById(`${id}-${name}`)?.focus();
	useShortcuts(
		m.taskline_shortcuts_group_task(),
		[
			{ keys: "S", name: m.taskline_shortcut_status(), run: focusField("status") },
			{ keys: "A", name: m.taskline_shortcut_assignee(), run: focusField("assignee") },
			{ keys: "P", name: m.taskline_shortcut_priority(), run: focusField("priority") },
		],
		{ enabled: editable },
	);
	const status = project.statuses.find((each) => each.id === task.statusId);
	const reporter = project.members.find((member) => member.id === task.reporterId);
	const labels = project.labels.filter((label) => task.labelIds.includes(label.id));
	const toggleLabel = (labelId: string, on: boolean) =>
		writes.patch({ labelIds: toggledLabels(task.labelIds, labelId, on) });
	const row = "flex flex-col gap-1.5";
	const label = "text-caption font-medium text-muted-foreground";
	return (
		<aside
			aria-labelledby={`${id}-fields`}
			// Two to a row below lg; from lg the second column of the task's grid.
			className="grid grid-cols-2 gap-4 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:border-s lg:ps-6"
			data-testid="task-fields"
		>
			<Heading id={`${id}-fields`} className="sr-only">
				{m.taskline_fields()}
			</Heading>
			<div className={row}>
				<label htmlFor={`${id}-status`} className={label}>
					{m.taskline_field_status()}
				</label>
				{editable ? (
					<NativeSelect
						id={`${id}-status`}
						value={task.statusId}
						onChange={(event) => {
							const statusId = event.target.value;
							const siblings = project.tasks.filter((each) => each.statusId === statusId && each.id !== task.id);
							writes.move(statusId, endPosition(siblings));
						}}
						data-testid="task-status"
					>
						{project.statuses.map((each) => (
							<option key={each.id} value={each.id}>
								{each.name}
							</option>
						))}
					</NativeSelect>
				) : status ? (
					<StatusName status={status} className="text-body" />
				) : null}
			</div>
			<div className={row}>
				<label htmlFor={`${id}-assignee`} className={label}>
					{m.taskline_field_assignee()}
				</label>
				<NativeSelect
					id={`${id}-assignee`}
					value={task.assigneeId ?? ""}
					disabled={!editable}
					onChange={(event) => writes.patch({ assigneeId: event.target.value || null })}
					data-testid="task-assignee"
				>
					<option value="">{m.taskline_unassigned()}</option>
					{assignableMembers(project.members, task.assigneeId).map((member) => (
						<option key={member.id} value={member.id}>
							{member.name}
						</option>
					))}
				</NativeSelect>
			</div>
			<div className={row}>
				<label htmlFor={`${id}-priority`} className={label}>
					{m.taskline_field_priority()}
				</label>
				<NativeSelect
					id={`${id}-priority`}
					value={String(task.priority)}
					disabled={!editable}
					onChange={(event) => writes.patch({ priority: Number(event.target.value) as TaskPriority })}
					data-testid="task-priority"
				>
					{[...TASK_PRIORITIES].reverse().map((priority) => (
						<option key={priority} value={priority}>
							{PRIORITY_LABELS[priority]()}
						</option>
					))}
				</NativeSelect>
			</div>
			<div className={row}>
				<label htmlFor={`${id}-type`} className={label}>
					{m.taskline_field_type()}
				</label>
				<NativeSelect
					id={`${id}-type`}
					value={task.type}
					disabled={!editable}
					onChange={(event) => writes.patch({ type: event.target.value as TaskType })}
					data-testid="task-type"
				>
					{typesOffered(task.type, project.taskTypes).map((type) => (
						<option key={type} value={type}>
							{TYPE_LABELS[type]()}
						</option>
					))}
				</NativeSelect>
			</div>
			{project.project.settings.sprints ? (
				<>
					<div className={row}>
						<label htmlFor={`${id}-sprint`} className={label}>
							{m.taskline_field_sprint()}
						</label>
						<NativeSelect
							id={`${id}-sprint`}
							value={task.sprintId ?? ""}
							disabled={!editable}
							onChange={(event) => writes.patch({ sprintId: event.target.value || null })}
							data-testid="task-sprint"
						>
							<option value="">{m.taskline_backlog_section()}</option>
							{/* A completed sprint isn't offered, but a task done in one still says so. */}
							{task.sprintId && !project.sprints.some((sprint) => sprint.id === task.sprintId) ? (
								<option value={task.sprintId}>{m.taskline_sprint_completed_option()}</option>
							) : null}
							{project.sprints.map((sprint) => (
								<option key={sprint.id} value={sprint.id}>
									{sprint.name}
								</option>
							))}
						</NativeSelect>
					</div>
					{project.project.settings.estimation === "points" ? (
						<div className={row}>
							<label htmlFor={`${id}-points`} className={label}>
								{m.taskline_field_points()}
							</label>
							<Input
								id={`${id}-points`}
								type="number"
								inputMode="numeric"
								min={0}
								max={POINTS_MAX}
								step={1}
								defaultValue={task.points ?? ""}
								key={`points:${task.points ?? ""}`}
								disabled={!editable}
								onBlur={(event) => {
									const points = pointsOf(event.target.value);
									if (points !== undefined && points !== task.points) writes.patch({ points });
								}}
								data-testid="task-points"
							/>
						</div>
					) : null}
				</>
			) : null}
			{project.milestones.length > 0 || task.milestoneId ? (
				<div className={row}>
					<label htmlFor={`${id}-milestone`} className={label}>
						{m.taskline_field_milestone()}
					</label>
					<NativeSelect
						id={`${id}-milestone`}
						value={task.milestoneId ?? ""}
						disabled={!editable}
						onChange={(event) => writes.patch({ milestoneId: event.target.value || null })}
						data-testid="task-milestone"
					>
						<option value="">{m.taskline_milestone_none()}</option>
						{project.milestones.map((milestone) => (
							<option key={milestone.id} value={milestone.id}>
								{milestone.name}
							</option>
						))}
					</NativeSelect>
				</div>
			) : null}
			{project.project.settings.time || project.project.settings.estimation === "time" ? (
				<EstimateField
					task={task}
					editable={editable}
					id={`${id}-estimate`}
					onChange={(estimateMinutes) => writes.patch({ estimateMinutes })}
				/>
			) : null}
			<div className={row}>
				<span className={label}>{m.taskline_field_labels()}</span>
				<div className="flex flex-wrap items-center gap-1.5">
					{labels.map((each) => (
						<LabelChip key={each.id} label={each} />
					))}
					{editable && project.labels.length > 0 ? (
						<DropdownMenu modal={false}>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="sm" className="h-6 px-2" data-testid="task-labels">
									<TagIcon aria-hidden />
									{m.taskline_edit_labels()}
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="start">
								{project.labels.map((each) => (
									<DropdownMenuCheckboxItem
										key={each.id}
										checked={task.labelIds.includes(each.id)}
										onCheckedChange={(checked) => toggleLabel(each.id, checked === true)}
										onSelect={(event) => event.preventDefault()}
									>
										<LabelChip label={each} />
									</DropdownMenuCheckboxItem>
								))}
							</DropdownMenuContent>
						</DropdownMenu>
					) : labels.length === 0 ? (
						<span className="text-body text-muted-foreground">{m.taskline_no_labels()}</span>
					) : null}
				</div>
			</div>
			{(["startOn", "dueOn"] as const).map((field) => (
				<div key={field} className={row}>
					<label htmlFor={`${id}-${field}`} className={label}>
						{field === "startOn" ? m.taskline_field_start() : m.taskline_field_due()}
					</label>
					<Input
						id={`${id}-${field}`}
						type="date"
						defaultValue={task[field] ?? ""}
						key={`${field}:${task[field] ?? ""}`}
						disabled={!editable}
						onChange={(event) => {
							const value = dateOf(event.target.value);
							if (value !== undefined) writes.patch({ [field]: value });
						}}
						data-testid={`task-${field}`}
					/>
				</div>
			))}
			<RepeatField task={task} userId={userId} ws={ws} editable={editable} />
			<TaskFieldEditors
				task={task}
				project={project}
				editable={editable}
				onChange={(fieldId, value) => writes.patch({ fields: { [fieldId]: value } })}
			/>
			{reporter ? (
				<p className="text-caption text-muted-foreground">{m.taskline_reported_by({ name: reporter.name })}</p>
			) : null}
		</aside>
	);
}
