import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import { type SubmitEvent, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { tasklineLinks } from "../../links";
import { TASK_TITLE_MAX } from "../../schema";
import { isClosedCategory, type ProjectTasks, type TaskDetail } from "../../types";
import { useSubtaskCreate } from "../hooks/use-task-writes";
import { SubtaskIdeasList } from "./subtask-ideas-list";
import { StatusName } from "./task-badge";

/** The task's subtasks, with their progress and a quick add. */
export function SubtaskList({
	task,
	project,
	userId,
	ws,
	editable,
	heading: Heading,
}: {
	task: TaskDetail;
	project: ProjectTasks;
	userId: string;
	ws: string;
	editable: boolean;
	heading: "h2" | "h3";
}) {
	// Shows at once in the list (decision 0324); the box is ready for the next one.
	const create = useSubtaskCreate(userId, ws, project, task);
	const headingId = useId();
	const done = task.subtasks.filter((each) => each.completedAt !== null).length;
	const add = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = event.currentTarget;
		const title = String(new FormData(form).get("title") ?? "").trim();
		if (!title) return;
		create(title);
		form.reset();
	};
	return (
		<section aria-labelledby={headingId} className="flex flex-col gap-2" data-testid="task-subtasks">
			<Heading id={headingId} className="flex items-center gap-2 font-medium text-body">
				{m.taskline_subtasks()}
				{task.subtasks.length > 0 ? (
					<span className="text-caption text-muted-foreground tabular-nums">
						{m.taskline_subtasks_progress({ done: formatNumber(done), total: formatNumber(task.subtasks.length) })}
					</span>
				) : null}
			</Heading>
			{task.subtasks.length > 0 ? (
				<>
					<div className="h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
						<span className="block h-full bg-primary" style={{ width: `${(done / task.subtasks.length) * 100}%` }} />
					</div>
					<ul className="flex flex-col divide-y rounded-md border">
						{task.subtasks.map((subtask) => {
							const status = project.statuses.find((each) => each.id === subtask.statusId);
							const closed = status && isClosedCategory(status.category) ? "text-muted-foreground line-through" : "";
							// One still being saved has no reference (nor a page) until the server numbers it.
							const saving = subtask.number === 0;
							return (
								<li key={subtask.id} className="flex items-center gap-2 px-3 py-2 text-body">
									<span className="font-mono text-caption text-muted-foreground">{saving ? "" : subtask.ref}</span>
									{saving ? (
										<span className="min-w-0 flex-1 truncate">{subtask.title}</span>
									) : (
										<Link
											{...tasklineLinks.task(ws, subtask.ref)}
											className={`min-w-0 flex-1 truncate hover:underline ${closed}`}
										>
											{subtask.title}
										</Link>
									)}
									{status ? <StatusName status={status} className="text-caption text-muted-foreground" /> : null}
								</li>
							);
						})}
					</ul>
				</>
			) : (
				<p className="text-muted-foreground text-sm">{m.taskline_no_subtasks()}</p>
			)}
			{editable ? (
				<form method="post" onSubmit={add} className="flex gap-2" data-testid="task-add-subtask">
					<label htmlFor={`${headingId}-new`} className="sr-only">
						{m.taskline_new_subtask()}
					</label>
					<Input
						id={`${headingId}-new`}
						name="title"
						placeholder={m.taskline_new_subtask()}
						maxLength={TASK_TITLE_MAX}
						autoComplete="off"
					/>
					<Button type="submit" variant="outline">
						<PlusIcon aria-hidden />
						{m.taskline_add()}
					</Button>
				</form>
			) : null}
			{editable && task.assist ? <SubtaskIdeasList ws={ws} taskRef={task.ref} onAdd={create} /> : null}
		</section>
	);
}
