import { Link } from "@tanstack/react-router";
import { ExternalLinkIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Timeline } from "@/components/data-display/activity-feed";
import { CopyButton } from "@/components/data-display/copy-button";
import { errorMessage } from "@/components/errors/error-page";
import { RichTextContent } from "@/components/rich-text-content";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { formatNumber } from "@/lib/i18n/intl";
import type { SafeHtml } from "@/lib/safe-html";
import { absoluteUrl } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { tasklineLinks } from "../../links";
import { TaskTime } from "../../time/components/task-time-panel";
import { TimerButton } from "../../time/components/timer-button";
import { formatDuration } from "../../time/lib/duration";
import { TaskDependencies } from "../../timeline/components/task-dependencies-panel";
import type { ProjectTasks, TaskDetail } from "../../types";
import { useLiveTask, useTaskTrash, useTaskWrites } from "../hooks/use-task-writes";
import { activityItems } from "./activity-row";
import { ChecklistEditor } from "./checklist-editor";
import { Comments, TaskFiles, WatchButton } from "./conversation-thread";
import { SubtaskList } from "./subtask-list";
import { TaskFieldsPanel } from "./task-fields-panel";
import { TaskForm } from "./task-form";
import { TaskSummaryPanel } from "./task-summary-panel";

/**
 * A task, the same in the sheet over a view and on its own page: the
 * fields (single-field, last-write-wins changes that show at once), the title and
 * description (saved against the version they started from: someone else's save in
 * between asks to reload), the subtasks, the checklist and the history.
 */
export type TaskPanelProps = {
	task: TaskDetail;
	project: ProjectTasks;
	userId: string;
	ws: string;
	/** In the sheet: a link to the task's own page. */
	variant: "sheet" | "page";
	/** After the task went to the trash (the sheet closes; the page goes to the board). */
	onTrashed: () => void;
};

export function TaskPanel({ task: given, project, userId, ws, variant, onTrashed }: TaskPanelProps) {
	// Its own changes show at once: the task as its collection has it (decision 0305).
	const task = useLiveTask(userId, ws, given);
	const writes = useTaskWrites(userId, ws, project.project.key, task, (error) =>
		toast.error(m.taskline_rolled_back(), { description: errorMessage(error) }),
	);
	// To the trash with Undo, and back (decision 0324).
	const bin = useTaskTrash(userId, ws, project.project.key, task, onTrashed);
	const me = project.members.find((member) => member.userId === userId && !member.deactivated) ?? null;
	const now = useMinuteClock(Date.parse(project.readAt));
	const editable = task.can.edit && task.deletedAt === null;
	const path = tasklineLinks.task(ws, task.ref);
	// Its sections sit under the page's h1, or under the sheet's title (an h2).
	const Heading = variant === "page" ? "h2" : "h3";

	return (
		<div className="flex min-w-0 flex-col gap-6" data-testid="task-panel">
			<div className="flex flex-wrap items-center gap-2">
				<span className="font-mono text-caption text-muted-foreground">{task.ref}</span>
				<CopyButton value={absoluteUrl(`/app/taskline/${ws}/t/${task.ref}`)} label={m.taskline_copy_link()} />
				{variant === "sheet" ? (
					<Button asChild variant="ghost" size="sm">
						<Link {...path} data-testid="task-open-page">
							<ExternalLinkIcon aria-hidden />
							{m.taskline_open_page()}
						</Link>
					</Button>
				) : null}
				<div className="ms-auto flex flex-wrap justify-end gap-2">
					{task.time.enabled && task.time.canLog && task.deletedAt === null ? (
						<TimerButton ws={ws} taskRef={task.ref} title={task.title} userId={userId} />
					) : null}
					{me ? <WatchButton task={task} userId={userId} ws={ws} memberId={me.id} /> : null}
					{task.deletedAt ? (
						task.can.edit ? (
							<Button variant="outline" size="sm" onClick={bin.restore} data-testid="task-restore">
								<RotateCcwIcon aria-hidden />
								{m.taskline_restore()}
							</Button>
						) : null
					) : editable ? (
						<Button variant="ghost" size="sm" className="text-danger" onClick={bin.trash} data-testid="task-trash">
							<Trash2Icon aria-hidden />
							{m.taskline_trash()}
						</Button>
					) : null}
				</div>
			</div>
			{task.deletedAt ? (
				<p className="rounded-md border bg-warning-subtle px-3 py-2 text-body" data-testid="task-in-trash">
					{m.taskline_task_in_trash()}
				</p>
			) : null}
			{/* The fields come first (on a phone, changing the status or the assignee is the common job),
			    and from lg they stand in the second column, beside the title and description. */}
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
				<TaskFieldsPanel
					task={task}
					project={project}
					userId={userId}
					ws={ws}
					editable={editable}
					writes={writes}
					heading={Heading}
				/>
				<div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
					{editable ? (
						<TaskForm
							key={`${task.id}@${task.version}`}
							task={task}
							projectKey={project.project.key}
							userId={userId}
							ws={ws}
						/>
					) : (
						<div className="flex flex-col gap-3">
							{task.description ? (
								<RichTextContent html={task.description as SafeHtml} />
							) : (
								<p className="text-muted-foreground">{m.taskline_no_description()}</p>
							)}
						</div>
					)}
					<Tabs defaultValue="work">
						{/* Four tabs with their counts are wider than a phone: they wrap. */}
						<TabsList className="max-w-full flex-wrap justify-start *:h-8 group-data-[orientation=horizontal]/tabs:h-auto">
							<TabsTrigger value="work">{m.taskline_tab_work()}</TabsTrigger>
							<TabsTrigger value="comments" data-testid="task-tab-comments">
								{m.taskline_tab_comments()}
								{task.comments.length > 0 ? (
									<span className="text-muted-foreground tabular-nums">{formatNumber(task.comments.length)}</span>
								) : null}
							</TabsTrigger>
							{task.time.enabled ? (
								<TabsTrigger value="time" data-testid="task-tab-time">
									{m.taskline_time_title()}
									{task.time.loggedMinutes > 0 ? (
										<span className="text-muted-foreground tabular-nums">
											{formatDuration(task.time.loggedMinutes)}
										</span>
									) : null}
								</TabsTrigger>
							) : null}
							<TabsTrigger value="activity" data-testid="task-tab-activity">
								{m.taskline_tab_activity()}
							</TabsTrigger>
						</TabsList>
						<TabsContent value="work" className="flex flex-col gap-6 pt-2">
							<SubtaskList
								task={task}
								project={project}
								userId={userId}
								ws={ws}
								editable={editable}
								heading={Heading}
							/>
							<TaskDependencies task={task} userId={userId} ws={ws} editable={editable} heading={Heading} />
							<ChecklistEditor task={task} editable={editable} onChange={writes.checklist} heading={Heading} />
							<TaskFiles task={task} userId={userId} ws={ws} editable={editable} heading={Heading} />
						</TabsContent>
						<TabsContent value="comments" className="pt-2">
							<Comments
								task={task}
								project={project}
								userId={userId}
								ws={ws}
								readAt={project.readAt}
								heading={Heading}
							/>
						</TabsContent>
						{task.time.enabled ? (
							<TabsContent value="time" className="pt-2">
								<TaskTime task={task} userId={userId} ws={ws} me={me} project={project.project} heading={Heading} />
							</TabsContent>
						) : null}
						<TabsContent value="activity" className="flex flex-col gap-4 pt-2" data-testid="task-activity">
							{task.assist && !task.deletedAt ? <TaskSummaryPanel ws={ws} taskRef={task.ref} /> : null}
							<Timeline now={now} items={activityItems(task.activity, project)} />
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</div>
	);
}
