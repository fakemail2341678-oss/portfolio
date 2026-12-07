import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadUploadSettings } from "@/features/attachments/load";
import { tasklineTitle } from "@/features/taskline/lib/brand";
import { keyOfRef } from "@/features/taskline/search";
import { TaskPage } from "@/features/taskline/task/components/task-page";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { loadDetailOr404 } from "@/lib/crud/route";

/**
 * /app/taskline/$ws/t/$ref: a task's own page ("WEB-12"), what the sheet over a view
 * is masked as (a reload, a new tab, a copied link). Unknown or hidden: a 404.
 */
export const Route = createFileRoute("/_taskline/app/taskline/_shell/$ws/t/$ref")({
	loader: async ({ context, params }) => {
		const key = keyOfRef(params.ref);
		if (!key) throw notFound();
		const [{ projectRevQueryOptions, projectTasksQueryOptions, taskQueryOptions }, { TASKLINE_UPLOADS }] =
			await Promise.all([import("@/features/taskline/queries"), import("@/features/taskline/task/lib/uploads")]);
		const userId = context.session.user.id;
		const [task] = await Promise.all([
			loadDetailOr404(context.queryClient, taskQueryOptions(userId, params.ws, params.ref)),
			loadDetailOr404(context.queryClient, projectTasksQueryOptions(userId, params.ws, key)),
			// The project's freshness poll (decision 0306).
			loadDetailOr404(context.queryClient, projectRevQueryOptions(userId, params.ws, key)),
			// The conversation's image uploads (decision 0306).
			loadUploadSettings(context.queryClient, context.session, TASKLINE_UPLOADS),
		]);
		return { title: `${task.ref} ${task.title}` };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: ({ loaderData }) => ({ meta: [{ title: tasklineTitle(loaderData?.title) }] }),
	component: TaskPage,
});
