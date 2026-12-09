import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { SavedViewsMenu } from "@/components/data-table/saved-views";
import { SelectFilter } from "@/components/filters/filters";
import { useCloseOverlay } from "@/components/navigation/use-close-overlay";
import { addDays } from "@/lib/i18n/date-only";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { useSavedViews } from "../../hooks/use-saved-views";
import { PRIORITY_LABELS } from "../../labels";
import { filtersOf, hasFilters, matchesFilters } from "../../lib/filters";
import { TaskFilterBar } from "../../projects/components/task-filter-bar";
import { projectTasksQueryOptions, workspaceQueryOptions } from "../../queries";
import { SWIMLANES, type Swimlanes } from "../../search";
import { TaskSheetLink } from "../../task/components/task-link";
import { isClosedCategory, type ProjectTasks, TASK_PRIORITIES, type TaskSummary } from "../../types";
import { projectTaskRows } from "../collection";
import { useProjectTaskWrites } from "../hooks/use-project-task-writes";
import { endPosition } from "../lib/moves";
import { Board, type BoardLane } from "./board";

const TaskSheet = lazy(() => import("../../task/components/task-sheet"));

const route = getRouteApi("/_taskline/app/taskline/_shell/$ws/p/$key/board");

const SWIMLANE_LABELS: Record<Swimlanes, () => string> = {
	none: m.taskline_swimlanes_none,
	assignee: m.taskline_swimlanes_assignee,
	priority: m.taskline_swimlanes_priority,
};

/** The board's rows: one for everyone, or one per assignee (unassigned last) or priority (urgent first) with tasks. */
function lanesOf(swimlanes: Swimlanes, tasks: ReadonlyArray<TaskSummary>, project: ProjectTasks): BoardLane[] {
	if (swimlanes === "assignee") {
		const lanes: BoardLane[] = project.members
			.map((member) => ({
				id: member.id,
				label: member.name,
				tasks: tasks.filter((task) => task.assigneeId === member.id),
			}))
			.filter((lane) => lane.tasks.length > 0);
		const nobody = tasks.filter((task) => task.assigneeId === null);
		return nobody.length > 0 ? [...lanes, { id: "none", label: m.taskline_unassigned(), tasks: nobody }] : lanes;
	}
	if (swimlanes === "priority") {
		return [...TASK_PRIORITIES]
			.reverse()
			.map((priority) => ({
				id: `p${priority}`,
				label: PRIORITY_LABELS[priority](),
				tasks: tasks.filter((task) => task.priority === priority),
			}))
			.filter((lane) => lane.tasks.length > 0);
	}
	return [{ id: "all", label: null, tasks }];
}

/**
 * /app/taskline/$ws/p/$key/board (Kanban's board, decisions 0188, 0189 and 0324): the
 * project's tasks from the layout's query, each as the project's collection has it, so the
 * server renders the board and every move and new task shows at once (the write engine
 * puts one back if the server refuses it). Closed tasks leave after the done-column
 * window; the filters apply here.
 */
export function BoardPage() {
	const { session } = route.useRouteContext();
	const { ws, key } = route.useParams();
	const search = route.useSearch();
	const userId = session.user.id;
	const { data: project } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
	const { data: workspace } = useSuspenseQuery(workspaceQueryOptions(userId, ws));
	const tasks = useLiveRows(useCrudCollection(projectTaskRows(userId, ws, key)), project.tasks);
	const writes = useProjectTaskWrites(userId, ws, key);
	const closeTask = useCloseOverlay({ task: undefined });
	const views = useSavedViews(userId, ws, key, "board");

	const filters = filtersOf(search);
	const context = {
		me: workspace.me?.id ?? null,
		today: project.today,
		activeSprintId: project.sprints.find((sprint) => sprint.state === "active")?.id ?? null,
		fields: project.fields,
	};
	const closedSince = addDays(project.today, -project.doneColumnDays);
	const closedIds = new Set(project.statuses.filter((status) => isClosedCategory(status.category)).map((s) => s.id));
	const hiddenClosed = new Map<string, number>();
	const visible = tasks.filter((task) => {
		if (closedIds.has(task.statusId) && task.completedAt && task.completedAt.slice(0, 10) < closedSince) {
			hiddenClosed.set(task.statusId, (hiddenClosed.get(task.statusId) ?? 0) + 1);
			return false;
		}
		return matchesFilters(task, filters, context);
	});
	const lanes = lanesOf(search.swimlanes, visible, project);
	const shownCount = visible.length;

	return (
		<div className="flex min-w-0 flex-col gap-4" data-testid="board-page">
			<TaskFilterBar
				search={search}
				context={project}
				member={workspace.me !== null}
				preserve={["swimlanes"]}
				tools={<SavedViewsMenu tableId="taskline-board" store={views} />}
				extra={
					<SelectFilter
						name="swimlanes"
						label={m.taskline_swimlanes()}
						value={search.swimlanes}
						options={SWIMLANES.map((value) => ({ value, label: SWIMLANE_LABELS[value]() }))}
					/>
				}
			/>
			{hasFilters(filters) ? (
				<p className="text-caption text-muted-foreground" data-testid="board-filtered">
					{m.taskline_filtered_count({ shown: formatNumber(shownCount), total: formatNumber(tasks.length) })}
				</p>
			) : null}
			{project.project.can.edit ? (
				<p className="text-caption text-muted-foreground max-sm:hidden">{m.taskline_board_hint()}</p>
			) : null}
			<Board
				statuses={project.statuses}
				lanes={lanes}
				allTasks={tasks}
				members={project.members}
				labels={project.labels}
				today={project.today}
				hiddenClosed={hiddenClosed}
				doneColumnDays={project.doneColumnDays}
				canEdit={project.project.can.edit}
				canAdd={project.project.can.contribute}
				onMove={(task, move) => writes.move(task, move.statusId, move.position)}
				onAdd={(status, lane, title) => {
					const siblings = tasks.filter((task) => task.statusId === status.id);
					writes.create({
						title,
						statusId: status.id,
						position: endPosition(siblings),
						// A task added in a lane belongs there.
						...(search.swimlanes === "assignee" ? { assigneeId: lane.id === "none" ? null : lane.id } : {}),
						...(search.swimlanes === "priority"
							? { priority: TASK_PRIORITIES.find((priority) => `p${priority}` === lane.id) ?? 0 }
							: {}),
					});
				}}
				renderOpen={(task, children) =>
					task.number > 0 ? (
						<TaskSheetLink
							view="board"
							ws={ws}
							taskRef={task.ref}
							className="rounded-sm text-start outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
							data-testid="taskline-card-open"
						>
							{children}
						</TaskSheetLink>
					) : (
						children
					)
				}
			/>
			<Suspense fallback={null}>
				{search.task ? (
					<TaskSheet userId={userId} ws={ws} projectKey={key} taskRef={search.task} onClose={closeTask} />
				) : null}
			</Suspense>
		</div>
	);
}
