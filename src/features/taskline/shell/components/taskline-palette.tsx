import { useDebouncedValue } from "@tanstack/react-pacer";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import { ClockIcon, FolderKanbanIcon, HouseIcon, PlusIcon, SearchIcon, UserIcon } from "lucide-react";
import { useState } from "react";
import { CommandPalette, PreferenceCommands, ShortcutsCommand } from "@/components/navigation/command-palette";
import { CommandGroup, CommandItem, CommandSeparator } from "@/components/ui/command";
import { useSignOut } from "@/hooks/use-sign-out";
import { m } from "@/paraglide/messages";
import { TASKLINE_PATHS, tasklineLinks } from "../../links";
import { findTasksQueryOptions } from "../../queries";
import { StatusName, TaskTypeIcon } from "../../task/components/task-badge";
import type { TasklineNav } from "../../types";
import { ProjectDot, WORKSPACE_ICONS } from "./taskline-sidebar";

/**
 * Taskline's command palette (cmdk, Ctrl/⌘ K): every project the caller may see, the
 * tasks matching what's typed (searched on the server, Task 51, with "search all" for
 * the search page), the pages to go to, the actions they may take (a new project where they may create
 * one, the shortcuts), theme, language and sign out. Routes and server functions
 * check again.
 */
/** cmdk's values of a task found and of "Search every task". */
const taskValue = (task: { project: { ws: string }; ref: string }) => `task ${task.project.ws} ${task.ref}`;
const SEARCH_ALL = "search all tasks";

export function TasklinePalette({
	userId,
	nav,
	open,
	onOpenChange,
	onOpenShortcuts,
	guest,
}: {
	userId: string;
	nav: TasklineNav;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onOpenShortcuts: () => void;
	/** A guest has no account page. */
	guest: boolean;
}) {
	const navigate = useNavigate();
	const signOut = useSignOut({ signedOutTo: TASKLINE_PATHS.landing });
	const several = nav.workspaces.length > 1;
	const params = useParams({ strict: false });
	const [typed, setTyped] = useState("");
	const [q] = useDebouncedValue(typed.trim(), { wait: 200 });
	const { data: tasks = [], isFetching } = useQuery({
		...findTasksQueryOptions(userId, q),
		enabled: open && q.length >= 2,
	});
	// "Search every task" waits for the tasks found, so they come first. An exact reference
	// found ("ops-3") is the only answer, as on the search page.
	const exact = tasks.some((task) => task.ref.toLowerCase() === q.toLowerCase());
	const found = q.length >= 2 && q === typed.trim() && !isFetching && !exact;
	// The item Enter runs: when the server's answer arrives, its first task (or "Search every
	// task"); cmdk would keep what it chose while the typing went on. Moving the selection
	// after that is the user's choice, kept until the next answer.
	const answer = `${q}|${found}|${tasks.map((task) => task.id).join()}`;
	const [choice, setChoice] = useState({ value: "", answer });
	const first = tasks[0];
	const selected =
		choice.answer === answer || isFetching || q !== typed.trim()
			? choice.value
			: first
				? taskValue(first)
				: found
					? SEARCH_ALL
					: choice.value;
	// Search all: in the workspace on screen, else the first.
	const searchWs = nav.workspaces.find((workspace) => workspace.segment === params.ws) ?? nav.workspaces[0];
	const run = (action: () => void) => {
		onOpenChange(false);
		setTyped("");
		action();
	};
	/** Closes the palette, then navigates (each call site builds its typed link). */
	const go = (navigation: () => Promise<void>) => run(() => void navigation());

	return (
		<CommandPalette
			open={open}
			onOpenChange={(next) => {
				if (!next) setTyped("");
				onOpenChange(next);
			}}
			placeholder={m.taskline_palette_placeholder()}
			value={typed}
			onValueChange={setTyped}
			selected={selected}
			onSelectedChange={(value) => setChoice({ value, answer })}
		>
			{nav.projects.length > 0 ? (
				<CommandGroup heading={m.taskline_palette_projects()}>
					{nav.projects.map((project) => (
						<CommandItem
							key={project.id}
							value={`project ${project.ws} ${project.key}`}
							keywords={[project.name, project.key]}
							onSelect={() => go(() => navigate(tasklineLinks.project(project.ws, project.key)))}
						>
							<ProjectDot project={project} />
							<span className="truncate">{project.name}</span>
							<span className="ms-auto font-mono text-caption text-muted-foreground">
								{several
									? `${project.key} · ${nav.workspaces.find((w) => w.segment === project.ws)?.name ?? ""}`
									: project.key}
							</span>
						</CommandItem>
					))}
				</CommandGroup>
			) : null}
			{q.length >= 2 && tasks.length > 0 ? (
				<CommandGroup heading={m.taskline_palette_tasks()} data-testid="palette-tasks">
					{tasks.map((task) => (
						<CommandItem
							// Keyed by what is typed too: cmdk keeps the keywords an item mounted with.
							key={`${task.id} ${typed}`}
							value={taskValue(task)}
							// The server matched it: what's typed always matches it here too.
							keywords={[typed, task.title, task.ref]}
							onSelect={() => go(() => navigate(tasklineLinks.task(task.project.ws, task.ref)))}
						>
							<TaskTypeIcon type={task.type} />
							<span className="font-mono text-caption text-muted-foreground">{task.ref}</span>
							<span className="min-w-0 truncate">{task.title}</span>
							<StatusName status={task.status} className="ms-auto shrink-0 text-caption text-muted-foreground" />
						</CommandItem>
					))}
				</CommandGroup>
			) : null}
			{searchWs && found ? (
				<CommandGroup heading={m.taskline_palette_search()}>
					<CommandItem
						// Keyed by what is typed: cmdk keeps the keywords an item mounted with (the first letter).
						key={typed}
						value={SEARCH_ALL}
						keywords={[typed]}
						onSelect={() => go(() => navigate(tasklineLinks.search(searchWs.segment, typed.trim())))}
						data-testid="palette-search-all"
					>
						<SearchIcon aria-hidden />
						<span className="truncate">{m.taskline_palette_search_all({ q: typed.trim() })}</span>
					</CommandItem>
				</CommandGroup>
			) : null}
			<CommandGroup heading={m.command_group_pages()}>
				<CommandItem
					value="go home"
					keywords={[m.taskline_nav_home()]}
					onSelect={() => go(() => navigate(tasklineLinks.home()))}
				>
					<HouseIcon aria-hidden />
					<span>{m.taskline_nav_home()}</span>
				</CommandItem>
				{nav.workspaces.map((workspace) => (
					<CommandItem
						key={workspace.id}
						value={`go search ${workspace.segment}`}
						keywords={[m.taskline_nav_search()]}
						onSelect={() => go(() => navigate(tasklineLinks.search(workspace.segment)))}
					>
						<SearchIcon aria-hidden />
						<span>
							{several ? m.taskline_palette_search_in({ workspace: workspace.name }) : m.taskline_nav_search()}
						</span>
					</CommandItem>
				))}
				{nav.workspaces.map((workspace) => {
					const Icon = several ? WORKSPACE_ICONS[workspace.kind] : FolderKanbanIcon;
					const label = several
						? m.taskline_palette_projects_of({ workspace: workspace.name })
						: m.taskline_nav_projects();
					return (
						<CommandItem
							key={workspace.id}
							value={`go projects ${workspace.segment}`}
							keywords={[label]}
							onSelect={() => go(() => navigate(tasklineLinks.projects(workspace.segment)))}
						>
							<Icon aria-hidden />
							<span>{label}</span>
						</CommandItem>
					);
				})}
				{nav.workspaces.map((workspace) => {
					const label = several
						? m.taskline_palette_timesheet_of({ workspace: workspace.name })
						: m.taskline_nav_timesheet();
					return (
						<CommandItem
							key={workspace.id}
							value={`go timesheet ${workspace.segment}`}
							keywords={[label]}
							onSelect={() => go(() => navigate(tasklineLinks.timesheet(workspace.segment)))}
						>
							<ClockIcon aria-hidden />
							<span>{label}</span>
						</CommandItem>
					);
				})}
				{guest ? null : (
					<CommandItem
						value="go account"
						keywords={[m.nav_account()]}
						onSelect={() => go(() => navigate(tasklineLinks.account()))}
					>
						<UserIcon aria-hidden />
						<span>{m.nav_account()}</span>
					</CommandItem>
				)}
			</CommandGroup>
			<CommandGroup heading={m.command_group_actions()}>
				{nav.workspaces
					.filter((workspace) => workspace.canCreateProject)
					.map((workspace) => (
						<CommandItem
							key={workspace.id}
							value={`new project ${workspace.segment}`}
							keywords={[m.taskline_project_new(), m.taskline_palette_new_project_keywords()]}
							onSelect={() =>
								go(() => navigate({ ...tasklineLinks.projects(workspace.segment), search: { create: 1 } }))
							}
						>
							<PlusIcon aria-hidden />
							<span>
								{several ? m.taskline_palette_new_project_in({ workspace: workspace.name }) : m.taskline_project_new()}
							</span>
						</CommandItem>
					))}
				<ShortcutsCommand run={run} onOpenShortcuts={onOpenShortcuts} />
			</CommandGroup>
			<CommandSeparator />
			<PreferenceCommands run={run} onSignOut={signOut} />
		</CommandPalette>
	);
}
