import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { FeedList } from "@/components/data-display/feed-list";
import { RelativeTime } from "@/components/data-display/relative-time";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchFilter, SelectFilter } from "@/components/filters/filters";
import { EmptyState } from "@/components/page/empty-state";
import { Badge } from "@/components/ui/badge";
import { Demo, ExamplePage } from "@/features/dev/examples/components/example-page";
import { exampleEventFeedQueryOptions } from "@/features/dev/examples/queries";
import { EXAMPLE_EVENT_KINDS, type ExampleEvent, type ExampleEventKind } from "@/features/dev/examples/schema";
import { exampleEventFeed } from "@/features/dev/examples/search";
import { useFeed } from "@/hooks/use-feed";
import { staticCrumb } from "@/lib/breadcrumbs";
import { formatNumber } from "@/lib/i18n/intl";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/**
 * The cursor contract (decision 0307): a feed of a thousand events, newest first, read 25 at a
 * time. Lists with page numbers and totals take the list contract (`listSchema`, the filters
 * example); a feed has neither:
 * - `feedSchema` in the feature's search.ts gives the URL (`q`, the kind, `after`) and the server
 *   function's input; the server answers a `CursorPage` (`cursorPaginate` over a table);
 * - the loader's `loadFeed` reads the first page on the server, `useFeed` the pages read since;
 * - `<FeedList>` draws only the rows near the screen (TanStack Virtual) after the server rendered
 *   the first page whole, and "More" is a link to `?after=` that works without JavaScript.
 */
export const Route = createFileRoute("/dev/examples/feed")({
	validateSearch: exampleEventFeed.search,
	search: { middlewares: [stripSearchParams(exampleEventFeed.defaults)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps, cause }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		// loadFeed too: route options are in every page's JavaScript (0151), a feed's reader only in a feed's.
		const [{ exampleEventFeedQueryOptions }, { loadFeed }] = await Promise.all([
			import("@/features/dev/examples/queries"),
			import("@/lib/list/feed"),
		]);
		return loadFeed(context.queryClient, exampleEventFeedQueryOptions(deps), cause);
	},
	staticData: { breadcrumb: staticCrumb(m.examples_feed_title) },
	head: () => privateHead(m.examples_feed_title()),
	component: FeedExample,
});

const KIND_LABELS: Record<ExampleEventKind, () => string> = {
	deploy: m.examples_feed_kind_deploy,
	comment: m.examples_feed_kind_comment,
	alert: m.examples_feed_kind_alert,
};

/** When the events end: the time the relative times count from, the same on the server and in the browser. */
const NOW = "2026-11-06T09:00:00.000Z";

function FeedExample() {
	const search = Route.useSearch();
	const { items, busy, error, more } = useFeed(exampleEventFeedQueryOptions(search));
	if (error && !items) throw error;
	if (!items) return null;
	return (
		<ExamplePage slug="feed">
			<Demo title={m.examples_feed_demo()} note={m.examples_feed_note()}>
				<FilterBar values={search} preserve={[]}>
					<SearchFilter
						label={m.examples_search()}
						value={search.q}
						placeholder={m.examples_feed_search_placeholder()}
					/>
					<SelectFilter
						name="kind"
						label={m.examples_feed_kind()}
						value={search.kind}
						options={[
							{ value: "all", label: m.examples_all() },
							...EXAMPLE_EVENT_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind]() })),
						]}
					/>
				</FilterBar>
				<p className="text-caption text-muted-foreground" aria-live="polite">
					{m.examples_feed_read({ count: formatNumber(items.length) })}
				</p>
				{items.length === 0 ? (
					<EmptyState variant="no-matches" description={m.examples_feed_empty()} />
				) : (
					<FeedList
						items={items}
						getKey={(event) => event.id}
						renderItem={(event) => <EventRow event={event} />}
						estimateSize={49}
						label={m.examples_feed_label()}
						more={more}
						busy={busy}
						startedAfter={search.after !== undefined}
					/>
				)}
			</Demo>
		</ExamplePage>
	);
}

function EventRow({ event }: { event: ExampleEvent }) {
	return (
		<div className="flex min-w-0 items-center gap-3 py-3">
			<Badge variant={event.kind === "alert" ? "destructive" : "secondary"} className="shrink-0">
				{KIND_LABELS[event.kind]()}
			</Badge>
			<span className="min-w-0 flex-1 truncate">{event.title}</span>
			<RelativeTime value={event.at} now={NOW} className="shrink-0 text-caption text-muted-foreground" />
		</div>
	);
}
