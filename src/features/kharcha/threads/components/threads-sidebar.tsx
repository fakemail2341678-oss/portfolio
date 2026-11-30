import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { GroupPlate } from "../../kit/components/group-plate-icon";
import { BalancePill } from "../../kit/components/money-badge";
import { PersonAvatar } from "../../kit/components/person-avatar";
import { threadKey } from "../../lib/notifications";
import { kharchaLinks } from "../../links";
import { kharchaPeopleQueryOptions } from "../../queries";
import { THREADS_INPUT } from "../../search";
import { CreateMenu } from "../../shell/components/create-menu";
import { useKharchaUserId } from "../../shell/hooks/use-kharcha-actions";
import type { Amount, FriendView, GroupSummary, ThreadState } from "../../types";

type Shown = "all" | "unsettled" | "groups";

/** One page of the list: a group or a friend, with what is open with it and when it last moved. */
type Entry = {
	key: string;
	kind: "g" | "f";
	name: string;
	note: string;
	balances: ReadonlyArray<Amount>;
	state: ThreadState;
	group?: GroupSummary;
	friend?: FriendView;
};

/**
 * The list of pages beside a thread (decision 0330, 0291's comp of the desktop thread):
 * every group and friend, latest first, each with its balance in words, the open one marked.
 * From `lg` up, between the rail and the page; a phone goes back to People instead. It reads
 * People's own answer (the thread's loader asked for it), and its search and filters narrow
 * that answer in the browser: they are a way to find a page, not a list of their own.
 */
export function ThreadsSidebar({ current }: { current: string }) {
	const userId = useKharchaUserId();
	const { data } = useSuspenseQuery(kharchaPeopleQueryOptions(userId, THREADS_INPUT));
	const [query, setQuery] = useState("");
	const [shown, setShown] = useState<Shown>("all");
	const id = useId();
	const stateOf = (key: string): ThreadState => data.threads[key] ?? { unread: 0, latestAt: null };
	const entries: Entry[] = [
		...data.groups.map((group) => ({
			key: threadKey("g", group.id),
			kind: "g" as const,
			name: group.name,
			note: group.left ? m.kharcha_group_you_left() : m.kharcha_group_members({ count: formatNumber(group.members) }),
			balances: group.balances,
			state: stateOf(threadKey("g", group.id)),
			group,
		})),
		...data.friends.map((friend) => ({
			key: threadKey("f", friend.person.id),
			kind: "f" as const,
			name: friend.person.name,
			note: friend.person.hasAccount ? "" : friend.invite ? m.kharcha_friend_invited() : m.kharcha_friend_not_joined(),
			balances: friend.balances,
			state: stateOf(threadKey("f", friend.person.id)),
			friend,
		})),
	].sort((a, b) => (b.state.latestAt ?? "").localeCompare(a.state.latestAt ?? ""));
	const needle = query.trim().toLocaleLowerCase();
	const listed = entries.filter(
		(entry) =>
			(needle === "" || entry.name.toLocaleLowerCase().includes(needle)) &&
			(shown === "all" ||
				(shown === "groups" ? entry.kind === "g" : entry.balances.some((balance) => balance.amountMinor !== 0))),
	);
	const choices: Array<{ value: Shown; label: string }> = [
		{ value: "all", label: m.kharcha_threads_all() },
		{ value: "unsettled", label: m.kharcha_threads_unsettled() },
		{ value: "groups", label: m.kharcha_people_groups() },
	];
	return (
		<nav
			aria-label={m.kharcha_threads_label()}
			className="hidden w-75 shrink-0 border-kh-hair border-e bg-kh-page lg:block print:hidden"
			data-testid="kharcha-threads"
		>
			{/* Sticky to the screen inside a column as tall as the page: the list scrolls on its own, and never makes the page taller. */}
			<div className="sticky top-0 flex max-h-dvh flex-col">
				<div className="flex flex-col gap-3 px-4 pt-5 pb-3">
					<div className="flex items-center justify-between gap-2">
						<Link
							{...kharchaLinks.people()}
							className="kh-display rounded-sm text-kh-title outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
						>
							{m.kharcha_nav_people()}
						</Link>
						<CreateMenu>
							<button
								type="button"
								className="kh-ease grid size-9 place-items-center rounded-md text-kh-muted outline-none hover:bg-kh-ground hover:text-kh-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
							>
								<PlusIcon className="size-5" aria-hidden />
								<span className="sr-only">{m.kharcha_create_label()}</span>
							</button>
						</CreateMenu>
					</div>
					<div className="relative">
						<SearchIcon
							className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-kh-muted"
							aria-hidden
						/>
						<Input
							type="search"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder={m.kharcha_people_search()}
							aria-label={m.kharcha_people_search()}
							className="ps-9"
							data-testid="kharcha-threads-search"
						/>
					</div>
					{/* Native radios: one Tab stop, the arrows between them (Task 115a's walkthrough). */}
					<fieldset className="flex flex-wrap gap-1.5">
						<legend className="sr-only">{m.kharcha_threads_show()}</legend>
						{choices.map((choice) => (
							<label
								key={choice.value}
								className="kh-ease cursor-pointer rounded-full px-3 py-1 font-medium text-caption text-kh-muted hover:bg-kh-ground hover:text-kh-ink has-[:checked]:bg-kh-ink has-[:checked]:text-kh-page has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50"
							>
								<input
									type="radio"
									name={`${id}-shown`}
									value={choice.value}
									checked={shown === choice.value}
									onChange={() => setShown(choice.value)}
									className="sr-only"
								/>
								{choice.label}
							</label>
						))}
					</fieldset>
				</div>
				<ul className="min-h-0 flex-1 divide-y divide-kh-rule overflow-y-auto border-kh-hair border-t">
					{listed.map((entry) => (
						<li key={entry.key}>
							<Link
								{...(entry.kind === "g"
									? kharchaLinks.group(entry.group?.id ?? "")
									: kharchaLinks.friend(entry.friend?.person.id ?? ""))}
								aria-current={entry.key === current ? "page" : undefined}
								className={cn(
									"kh-ease grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset",
									entry.key === current ? "bg-kh-sel" : "hover:bg-kh-ground",
								)}
								data-testid="kharcha-threads-row"
							>
								{entry.group ? (
									<GroupPlate icon={entry.group.icon} color={entry.group.color} />
								) : (
									<PersonAvatar name={entry.name} color={entry.friend?.person.color ?? "gray"} />
								)}
								<span className="min-w-0">
									<span className="flex items-center gap-1.5">
										<span className="truncate font-semibold text-sm" data-testid="kharcha-threads-name">
											{entry.name}
										</span>
										{entry.state.unread > 0 ? (
											<>
												<span className="size-1.5 shrink-0 rounded-full bg-kh-act" aria-hidden />
												<span className="sr-only">
													{m.kharcha_people_unread({ count: formatNumber(entry.state.unread) })}
												</span>
											</>
										) : null}
									</span>
									{entry.note ? <span className="block truncate text-caption text-kh-muted">{entry.note}</span> : null}
								</span>
								<BalancePill balances={entry.balances} className="text-sm" />
							</Link>
						</li>
					))}
					{listed.length === 0 ? (
						<li className="px-4 py-6 text-caption text-kh-muted">{m.kharcha_threads_none()}</li>
					) : null}
				</ul>
			</div>
		</nav>
	);
}
