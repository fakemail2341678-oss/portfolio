import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { InboxPage } from "@/features/taskline/inbox/components/inbox-page";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { inboxFeed } from "@/features/taskline/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

/** /app/taskline/inbox: the caller's notifications, unread or all (Task 50), a feed (the cursor contract, 0323). */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/inbox")({
	validateSearch: inboxFeed.search,
	// The defaults (unread, the first page) stay out of links.
	search: { middlewares: [stripSearchParams(inboxFeed.defaults)] },
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps, cause }) => {
		// loadFeed on demand too: route options are in every page's JavaScript (0151).
		const [{ inboxFeedQueryOptions }, { loadFeed }] = await Promise.all([
			import("@/features/taskline/queries"),
			import("@/lib/list/feed"),
		]);
		await loadFeed(context.queryClient, inboxFeedQueryOptions(context.session.user.id, deps), cause);
	},
	staticData: { breadcrumb: staticCrumb(m.taskline_inbox) },
	head: () => ({ meta: [{ title: tasklineTitle(m.taskline_inbox()) }] }),
	component: InboxPage,
});
