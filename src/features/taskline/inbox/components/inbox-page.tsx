import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { BellIcon, CheckCheckIcon, CheckIcon, MailIcon, SettingsIcon } from "lucide-react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { FeedList } from "@/components/data-display/feed-list";
import { RelativeTime } from "@/components/data-display/relative-time";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { PageTab, PageTabs } from "@/components/page/page-tabs";
import { Button } from "@/components/ui/button";
import { useFeed } from "@/hooks/use-feed";
import { updateRows } from "@/lib/crud/collection";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { notificationSentence } from "../../lib/notifications";
import { tasklineLinks } from "../../links";
import { inboxFeedQueryOptions, tasklineMutations, unreadQueryOptions } from "../../queries";
import type { InboxSearch } from "../../search";
import type { InboxItem } from "../../types";
import { inboxRows } from "../collection";

const route = getRouteApi("/_taskline/app/taskline/_shell/inbox");

/**
 * /app/taskline/inbox (Task 50): what the caller was told, newest first: unread or
 * everything, a feed (the cursor contract, 0323: "More" adds the next page). Opening one marks
 * it read; each can be marked read or unread, or all at once, which shows at once (decision
 * 0325); the count is the sidebar's, the server's after the write.
 */
export function InboxPage() {
	const { session } = route.useRouteContext();
	return <InboxView userId={session.user.id} search={route.useSearch()} />;
}

/** The page itself (stories render it without the route). */
export function InboxView({ userId, search }: { userId: string; search: InboxSearch }) {
	// The shell's loader read the count (the sidebar's badge); the feed's first page is the route's.
	const { data: count } = useSuspenseQuery(unreadQueryOptions(userId));
	const feed = useFeed(inboxFeedQueryOptions(userId, search));
	const { busy, error, more } = feed;
	const rows = useCrudCollection(inboxRows(userId));
	const items = useLiveRows(rows, feed.items);
	const mark = useCrudMutation(tasklineMutations.markRead(), {
		invalidate: [tasklineKeys.inbox(userId)],
		optimistic: (input) =>
			"all" in input
				? updateRows(
						rows,
						rows.toArray.filter((item) => !item.read).map((item) => item.id),
						(item) => {
							item.read = true;
						},
					)
				: updateRows(rows, input.ids, (item) => {
						item.read = input.read;
					}),
	});
	if (error && !items) throw error;
	if (!items) return null;
	const unread = formatNumber(count.unread);
	return (
		<Page width="full" data-testid="taskline-inbox">
			<PageHeader
				title={m.taskline_inbox()}
				description={m.taskline_inbox_description()}
				actions={
					<>
						<Button asChild variant="ghost">
							<Link {...tasklineLinks.mySettings()}>
								<SettingsIcon aria-hidden />
								{m.taskline_inbox_settings()}
							</Link>
						</Button>
						{count.unread > 0 ? (
							<Button variant="outline" onClick={() => mark.mutate({ all: true })} data-testid="inbox-read-all">
								<CheckCheckIcon aria-hidden />
								{m.taskline_inbox_read_all()}
							</Button>
						) : null}
					</>
				}
				tabs={
					<PageTabs label={m.taskline_inbox()}>
						<PageTab {...tasklineLinks.inbox()} data-testid="inbox-tab-unread">
							{m.taskline_inbox_unread()}
							{count.unread > 0 ? <span className="tabular-nums">{unread}</span> : null}
						</PageTab>
						<PageTab {...tasklineLinks.inbox("all")} data-testid="inbox-tab-all">
							{m.taskline_inbox_all()}
						</PageTab>
					</PageTabs>
				}
			/>
			{items.length === 0 ? (
				<EmptyState
					icon={search.filter === "unread" ? CheckIcon : BellIcon}
					title={search.filter === "unread" ? m.taskline_inbox_empty_unread() : m.taskline_inbox_empty()}
					description={m.taskline_inbox_empty_body()}
					data-testid="inbox-empty"
				/>
			) : (
				<FeedList
					items={items}
					getKey={(item) => item.id}
					renderItem={(item) => (
						<InboxRow
							item={item}
							readAt={count.readAt}
							onOpen={() => {
								if (!item.read) mark.mutate({ ids: [item.id], read: true });
							}}
							onToggle={() => mark.mutate({ ids: [item.id], read: !item.read })}
						/>
					)}
					estimateSize={88}
					label={m.taskline_inbox()}
					more={more}
					busy={busy}
					startedAfter={search.after !== undefined}
					className="[&>ul]:overflow-hidden [&>ul]:rounded-lg [&>ul]:border"
				/>
			)}
		</Page>
	);
}

function InboxRow({
	item,
	readAt,
	onOpen,
	onToggle,
}: {
	item: InboxItem;
	readAt: string;
	onOpen: () => void;
	onToggle: () => void;
}) {
	const sentence = notificationSentence(item.kind, item.data);
	const target = item.ref ? tasklineLinks.task(item.ws, item.ref) : tasklineLinks.project(item.ws, item.projectKey);
	return (
		<div className={cn("flex items-start gap-3 px-4 py-3", !item.read && "bg-surface-2")} data-testid="inbox-item">
			<span
				aria-hidden
				className={cn("mt-2 size-2 shrink-0 rounded-full", item.read ? "bg-transparent" : "bg-primary")}
			/>
			<div className="flex min-w-0 flex-1 flex-col gap-0.5">
				<Link {...target} onClick={onOpen} className="font-medium text-body hover:underline">
					{sentence}
					{item.read ? null : <span className="sr-only">{` (${m.taskline_inbox_unread_one()})`}</span>}
				</Link>
				{item.data.title ? <span className="truncate text-body text-muted-foreground">{item.data.title}</span> : null}
				{item.data.excerpt ? (
					<span className="line-clamp-2 text-caption text-muted-foreground">{item.data.excerpt}</span>
				) : null}
				<span className="text-caption text-muted-foreground">
					{item.data.project ? `${item.data.project} · ` : null}
					<RelativeTime value={item.createdAt} now={readAt} />
				</span>
			</div>
			<Button variant="ghost" size="icon" onClick={onToggle} data-testid="inbox-toggle">
				{item.read ? <MailIcon aria-hidden /> : <CheckIcon aria-hidden />}
				<span className="sr-only">
					{item.read
						? m.taskline_inbox_mark_unread({ item: sentence })
						: m.taskline_inbox_mark_read({ item: sentence })}
				</span>
			</Button>
		</div>
	);
}
