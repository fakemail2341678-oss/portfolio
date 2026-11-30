import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ArchiveIcon, HandCoinsIcon, PlusIcon } from "lucide-react";
import { lazy, Suspense } from "react";
import { useCrudCollection, useLiveRows, useRowMarks } from "@/components/crud/use-crud-collection";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { formatDayMonth, formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { groupRows } from "../../groups/collection";
import { GroupBalances, SettledNotice } from "../../groups/components/group-balances-list";
import { GROUP_KIND_LABELS } from "../../groups/labels";
import { GroupPlate } from "../../kit/components/group-plate-icon";
import { KharchaEmpty } from "../../kit/components/kharcha-empty-panel";
import { BalancePill } from "../../kit/components/money-badge";
import { threadKey } from "../../lib/notifications";
import { kharchaGroupThreadQueryOptions, kharchaMeQueryOptions } from "../../queries";
import type { GroupTab, ThreadSearch } from "../../search";
import { useKharchaActions, useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import type { GroupView } from "../../types";
import { groupThreadRows } from "../collection";
import { useMarkRead } from "../hooks/use-read";
import { inThreadOrder, predictGroup } from "../lib/predict";
import { Composer } from "./composer";
import { ThreadBar } from "./thread-bar";
import { ThreadFrame } from "./thread-frame";
import { ThreadLines } from "./thread-line-list";

const GroupSettings = lazy(() => import("../../groups/components/group-settings-panel"));
const GroupTotals = lazy(() => import("../../groups/components/group-totals-panel"));
const route = getRouteApi("/_kharcha/app/kharcha/_shell/g/$groupId");

/**
 * A group's page (Tasks 90 and 91): its header (the plate, the name, the caller's balance in
 * it, one primary action: Settle up while the caller owes, else Add expense), the thread,
 * balances, totals or settings by `?tab=`, and the expense panel over it. A former member
 * reads the history up to leaving; an archived group takes nothing new. Once everyone is
 * settled, its owner is offered to archive it.
 */
export function GroupThreadPage() {
	const { groupId } = route.useParams();
	return <GroupThreadView groupId={groupId} search={route.useSearch()} />;
}

/** The group's page for given params (the route's, or a story's). */
export function GroupThreadView({ groupId, search }: { groupId: string; search: ThreadSearch }) {
	const userId = useKharchaUserId();
	const navigate = useNavigate();
	const { data } = useSuspenseQuery(kharchaGroupThreadQueryOptions(userId, groupId));
	// The shell's loader read it.
	const { data: me } = useSuspenseQuery(kharchaMeQueryOptions(userId));
	const { addExpense, settleUp } = useKharchaActions();
	// The caller's own saves show at once, and the balances with them (decision 0305); the group's
	// details and archiving too (0329).
	const lines = useCrudCollection(groupThreadRows(userId, groupId));
	const items = inThreadOrder(useLiveRows(lines, data.items), data.items);
	const markOf = useRowMarks(lines);
	const [shown = data.group] = useLiveRows(useCrudCollection(groupRows(userId)), [data.group]);
	const group = predictGroup(shown, data.items, items, me.person.id);
	useMarkRead(userId, search.tab === "thread" ? data.talk : { ...data.talk, unread: 0 });
	const owes = group.balances.some((balance) => balance.amountMinor < 0);
	const open = group.nets.length > 0;
	const close = () =>
		navigate({
			from: "/app/kharcha/g/$groupId",
			to: ".",
			search: (prev) => ({ ...prev, expense: undefined }),
			replace: true,
		});
	const notice =
		group.left || group.archived ? (
			<p
				className="flex items-center gap-2 rounded-md border border-kh-hair bg-kh-page px-3 py-2 text-caption"
				data-testid="kharcha-group-notice"
			>
				<ArchiveIcon className="size-4 shrink-0 text-kh-muted" aria-hidden />
				{group.left ? m.kharcha_group_left_notice() : m.kharcha_group_archived_notice()}
			</p>
		) : null;
	const composer =
		search.tab === "thread" && data.talk.canComment ? (
			<Composer
				talk={data.talk}
				userId={userId}
				onAddExpense={() => addExpense({ groupId: group.id })}
				label={m.kharcha_comment_in({ name: group.name })}
			/>
		) : null;
	return (
		<ThreadFrame current={threadKey("g", group.id)} expense={search.expense} onCloseExpense={close}>
			<main {...MAIN_CONTENT} className="flex min-w-0 flex-1 flex-col" data-testid="kharcha-group">
				<ThreadBar title={group.name} />
				<header className="flex flex-col gap-3 border-kh-hair border-b bg-kh-page px-4 pt-4 sm:px-8 md:pt-5">
					<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
						<GroupPlate icon={group.icon} color={group.color} size="lg" className="max-md:hidden" />
						{/* On a phone the name is in the thread's bar; the heading stays for screen readers. */}
						<div className="flex min-w-0 flex-1 flex-col gap-0.5 max-md:sr-only md:min-w-48">
							<h1 className="kh-display truncate text-kh-title">{group.name}</h1>
							<p className="truncate text-caption text-kh-muted">{groupLine(group)}</p>
						</div>
						<div className="flex flex-wrap items-center justify-end gap-3 max-md:w-full">
							<BalancePill
								balances={group.balances}
								size="xl"
								double
								className="max-md:basis-full max-md:items-start max-md:text-start"
							/>
							{group.can.edit && open ? (
								<Button
									variant={owes ? "default" : "outline"}
									onClick={() => settleUp({ groupId: group.id })}
									data-testid="kharcha-group-settle"
								>
									<HandCoinsIcon aria-hidden />
									<span className={owes ? undefined : "max-sm:sr-only"}>{m.kharcha_create_settle()}</span>
								</Button>
							) : null}
							{group.can.edit ? (
								<Button
									variant={owes && open ? "outline" : "default"}
									onClick={() => addExpense({ groupId: group.id })}
									data-testid="kharcha-group-add"
								>
									<PlusIcon aria-hidden />
									<span className={owes && open ? "max-sm:sr-only" : undefined}>{m.kharcha_create_expense()}</span>
								</Button>
							) : null}
						</div>
					</div>
					<nav aria-label={m.kharcha_group_tabs()} className="-mb-px flex gap-1 overflow-x-auto">
						<TabLink groupId={group.id} tab="thread" current={search.tab}>
							{m.kharcha_group_tab_thread()}
						</TabLink>
						<TabLink groupId={group.id} tab="balances" current={search.tab}>
							{m.kharcha_group_tab_balances()}
						</TabLink>
						<TabLink groupId={group.id} tab="totals" current={search.tab}>
							{m.kharcha_group_tab_totals()}
						</TabLink>
						<TabLink groupId={group.id} tab="settings" current={search.tab}>
							{m.kharcha_group_tab_settings()}
						</TabLink>
					</nav>
				</header>

				{search.tab === "thread" && items.length > 0 ? (
					<>
						<div className="flex flex-col gap-4 px-4 pt-4 sm:px-8 sm:pt-6 empty:hidden">
							{notice}
							<SettledNotice group={group} userId={userId} />
						</div>
						<ThreadLines
							items={items}
							markOf={markOf}
							more={data.more}
							label={m.kharcha_thread_label({ name: group.name })}
							userId={userId}
							talk={data.talk}
							selected={search.expense}
							onPayment={group.can.edit ? (paymentId) => settleUp({ paymentId }) : undefined}
							expenseLink={(expenseId) =>
								({ className, children }) => (
									<Link
										from="/app/kharcha/g/$groupId"
										to="."
										search={(prev) => ({ ...prev, expense: expenseId })}
										mask={{ to: "/app/kharcha/e/$expenseId", params: { expenseId }, unmaskOnReload: true }}
										className={className}
									>
										{children}
									</Link>
								)}
						>
							{composer}
						</ThreadLines>
					</>
				) : (
					<div className="flex flex-1 flex-col gap-4 px-4 py-4 sm:px-8 sm:py-6">
						{notice}
						{items.length > 0 && search.tab !== "settings" ? <SettledNotice group={group} userId={userId} /> : null}
						{search.tab === "settings" ? (
							<Suspense fallback={null}>
								<GroupSettings group={group} userId={userId} />
							</Suspense>
						) : search.tab === "balances" ? (
							<GroupBalances group={group} />
						) : search.tab === "totals" ? (
							<Suspense fallback={null}>
								<GroupTotals groupId={group.id} userId={userId} />
							</Suspense>
						) : (
							<KharchaEmpty
								kind="page"
								className="rounded-lg border border-kh-hair bg-kh-page"
								action={
									group.can.edit ? (
										<Button onClick={() => addExpense({ groupId: group.id })}>
											<PlusIcon aria-hidden />
											{m.kharcha_create_expense()}
										</Button>
									) : undefined
								}
							/>
						)}
						{composer}
					</div>
				)}
			</main>
		</ThreadFrame>
	);
}

/** "Trip · 3 members · 12 Oct – 16 Oct". */
function groupLine(group: GroupView): string {
	const dates =
		group.startOn && group.endOn
			? m.kharcha_group_dates({ from: formatDayMonth(group.startOn), to: formatDayMonth(group.endOn) })
			: group.startOn
				? formatDayMonth(group.startOn)
				: "";
	return [
		GROUP_KIND_LABELS[group.kind](),
		m.kharcha_group_members({ count: formatNumber(group.members.filter((member) => member.leftAt === null).length) }),
		dates,
	]
		.filter(Boolean)
		.join(" · ");
}

function TabLink({
	groupId,
	tab,
	current,
	children,
}: {
	groupId: string;
	tab: GroupTab;
	current: GroupTab;
	children: string;
}) {
	const active = tab === current;
	return (
		<Link
			to="/app/kharcha/g/$groupId"
			params={{ groupId }}
			search={{ tab }}
			aria-current={active ? "page" : undefined}
			className={cn(
				"kh-ease shrink-0 rounded-t-md border-b-2 px-2.5 py-2 font-medium text-sm outline-none sm:px-3 focus-visible:ring-[3px] focus-visible:ring-ring/50",
				active ? "border-kh-act text-kh-ink" : "border-transparent text-kh-muted hover:text-kh-ink",
			)}
			data-testid={`kharcha-group-tab-${tab}`}
		>
			{children}
		</Link>
	);
}
