import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
	ArchiveIcon,
	ArchiveRestoreIcon,
	CalendarCheckIcon,
	FlameIcon,
	Grid3x3Icon,
	MoreHorizontalIcon,
	PencilIcon,
	PlusIcon,
	Trash2Icon,
	ZapIcon,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";
import { deletedMessage, useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { WriteMark } from "@/components/crud/write-mark";
import { errorMessage } from "@/components/errors/error-page";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { exportHabitCheckins } from "@/functions/apps/habits";
import { useReturnTo } from "@/hooks/use-return-to";
import { useActionShortcuts } from "@/hooks/use-shortcuts";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { downloadCsv, toCsv } from "@/lib/csv";
import { GUEST_LIFETIME_DAYS } from "@/lib/guests";
import { addDays, type IsoDate, isoDateInstant } from "@/lib/i18n/date-only";
import { formatDate, formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { ExportButton } from "../../components/export-button";
import { TryAppButton } from "../../components/try-app-button";
import { appColor } from "../../lib/colors";
import { checkinRows, habitRows } from "../collection";
import { habitsKeys } from "../keys";
import { habitsCsvColumns } from "../lib/export";
import { rateLabel, scheduleLabel, targetLabel } from "../lib/format";
import { habitMutations, habitsOverviewQueryOptions } from "../queries";
import type { CreateHabitInput } from "../schema";
import type { HabitsSearch } from "../search";
import { checkinId, HABITS_QUOTAS, type HabitSummary, STRIP_DAYS } from "../types";
import { CheckinButton } from "./checkin-button";
import type { HabitDialogValues } from "./habit-dialog";

const HabitDialog = lazy(() => import("./habit-dialog"));

const route = getRouteApi("/_apps/apps/habits/");

/**
 * /apps/habits (decision 0193): the app's landing for a visitor, the user's habits once
 * they have a session (a guest's included). The landing is what search engines see.
 */
export function HabitsHome() {
	const { session } = route.useRouteContext();
	return session ? <HabitsList userId={session.user.id} /> : <HabitsLanding />;
}

function HabitsLanding() {
	const returnTo = useReturnTo();
	const features = [
		{ icon: ZapIcon, title: m.habits_feature_checkin(), body: m.habits_feature_checkin_body() },
		{ icon: FlameIcon, title: m.habits_feature_streaks(), body: m.habits_feature_streaks_body() },
		{ icon: Grid3x3Icon, title: m.habits_feature_year(), body: m.habits_feature_year_body() },
	];
	return (
		<Page
			// width: public, the app's landing page, a centred column like the site's
			width="wide"
			data-testid="habits-landing"
		>
			<div className="grid items-center gap-10 lg:grid-cols-[1fr_minmax(0,28rem)]">
				<div className="flex flex-col gap-6">
					<PageHeader size="display" title={m.habits_name()} description={m.habits_description()} />
					<div className="flex flex-wrap items-center gap-3">
						<TryAppButton />
						<Button asChild variant="outline" size="lg">
							<Link to="/login" search={{ redirect: returnTo }}>
								{m.apps_sign_in_to_use()}
							</Link>
						</Button>
					</div>
					<p className="max-w-prose text-muted-foreground text-sm">
						{m.apps_guest_note({ days: formatNumber(GUEST_LIFETIME_DAYS) })}
					</p>
				</div>
				<HabitsPreview />
			</div>
			<section aria-labelledby="habits-features" className="flex flex-col gap-4">
				<h2 id="habits-features" className="text-heading">
					{m.habits_features_title()}
				</h2>
				<ul className="grid gap-4 sm:grid-cols-3">
					{features.map(({ icon: Icon, title, body }) => (
						<li key={title} className="flex flex-col gap-2 rounded-lg border bg-surface-1 p-4">
							<Icon className="size-5 text-primary" aria-hidden />
							<h3 className="font-medium text-body">{title}</h3>
							<p className="text-muted-foreground text-sm">{body}</p>
						</li>
					))}
				</ul>
			</section>
		</Page>
	);
}

/** A still picture of two habits' weeks (decorative: the text beside it says what the app does). */
function HabitsPreview() {
	const habits = [
		{ name: m.habits_seed_read(), color: appColor("violet"), week: [1, 1, 1, 0, 1, 1, 1], streak: 9 },
		{ name: m.habits_seed_walk(), color: appColor("green"), week: [0, 1, 1, 1, 0, 1, 0], streak: 3 },
	];
	return (
		<div aria-hidden className="flex flex-col gap-3 rounded-xl border bg-surface-1 p-4 shadow-sm">
			{habits.map((habit) => (
				<div key={habit.name} className="flex flex-col gap-2 rounded-lg border bg-background p-3">
					<div className="flex items-center justify-between gap-2 text-caption">
						<span className="font-medium">{habit.name}</span>
						<span className="inline-flex items-center gap-1 text-muted-foreground">
							<FlameIcon className="size-3.5" />
							{formatNumber(habit.streak)}
						</span>
					</div>
					<div className="flex gap-1.5">
						{habit.week.map((done, index) => (
							<span
								// biome-ignore lint/suspicious/noArrayIndexKey: a fixed decorative week.
								key={index}
								className={cn("size-6 rounded-md border", done && "border-transparent")}
								style={done ? { backgroundColor: habit.color } : undefined}
							/>
						))}
					</div>
				</div>
			))}
		</div>
	);
}

type Editing = { habit?: HabitSummary; returned?: RefusedSave<Partial<HabitDialogValues>> } | null;

/** A habit made in the browser, as the list shows it until the server's copy comes back. */
const newHabit = (input: CreateHabitInput, today: IsoDate): HabitSummary => ({
	id: input.id,
	name: input.name,
	color: input.color,
	days: input.days,
	target: input.target,
	archived: false,
	startedOn: today,
	streak: 0,
	best: 0,
	rate: null,
});

function HabitsList({ userId }: { userId: string }) {
	const search = route.useSearch();
	const { data: overview } = useSuspenseQuery(habitsOverviewQueryOptions(userId));
	const { today } = overview;
	const rows = useCrudCollection(habitRows(userId));
	const checkinCollection = useCrudCollection(checkinRows(userId));
	const habits = useLiveRows(rows, overview.habits);
	const checkins = useLiveRows(checkinCollection, overview.checkins);
	const markOf = useRowMarks(rows);
	const [editing, setEditing] = useState<Editing>(null);
	const invalidate = [habitsKeys.user(userId)];
	const create = useCrudMutation(habitMutations.create(), {
		invalidate,
		optimistic: (input) => insertRows(rows, [newHabit(input, today)]),
		// Refused: the dialog opens again with what was typed and why.
		onFailure: (error, { id: _id, ...values }) => setEditing({ returned: { values, error } }),
	});
	const save = useCrudMutation(habitMutations.update(), {
		invalidate,
		optimistic: ({ id, ...changes }) => updateRows(rows, [id], (draft) => Object.assign(draft, changes)),
		onFailure: (error, { id, ...changes }) => {
			const habit = rows.get(id) ?? habits.find((each) => each.id === id);
			setEditing({ habit, returned: { values: { ...toValues(habit), ...changes }, error } });
		},
	});
	const archive = useCrudMutation(habitMutations.update(), {
		invalidate,
		optimistic: ({ id, archived }) =>
			updateRows(rows, [id], (draft) => {
				draft.archived = archived === true;
			}),
	});
	const remove = useCrudMutation(habitMutations.delete(), {
		// The overview only: a habit's page left in the cache would be read again as a 404.
		invalidate: [habitsKeys.overview(userId)],
		optimistic: (id) => deleteRows(rows, [id]),
		undo: (id) => deletedMessage(rows, [id], (habit) => habit.name),
	});
	const checkin = useCrudMutation(habitMutations.checkin(), {
		// A habit's page (its heatmap, its count this year) reads the check-ins too.
		invalidate: [habitsKeys.overview(userId), habitsKeys.habits(userId)],
		optimistic: ({ habitId, day, count }) => {
			const id = checkinId(habitId, day);
			if (count === 0) deleteRows(checkinCollection, [id]);
			else if (checkinCollection.has(id))
				updateRows(checkinCollection, [id], (draft) => {
					draft.count = count;
				});
			else insertRows(checkinCollection, [{ id, habitId, day, count }]);
		},
		onFailure: (error) => toast.error(m.habits_rolled_back(), { description: errorMessage(error) }),
	});
	const counts = new Map(checkins.map((each) => [each.id, each]));
	const shown = habits.filter((habit) => habit.archived === (search.view === "archived"));
	const strip = Array.from({ length: STRIP_DAYS }, (_, index) => addDays(today, index - (STRIP_DAYS - 1)));
	const full = habits.length >= HABITS_QUOTAS.habits;

	/** One more check-in on a day, back to none after the target: shows at once, rolled back if refused. */
	const tap = (habit: HabitSummary, day: IsoDate) => {
		const current = counts.get(checkinId(habit.id, day))?.count ?? 0;
		checkin.mutate({ habitId: habit.id, day, count: current >= habit.target ? 0 : current + 1 });
	};

	const setArchived = (habit: HabitSummary, archived: boolean) =>
		archive.mutate(
			{ id: habit.id, archived },
			{ onSuccess: () => toast.success(archived ? m.habits_toast_archived() : m.habits_toast_restored()) },
		);

	/** Every check-in of every habit, archived ones too, as one CSV file (Task 55). */
	const saveExport = async () => {
		const data = await exportHabitCheckins();
		downloadCsv(`habits-${today}.csv`, toCsv(data.rows, habitsCsvColumns()));
	};

	useActionShortcuts({ create: full ? undefined : { run: () => setEditing({}), name: m.habits_new() } });
	const newButton = (
		<Button onClick={() => setEditing({})} disabled={full} data-testid="habits-new">
			<PlusIcon aria-hidden />
			{m.habits_new()}
		</Button>
	);

	return (
		<Page width="full" data-testid="habits-list">
			<PageHeader
				title={m.habits_title()}
				description={m.habits_today({ date: formatDate(isoDateInstant(today), { dateStyle: "full" }) })}
				actions={
					<>
						<ExportButton label={m.habits_export()} disabled={habits.length === 0} save={saveExport} />
						{newButton}
					</>
				}
			/>
			<nav aria-label={m.habits_views()} className="flex items-center gap-2">
				<ViewLink view="active" current={search.view} label={m.habits_view_active()} />
				<ViewLink view="archived" current={search.view} label={m.habits_view_archived()} />
			</nav>
			{shown.length === 0 ? (
				<EmptyState
					icon={CalendarCheckIcon}
					title={search.view === "archived" ? m.habits_archive_empty() : m.habits_empty_title()}
					description={search.view === "archived" ? m.habits_archive_empty_body() : m.habits_empty_body()}
					primaryAction={search.view === "archived" ? undefined : newButton}
				/>
			) : (
				<ul className="flex flex-col gap-3">
					{shown.map((habit) => {
						const mark = markOf(habit);
						return (
							<li
								key={habit.id}
								className="relative grid gap-4 rounded-lg border bg-surface-1 p-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-center"
								data-testid="habits-row"
							>
								<div className="flex min-w-0 flex-col gap-1.5 pe-10 md:pe-0">
									<span className="flex min-w-0 items-center gap-2">
										<Link
											to="/apps/habits/$habitId"
											params={{ habitId: habit.id }}
											className="flex min-w-0 items-center gap-2 font-medium text-body outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
											data-testid="habits-open"
										>
											<span
												aria-hidden
												className="size-3 shrink-0 rounded-full"
												style={{ backgroundColor: appColor(habit.color) }}
											/>
											<span className="truncate">{habit.name}</span>
										</Link>
										<WriteMark mark={mark} />
									</span>
									<span className="text-caption text-muted-foreground">
										{scheduleLabel(habit.days)} · {targetLabel(habit.target)}
									</span>
									<span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
										<span className="inline-flex items-center gap-1" data-testid="habits-streak">
											<FlameIcon className="size-4 text-warning" aria-hidden />
											{m.habits_streak({ count: formatNumber(habit.streak) })}
										</span>
										<span className="text-muted-foreground">
											{m.habits_rate({ rate: rateLabel(habit.rate), days: formatNumber(30) })}
										</span>
									</span>
								</div>
								{habit.archived ? null : (
									<ul aria-label={m.habits_week_label({ name: habit.name })} className="flex gap-1.5">
										{strip.map((day) => (
											<li key={day}>
												<CheckinButton
													habit={habit}
													day={day}
													today={today}
													count={counts.get(checkinId(habit.id, day))?.count ?? 0}
													onTap={() => tap(habit, day)}
												/>
											</li>
										))}
									</ul>
								)}
								<DropdownMenu modal={false}>
									<DropdownMenuTrigger asChild>
										<Button
											variant="ghost"
											size="icon"
											className="absolute end-2 top-2 md:static md:order-last"
											aria-label={m.habits_actions({ name: habit.name })}
											data-testid="habits-menu"
										>
											<MoreHorizontalIcon aria-hidden />
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent align="end">
										<DropdownMenuItem onSelect={() => setEditing({ habit })}>
											<PencilIcon aria-hidden />
											{m.habits_edit()}
										</DropdownMenuItem>
										<DropdownMenuItem onSelect={() => setArchived(habit, !habit.archived)}>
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
							</li>
						);
					})}
				</ul>
			)}
			<Suspense fallback={null}>
				{editing ? (
					<HabitDialog
						habit={editing.returned?.values ?? editing.habit}
						editing={editing.habit !== undefined}
						returned={editing.returned}
						onSubmit={(values: HabitDialogValues) => {
							if (editing.habit) save.mutate({ id: editing.habit.id, ...values });
							else create.mutate({ id: newId(), ...values });
						}}
						onClose={() => setEditing(null)}
					/>
				) : null}
			</Suspense>
		</Page>
	);
}

/** A habit's fields as the dialog edits them. */
const toValues = (habit: HabitSummary | undefined): Partial<HabitDialogValues> =>
	habit ? { name: habit.name, color: habit.color, days: habit.days, target: habit.target } : {};

function ViewLink({
	view,
	current,
	label,
}: {
	view: HabitsSearch["view"];
	current: HabitsSearch["view"];
	label: string;
}) {
	return (
		<Link
			to="/apps/habits"
			search={{ view }}
			aria-current={view === current ? "page" : undefined}
			className={cn(
				"rounded-md px-2.5 py-1 font-medium text-sm outline-none transition-colors hover:bg-surface-2 focus-visible:ring-[3px] focus-visible:ring-ring/50",
				view === current ? "bg-surface-2 text-foreground" : "text-muted-foreground",
			)}
		>
			{label}
		</Link>
	);
}
