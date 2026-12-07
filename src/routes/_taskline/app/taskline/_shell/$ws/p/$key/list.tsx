import { createFileRoute } from "@tanstack/react-router";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { ListPage } from "@/features/taskline/list/components/list-page";
import { TASKS_TABLE_ID, taskList, taskListSearch } from "@/features/taskline/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { listSearch } from "@/lib/crud/route";
import { tableListInput } from "@/lib/list/paging";
import { ensureQuery, loadList } from "@/lib/query";
import { m } from "@/paraglide/messages";

/**
 * /app/taskline/$ws/p/$key/list: the project's tasks on the list contract (filters,
 * sort, page and grouping in the URL, paged by the server). `?task=` opens a task in
 * a sheet, masked as its own page.
 */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/$ws/p/$key/list")({
	...listSearch(taskListSearch, taskList.defaults),
	// The open task isn't part of the list's input: opening one doesn't read the page again.
	loaderDeps: ({ search: { task: _task, ...list } }) => list,
	loader: async ({ context, params, deps, cause }) => {
		const { savedViewsQueryOptions, taskPageQueryOptions } = await import("@/features/taskline/queries");
		const userId = context.session.user.id;
		const input = tableListInput(deps, context.preferences.state, TASKS_TABLE_ID);
		await Promise.all([
			loadList(context.queryClient, taskPageQueryOptions(userId)({ ...input, ws: params.ws, key: params.key }), cause),
			// The "Views" menu's saved views, so the first load asks for nothing (decision 0306).
			ensureQuery(context.queryClient, savedViewsQueryOptions(userId, params.ws, params.key, "list")),
		]);
	},
	staticData: { breadcrumb: staticCrumb(m.taskline_view_list) },
	head: () => ({ meta: [{ title: tasklineTitle(m.taskline_view_list()) }] }),
	component: ListPage,
});
