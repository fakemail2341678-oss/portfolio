import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { FocusIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchFilter } from "@/components/filters/filters";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { kharchaKeys } from "../../keys";
import { GroupPlate } from "../../kit/components/group-plate-icon";
import { KharchaEmpty } from "../../kit/components/kharcha-empty-panel";
import { BalancePill } from "../../kit/components/money-badge";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { threadKey } from "../../lib/notifications";
import { kharchaLinks } from "../../links";
import { kharchaMutations, kharchaPeopleQueryOptions } from "../../queries";
import type { PeopleSearch } from "../../search";
import { useKharchaActions, useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import type { FriendView, GroupSummary, ThreadState } from "../../types";

const route = getRouteApi("/_kharcha/app/kharcha/_shell/people");

/**
 * People (Task 90): the caller's groups, then their friends, each with what is open with
 * it ("NPR 1,200.00 ↙ owed to you", or settled). Every row opens its thread. The search is
 * in the address (`?q=`), so it works without JavaScript; hidden friends are listed on asking.
 * Task 92: each list runs by latest activity, with the unread lines as a badge; focus mode
 * (the caller's setting) keeps only conversations unread or unsettled.
 */
export function PeoplePage() {
	return <PeopleView search={route.useSearch()} />;
}

/** People for a given URL (the route's, or a story's). */
export function PeopleView({ search }: { search: PeopleSearch }) {
	const userId = useKharchaUserId();
	const hidden = search.hidden === true;
	const { data } = useSuspenseQuery(kharchaPeopleQueryOptions(userId, { q: search.q, hidden }));
	const { create } = useKharchaActions();
	// Waits for the server (decision 0329): the list it leaves is the server's to filter, and turning
	// it off brings back conversations this page doesn't hold.
	const focus = useCrudMutation(kharchaMutations.focus(), { invalidate: [kharchaKeys.user(userId)] });
	const nothing = data.friends.length === 0 && data.groups.length === 0;
	const stateOf = (key: string): ThreadState => data.threads[key] ?? { unread: 0, latestAt: null };
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col" data-testid="kharcha-people">
			<header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-kh-hair border-b bg-kh-page px-4 py-4 sm:px-8 md:py-5">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="kh-display text-kh-title">{m.kharcha_nav_people()}</h1>
					<p className="text-caption text-kh-muted">{m.kharcha_people_lede()}</p>
				</div>
				<div className="ms-auto flex items-center gap-2">
					<Button
						variant="outline"
						aria-pressed={data.focus}
						onClick={() => focus.mutate(!data.focus)}
						disabled={focus.isPending}
						className={data.focus ? "border-kh-act bg-kh-sel" : undefined}
						data-testid="kharcha-people-focus"
					>
						<FocusIcon aria-hidden />
						{m.kharcha_people_focus()}
					</Button>
				</div>
				<div className="hidden items-center gap-2 md:flex">
					<Button variant="outline" onClick={() => create("group")} data-testid="kharcha-people-new-group">
						<UsersIcon aria-hidden />
						{m.kharcha_create_group()}
					</Button>
					<Button onClick={() => create("friend")} data-testid="kharcha-people-add-friend">
						<UserPlusIcon aria-hidden />
						{m.kharcha_create_friend()}
					</Button>
				</div>
			</header>

			<div className="flex flex-1 flex-col gap-6 px-4 py-4 sm:px-8 sm:py-6">
				<FilterBar values={search} preserve={["hidden"]} label={m.kharcha_people_filters()}>
					<SearchFilter
						label={m.kharcha_people_search()}
						placeholder={m.kharcha_people_search()}
						value={search.q}
						hideLabel
						className="min-w-48 flex-1"
					/>
				</FilterBar>

				{data.focus ? (
					<p className="text-caption text-kh-muted" data-testid="kharcha-people-focus-note">
						{data.focusHidden > 0
							? m.kharcha_people_focus_hidden({ count: formatNumber(data.focusHidden) })
							: m.kharcha_people_focus_on()}
					</p>
				) : null}

				{nothing ? (
					<KharchaEmpty
						kind={search.q ? "search" : "people"}
						className="rounded-lg border border-kh-hair bg-kh-page"
						action={
							search.q ? (
								<Button asChild variant="outline">
									<Link from="/app/kharcha/people" to="." search={(prev) => ({ ...prev, q: "" })}>
										{m.filters_clear()}
									</Link>
								</Button>
							) : (
								<Button onClick={() => create("friend")}>
									<UserPlusIcon aria-hidden />
									{m.kharcha_create_friend()}
								</Button>
							)
						}
					/>
				) : (
					<>
						{data.groups.length > 0 ? (
							<PeopleSection
								title={m.kharcha_people_groups()}
								count={data.groups.length}
								testId="kharcha-people-groups"
							>
								{data.groups.map((group) => (
									<GroupRow key={group.id} group={group} state={stateOf(threadKey("g", group.id))} />
								))}
							</PeopleSection>
						) : null}
						{data.friends.length > 0 ? (
							<PeopleSection
								title={m.kharcha_people_friends()}
								count={data.friends.length}
								testId="kharcha-people-friends"
							>
								{data.friends.map((friend) => (
									<FriendRow key={friend.person.id} friend={friend} state={stateOf(threadKey("f", friend.person.id))} />
								))}
							</PeopleSection>
						) : null}
					</>
				)}

				{data.hiddenCount > 0 || hidden ? (
					<p className="text-caption">
						<Link
							from="/app/kharcha/people"
							to="."
							search={(prev) => ({ ...prev, hidden: hidden ? undefined : true })}
							className="text-kh-mark underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
							data-testid="kharcha-people-hidden"
						>
							{hidden
								? m.kharcha_people_hide_hidden()
								: m.kharcha_people_show_hidden({ count: formatNumber(data.hiddenCount) })}
						</Link>
					</p>
				) : null}
			</div>
		</main>
	);
}

function PeopleSection({
	title,
	count,
	testId,
	children,
}: {
	title: string;
	count: number;
	testId: string;
	children: ReactNode;
}) {
	return (
		<section aria-labelledby={`${testId}-title`} className="flex flex-col gap-2" data-testid={testId}>
			<h2 id={`${testId}-title`} className="flex items-baseline gap-2 font-semibold text-kh-ink text-sm">
				{title}
				<span className="kh-figures font-normal text-kh-muted">{formatNumber(count)}</span>
			</h2>
			<ul className="divide-y divide-kh-rule overflow-hidden rounded-lg border border-kh-hair bg-kh-page">
				{children}
			</ul>
		</section>
	);
}

const ROW =
	"kh-ease grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-2.5 outline-none hover:bg-kh-sel focus-visible:bg-kh-sel focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-5";

/** A conversation's unread lines (Task 92): a badge, said in words to screen readers; nothing when all is read. */
function Unread({ state }: { state: ThreadState }) {
	if (state.unread === 0) return <span aria-hidden />;
	return (
		<span
			className="kh-figures grid h-5 min-w-5 place-items-center rounded-full bg-kh-act px-1.5 font-semibold text-[0.6875rem] text-kh-on-act leading-none"
			data-testid="kharcha-people-unread"
		>
			<span aria-hidden>{state.unread > 99 ? `${formatNumber(99)}+` : formatNumber(state.unread)}</span>
			<span className="sr-only">{m.kharcha_people_unread({ count: formatNumber(state.unread) })}</span>
		</span>
	);
}

function GroupRow({ group, state }: { group: GroupSummary; state: ThreadState }) {
	const notes = [
		group.left ? m.kharcha_group_you_left() : m.kharcha_group_members({ count: formatNumber(group.members) }),
		group.archived ? m.kharcha_group_archived() : "",
	].filter(Boolean);
	return (
		<li>
			<Link {...kharchaLinks.group(group.id)} className={ROW} data-testid="kharcha-people-group">
				<GroupPlate icon={group.icon} color={group.color} />
				<span className="min-w-0">
					<span className="block truncate font-semibold">{group.name}</span>
					<span className="block truncate text-caption text-kh-muted">{notes.join(" · ")}</span>
				</span>
				<Unread state={state} />
				<BalancePill balances={group.balances} />
			</Link>
		</li>
	);
}

function FriendRow({ friend, state }: { friend: FriendView; state: ThreadState }) {
	const note = friend.person.hasAccount
		? ""
		: friend.invite
			? m.kharcha_friend_invited()
			: m.kharcha_friend_not_joined();
	return (
		<li>
			<Link {...kharchaLinks.friend(friend.person.id)} className={ROW} data-testid="kharcha-people-friend">
				<PersonAvatar name={friend.person.name} color={friend.person.color} />
				<span className="min-w-0">
					<span className="block truncate font-semibold">{friend.person.name}</span>
					{note || friend.hidden ? (
						<span className="block truncate text-caption text-kh-muted">
							{[note, friend.hidden ? m.kharcha_friend_hidden() : ""].filter(Boolean).join(" · ")}
						</span>
					) : null}
				</span>
				<Unread state={state} />
				<BalancePill balances={friend.balances} />
			</Link>
		</li>
	);
}
