import { createFileRoute } from "@tanstack/react-router";
import { BoardPage } from "@/features/taskline/board/components/board-page";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { boardSearch } from "@/features/taskline/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { listSearch } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/**
 * /app/taskline/$ws/p/$key/board: the project's statuses as columns (the layout loaded
 * the tasks). The filters and swimlanes are in the URL; `?task=` opens a task in a
 * sheet, masked as its own page.
 */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/$ws/p/$key/board")({
	...listSearch(boardSearch, boardSearch.parse({})),
	// The "Views" menu's saved views, so the first load asks for nothing (decision 0306).
	loader: async ({ context, params }) => {
		const { savedViewsQueryOptions } = await import("@/features/taskline/queries");
		await ensureQuery(
			context.queryClient,
			savedViewsQueryOptions(context.session.user.id, params.ws, params.key, "board"),
		);
	},
	staticData: { breadcrumb: staticCrumb(m.taskline_view_board) },
	head: () => ({ meta: [{ title: tasklineTitle(m.taskline_view_board()) }] }),
	component: BoardPage,
});
