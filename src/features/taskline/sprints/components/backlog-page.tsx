import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
	ChartLineIcon,
	CheckCheckIcon,
	ListOrderedIcon,
	PencilIcon,
	PlayIcon,
	PlusIcon,
	Trash2Icon,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCloseOverlay } from "@/components/navigation/use-close-overlay";
import { EmptyState } from "@/components/page/empty-state";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { projectTaskRows } from "../../board/collection";
import { useProjectTaskWrites } from "../../board/hooks/use-project-task-writes";
import { endPosition } from "../../board/lib/moves";
import { tasklineLinks } from "../../links";
import { projectTasksQueryOptions } from "../../queries";
import { TaskSheetLink } from "../../task/components/task-link";
import { isClosedCategory, type SprintSummary, type TaskSummary } from "../../types";
import { projectSprintRows } from "../collection";
import { type RefusedSprint, useSprintWrites } from "../hooks/use-sprint-writes";
import { type BacklogSection, backlogLayout } from "../lib/moves";
import { Backlog } from "./backlog-list";
import { measureOf, velocityIn, velocityText } from "./sprint-progress-bar";

const TaskSheet = lazy(() => import("../../task/components/task-sheet"));
const SprintFormDialog = lazy(() => import("./sprint-dialog").then((module) => ({ default: module.SprintFormDialog })));
const CompleteSprintDialog = lazy(() =>
	import("./sprint-dialog").then((module) => ({ default: module.CompleteSprintDialog })),
);

const route = getRouteApi("/_taskline/app/taskline/_shell/$ws/p/$key/backlog");

type Dialog =
	| { kind: "form"; sprint: SprintSummary | null; returned?: RefusedSprint["returned"] }
	| { kind: "complete"; sprint: SprintSummary };

/** The active sprint first, then the planned ones by their start: the server's order, so a new one shows in its place. */
const bySprintOrder = (a: SprintSummary, b: SprintSummary) =>
	Number(b.state === "active") - Number(a.state === "active") || a.startOn.localeCompare(b.startOn);

/**
 * /app/taskline/$ws/p/$key/backlog (Task 52): the active and planned sprints, then the
 * backlog, from the layout's query, each task and sprint as the project's collections
 * have it (decision 0324): the server renders it, and every move, new task and sprint
 * change shows at once (the write engine puts one back if the server refuses it).
 * Planning, starting and completing sprints happen here.
 */
export function BacklogPage() {
	const { session } = route.useRouteContext();
	const { ws, key } = route.useParams();
	const search = route.useSearch();
	const userId = session.user.id;
	const { data: project } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
	const tasks = useLiveRows(useCrudCollection(projectTaskRows(userId, ws, key)), project.tasks);
	const sprints = [...useLiveRows(useCrudCollection(projectSprintRows(userId, ws, key)), project.sprints)].sort(
		bySprintOrder,
	);
	const closeTask = useCloseOverlay({ task: undefined });
	const [dialog, setDialog] = useState<Dialog | null>(null);
	const writes = useProjectTaskWrites(userId, ws, key);
	const sprintWrites = useSprintWrites(userId, ws, key, project.today, ({ sprint, returned }) =>
		setDialog({ kind: "form", sprint, returned }),
	);

	const { can, settings } = project.project;
	const measure = measureOf(settings.estimation);
	const velocity = velocityIn(project.velocity, measure);
	const closedIds = new Set(project.statuses.filter((status) => isClosedCategory(status.category)).map((s) => s.id));
	const isClosed = (task: TaskSummary) => closedIds.has(task.statusId);
	const sections = backlogLayout(sprints, tasks, isClosed);
	const active = sprints.find((sprint) => sprint.state === "active");

	if (!settings.sprints) {
		return (
			<EmptyState
				title={m.taskline_backlog_off_title()}
				description={m.taskline_backlog_off_body()}
				icon={ListOrderedIcon}
				primaryAction={
					can.manage ? (
						<Button asChild variant="outline">
							<Link {...tasklineLinks.settings(ws, key, "general")}>{m.taskline_backlog_turn_on()}</Link>
						</Button>
					) : undefined
				}
				data-testid="backlog-off"
			/>
		);
	}

	const actions = (section: BacklogSection) => {
		const { sprint } = section;
		if (!sprint) return null;
		const report = (
			<Button asChild variant="ghost" size="sm">
				<Link {...tasklineLinks.sprint(ws, key, sprint.id)} data-testid="sprint-report-link">
					<ChartLineIcon aria-hidden />
					{m.taskline_sprint_report()}
				</Link>
			</Button>
		);
		if (!can.edit) return sprint.state === "active" ? report : null;
		if (sprint.state === "active") {
			return (
				<>
					{report}
					<Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "form", sprint })}>
						<PencilIcon aria-hidden />
						{m.crud_edit()}
					</Button>
					<Button size="sm" onClick={() => setDialog({ kind: "complete", sprint })} data-testid="sprint-complete">
						<CheckCheckIcon aria-hidden />
						{m.taskline_sprint_complete()}
					</Button>
				</>
			);
		}
		return (
			<>
				<Button
					variant="ghost"
					size="sm"
					aria-label={m.taskline_sprint_delete_named({ sprint: sprint.name })}
					onClick={() => sprintWrites.remove(sprint)}
					data-testid="sprint-delete"
				>
					<Trash2Icon aria-hidden />
				</Button>
				<Button variant="ghost" size="sm" onClick={() => setDialog({ kind: "form", sprint })}>
					<PencilIcon aria-hidden />
					{m.crud_edit()}
				</Button>
				{active ? null : (
					<Button size="sm" variant="outline" onClick={() => sprintWrites.start(sprint)} data-testid="sprint-start">
						<PlayIcon aria-hidden />
						{m.taskline_sprint_start_action()}
					</Button>
				)}
			</>
		);
	};

	const unfinished = (sprint: SprintSummary) =>
		tasks.filter((task) => task.sprintId === sprint.id && !isClosed(task)).length;

	return (
		<div className="flex min-w-0 flex-col gap-4" data-testid="backlog-page">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-caption text-muted-foreground">{velocityText(project.velocity, settings.estimation)}</p>
				{can.edit ? (
					<Button size="sm" onClick={() => setDialog({ kind: "form", sprint: null })} data-testid="sprint-new">
						<PlusIcon aria-hidden />
						{m.taskline_sprint_new()}
					</Button>
				) : null}
			</div>
			{can.edit ? (
				<p className="text-caption text-muted-foreground max-sm:hidden">{m.taskline_backlog_hint()}</p>
			) : null}
			<Backlog
				sections={sections}
				statuses={project.statuses}
				members={project.members}
				measure={measure}
				velocity={velocity}
				canEdit={can.edit}
				onMove={(task, move) => writes.reorder(task, move.sprintId, move.rank)}
				onPoints={(task, points) => writes.patch(task, { points })}
				onEstimate={(task, estimateMinutes) => writes.patch(task, { estimateMinutes })}
				onAdd={(title) => {
					const first = project.statuses.find((status) => status.category === "backlog") ?? project.statuses[0];
					if (!first) return;
					const siblings = tasks.filter((task) => task.statusId === first.id);
					writes.create({ title, statusId: first.id, position: endPosition(siblings) });
				}}
				renderOpen={(task, children) =>
					task.number > 0 ? (
						<TaskSheetLink
							view="backlog"
							ws={ws}
							taskRef={task.ref}
							className="min-w-0 rounded-sm text-start outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
							data-testid="backlog-open"
						>
							{children}
						</TaskSheetLink>
					) : (
						children
					)
				}
				renderActions={actions}
			/>
			<Suspense fallback={null}>
				{search.task ? (
					<TaskSheet userId={userId} ws={ws} projectKey={key} taskRef={search.task} onClose={closeTask} />
				) : null}
				{dialog?.kind === "form" ? (
					<SprintFormDialog
						// A refused save opens a new dialog with what was typed, not the one that closed.
						key={dialog.returned ? "returned" : "fresh"}
						project={project}
						sprint={dialog.sprint}
						returned={dialog.returned}
						onSubmit={(values) =>
							dialog.sprint ? sprintWrites.update(dialog.sprint, values) : sprintWrites.create(values)
						}
						onClose={() => setDialog(null)}
					/>
				) : null}
				{dialog?.kind === "complete" ? (
					<CompleteSprintDialog
						userId={userId}
						ws={ws}
						project={project}
						sprints={sprints}
						sprint={dialog.sprint}
						unfinished={unfinished(dialog.sprint)}
						onClose={() => setDialog(null)}
					/>
				) : null}
			</Suspense>
		</div>
	);
}
