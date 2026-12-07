import { createFileRoute } from "@tanstack/react-router";
import { CalendarPage } from "@/features/taskline/calendar/components/calendar-page";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { calendarSearch } from "@/features/taskline/search";
import { staticCrumb } from "@/lib/breadcrumbs";
import { listSearch } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/**
 * /app/taskline/$ws/p/$key/calendar (Task 51): the project's tasks on a month or a
 * week (the layout loaded them). The day, the mode, the date it goes by and the
 * filters are in the URL; `?task=` opens a task in a sheet, masked as its own page.
 */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/$ws/p/$key/calendar")({
	...listSearch(calendarSearch, calendarSearch.parse({})),
	// The "Views" menu's saved views, so the first load asks for nothing (decision 0306).
	loader: async ({ context, params }) => {
		const { savedViewsQueryOptions } = await import("@/features/taskline/queries");
		await ensureQuery(
			context.queryClient,
			savedViewsQueryOptions(context.session.user.id, params.ws, params.key, "calendar"),
		);
	},
	staticData: { breadcrumb: staticCrumb(m.taskline_view_calendar) },
	head: () => ({ meta: [{ title: tasklineTitle(m.taskline_view_calendar()) }] }),
	component: CalendarPage,
});
