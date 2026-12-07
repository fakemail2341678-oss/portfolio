import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	ArrowLeftIcon,
	CalendarCheckIcon,
	FlameIcon,
	MoreHorizontalIcon,
	PencilIcon,
	PercentIcon,
	Trash2Icon,
	TrophyIcon,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import { deletedMessage, useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { StatCard } from "@/components/data-display/stat-card";
import { Page, PageHeader } from "@/components/page/page";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteRows, updateRows } from "@/lib/crud/collection";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { habitRows } from "../collection";
import { habitsKeys } from "../keys";
import { rateLabel, scheduleLabel, targetLabel } from "../lib/format";
import { habitMutations, habitQueryOptions } from "../queries";
import { RATE_DAYS } from "../types";
import type { HabitDialogValues } from "./habit-dialog";
import { HabitHeatmap } from "./habit-heatmap-chart";

const HabitDialog = lazy(() => import("./habit-dialog"));

const route = getRouteApi("/_apps/apps/habits/$habitId");

/**
 * /apps/habits/$habitId (decision 0193): one habit's streaks, completion rate and year
 * of check-ins (the heatmap, rendered on the server), with edit, archive and delete.
 */
export function HabitPage() {
	const { habitId } = route.useParams();
	const { session } = route.useRouteContext();
	const userId = session.user.id;
	const navigate = useNavigate();
	const { data } = useSuspenseQuery(habitQueryOptions(userId, habitId));
	const { checkins, today } = data;
	const rows = useCrudCollection(habitRows(userId));
	// The habit as its collection has it: an edit or archiving shows at once.
	const [habit = data.habit] = useLiveRows(rows, [data.habit]);
	const mark = useRowMarks(rows)(habit);
	const [editing, setEditing] = useState<{ returned?: RefusedSave<Partial<HabitDialogValues>> } | null>(null);
	const invalidate = [habitsKeys.user(userId)];
	const save = useCrudMutation(habitMutations.update(), {
		invalidate,
		optimistic: ({ id, ...changes }) => updateRows(rows, [id], (draft) => Object.assign(draft, changes)),
		// Refused: the dialog opens again with what was typed and why.
		onFailure: (error, { id: _id, ...values }) => setEditing({ returned: { values, error } }),
	});
	const archive = useCrudMutation(habitMutations.update(), {
		invalidate,
		optimistic: ({ id, archived }) =>
			updateRows(rows, [id], (draft) => {
				draft.archived = archived === true;
			}),
	});
	const remove = useCrudMutation(habitMutations.delete(), {
		// The overview only: this page, left in the cache, would be read again as a 404.
		invalidate: [habitsKeys.overview(userId)],
		optimistic: (id) => deleteRows(rows, [id]),
		onChange: () => void navigate({ to: "/apps/habits" }),
		undo: (id) => deletedMessage(rows, [id], (each) => each.name),
	});
	const doneThisYear = checkins.filter((each) => each.count >= habit.target).length;

	const setArchived = (archived: boolean) =>
		archive.mutate(
			{ id: habit.id, archived },
			{ onSuccess: () => toast.success(archived ? m.habits_toast_archived() : m.habits_toast_restored()) },
		);

	return (
		<Page width="full" data-testid="habit-page">
			<Button asChild variant="ghost" size="sm" className="-ms-2 w-fit">
				<Link to="/apps/habits">
					<ArrowLeftIcon aria-hidden className="rtl:rotate-180" />
					{m.habits_back()}
				</Link>
			</Button>
			<PageHeader
				title={
					<span className="inline-flex items-center gap-2">
						{habit.name}
						<WriteMark mark={mark} />
					</span>
				}
				description={`${scheduleLabel(habit.days)} · ${targetLabel(habit.target)}`}
				actions={
					<>
						<Button variant="outline" onClick={() => setEditing({})}>
							<PencilIcon aria-hidden />
							{m.habits_edit()}
						</Button>
						<DropdownMenu modal={false}>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="icon" aria-label={m.habits_actions({ name: habit.name })}>
									<MoreHorizontalIcon aria-hidden />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end">
								<DropdownMenuItem onSelect={() => setArchived(!habit.archived)}>
									{habit.archived ? <ArchiveRestoreIcon aria-hidden /> : <ArchiveIcon aria-hidden />}
									{habit.archived ? m.habits_restore() : m.habits_archive()}
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" onSelect={() => remove.mutate(habit.id)}>
									<Trash2Icon aria-hidden />
									{m.crud_delete()}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</>
				}
			/>
			{habit.archived ? (
				<Alert variant="info">
					<ArchiveIcon aria-hidden />
					<AlertDescription>{m.habits_archived_note()}</AlertDescription>
				</Alert>
			) : null}
			<section aria-labelledby="habit-stats" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<h2 id="habit-stats" className="sr-only">
					{m.dashboard_stats_title()}
				</h2>
				<StatCard label={m.habits_stat_streak()} value={habit.streak} icon={FlameIcon} />
				<StatCard label={m.habits_stat_best()} value={habit.best} icon={TrophyIcon} />
				<StatCard
					label={m.habits_stat_rate({ days: formatNumber(RATE_DAYS) })}
					value={habit.rate ?? 0}
					icon={PercentIcon}
					format={() => rateLabel(habit.rate)}
				/>
				<StatCard label={m.habits_stat_year()} value={doneThisYear} icon={CalendarCheckIcon} />
			</section>
			<section aria-labelledby="habit-year" className="flex flex-col gap-3 rounded-lg border p-4">
				<h2 id="habit-year" className="text-heading">
					{m.habits_year_title()}
				</h2>
				<HabitHeatmap
					today={today}
					checkins={checkins}
					days={habit.days}
					target={habit.target}
					color={habit.color}
					name={habit.name}
				/>
			</section>
			<Suspense fallback={null}>
				{editing ? (
					<HabitDialog
						habit={editing.returned?.values ?? habit}
						editing
						returned={editing.returned}
						onSubmit={(values: HabitDialogValues) => save.mutate({ id: habit.id, ...values })}
						onClose={() => setEditing(null)}
					/>
				) : null}
			</Suspense>
		</Page>
	);
}
